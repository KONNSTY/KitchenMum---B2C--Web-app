from __future__ import annotations

import os
import time
from typing import Any

from urllib.parse import urlsplit

import httpx
import psycopg
from psycopg.rows import dict_row

from kitchenmum.mail import send_mail, validate_mail_configuration
from kitchenmum.mail_templates import render_mail

DATABASE_URL = os.environ.get("DATABASE_URL", "")
PUBLIC_APP_URL = os.environ.get("PUBLIC_APP_URL", "").rstrip("/")
MAIL_WORKER_ENABLED = os.environ.get("MAIL_WORKER_ENABLED", "false").lower() == "true"
POLL_SECONDS = max(15, min(int(os.environ.get("MAIL_WORKER_POLL_SECONDS", "60")), 3600))


def worker_ready() -> bool:
    if not MAIL_WORKER_ENABLED:
        return False
    if not DATABASE_URL or not PUBLIC_APP_URL.startswith("https://"):
        return False
    try:
        validate_mail_configuration()
    except RuntimeError:
        return False
    return True


def download_invoice(url: str) -> bytes:
    parsed = urlsplit(url)
    if parsed.scheme != "https" or parsed.netloc not in {"invoice.stripe.com", "pay.stripe.com"}:
        raise ValueError("Unexpected Stripe invoice host")
    return _read_invoice(url, allow_redirect=True)


def _read_invoice(url: str, *, allow_redirect: bool) -> bytes:
    with httpx.stream("GET", url, timeout=15, follow_redirects=False) as response:
        # Stripe issues a temporary signed download URL. Never follow arbitrary redirects.
        if allow_redirect and response.status_code == 302:
            location = response.headers.get("location", "")
            target = urlsplit(location)
            if target.scheme != "https" or target.netloc != "stripe-upload-api.s3.us-west-1.amazonaws.com":
                raise ValueError("Unexpected Stripe invoice redirect")
            return _read_invoice(location, allow_redirect=False)
        response.raise_for_status()
        content = bytearray()
        for chunk in response.iter_bytes():
            content.extend(chunk)
            if len(content) > 5_000_000:
                raise ValueError("Invoice too large")
    if not content.startswith(b"%PDF-") or b"%%EOF" not in content[-1024:]:
        raise ValueError("Invalid invoice PDF")
    return bytes(content)


def process_cycle() -> int:
    sent = 0
    account_url = f"{PUBLIC_APP_URL}/app/account"
    with psycopg.connect(DATABASE_URL, autocommit=True, row_factory=dict_row) as connection:
        connection.execute("SELECT app.enqueue_due_recipe_followups(%s)", (100,))
        rows = connection.execute("SELECT * FROM app.claim_mail_outbox(%s)", (10,)).fetchall()
        for row in rows:
            try:
                subject, text = render_mail(
                    row["template_key"],
                    row["recipient_name"],
                    row["payload"] if isinstance(row["payload"], dict) else {},
                    account_url,
                )
                if row["template_key"] == "paid_invoice":
                    pdf = download_invoice(row["payload"]["pdf"])
                    send_mail(row["recipient_email"], subject, text, pdf)
                else:
                    send_mail(row["recipient_email"], subject, text)
                connection.execute("SELECT app.complete_mail_outbox(%s)", (row["id"],))
                sent += 1
            except Exception as exc:
                retry_seconds = min(3600, 60 * (2 ** min(row["attempts"], 6)))
                connection.execute(
                    "SELECT app.fail_mail_outbox(%s,%s,%s)",
                    (row["id"], type(exc).__name__, retry_seconds),
                )
    return sent


def main() -> None:
    state_reported = False
    while True:
        if not worker_ready():
            if not state_reported:
                print("mail-worker disabled or not configured", flush=True)
                state_reported = True
            time.sleep(300)
            continue
        state_reported = False
        try:
            processed = process_cycle()
            if processed:
                print(f"mail-worker sent={processed}", flush=True)
        except (psycopg.Error, OSError) as exc:
            print(f"mail-worker cycle failed: {type(exc).__name__}", flush=True)
        time.sleep(POLL_SECONDS)


if __name__ == "__main__":
    main()

from __future__ import annotations

import hashlib
import json
import os
import time
from datetime import datetime, timezone
from typing import Any

import psycopg
import stripe
from psycopg.rows import dict_row

from kitchenmum.billing import cancellation_key, PRICE_IDS, STRIPE_API_VERSION, STRIPE_SECRET_KEY, subscription_state

DATABASE_URL = os.environ.get("DATABASE_URL", "")
ENABLED = os.environ.get("BILLING_RECONCILIATION_ENABLED", "false").lower() == "true"
INTERVAL_SECONDS = max(300, min(int(os.environ.get("BILLING_RECONCILIATION_INTERVAL_SECONDS", "3600")), 86400))
TARGET_LIMIT = max(1, min(int(os.environ.get("BILLING_RECONCILIATION_TARGET_LIMIT", "200")), 500))

OPEN_STATUS_PRIORITY = {
    "active": 6,
    "trialing": 5,
    "past_due": 4,
    "unpaid": 3,
    "incomplete": 2,
    "paused": 1,
}


def worker_ready() -> bool:
    return bool(
        ENABLED
        and DATABASE_URL
        and STRIPE_SECRET_KEY
        and PRICE_IDS["monthly"]
    )


def choose_authoritative_subscription(subscriptions: list[Any], preferred_id: str | None) -> Any | None:
    if not subscriptions:
        return None

    def created(item: Any) -> int:
        value = item.get("created")
        return int(value) if isinstance(value, (int, float)) else 0

    open_subscriptions = [item for item in subscriptions if str(item.get("status") or "") in OPEN_STATUS_PRIORITY]
    if open_subscriptions:
        return max(
            open_subscriptions,
            key=lambda item: (OPEN_STATUS_PRIORITY[str(item.get("status"))], created(item)),
        )
    if preferred_id:
        preferred = next((item for item in subscriptions if item.get("id") == preferred_id), None)
        if preferred is not None:
            return preferred
    return max(subscriptions, key=created)


def reconciliation_event_id(subscription: Any) -> str:
    state = subscription_state(subscription)
    snapshot = json.dumps(
        [
            subscription.get("id"),
            state["price_id"],
            state["status"],
            state["period_start"].isoformat() if state["period_start"] else None,
            state["period_end"].isoformat() if state["period_end"] else None,
            state["cancel_at_period_end"],
        ],
        separators=(",", ":"),
    )
    digest = hashlib.sha256(snapshot.encode("utf-8")).hexdigest()[:32]
    return f"reconcile:{subscription.get('id')}:{digest}"


def notification_type(target: dict[str, Any], remote_state: dict[str, Any]) -> str:
    local_status = str(target["local_status"] or "free")
    remote_status = str(remote_state["status"])
    if remote_status == "cancelled" and local_status != "cancelled":
        return "customer.subscription.deleted"
    if remote_state["cancel_at_period_end"] and not target["local_cancel_at_period_end"]:
        return "customer.subscription.updated"
    if remote_status == "past_due" and local_status != "past_due":
        return "invoice.payment_failed"
    if remote_status in {"active", "trialing"} and local_status not in {"active", "trialing"}:
        return "checkout.session.completed"
    if (
        remote_status == "active"
        and target["local_period_end"]
        and remote_state["period_end"]
        and remote_state["period_end"] > target["local_period_end"]
    ):
        return "invoice.paid"
    return "billing.reconciled.no_mail"


def synthetic_cancelled_subscription(target: dict[str, Any]) -> dict[str, Any] | None:
    subscription_id = target["external_subscription_id"]
    if not subscription_id:
        return None
    return {
        "id": subscription_id,
        "customer": target["external_customer_id"],
        "status": "canceled",
        "cancel_at_period_end": False,
        "items": {"data": []},
    }


def subscription_has_known_paid_price(subscription: Any) -> bool:
    raw_status = str(subscription.get("status") or "")
    if raw_status not in {"active", "trialing"}:
        return True
    return subscription_state(subscription)["plan"] != "free"


def apply_reconciliation(connection: psycopg.Connection, target: dict[str, Any], subscription: Any) -> bool:
    state = subscription_state(subscription)
    event_id = reconciliation_event_id(subscription)
    event_type = notification_type(target, state)
    now = datetime.now(tz=timezone.utc)
    with connection.transaction():
        row = connection.execute(
            "SELECT app.apply_stripe_subscription_event(%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s) AS applied",
            (
                event_id,
                "billing.reconciled",
                now,
                target["external_customer_id"],
                subscription.get("id"),
                state["price_id"],
                state["product_id"],
                state["plan"],
                state["status"],
                state["period_start"],
                state["period_end"],
                state["cancel_at_period_end"],
            ),
        ).fetchone()
        applied = bool(row and row["applied"])
        if applied:
            connection.execute(
                "SELECT app.enqueue_subscription_mail_event(%s,%s,%s,%s,%s,%s)",
                (
                    cancellation_key(subscription) if event_type == "customer.subscription.updated" else event_id,
                    event_type,
                    target["external_customer_id"],
                    state["status"],
                    state["cancel_at_period_end"],
                    state["period_end"],
                ),
            )
        return applied


def process_cycle() -> tuple[int, int]:
    client = stripe.StripeClient(STRIPE_SECRET_KEY, stripe_version=STRIPE_API_VERSION, max_network_retries=2)
    reconciled = 0
    failed = 0
    with psycopg.connect(DATABASE_URL, row_factory=dict_row) as connection:
        lock = connection.execute(
            "SELECT pg_try_advisory_lock(hashtext('kitchenmum_billing_reconciliation')) AS acquired"
        ).fetchone()
        if not lock or not lock["acquired"]:
            return 0, 0
        try:
            targets = connection.execute(
                "SELECT * FROM app.list_billing_reconciliation_targets(%s)",
                (TARGET_LIMIT,),
            ).fetchall()
            for target in targets:
                try:
                    response = client.v1.subscriptions.list(
                        {"customer": target["external_customer_id"], "status": "all", "limit": 100, "expand": ["data.latest_invoice"]}
                    )
                    if getattr(response, "has_more", False):
                        failed += 1
                        continue
                    subscription = choose_authoritative_subscription(
                        [item.to_dict() for item in response.data], target["external_subscription_id"]
                    ) or synthetic_cancelled_subscription(target)
                    if subscription is not None and not subscription_has_known_paid_price(subscription):
                        failed += 1
                        continue
                    if subscription is not None and apply_reconciliation(connection, target, subscription):
                        reconciled += 1
                except (stripe.StripeError, psycopg.Error, TypeError, ValueError):
                    failed += 1
        finally:
            connection.execute("SELECT pg_advisory_unlock(hashtext('kitchenmum_billing_reconciliation'))")
    return reconciled, failed


def main() -> None:
    state_reported = False
    while True:
        if not worker_ready():
            if not state_reported:
                print("billing-reconciliation disabled or not configured", flush=True)
                state_reported = True
            time.sleep(300)
            continue
        state_reported = False
        try:
            reconciled, failed = process_cycle()
            print(f"billing-reconciliation reconciled={reconciled} failed={failed}", flush=True)
        except (psycopg.Error, OSError, stripe.StripeError) as exc:
            print(f"billing-reconciliation cycle failed: {type(exc).__name__}", flush=True)
        time.sleep(INTERVAL_SECONDS)


if __name__ == "__main__":
    main()

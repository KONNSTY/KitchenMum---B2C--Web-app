from __future__ import annotations

import os
import hashlib
import hmac
import smtplib
import ssl
from email.message import EmailMessage
from typing import Literal
from urllib.parse import parse_qs, urlencode, urlsplit

import firebase_admin
from fastapi import APIRouter, Depends, HTTPException
from firebase_admin import auth as admin_auth
from pydantic import BaseModel, ConfigDict, EmailStr
from psycopg import Connection

from kitchenmum.core import Principal, current_user, firebase_principal, get_pool, user_connection
from kitchenmum.pilot import PILOT_ENABLED, is_invited

router = APIRouter(prefix="/api/v1/mail", tags=["mail"])

PROJECT_ID = os.environ.get("FIREBASE_PROJECT_ID", "")
PUBLIC_APP_URL = os.environ.get("PUBLIC_APP_URL", "").rstrip("/")
SMTP_HOST = os.environ.get("SMTP_HOST", "")
SMTP_PORT = int(os.environ.get("SMTP_PORT", "587"))
SMTP_USER = os.environ.get("SMTP_USER", "")
SMTP_PASSWORD = os.environ.get("SMTP_PASSWORD", "")
SMTP_SECURITY = os.environ.get("SMTP_SECURITY", "starttls").lower()
MAIL_FROM_EMAIL = os.environ.get("MAIL_FROM_EMAIL", "")
MAIL_FROM_NAME = os.environ.get("MAIL_FROM_NAME", "KitchenMum")
MAIL_REPLY_TO = os.environ.get("MAIL_REPLY_TO", MAIL_FROM_EMAIL)
RATE_LIMIT_HASH_KEY = os.environ.get("RATE_LIMIT_HASH_KEY", "")


class PasswordResetRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    email: EmailStr


class MailPreferences(BaseModel):
    model_config = ConfigDict(extra="forbid")
    product_updates: bool = False
    recipe_followups: bool = False


class SecurityEvent(BaseModel):
    model_config = ConfigDict(extra="forbid")
    event: Literal["mfa_enabled", "mfa_disabled"]


def rate_bucket_hash(key: str) -> str:
    if len(RATE_LIMIT_HASH_KEY) < 32:
        raise HTTPException(status_code=503, detail="Der Schutz für E-Mail-Anfragen ist nicht konfiguriert")
    return hmac.new(RATE_LIMIT_HASH_KEY.encode("utf-8"), key.encode("utf-8"), hashlib.sha256).hexdigest()


def enforce_rate_limit(key: str, limit: int = 3, window_seconds: int = 900) -> None:
    with get_pool().connection() as connection, connection.transaction():
        row = connection.execute(
            "SELECT app.consume_request_rate_limit(%s,%s,%s) AS allowed",
            (rate_bucket_hash(key), limit, window_seconds),
        ).fetchone()
    if not row or not row["allowed"]:
        raise HTTPException(status_code=429, detail="Bitte warte einen Moment und versuche es später erneut")


def validate_mail_configuration() -> None:
    required = [SMTP_HOST, SMTP_USER, SMTP_PASSWORD, MAIL_FROM_EMAIL]
    if not all(required):
        raise RuntimeError("Transactional mail is not configured")
    domain = MAIL_FROM_EMAIL.rsplit("@", 1)[-1].lower()
    if domain != "reglerproductions.com" and not domain.endswith(".reglerproductions.com"):
        raise RuntimeError("MAIL_FROM_EMAIL must use a reglerproductions.com domain")
    if SMTP_SECURITY not in {"starttls", "ssl"}:
        raise RuntimeError("SMTP_SECURITY must be starttls or ssl")


def send_mail(to_email: str, subject: str, text: str, invoice_pdf: bytes | None = None) -> None:
    validate_mail_configuration()
    message = EmailMessage()
    message["From"] = f"{MAIL_FROM_NAME} <{MAIL_FROM_EMAIL}>"
    message["To"] = to_email
    message["Subject"] = subject
    if MAIL_REPLY_TO:
        message["Reply-To"] = MAIL_REPLY_TO
    message.set_content(text)
    if invoice_pdf:
        message.add_attachment(invoice_pdf, maintype="application", subtype="pdf",
                               filename="KitchenMum-Rechnung.pdf")
    context = ssl.create_default_context()
    if SMTP_SECURITY == "ssl":
        with smtplib.SMTP_SSL(SMTP_HOST, SMTP_PORT, timeout=15, context=context) as client:
            client.login(SMTP_USER, SMTP_PASSWORD)
            client.send_message(message)
        return
    with smtplib.SMTP(SMTP_HOST, SMTP_PORT, timeout=15) as client:
        client.ehlo()
        client.starttls(context=context)
        client.ehlo()
        client.login(SMTP_USER, SMTP_PASSWORD)
        client.send_message(message)


def firebase_action_settings() -> admin_auth.ActionCodeSettings:
    if not PUBLIC_APP_URL.startswith("https://"):
        raise RuntimeError("PUBLIC_APP_URL must be an HTTPS URL")
    try:
        firebase_admin.get_app()
    except ValueError:
        firebase_admin.initialize_app(options={"projectId": PROJECT_ID})
    return admin_auth.ActionCodeSettings(url=f"{PUBLIC_APP_URL}/login", handle_code_in_app=False)


def account_action_link(firebase_link: str, expected_mode: str) -> str:
    if not PILOT_ENABLED:
        return firebase_link
    params = parse_qs(urlsplit(firebase_link).query)
    codes = params.get("oobCode", [])
    if params.get("mode") != [expected_mode] or len(codes) != 1:
        raise RuntimeError("Unexpected Firebase account action link")
    fragment = urlencode({"mode": expected_mode, "oobCode": codes[0]})
    return f"{PUBLIC_APP_URL}/auth/action#{fragment}"


def verification_message(name: str, link: str) -> tuple[str, str]:
    return (
        "Bitte bestätige deine KitchenMum E-Mail-Adresse",
        f"Hallo {name},\n\nwillkommen bei KitchenMum. Bestätige bitte deine E-Mail-Adresse über diesen sicheren Link:\n{link}\n\nWenn du das Konto nicht erstellt hast, kannst du diese Nachricht ignorieren.\n\nHerzliche Grüße\ndeine KitchenMum",
    )


def reset_message(link: str) -> tuple[str, str]:
    return (
        "KitchenMum Passwort zurücksetzen",
        f"Hallo,\n\nüber diesen sicheren Link kannst du dein KitchenMum-Passwort zurücksetzen:\n{link}\n\nWenn du das nicht angefordert hast, ignoriere diese Nachricht.\n\nHerzliche Grüße\ndeine KitchenMum",
    )


@router.post("/verification", status_code=202)
def request_verification(user: Principal = Depends(firebase_principal)):
    if user.email_verified:
        return {"accepted": True}
    enforce_rate_limit(f"verify:{user.uid}")
    enforce_rate_limit("verify-global", limit=120)
    try:
        link = admin_auth.generate_email_verification_link(user.email, firebase_action_settings())
        subject, text = verification_message(user.display_name, account_action_link(link, "verifyEmail"))
        send_mail(user.email, subject, text)
    except Exception as exc:
        raise HTTPException(status_code=503, detail="Die Bestätigungs-E-Mail konnte nicht versendet werden") from exc
    return {"accepted": True}


@router.post("/password-reset", status_code=202)
def request_password_reset(body: PasswordResetRequest):
    enforce_rate_limit("reset-global", limit=100)
    enforce_rate_limit(f"reset-email:{body.email.lower()}")
    if not is_invited(body.email):
        return {"accepted": True}
    try:
        link = admin_auth.generate_password_reset_link(str(body.email), firebase_action_settings())
        subject, text = reset_message(account_action_link(link, "resetPassword"))
        send_mail(str(body.email), subject, text)
    except admin_auth.UserNotFoundError:
        pass
    except Exception as exc:
        raise HTTPException(status_code=503, detail="Die Anfrage konnte gerade nicht verarbeitet werden") from exc
    return {"accepted": True}


@router.get("/preferences", response_model=MailPreferences)
def get_preferences(
    user: Principal = Depends(current_user),
    connection: Connection = Depends(user_connection),
):
    row = connection.execute(
        "SELECT product_updates, recipe_followups FROM app.email_preferences WHERE user_id = %s",
        (user.uid,),
    ).fetchone()
    return MailPreferences(**row) if row else MailPreferences()


@router.put("/preferences", response_model=MailPreferences)
def update_preferences(
    body: MailPreferences,
    user: Principal = Depends(current_user),
    connection: Connection = Depends(user_connection),
):
    row = connection.execute(
        "INSERT INTO app.email_preferences(user_id, product_updates, recipe_followups, consented_at) VALUES (%s,%s,%s,CASE WHEN %s OR %s THEN now() ELSE NULL END) ON CONFLICT (user_id) DO UPDATE SET product_updates=EXCLUDED.product_updates, recipe_followups=EXCLUDED.recipe_followups, consented_at=CASE WHEN EXCLUDED.product_updates OR EXCLUDED.recipe_followups THEN COALESCE(app.email_preferences.consented_at, now()) ELSE NULL END RETURNING product_updates, recipe_followups",
        (user.uid, body.product_updates, body.recipe_followups, body.product_updates, body.recipe_followups),
    ).fetchone()
    return MailPreferences(**row)


@router.post("/security-event", status_code=202)
def send_security_event(
    body: SecurityEvent,
    user: Principal = Depends(current_user),
):
    enforce_rate_limit(f"security:{user.uid}", limit=5)
    state = "aktiviert" if body.event == "mfa_enabled" else "deaktiviert"
    try:
        send_mail(
            user.email,
            f"KitchenMum Zwei-Faktor-Schutz wurde {state}",
            f"Hallo {user.display_name},\n\nder Zwei-Faktor-Schutz für dein KitchenMum-Konto wurde {state}. Falls du das nicht warst, ändere sofort dein Passwort und kontaktiere den Support.\n\nHerzliche Grüße\ndeine KitchenMum",
        )
    except Exception as exc:
        raise HTTPException(status_code=503, detail="Die Sicherheits-E-Mail konnte nicht versendet werden") from exc
    return {"accepted": True}

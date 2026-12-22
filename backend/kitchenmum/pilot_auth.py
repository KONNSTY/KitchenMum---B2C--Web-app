from __future__ import annotations

import hmac
import secrets
from uuid import UUID, uuid4

from fastapi import APIRouter, Cookie, Depends, HTTPException, Response
from pydantic import BaseModel, ConfigDict, Field

from kitchenmum.core import Principal, current_user, principal_connection, verified_principal
from kitchenmum.mail import enforce_rate_limit, rate_bucket_hash, send_mail
from kitchenmum.pilot import PILOT_ENABLED, SESSION_COOKIE, SESSION_SECONDS, session_digest

router = APIRouter(prefix="/api/v1/pilot", tags=["pilot"])


class EmailCode(BaseModel):
    model_config = ConfigDict(extra="forbid")
    challenge_id: UUID
    code: str = Field(pattern=r"^[0-9]{6}$")


def code_digest(challenge_id: UUID, code: str) -> str:
    return rate_bucket_hash(f"pilot-code:{challenge_id}:{code}")


@router.get("/session")
def session(user: Principal = Depends(current_user)):
    return {"verified": True}


def can_send_code(user: Principal = Depends(verified_principal)) -> Principal:
    if not PILOT_ENABLED or user.authenticated_at is None:
        raise HTTPException(403, "Die E-Mail-Anmeldung ist nicht verfügbar.")
    enforce_rate_limit(f"pilot-resend:{user.uid}", limit=1, window_seconds=60)
    enforce_rate_limit(f"pilot-send:{user.uid}", limit=6, window_seconds=3600)
    enforce_rate_limit("pilot-send-global", limit=120, window_seconds=900)
    return user


def can_verify_code(user: Principal = Depends(verified_principal)) -> Principal:
    if not PILOT_ENABLED:
        raise HTTPException(403, "Die E-Mail-Anmeldung ist nicht verfügbar.")
    enforce_rate_limit(f"pilot-attempts:{user.uid}", limit=10, window_seconds=600)
    return user


@router.post("/code", status_code=201)
def send_code(
    user: Principal = Depends(can_send_code),
    connection=Depends(principal_connection),
):
    challenge_id = uuid4()
    code = f"{secrets.randbelow(1_000_000):06d}"
    connection.execute("DELETE FROM app.pilot_email_sessions WHERE expires_at <= now()")
    connection.execute(
        """INSERT INTO app.pilot_email_sessions (id, user_id, auth_time, code_digest, expires_at)
           VALUES (%s, %s, %s, %s, now() + interval '10 minutes')""",
        (challenge_id, user.uid, user.authenticated_at, code_digest(challenge_id, code)),
    )
    try:
        send_mail(
            user.email,
            "KitchenMum Anmeldecode",
            f"Dein KitchenMum-Anmeldecode lautet: {code}\n\n"
            "Er ist zehn Minuten gültig. Gib ihn nur im KitchenMum-Anmeldefenster ein. "
            "Wenn du dich nicht angemeldet hast, ignoriere diese Nachricht.\n\nDeine KitchenMum",
        )
    except Exception as exc:
        raise HTTPException(503, "Der Anmeldecode konnte nicht verschickt werden.") from exc
    return {"challenge_id": challenge_id}


@router.post("/verify")
def verify_code(
    body: EmailCode,
    response: Response,
    user: Principal = Depends(can_verify_code),
    connection=Depends(principal_connection),
):
    row = connection.execute(
        """SELECT code_digest FROM app.pilot_email_sessions
           WHERE id=%s AND auth_time=%s AND code_digest IS NOT NULL AND expires_at > now()
           FOR UPDATE""",
        (body.challenge_id, user.authenticated_at),
    ).fetchone()
    if not row or not hmac.compare_digest(row["code_digest"], code_digest(body.challenge_id, body.code)):
        raise HTTPException(403, "Der Code ist ungültig oder abgelaufen.")
    token = secrets.token_urlsafe(32)
    connection.execute(
        """UPDATE app.pilot_email_sessions
           SET code_digest=NULL, session_digest=%s, expires_at=now() + make_interval(secs => %s)
           WHERE id=%s""",
        (session_digest(token), SESSION_SECONDS, body.challenge_id),
    )
    response.set_cookie(
        SESSION_COOKIE, token, max_age=SESSION_SECONDS, secure=True, httponly=True, samesite="strict",
    )
    return {"verified": True}


@router.delete("/session", status_code=204)
def end_session(
    pilot_session: str | None = Cookie(default=None, alias=SESSION_COOKIE),
    connection=Depends(principal_connection),
):
    if PILOT_ENABLED and pilot_session and len(pilot_session) == 43:
        connection.execute("DELETE FROM app.pilot_email_sessions WHERE session_digest=%s", (session_digest(pilot_session),))
    response = Response(status_code=204)
    response.delete_cookie(SESSION_COOKIE, secure=True, httponly=True, samesite="strict")
    return response

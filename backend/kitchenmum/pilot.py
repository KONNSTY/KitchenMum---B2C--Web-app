"""Access and email verification policy for the invitation-only pilot."""

import hashlib
import os

from fastapi import HTTPException

PILOT_ENABLED = os.environ.get("KITCHENMUM_CLOSED_PILOT") == "true"
PUBLIC_SIGNUP_ENABLED = os.environ.get("KITCHENMUM_PUBLIC_SIGNUP") == "true"
PILOT_EMAILS = frozenset(os.environ.get("KITCHENMUM_PILOT_EMAILS", "").lower().split())
SESSION_COOKIE = "__Host-kitchenmum-pilot"
SESSION_SECONDS = 8 * 60 * 60


def is_invited(email: str) -> bool:
    return not PILOT_ENABLED or PUBLIC_SIGNUP_ENABLED or email.strip().lower() in PILOT_EMAILS


def require_invitation(email: str) -> None:
    if not is_invited(email):
        raise HTTPException(403, "Dieser Test ist nur mit Einladung zugänglich.")


def session_digest(session: str) -> str:
    return hashlib.sha256(session.encode()).hexdigest()

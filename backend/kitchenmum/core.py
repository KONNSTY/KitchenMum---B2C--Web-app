from __future__ import annotations

import os
import time
from collections.abc import Generator
from contextlib import asynccontextmanager

import firebase_admin
from fastapi import Cookie, Depends, FastAPI, Header, HTTPException
from firebase_admin import auth as admin_auth
from google.auth.transport.requests import Request as GoogleRequest
from google.oauth2 import id_token
from pydantic import BaseModel
from psycopg import Connection
from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool

from kitchenmum.voice_http import voice_pool
from kitchenmum.pilot import PILOT_ENABLED, SESSION_COOKIE, require_invitation, session_digest

PROJECT_ID = os.environ.get("FIREBASE_PROJECT_ID", "")
DATABASE_URL = os.environ.get("DATABASE_URL", "")

pool: ConnectionPool | None = None


@asynccontextmanager
async def lifespan(_: FastAPI):
    global pool
    if not PROJECT_ID or not DATABASE_URL:
        raise RuntimeError("FIREBASE_PROJECT_ID and DATABASE_URL are required")
    if PILOT_ENABLED:
        firebase_admin.initialize_app(options={"projectId": PROJECT_ID})
    pool = ConnectionPool(
        DATABASE_URL,
        min_size=1,
        max_size=10,
        kwargs={"row_factory": dict_row},
        open=True,
    )
    try:
        async with voice_pool():
            yield
    finally:
        pool.close()
        pool = None


class Principal(BaseModel):
    uid: str
    email: str
    display_name: str
    email_verified: bool
    authenticated_at: int | None = None


def firebase_principal(authorization: str | None = Header(default=None)) -> Principal:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Anmeldung erforderlich")
    token = authorization.removeprefix("Bearer ").strip()
    if not token or len(token) > 8192:
        raise HTTPException(status_code=401, detail="Ungültiges Token")
    try:
        if PILOT_ENABLED:
            claims = admin_auth.verify_id_token(token, check_revoked=True)
        else:
            claims = id_token.verify_firebase_token(token, GoogleRequest(), audience=PROJECT_ID)
    except Exception as exc:
        raise HTTPException(
            status_code=401,
            detail="Ungültiges oder abgelaufenes Token",
        ) from exc
    if not PROJECT_ID or claims.get("iss") != f"https://securetoken.google.com/{PROJECT_ID}":
        raise HTTPException(status_code=401, detail="Ungültiger Token-Aussteller")
    uid = claims.get("sub")
    email = claims.get("email")
    if not isinstance(uid, str) or not uid or len(uid) > 128 or not isinstance(email, str):
        raise HTTPException(status_code=401, detail="Ungültige Kontoangaben")
    require_invitation(email)
    auth_time = claims.get("auth_time")
    authenticated_at = int(auth_time) if isinstance(auth_time, (int, float)) and not isinstance(auth_time, bool) else None
    return Principal(
        uid=uid,
        email=email,
        display_name=str(claims.get("name") or email.split("@")[0])[:120],
        email_verified=claims.get("email_verified") is True,
        authenticated_at=authenticated_at,
    )


def verified_principal(principal: Principal = Depends(firebase_principal)) -> Principal:
    if not principal.email_verified:
        raise HTTPException(
            status_code=403,
            detail="Bitte bestätige zuerst deine E-Mail-Adresse",
        )
    return principal


def current_user(
    principal: Principal = Depends(verified_principal),
    pilot_session: str | None = Cookie(default=None, alias=SESSION_COOKIE),
) -> Principal:
    if not PILOT_ENABLED:
        return principal
    if pilot_session and len(pilot_session) == 43:
        with get_pool().connection() as connection, connection.transaction():
            connection.execute("SELECT set_config('app.user_id', %s, true)", (principal.uid,))
            row = connection.execute(
                """SELECT 1 FROM app.pilot_email_sessions
                   WHERE session_digest=%s AND auth_time=%s AND expires_at > now()""",
                (session_digest(pilot_session), principal.authenticated_at),
            ).fetchone()
        if row:
            return principal
    raise HTTPException(403, "Bestätige deine Anmeldung mit dem Code aus deiner E-Mail.")


def recent_user(principal: Principal = Depends(current_user)) -> Principal:
    """Require a Firebase sign-in no more than five minutes ago."""
    now = int(time.time())
    if principal.authenticated_at is None or principal.authenticated_at > now + 60 or now - principal.authenticated_at > 300:
        raise HTTPException(
            status_code=403,
            detail="Bitte melde dich erneut an, bevor du deine Daten endgültig löschst",
        )
    return principal


def _scoped_connection(principal: Principal) -> Generator[Connection, None, None]:
    with get_pool().connection() as connection, connection.transaction():
        connection.execute("SELECT set_config('app.user_id', %s, true)", (principal.uid,))
        yield connection


def user_connection(
    principal: Principal = Depends(current_user),
) -> Generator[Connection, None, None]:
    yield from _scoped_connection(principal)


def principal_connection(
    principal: Principal = Depends(firebase_principal),
) -> Generator[Connection, None, None]:
    """RLS-scoped connection for pre-verification account bootstrap only."""
    yield from _scoped_connection(principal)


def get_pool() -> ConnectionPool:
    if pool is None:
        raise HTTPException(status_code=503, detail="Datenbank nicht verfügbar")
    return pool

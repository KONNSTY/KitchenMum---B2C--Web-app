import os
from datetime import datetime
from secrets import compare_digest
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Header, HTTPException, Response
from pydantic import BaseModel, ConfigDict, StringConstraints, field_validator
from psycopg import Connection, errors

from kitchenmum.core import get_pool, user_connection

router = APIRouter(prefix="/api/v1", tags=["notifications"])


class Notification(BaseModel):
    event_id: UUID
    title: str
    body: str
    created_at: datetime


class NotificationEvent(BaseModel):
    model_config = ConfigDict(extra="forbid")
    event_id: UUID
    user_id: Annotated[str, StringConstraints(min_length=1, max_length=128)]
    title: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=160)]
    body: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=2000)]

    @field_validator("user_id", "title", "body")
    @classmethod
    def reject_null_character(cls, value: str) -> str:
        if "\x00" in value:
            raise ValueError("Nullzeichen sind nicht erlaubt")
        return value


def authenticate_sender(authorization: str | None = Header(default=None)) -> None:
    secret = os.environ.get("NOTIFICATIONS_WEBHOOK_SECRET", "")
    if len(secret) < 32:
        raise HTTPException(503, "Benachrichtigungs-Webhook ist nicht konfiguriert")
    if not authorization or not compare_digest(authorization.encode(), f"Bearer {secret}".encode()):
        raise HTTPException(401, "Ungültige Webhook-Anmeldung")


@router.get("/notifications", response_model=list[Notification])
def list_notifications(response: Response, connection: Connection = Depends(user_connection)):
    """Return the latest 50 account notifications, newest first."""
    response.headers["Cache-Control"] = "no-store"
    return connection.execute(
        """SELECT event_id, title, body, created_at FROM app.notifications
           ORDER BY created_at DESC, event_id DESC LIMIT 50"""
    ).fetchall()


@router.post("/webhooks/notifications", dependencies=[Depends(authenticate_sender)])
def receive_notification(event: NotificationEvent):
    """Accept one notification from a configured sender. Retries keep the original entry."""
    try:
        with get_pool().connection() as connection, connection.transaction():
            connection.execute("SELECT set_config('app.user_id', %s, true)", (event.user_id,))
            created = connection.execute(
                """INSERT INTO app.notifications (user_id, event_id, title, body)
                   VALUES (%s, %s, %s, %s)
                   ON CONFLICT (user_id, event_id) DO NOTHING
                   RETURNING event_id""",
                (event.user_id, event.event_id, event.title, event.body),
            ).fetchone()
            if not created:
                existing = connection.execute(
                    "SELECT title, body FROM app.notifications WHERE user_id = %s AND event_id = %s",
                    (event.user_id, event.event_id),
                ).fetchone()
                if existing != {"title": event.title, "body": event.body}:
                    raise HTTPException(409, "Ereignis-ID bereits mit anderem Inhalt verwendet")
    except errors.ForeignKeyViolation as exc:
        raise HTTPException(404, "Empfängerkonto wurde nicht gefunden") from exc
    return {"created": created is not None}

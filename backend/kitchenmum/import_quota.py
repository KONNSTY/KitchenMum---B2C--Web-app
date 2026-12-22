"""One reservation per AI import, shared by all attempts in the request."""
from datetime import datetime, timedelta, timezone
from uuid import UUID

from fastapi import HTTPException

from kitchenmum.core import get_pool

WEEKLY_LIMIT = 70
PERIOD = timedelta(days=30)


def period(subscription, now: datetime):
    if subscription and subscription["plan_key"] != "free":
        start = subscription["current_period_start"]
        end = subscription["current_period_end"]
        if subscription["provider"] == "manual":
            start = start or subscription["created_at"]
        if start and start <= now and (end is None or now < end):
            if subscription["status"] == "trialing" and end and now < start + timedelta(days=14):
                return "intro", 30, start, min(end, start + timedelta(days=14))
            if subscription["status"] == "active" and (end or subscription["provider"] == "manual"):
                # Long-lived manual grants also reset after each 30-day window.
                start += ((now - start) // PERIOD) * PERIOD
                return "plus", 150, start, min(end or start + PERIOD, start + PERIOD)
    return "free", 3, None, None


def balance(uid: str, *, reserve: bool = False):
    with get_pool().connection() as db, db.transaction():
        db.execute("SELECT set_config('app.user_id', %s, true)", (uid,))
        # Serialize check + insert for this account only. Never hold a lock during Azure calls.
        if reserve:
            db.execute("SELECT pg_advisory_xact_lock(hashtextextended(%s, 0))", (uid,))
        now = db.execute("SELECT clock_timestamp() AS ts").fetchone()["ts"].astimezone(timezone.utc)
        week_start = now.replace(hour=0, minute=0, second=0, microsecond=0) - timedelta(days=now.weekday())
        week_reset = week_start + timedelta(weeks=1)
        sub = db.execute(
            """SELECT provider, plan_key, status, current_period_start, current_period_end, created_at
               FROM app.subscriptions WHERE user_id = %s""", (uid,)
        ).fetchone()
        plan, limit, start, end = period(sub, now)
        # Orphaned reservations expire well after the 70s generation deadline.
        usage = db.execute(
            """SELECT count(*) FILTER (WHERE period_start IS NOT DISTINCT FROM %s::timestamptz) AS used,
                      count(*) FILTER (WHERE reserved_at >= %s) AS this_week
               FROM app.ai_imports WHERE user_id = %s AND (completed OR reserved_at > %s)
                 AND (reserved_at >= %s OR period_start IS NOT DISTINCT FROM %s::timestamptz)""",
            (start, week_start, uid, now - timedelta(minutes=3), week_start, start),
        ).fetchone()
        remaining = max(0, limit - usage["used"])
        weekly = max(0, WEEKLY_LIMIT - usage["this_week"])
        if not reserve:
            return {
                "plan": plan, "limit": limit, "remaining": remaining,
                "weekly": WEEKLY_LIMIT, "weeklyRemaining": weekly,
                "available": min(remaining, weekly), "periodEnd": end, "weeklyReset": week_reset,
                # Keep the previous client’s refresh timer working during deployment.
                "daily": WEEKLY_LIMIT, "dailyRemaining": weekly, "dailyReset": week_reset,
            }
        if not remaining:
            raise HTTPException(429, "Deine KI-Importe sind aufgebraucht.")
        if not weekly:
            raise HTTPException(429, "Wochenlimit erreicht. Ab Montag um 00:00 UTC kannst du wieder importieren.")
        return db.execute(
            "INSERT INTO app.ai_imports(user_id, period_start, reserved_at) VALUES (%s,%s,%s) RETURNING id",
            (uid, start, now),
        ).fetchone()["id"]


def settle(uid: str, reservation: UUID, success: bool):
    with get_pool().connection() as db, db.transaction():
        db.execute("SELECT set_config('app.user_id', %s, true)", (uid,))
        action = "UPDATE app.ai_imports SET completed=true" if success else "DELETE FROM app.ai_imports"
        row = db.execute(action + " WHERE user_id=%s AND id=%s AND NOT completed RETURNING id",
                         (uid, reservation)).fetchone()
        if success and not row:
            raise HTTPException(409, "Die Anfrage konnte nicht verarbeitet werden.")

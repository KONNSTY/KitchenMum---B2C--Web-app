"""Run from the repo with backend dependencies and pgserver 0.1.4. No live services."""
import asyncio
import os
import re
import secrets
import sys
import tempfile
import time
from pathlib import Path
from unittest.mock import patch
from uuid import uuid4

import httpx
import pgserver
import psycopg
from psycopg.conninfo import make_conninfo

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))


def prepare_database(connection):
    connection.execute("CREATE ROLE kitchenmum_app LOGIN; CREATE ROLE kitchenmum_worker; CREATE ROLE kitchenmum_billing_worker")
    database = ROOT / "database"
    connection.execute((database / "init/01-schema.sql").read_text())
    # The fresh schema includes the historical upgrades through 007.
    for migration in sorted((database / "migrations").glob("*.sql")):
        if int(migration.name.split("_")[0]) >= 8:
            connection.execute(migration.read_text())
    for case in sorted((database / "tests").glob("*.sql")):
        sql = case.read_text().removeprefix(r"\set ON_ERROR_STOP on")
        connection.execute(sql)
        print(case.name, "passed")


async def exercise_api():
    from main import app
    from kitchenmum import core, pilot_auth

    user = core.Principal(uid="local-user", email="qa@example.com", display_name="QA",
                          email_verified=True, authenticated_at=int(time.time()))
    app.dependency_overrides[core.firebase_principal] = lambda: user
    transport = httpx.ASGITransport(app=app)
    async with core.lifespan(app), httpx.AsyncClient(
        transport=transport, base_url="https://qa.invalid/api/v1/"
    ) as client:
        with patch.object(pilot_auth, "send_mail") as mail:
            assert (await client.get("pilot/session")).status_code == 403
            challenge = await client.post("pilot/code")
            assert challenge.status_code == 201
            assert (await client.post("pilot/code")).status_code == 429
            code = re.search(r"\b[0-9]{6}\b", mail.call_args.args[2]).group()
            result = await client.post("pilot/verify", json={
                "challenge_id": challenge.json()["challenge_id"], "code": code,
            })
            assert result.is_success
            cookie = result.headers["set-cookie"].lower()
            assert all(token in cookie for token in ["secure", "httponly", "samesite=strict"])
            assert (await client.get("pilot/session")).is_success

        consent = {"terms_version": "2026-12-22", "source": "email_signup"}
        assert (await client.post("consents/terms", json=consent)).status_code == 201
        assert (await client.put("profile", json={"display_name": "Test"})).is_success
        assert (await client.get("notifications")).json() == []
        event = {"event_id": str(uuid4()), "user_id": user.uid, "title": "Test", "body": "Systemmeldung"}
        assert (await client.post("webhooks/notifications", json=event)).status_code == 401
        headers = {"Authorization": f"Bearer {os.environ['NOTIFICATIONS_WEBHOOK_SECRET']}"}
        assert (await client.post("webhooks/notifications", json=event, headers=headers)).json() == {"created": True}
        assert (await client.post("webhooks/notifications", json=event, headers=headers)).json() == {"created": False}
        assert (await client.post("webhooks/notifications", json={**event, "title": "Andere Meldung"}, headers=headers)).status_code == 409
        assert (await client.post("webhooks/notifications", json={**event, "user_id": "unknown"}, headers=headers)).status_code == 404
        feed = await client.get("notifications")
        assert feed.headers["cache-control"] == "no-store"
        assert [item["event_id"] for item in feed.json()] == [event["event_id"]]
        with core.get_pool().connection() as connection, connection.transaction():
            connection.execute("SELECT set_config('app.user_id', %s, true)", (user.uid,))
            connection.execute(
                "UPDATE app.subscriptions SET plan_key='plus_monthly', status='active' WHERE user_id=%s",
                (user.uid,),
            )
            for _ in range(2):
                connection.execute(
                    "UPDATE app.subscriptions SET cancel_at_period_end=true WHERE user_id=%s", (user.uid,),
                )
            connection.execute("UPDATE app.subscriptions SET status='past_due' WHERE user_id=%s", (user.uid,))
            connection.execute("UPDATE app.subscriptions SET status='cancelled' WHERE user_id=%s", (user.uid,))
        feed = await client.get("notifications")
        assert sorted(item["title"] for item in feed.json()) == sorted([
            "Test", "KitchenMum Plus ist aktiv", "Kündigung bestätigt",
            "Zahlung ausstehend", "KitchenMum Plus ist beendet",
        ])
        with core.get_pool().connection() as connection, connection.transaction():
            connection.execute("SELECT set_config('app.user_id', 'another-user', true)")
            assert connection.execute("SELECT * FROM app.notifications").fetchall() == []
        recipe = {"title": "Suppe", "ingredients": ["Salz"], "steps": ["Kochen"]}
        result = await client.post("recipes", json=recipe)
        assert result.status_code == 201
        path = "recipes/" + result.json()["id"]
        assert (await client.get("recipes")).json()[0]["title"] == recipe["title"]
        assert (await client.patch(path + "/favorite")).is_success
        assert (await client.delete(path)).is_success
        assert (await client.get("recipes")).json() == []
        assert (await client.delete("pilot/session")).status_code == 204
        assert (await client.get("pilot/session")).status_code == 403
        assert (await client.get("notifications")).status_code == 403
        print("Pilot, consent, profile, notifications, recipes and logout passed")


if __name__ == "__main__":
    server = pgserver.get_server(Path(tempfile.mkdtemp()), cleanup_mode="delete")
    with psycopg.connect(server.get_uri(), autocommit=True) as conn:
        prepare_database(conn)
    os.environ.update(
        DATABASE_URL=make_conninfo(server.get_uri(), user="kitchenmum_app"),
        FIREBASE_PROJECT_ID="demo-kitchenmum", RATE_LIMIT_HASH_KEY=secrets.token_hex(),
        NOTIFICATIONS_WEBHOOK_SECRET=secrets.token_hex(),
        KITCHENMUM_CLOSED_PILOT="true", KITCHENMUM_PILOT_EMAILS="qa@example.com",
    )
    asyncio.run(exercise_api())

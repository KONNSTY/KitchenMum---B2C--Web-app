"""Run with pgserver locally, or against the disposable GitHub Actions PostgreSQL service."""
import asyncio
import os
import re
import secrets
import sys
import tempfile
import time
from pathlib import Path
from unittest.mock import patch

import httpx
import psycopg
from psycopg import sql
from psycopg.conninfo import conninfo_to_dict, make_conninfo

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))


def prepare_database(connection, password=None):
    if connection.execute("SELECT to_regnamespace('app')").fetchone()[0] is not None:
        raise RuntimeError("Release test requires a fresh disposable database")
    connection.execute("CREATE ROLE kitchenmum_app LOGIN; CREATE ROLE kitchenmum_worker; CREATE ROLE kitchenmum_billing_worker")
    if password is not None:
        connection.execute(sql.SQL("ALTER ROLE kitchenmum_app PASSWORD {}").format(sql.Literal(password)))
    database = ROOT / "database"
    connection.execute((database / "init/01-schema.sql").read_text())
    # The fresh schema includes the historical upgrades through 007.
    for migration in sorted((database / "migrations").glob("*.sql")):
        if int(migration.name.split("_")[0]) >= 8:
            connection.execute(migration.read_text())
    for case in sorted((database / "tests").glob("*.sql")):
        statement = case.read_text().removeprefix(r"\set ON_ERROR_STOP on")
        connection.execute(statement)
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
        recipe = {"title": "Suppe", "ingredients": ["Salz"], "steps": ["Kochen"]}
        result = await client.post("recipes", json=recipe)
        assert result.status_code == 201
        path = "recipes/" + result.json()["id"]
        assert (await client.get("recipes")).json()[0]["title"] == recipe["title"]
        # A second account must neither see nor mutate the first account's recipe.
        # Test the actual app role and RLS under the first user's transaction too.
        with core.get_pool().connection() as db, db.transaction():
            db.execute("SELECT set_config('app.user_id', 'other-test-user', true)")
            assert not db.execute("SELECT id FROM app.recipes WHERE id=%s", (result.json()["id"],)).fetchone()
            assert db.execute("DELETE FROM app.recipes WHERE id=%s", (result.json()["id"],)).rowcount == 0
        assert (await client.patch(path + "/favorite")).is_success
        assert (await client.delete(path)).is_success
        assert (await client.get("recipes")).json() == []
        assert (await client.delete("pilot/session")).status_code == 204
        assert (await client.get("pilot/session")).status_code == 403
        print("Pilot, consent, profile, recipes and logout passed")


def run_release_checks(admin_dsn, password=None):
    with psycopg.connect(admin_dsn, autocommit=True) as conn:
        prepare_database(conn, password=password)
    app_options = {"user": "kitchenmum_app"}
    if password is not None:
        app_options["password"] = password
    os.environ.update(
        DATABASE_URL=make_conninfo(admin_dsn, **app_options),
        FIREBASE_PROJECT_ID="demo-kitchenmum", RATE_LIMIT_HASH_KEY=secrets.token_hex(),
        KITCHENMUM_CLOSED_PILOT="true", KITCHENMUM_PILOT_EMAILS="qa@example.com",
    )
    asyncio.run(exercise_api())

if __name__ == "__main__":
    ci_dsn = os.getenv("KITCHENMUM_RELEASE_TEST_DB")
    if ci_dsn:
        # Never allow this schema-creating test against a real deployment.
        options = conninfo_to_dict(ci_dsn)
        if (os.getenv("GITHUB_ACTIONS") != "true" or options.get("host") != "127.0.0.1"
                or options.get("dbname") != "kitchenmum_test"
                or options.get("user") != "postgres"):
            raise RuntimeError("Release database must be the disposable GitHub Actions test service")
        run_release_checks(ci_dsn, password=secrets.token_urlsafe(24))
    else:
        import pgserver
        server = pgserver.get_server(Path(tempfile.mkdtemp()), cleanup_mode="delete")
        run_release_checks(server.get_uri())

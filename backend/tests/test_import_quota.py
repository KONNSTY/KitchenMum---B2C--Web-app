"""Integration tests. Use a disposable PostgreSQL cluster with KITCHENMUM_TEST_DB."""
import asyncio
from concurrent.futures import ThreadPoolExecutor
import os
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock
from uuid import uuid4

import httpx
import psycopg
import pytest
from fastapi import HTTPException
from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool

from kitchenmum import ai, import_quota as quota


@pytest.fixture(scope="module")
def database():
    dsn = os.getenv("KITCHENMUM_TEST_DB")
    if not dsn:
        pytest.skip("Requires a disposable PostgreSQL cluster")
    with psycopg.connect(dsn, autocommit=True) as db:
        assert not db.execute("SELECT to_regnamespace('app')").fetchone()[0]
        db.execute("""CREATE ROLE kitchenmum_app LOGIN;
            CREATE SCHEMA app;
            CREATE TABLE app.profiles(user_id text PRIMARY KEY);
            CREATE TABLE app.subscriptions(user_id text PRIMARY KEY, provider text DEFAULT 'stripe',
                plan_key text DEFAULT 'plus_monthly', status text, current_period_start timestamptz,
                current_period_end timestamptz, created_at timestamptz DEFAULT now());
            GRANT USAGE ON SCHEMA app TO kitchenmum_app;
            GRANT SELECT ON app.subscriptions TO kitchenmum_app""")
        try:
            db.execute((Path(__file__).parents[2] / "database/migrations/016_ai_imports.sql").read_text())
            with ConnectionPool(dsn, kwargs={"user": "kitchenmum_app", "row_factory": dict_row}) as pool:
                yield db, pool
        finally:
            db.execute("ROLLBACK")
            db.execute("DROP SCHEMA app CASCADE; DROP ROLE kitchenmum_app")


@pytest.fixture
def account(database, monkeypatch):
    db, pool = database
    monkeypatch.setattr(quota, "get_pool", lambda: pool)
    uid = uuid4().hex
    db.execute("INSERT INTO app.profiles VALUES (%s)", (uid,))
    return db, uid


def attempt(uid):
    try:
        reservation = quota.balance(uid, reserve=True)
    except HTTPException as exc:
        assert exc.status_code == 429
        return 0
    quota.settle(uid, reservation, True)
    return 1


def test_free_and_isolation(account):
    db, uid = account
    db.execute("INSERT INTO app.profiles VALUES ('other')")
    with ThreadPoolExecutor(12) as executor:
        assert sum(executor.map(attempt, [uid]*16)) == 3
    assert quota.balance("other")["available"] == 3
    with quota.get_pool().connection() as con:
        con.execute("SELECT set_config('app.user_id','other',true)")
        assert not con.execute("SELECT * FROM app.ai_imports").fetchall()
    db.execute("UPDATE app.ai_imports SET reserved_at=now()-interval '1 day' WHERE user_id=%s", (uid,))
    assert quota.balance(uid)["dailyRemaining"] == 10
    assert not attempt(uid)


@pytest.mark.parametrize("status,days,limit", [("trialing",14,30), ("active",30,150)])
def test_paid_and_renewal(account, status, days, limit):
    db, uid = account
    assert attempt(uid)
    db.execute("""INSERT INTO app.subscriptions(user_id,status,current_period_start,current_period_end)
                VALUES (%s,%s,now()-interval '2 days',now()+(%s-2)*interval '1 day')""", (uid,status,days))
    assert quota.balance(uid)["remaining"] == limit
    with ThreadPoolExecutor(12) as executor:
        assert sum(executor.map(attempt, [uid]*16)) == 9
    db.execute("UPDATE app.ai_imports SET reserved_at=now()-interval '1 day' WHERE user_id=%s", (uid,))
    db.execute("""INSERT INTO app.ai_imports(user_id,period_start,reserved_at,completed)
        SELECT user_id,current_period_start,now()-interval '1 day',true FROM app.subscriptions,
        generate_series(1,%s) WHERE user_id=%s""", (limit-10,uid))
    assert attempt(uid) and not attempt(uid)
    db.execute("""UPDATE app.subscriptions SET status='active',current_period_start=now(),
               current_period_end=now()+interval '30 days' WHERE user_id=%s""", (uid,))
    assert quota.balance(uid)["remaining"] == 150
    assert quota.balance(uid)["available"] == 9
    db.execute("UPDATE app.subscriptions SET current_period_end=now() WHERE user_id=%s", (uid,))
    assert quota.balance(uid)["remaining"] == 2


def test_retries(account, monkeypatch):
    db, uid = account
    monkeypatch.setattr(ai, "enforce_rate_limit", lambda *args: None)
    generate = AsyncMock(side_effect=[httpx.ReadTimeout("timeout"), "ok", TimeoutError(), TimeoutError()])
    def run():
        return asyncio.run(ai.metered_import(SimpleNamespace(uid=uid), lambda: ai.with_retry(generate,"ja")))
    assert run() == "ok"
    assert quota.balance(uid)["remaining"] == 2
    with pytest.raises(TimeoutError):
        run()
    assert generate.await_count == 4
    assert quota.balance(uid)["remaining"] == 2
    quota.balance(uid, reserve=True)
    assert quota.balance(uid)["remaining"] == 1
    db.execute("UPDATE app.ai_imports SET reserved_at=now()-interval '4 min' WHERE user_id=%s", (uid,))
    assert quota.balance(uid)["remaining"] == 2

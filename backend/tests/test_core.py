import time

import pytest
from fastapi import HTTPException

from kitchenmum.core import Principal, recent_user


def principal(authenticated_at: int | None) -> Principal:
    return Principal(
        uid="user-1",
        email="user@example.com",
        display_name="User",
        email_verified=True,
        authenticated_at=authenticated_at,
    )


def test_recent_user_accepts_fresh_authentication():
    user = principal(int(time.time()) - 30)

    assert recent_user(user) is user


@pytest.mark.parametrize("authenticated_at", [None, 0])
def test_recent_user_rejects_missing_or_stale_authentication(authenticated_at: int | None):
    with pytest.raises(HTTPException) as error:
        recent_user(principal(authenticated_at))

    assert error.value.status_code == 403


def test_recent_user_rejects_implausible_future_authentication():
    with pytest.raises(HTTPException) as error:
        recent_user(principal(int(time.time()) + 120))

    assert error.value.status_code == 403


@pytest.mark.parametrize("issuer", [None, "https://securetoken.google.com/other", "https://securetoken.google.com/test"])
def test_firebase_issuer_must_match_project(monkeypatch, issuer):
    from kitchenmum import core

    monkeypatch.setattr(core, "PILOT_ENABLED", False)
    monkeypatch.setattr(core, "PROJECT_ID", "test")
    claims = {"iss": issuer, "sub": "user-1", "email": "user@example.com"}
    monkeypatch.setattr(core.id_token, "verify_firebase_token", lambda *a, **kw: claims)
    if issuer == "https://securetoken.google.com/test":
        assert core.firebase_principal("Bearer sample").uid == "user-1"
    else:
        with pytest.raises(HTTPException) as error:
            core.firebase_principal("Bearer sample")
        assert error.value.status_code == 401

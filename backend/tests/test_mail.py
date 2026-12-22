import pytest
from fastapi import HTTPException

import kitchenmum.mail as mail


def test_rate_bucket_hash_is_stable_and_does_not_contain_identifier(monkeypatch):
    monkeypatch.setattr(mail, "RATE_LIMIT_HASH_KEY", "a" * 32)

    first = mail.rate_bucket_hash("reset-email:person@example.com")
    second = mail.rate_bucket_hash("reset-email:person@example.com")

    assert first == second
    assert len(first) == 64
    assert "person" not in first


def test_rate_bucket_hash_requires_server_secret(monkeypatch):
    monkeypatch.setattr(mail, "RATE_LIMIT_HASH_KEY", "")

    with pytest.raises(HTTPException) as error:
        mail.rate_bucket_hash("reset-global")

    assert error.value.status_code == 503

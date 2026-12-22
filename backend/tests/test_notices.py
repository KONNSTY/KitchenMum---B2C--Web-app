from unittest.mock import MagicMock

import pytest
from fastapi import HTTPException
from pydantic import ValidationError

from kitchenmum import notices
from kitchenmum.mail_templates import render_mail

FIELDS = {"name": "Ada", "contract": "Plus 123", "email": "ada@example.com"}


@pytest.mark.parametrize("kind,extra,phrase", [
    ("withdrawal", {}, "widerrufe"),
    ("ordinary", {}, "nächstmöglichen Zeitpunkt"),
    ("extraordinary", {"end": "2027-01-15", "reason": "Umzug"}, "15.01.2027"),
])
def test_receipt_matches_stored_and_emailed_text(monkeypatch, kind, extra, phrase):
    monkeypatch.setattr(notices, "PILOT_ENABLED", False)
    monkeypatch.setattr(notices, "enforce_rate_limit", MagicMock())
    pool = MagicMock()
    monkeypatch.setattr(notices, "get_pool", lambda: pool)
    body = notices.ContractNotice(kind=kind, **FIELDS, **extra)
    reply = notices.submit_notice(body)
    _, text = render_mail("contract_receipt", "", reply, "")
    args = pool.connection.return_value.__enter__.return_value.execute.call_args.args[1]
    assert text == args[-1] == reply["receipt"]
    assert all(item in text for item in [phrase, "Plus 123", "UTC", str(args[0]), extra.get("reason", "")])


@pytest.mark.parametrize("fields", [
    {"kind": "extraordinary"}, {"kind": "withdrawal", "end": "2027-01-01"},
    {"kind": "ordinary", "reason": "unexpected"}, {"kind": "unknown"},
    {"kind": "withdrawal", "contract": "  "}, {"kind": "ordinary", "name": "A\nB"},
])
def test_invalid_notice_rejected(fields):
    with pytest.raises(ValidationError):
        notices.ContractNotice(**(FIELDS | fields))


def test_pilot_accepts_no_declarations(monkeypatch):
    monkeypatch.setattr(notices, "PILOT_ENABLED", True)
    with pytest.raises(HTTPException) as exc:
        notices.submit_notice(notices.ContractNotice(kind="ordinary", **FIELDS))
    assert exc.value.status_code == 503

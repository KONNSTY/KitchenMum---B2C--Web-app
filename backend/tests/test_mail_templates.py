import pytest

from kitchenmum.mail_templates import render_mail


def test_cancellation_mail_contains_period_end_and_account_link():
    subject, body = render_mail(
        "cancellation_scheduled",
        "Ada",
        {"period_end": "2027-01-15T10:00:00+00:00"},
        "https://example.test/app/account",
    )
    assert "Kündigung" in subject
    assert "15.01.2027" in body
    assert "https://example.test/app/account" in body


def test_followup_explains_opt_out():
    _, body = render_mail(
        "recipe_followup",
        "Ada",
        {},
        "https://example.test/app/account",
    )
    assert "jederzeit" in body
    assert "abwählen" in body


def test_unknown_template_is_rejected():
    with pytest.raises(ValueError):
        render_mail("unknown", "Ada", {}, "https://example.test/app/account")

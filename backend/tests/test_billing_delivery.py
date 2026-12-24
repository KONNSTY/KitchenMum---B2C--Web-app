import hashlib
import hmac
import json
import time
from types import SimpleNamespace
from unittest.mock import MagicMock

import httpx
import pytest
import stripe
from fastapi import FastAPI, HTTPException
from fastapi.testclient import TestClient

from kitchenmum import billing, mail, mail_worker, subscription_sync


def subscription():
    return dict(id="sub_test", customer="cus_test", status="active", cancel_at_period_end=False,
                latest_invoice=dict(status="paid", amount_paid=499, created=1700000000),
                items={"data": [dict(price={"id": "price_test"}, current_period_start=1700000000,
                                     current_period_end=1702592000)]})


def test_paid_period_and_pending_renewal(monkeypatch):
    monkeypatch.setattr(billing, "PLAN_BY_PRICE_ID", {"price_test": "plus_monthly"})
    sub = subscription()
    state = billing.subscription_state(sub)
    assert state["status"] == "active"
    assert (state["period_end"] - state["period_start"]).days == 30
    sub["latest_invoice"]["status"] = "open"
    assert billing.subscription_state(sub)["status"] == "past_due"


def test_only_exact_30_day_price():
    price = dict(active=True, currency="eur", unit_amount=799, tax_behavior="inclusive",
                 recurring=dict(interval="day", interval_count=30, usage_type="licensed"))
    billing.validate_price(price, "monthly")
    price["recurring"].update(interval="month", interval_count=1)
    with pytest.raises(HTTPException):
        billing.validate_price(price, "monthly")


def test_signed_invoice_webhook(monkeypatch):
    app = FastAPI()
    app.include_router(billing.router)
    client = TestClient(app)
    api = MagicMock()
    api.v1.subscriptions.retrieve.return_value = stripe.Subscription.construct_from(subscription(), None)
    applied = MagicMock()
    monkeypatch.setattr(billing, "stripe_client", lambda: api)
    monkeypatch.setattr(billing, "apply_subscription_event", applied)
    monkeypatch.setattr(billing, "STRIPE_SECRET_KEY", "rk_test_demo")
    monkeypatch.setattr(billing, "STRIPE_WEBHOOK_SECRET", "demo")
    now = int(time.time())
    invoice = {"id": "in_demo", "object": "invoice", "parent": {"subscription_details": {"subscription": "sub_test"}}}
    body = json.dumps(dict(id="evt_demo", object="event", livemode=False, created=now,
                           type="invoice.paid", data={"object": invoice}))
    signature = hmac.new(b"demo", f"{now}.{body}".encode(), hashlib.sha256).hexdigest()
    headers = {"Stripe-Signature": f"t={now},v1={signature}"}
    path = "/api/v1/webhooks/stripe"
    assert client.post(path, content=body+" ", headers=headers).status_code == 400
    applied.assert_not_called()
    assert client.post(path, content=body, headers=headers).status_code == 200
    assert applied.call_args.args[3]["customer"] == "cus_test"
    assert applied.call_args.args[-1]["id"] == "in_demo"


def test_cancel_only_mapped_subscription(monkeypatch):
    api, conn = MagicMock(), MagicMock()
    monkeypatch.setattr(billing, "stripe_client", lambda: api)
    service = api.v1.subscriptions
    row = dict(external_customer_id="other", external_subscription_id="sub_test")
    conn.execute.return_value.fetchone.return_value = row
    remote = subscription()
    service.retrieve.return_value.to_dict.return_value = remote
    user = SimpleNamespace(uid="owner")
    with pytest.raises(HTTPException):
        billing.cancel_subscription(user, conn)
    service.update.assert_not_called()
    row["external_customer_id"] = "cus_test"
    service.update.return_value.to_dict.return_value = {**remote, "cancel_at_period_end": True}
    assert billing.cancel_subscription(user, conn)["cancelAtPeriodEnd"]
    service.update.assert_called_once_with("sub_test", {"cancel_at_period_end": True})
    remote["cancel_at_period_end"] = True
    billing.cancel_subscription(user, conn)
    assert service.update.call_count == 1


def test_mail_pdf(monkeypatch):
    with pytest.raises(ValueError):
        mail_worker.download_invoice("https://invoice.stripe.com.example.org/fake")
    pdf = b"%PDF-1.7\n%%EOF"
    stream = MagicMock()
    stream.return_value.__enter__.return_value = httpx.Response(200, content=pdf, request=httpx.Request("GET","https://invoice.stripe.com"))
    monkeypatch.setattr(httpx, "stream", stream)
    smtp = MagicMock()
    monkeypatch.setattr(mail, "validate_mail_configuration", lambda: None)
    monkeypatch.setattr(mail, "SMTP_SECURITY", "ssl")
    monkeypatch.setattr(mail.smtplib, "SMTP_SSL", smtp)
    mail.send_mail("a@example.org", "Rechnung", "Anhang", mail_worker.download_invoice("https://invoice.stripe.com/a"))
    message = smtp.return_value.__enter__.return_value.send_message.call_args.args[0]
    assert next(message.iter_attachments()).get_payload(decode=True) == pdf


def test_mirror_retries_failed_write():
    conn, db = MagicMock(), MagicMock()
    conn.execute.return_value.fetchone.return_value = {"user_id": "uid", "snapshot": {"status": "active"}}
    update = db.collection.return_value.document.return_value.update
    update.side_effect = TimeoutError()
    subscription_sync.sync_one(conn, db)
    assert "available_at=now()" in conn.execute.call_args.args[0]
    update.side_effect = None
    subscription_sync.sync_one(conn, db)
    db.collection.assert_called_with("accounts")
    db.collection.return_value.document.assert_called_with("uid")
    assert update.call_args.args[0] == {"subscription": {"status": "active"}}
    assert "DELETE" in conn.execute.call_args.args[0]


def test_sandbox_checkout_and_live_guard(monkeypatch):
    api = MagicMock()
    monkeypatch.setattr(billing, "BILLING_CHECKOUT_ENABLED", True)
    monkeypatch.setattr(billing, "BILLING_CHECKOUT_ALLOWED_UIDS", {"owner"})
    monkeypatch.setattr(billing, "STRIPE_WEBHOOK_SECRET", "test")
    monkeypatch.setattr(billing, "STRIPE_PORTAL_CONFIGURATION_ID", "test")
    monkeypatch.setattr(billing, "STRIPE_SECRET_KEY", "sk_live_dummy")
    monkeypatch.setattr(billing, "PRICE_IDS", {"monthly": "price_test"})
    monkeypatch.setattr(billing, "PUBLIC_APP_URL", "https://example.org")
    monkeypatch.setenv("BILLING_INVOICING_READY", "true")
    monkeypatch.delenv("BILLING_LIVE_ENABLED", raising=False)
    monkeypatch.setattr(billing, "stripe_client", lambda: api)
    monkeypatch.setattr(billing, "store_checkout_session", MagicMock())
    monkeypatch.setattr(billing, "billing_state", lambda _: dict(
        status="free", external_customer_id="cus_test", checkout_session_id=None, checkout_attempt_id="demo"))
    monkeypatch.setattr(billing, "INTRO_PRICE_ID", "price_intro")
    request = billing.CheckoutRequest(plan="monthly", offer=billing.INTRO_OFFER)
    user = SimpleNamespace(uid="owner")
    with pytest.raises(HTTPException, match="Live-Zahlungen"):
        billing.create_checkout(request, user)
    api.v1.prices.retrieve.assert_not_called()
    monkeypatch.setattr(billing, "STRIPE_SECRET_KEY", "rk_test_dummy")
    monkeypatch.setenv("STRIPE_PUBLISHABLE_KEY", "pk_live_wrong_mode")
    with pytest.raises(HTTPException, match="nicht vollständig konfiguriert"):
        billing.create_checkout(request, user)
    api.v1.prices.retrieve.assert_not_called()
    monkeypatch.setenv("STRIPE_PUBLISHABLE_KEY", "pk_test_dummy")
    api.v1.checkout.sessions.create.return_value.client_secret = "cs_test_new_secret"
    recurring_price = dict(
        active=True, currency="eur", unit_amount=799, tax_behavior="inclusive",
        recurring=dict(interval="day", interval_count=30, usage_type="licensed"))
    intro_price = dict(active=True, type="one_time", currency="eur", unit_amount=149, tax_behavior="inclusive")
    api.v1.prices.retrieve.return_value.to_dict.side_effect = [recurring_price, intro_price]
    assert billing.create_checkout(request, user) == {
        "clientSecret": "cs_test_new_secret", "publishableKey": "pk_test_dummy",
    }
    params = api.v1.checkout.sessions.create.call_args.args[0]
    assert params["mode"] == "subscription"
    assert params["allowed_payment_method_types"] == ["card"]
    assert params["adaptive_pricing"] == {"enabled": False}
    assert "payment_method_types" not in params
    assert params["subscription_data"]["trial_period_days"] == 14
    assert params["line_items"] == [
        {"price": "price_test", "quantity": 1}, {"price": "price_intro", "quantity": 1},
    ]
    assert params["ui_mode"] == "elements"
    assert params["return_url"] == "https://example.org/app/plan?checkout=success"
    assert "success_url" not in params
    assert params["billing_address_collection"] == "required"
    assert "Paul Konstantin Regler" in params["subscription_data"]["invoice_settings"]["footer"]

    # Stripe SDK objects expose metadata through to_dict(), not dict.get().
    monkeypatch.setattr(billing, "billing_state", lambda _: dict(
        status="free", external_customer_id="cus_test", checkout_session_id="cs_test_reuse",
        checkout_plan="monthly", checkout_attempt_id="demo"))
    api.v1.prices.retrieve.return_value.to_dict.side_effect = [recurring_price, intro_price]
    pending = stripe.checkout.Session.construct_from({
        "id": "cs_test_reuse", "status": "open", "ui_mode": "elements", "client_secret": "cs_test_reuse_secret",
        "metadata": {"kitchenmum_offer": billing.INTRO_OFFER},
    }, None)
    api.v1.checkout.sessions.retrieve.return_value = pending
    assert billing.create_checkout(request, user) == {
        "clientSecret": "cs_test_reuse_secret", "publishableKey": "pk_test_dummy",
    }
    api.v1.checkout.sessions.expire.assert_not_called()
    api.v1.checkout.sessions.create.assert_called_once()


def test_invoice_redirect_is_limited_to_one_stripe_download(monkeypatch):
    invoice = "https://pay.stripe.com/invoice"
    storage = "https://stripe-upload-api.s3.us-west-1.amazonaws.com/test"
    pdf = b"%PDF-1.7\n%%EOF"

    def stream(status, location=None):
        response = httpx.Response(
            status, request=httpx.Request("GET", invoice),
            headers={"location": location} if location else {}, content=pdf,
        )
        context = MagicMock()
        context.__enter__.return_value = response
        return context

    for target in [storage + ".pdf", "http://" + storage[8:], storage.replace("/test", ".example.org/test")]:
        fetch = MagicMock(side_effect=[stream(302, target), stream(200)])
        monkeypatch.setattr(httpx, "stream", fetch)
        if target == storage + ".pdf":
            assert mail_worker.download_invoice(invoice) == pdf
            assert fetch.call_count == 2
        else:
            with pytest.raises(ValueError):
                mail_worker.download_invoice(invoice)
            assert fetch.call_count == 1

    fetch = MagicMock(side_effect=[stream(302, storage), stream(302, storage)])
    monkeypatch.setattr(httpx, "stream", fetch)
    with pytest.raises(httpx.HTTPStatusError):
        mail_worker.download_invoice(invoice)
    assert fetch.call_count == 2

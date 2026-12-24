from datetime import datetime, timezone
from types import SimpleNamespace

import pytest
from fastapi import HTTPException

from kitchenmum import billing
from kitchenmum.billing import (
    get_nested,
    local_subscription_status,
    notification_event_type,
    subscription_period,
    subscription_price_id,
    subscription_state,
    to_timestamp,
)
from kitchenmum.billing_reconcile import (
    choose_authoritative_subscription,
    notification_type,
    reconciliation_event_id,
    subscription_has_known_paid_price,
)


def test_status_mapping_denies_access_for_unpaid_states():
    assert local_subscription_status("active") == "active"
    assert local_subscription_status("trialing") == "trialing"
    assert local_subscription_status("past_due") == "past_due"
    assert local_subscription_status("unpaid") == "past_due"
    assert local_subscription_status("incomplete_expired") == "expired"
    assert local_subscription_status("canceled") == "cancelled"
    assert local_subscription_status("unknown") == "expired"


def test_checkout_rejects_accounts_outside_the_pilot(monkeypatch):
    monkeypatch.setattr(billing, "BILLING_CHECKOUT_ENABLED", True)
    monkeypatch.setattr(billing, "BILLING_CHECKOUT_ALLOWED_UIDS", {"pilot"})

    with pytest.raises(HTTPException) as error:
        billing.create_checkout(billing.CheckoutRequest(plan="monthly"), SimpleNamespace(uid="other"))

    assert error.value.status_code == 403


def test_checkout_requires_webhook_and_project_portal_configuration(monkeypatch):
    monkeypatch.setattr(billing, "BILLING_CHECKOUT_ENABLED", True)
    monkeypatch.setattr(billing, "BILLING_CHECKOUT_ALLOWED_UIDS", {"pilot"})
    monkeypatch.setattr(billing, "STRIPE_WEBHOOK_SECRET", "placeholder")
    monkeypatch.setattr(billing, "STRIPE_PORTAL_CONFIGURATION_ID", "")

    with pytest.raises(HTTPException) as error:
        billing.create_checkout(billing.CheckoutRequest(plan="monthly"), SimpleNamespace(uid="pilot"))

    assert error.value.status_code == 503


def test_subscription_period_supports_item_level_periods():
    subscription = {
        "items": {
            "data": [
                {
                    "current_period_start": 1_700_000_000,
                    "current_period_end": 1_702_592_000,
                }
            ]
        }
    }
    start, end = subscription_period(subscription)
    assert start == datetime.fromtimestamp(1_700_000_000, tz=timezone.utc)
    assert end == datetime.fromtimestamp(1_702_592_000, tz=timezone.utc)


def test_price_id_is_read_from_first_subscription_item():
    subscription = {"items": {"data": [{"price": {"id": "price_test"}}]}}
    assert subscription_price_id(subscription) == "price_test"


def test_nested_and_timestamp_helpers_are_defensive():
    assert get_nested({"a": {"b": 1}}, "a", "b") == 1
    assert get_nested({"a": None}, "a", "b") is None
    assert to_timestamp("1700000000") is None


def test_initial_invoice_does_not_duplicate_subscription_started_mail():
    event = {
        "type": "invoice.paid",
        "data": {"object": {"billing_reason": "subscription_create"}},
    }
    assert notification_event_type(event) == "invoice.initial_paid"


def test_cancellation_mail_requires_cancel_flag_transition():
    routine_update = {
        "type": "customer.subscription.updated",
        "data": {"object": {}, "previous_attributes": {"metadata": {}}},
    }
    cancellation = {
        "type": "customer.subscription.updated",
        "data": {"object": {}, "previous_attributes": {"cancel_at_period_end": False}},
    }
    assert notification_event_type(routine_update).endswith("no_mail")
    assert notification_event_type(cancellation) == "customer.subscription.updated"


def test_subscription_state_defaults_unknown_active_price_to_expired():
    state = subscription_state(
        {
            "status": "active",
            "cancel_at_period_end": False,
            "items": {"data": [{"price": {"id": "price_unknown", "product": "prod_1"}}]},
        }
    )

    assert state["plan"] == "free"
    assert state["status"] == "expired"
    assert state["product_id"] == "prod_1"


def test_reconciliation_prefers_active_subscription_over_old_preferred_one():
    old_cancelled = {"id": "sub_old", "status": "canceled", "created": 10}
    active = {"id": "sub_active", "status": "active", "created": 20}

    assert choose_authoritative_subscription([old_cancelled, active], "sub_old") is active


def test_reconciliation_event_id_is_stable_for_same_snapshot():
    subscription = {
        "id": "sub_1",
        "status": "canceled",
        "cancel_at_period_end": False,
        "items": {"data": []},
    }

    assert reconciliation_event_id(subscription) == reconciliation_event_id(subscription)


def test_reconciliation_sends_cancellation_only_on_transition():
    target = {
        "local_status": "active",
        "local_cancel_at_period_end": False,
        "local_period_end": None,
    }
    remote = {
        "status": "cancelled",
        "cancel_at_period_end": False,
        "period_end": None,
    }

    assert notification_type(target, remote) == "customer.subscription.deleted"


def test_reconciliation_rejects_active_unknown_price_but_allows_cancellation():
    active_unknown = {
        "status": "active",
        "items": {"data": [{"price": {"id": "price_unknown"}}]},
    }
    cancelled = {"status": "canceled", "items": {"data": []}}

    assert subscription_has_known_paid_price(active_unknown) is False
    assert subscription_has_known_paid_price(cancelled) is True


@pytest.mark.parametrize("offer", ["paid_intro_14d", "paid_intro_14d_699", billing.INTRO_OFFER])
def test_paid_intro_is_eligible_only_after_initial_invoice_is_paid(monkeypatch, offer):
    from kitchenmum import billing

    monkeypatch.setattr(billing, "PLAN_BY_PRICE_ID", {"price_plus": "plus_monthly"})
    subscription = {
        "status": "trialing",
        "metadata": {"kitchenmum_offer": offer},
        "trial_start": 1_800_000_000,
        "trial_end": 1_801_209_600,
        "items": {"data": [{"price": {"id": "price_plus"}}]},
        "latest_invoice": {"status": "open", "currency": "eur", "amount_paid": 0},
    }
    assert billing.subscription_state(subscription)["status"] == "past_due"
    subscription["latest_invoice"].update(status="paid", amount_paid=149)
    state = billing.subscription_state(subscription)
    assert state["status"] == "trialing"
    assert state["period_end"].timestamp() == subscription["trial_end"]
    subscription["metadata"] = {}
    assert billing.subscription_state(subscription)["status"] == "past_due"


def test_completed_cancellation_is_no_longer_scheduled():
    state = subscription_state({"status": "canceled", "cancel_at_period_end": True})
    assert state["status"] == "cancelled"
    assert state["cancel_at_period_end"] is False

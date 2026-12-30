from __future__ import annotations

import asyncio
import os
from datetime import datetime, timezone
from typing import Any, Literal
from uuid import uuid4

import stripe
from fastapi import APIRouter, Depends, Header, HTTPException, Request
from pydantic import BaseModel, ConfigDict
from psycopg import Connection

from kitchenmum.core import Principal, current_user, get_pool, user_connection

router = APIRouter(prefix="/api/v1", tags=["billing"])

STRIPE_API_VERSION = os.environ.get("STRIPE_API_VERSION", "2026-11-18.endive")
STRIPE_SECRET_KEY = os.environ.get("STRIPE_SECRET_KEY", "")
STRIPE_WEBHOOK_SECRET = os.environ.get("STRIPE_WEBHOOK_SECRET", "")
STRIPE_PORTAL_CONFIGURATION_ID = os.environ.get("STRIPE_PORTAL_CONFIGURATION_ID", "")
PUBLIC_APP_URL = os.environ.get("PUBLIC_APP_URL", "").rstrip("/")
BILLING_CHECKOUT_ENABLED = os.environ.get("BILLING_CHECKOUT_ENABLED", "false").lower() == "true"
BILLING_CHECKOUT_ALLOWED_UIDS = frozenset(os.environ.get("BILLING_CHECKOUT_ALLOWED_UIDS", "").split())
PRICE_IDS = {
    "monthly": os.environ.get("STRIPE_PRICE_PLUS_MONTHLY", ""),
    "yearly": os.environ.get("STRIPE_PRICE_PLUS_YEARLY", ""),
}
PLAN_BY_PRICE_ID = {
    price_id: f"plus_{interval}"
    for interval, price_id in PRICE_IDS.items()
    if price_id
}

INTRO_PRICE_ID = os.getenv("STRIPE_PRICE_PLUS_INTRO", "")
INTRO_CENTS = 149
RENEWAL_CENTS = 799
INTRO_DAYS = 14
INTRO_OFFER = "paid_intro_14d_799"
ACCEPTED_INTRO_OFFERS = {INTRO_OFFER, "paid_intro_14d", "paid_intro_14d_699"}
for legacy_price in os.environ.get("STRIPE_LEGACY_PLUS_MONTHLY_PRICE_IDS", "").split():
    PLAN_BY_PRICE_ID.setdefault(legacy_price, "plus_monthly")

ACTIVE_STATUSES = {"active", "trialing"}
PAST_DUE_STATUSES = {"past_due", "unpaid", "incomplete", "paused"}


class CheckoutRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    plan: Literal["monthly"]
    offer: Literal["paid_intro_14d", "paid_intro_14d_699", "paid_intro_14d_799"] | None = None


def stripe_client() -> stripe.StripeClient:
    if not STRIPE_SECRET_KEY:
        raise HTTPException(status_code=503, detail="Stripe ist noch nicht konfiguriert")
    return stripe.StripeClient(
        STRIPE_SECRET_KEY,
        stripe_version=STRIPE_API_VERSION,
        max_network_retries=2,
    )


def require_public_app_url() -> str:
    if not PUBLIC_APP_URL or not PUBLIC_APP_URL.startswith("https://"):
        raise HTTPException(status_code=503, detail="Die öffentliche App-URL ist nicht konfiguriert")
    return PUBLIC_APP_URL


def to_timestamp(value: Any) -> datetime | None:
    if not isinstance(value, (int, float)):
        return None
    return datetime.fromtimestamp(value, tz=timezone.utc)


def get_nested(data: Any, *keys: str) -> Any:
    current = data
    for key in keys:
        if not hasattr(current, "get"):
            return None
        current = current.get(key)
    return current


def subscription_period(subscription: Any) -> tuple[datetime | None, datetime | None]:
    if subscription.get("status") == "trialing" and subscription.get("trial_end"):
        return to_timestamp(subscription.get("trial_start")), to_timestamp(subscription.get("trial_end"))
    start = subscription.get("current_period_start")
    end = subscription.get("current_period_end")
    if start is None or end is None:
        items = get_nested(subscription, "items", "data") or []
        if items:
            start = items[0].get("current_period_start", start)
            end = items[0].get("current_period_end", end)
    return to_timestamp(start), to_timestamp(end)


def subscription_price_id(subscription: Any) -> str | None:
    items = get_nested(subscription, "items", "data") or []
    if not items:
        return None
    price = items[0].get("price")
    if isinstance(price, str):
        return price
    return price.get("id") if hasattr(price, "get") else None


def local_subscription_status(stripe_status: str) -> str:
    if stripe_status in ACTIVE_STATUSES:
        return stripe_status
    if stripe_status in PAST_DUE_STATUSES:
        return "past_due"
    if stripe_status == "canceled":
        return "cancelled"
    if stripe_status == "incomplete_expired":
        return "expired"
    return "expired"


def subscription_payload(row: dict[str, Any] | None) -> dict[str, Any]:
    if row is None:
        return {
            "plan": "free",
            "status": "free",
            "currentPeriodStart": None,
            "currentPeriodEnd": None,
            "cancelAtPeriodEnd": False,
        }
    return {
        "plan": row["plan_key"],
        "status": row["status"],
        "currentPeriodStart": row["current_period_start"].isoformat()
        if row["current_period_start"]
        else None,
        "currentPeriodEnd": row["current_period_end"].isoformat()
        if row["current_period_end"]
        else None,
        "cancelAtPeriodEnd": row["cancel_at_period_end"],
    }


def subscription_state(subscription: Any) -> dict[str, Any]:
    """Map an authoritative Stripe subscription to the persisted local state."""
    price_id = subscription_price_id(subscription)
    plan = PLAN_BY_PRICE_ID.get(price_id, "free")
    status = local_subscription_status(str(subscription.get("status") or ""))
    if plan == "free" and status in ACTIVE_STATUSES:
        status = "expired"
    period_start, period_end = subscription_period(subscription)
    items = get_nested(subscription, "items", "data") or []
    if status == "trialing" and get_nested(subscription, "metadata", "kitchenmum_offer") not in ACCEPTED_INTRO_OFFERS:
        status = "past_due"
    if status == "trialing":
        invoice = subscription.get("latest_invoice") or {}
        if (get_nested(invoice, "status") != "paid" or get_nested(invoice, "currency") != "eur"
                or get_nested(invoice, "amount_paid") != INTRO_CENTS or not period_start or not period_end):
            status = "past_due"
    if status == "active":
        invoice = subscription.get("latest_invoice") or {}
        if (not isinstance(invoice, dict) or invoice.get("status") != "paid"
                or not invoice.get("amount_paid") or not period_start or not period_end
                or len(items) != 1 or invoice.get("created", 0) < period_start.timestamp() - 300):
            status = "past_due"
    product_id = get_nested(items[0], "price", "product") if items else None
    return {
        "price_id": price_id,
        "product_id": product_id,
        "plan": plan,
        "status": status,
        "period_start": period_start,
        "period_end": period_end,
        # Stripe can retain this flag after a scheduled cancellation takes effect.
        "cancel_at_period_end": status not in {"cancelled", "expired"} and bool(
            subscription.get("cancel_at_period_end")
        ),
    }


def billing_state(user: Principal) -> dict[str, Any]:
    """Create and lock the billing row, persisting crash-stable attempt IDs."""
    with get_pool().connection() as connection, connection.transaction():
        connection.execute("SELECT set_config('app.user_id', %s, true)", (user.uid,))
        connection.execute(
            "INSERT INTO app.profiles(user_id, display_name, email) VALUES (%s,%s,%s) ON CONFLICT (user_id) DO UPDATE SET email=EXCLUDED.email",
            (user.uid, user.display_name, user.email),
        )
        connection.execute(
            "INSERT INTO app.subscriptions(user_id) VALUES (%s) ON CONFLICT DO NOTHING",
            (user.uid,),
        )
        row = connection.execute(
            "SELECT status, external_customer_id, customer_attempt_id, checkout_session_id, checkout_plan, checkout_attempt_id FROM app.subscriptions WHERE user_id=%s FOR UPDATE",
            (user.uid,),
        ).fetchone()
        customer_attempt_id = row["customer_attempt_id"] or uuid4().hex
        checkout_attempt_id = row["checkout_attempt_id"] or uuid4().hex
        connection.execute(
            "UPDATE app.subscriptions SET customer_attempt_id=%s, checkout_attempt_id=%s WHERE user_id=%s",
            (customer_attempt_id, checkout_attempt_id, user.uid),
        )
        return {**row, "customer_attempt_id": customer_attempt_id, "checkout_attempt_id": checkout_attempt_id}


def store_customer(user: Principal, customer_id: str) -> None:
    with get_pool().connection() as connection, connection.transaction():
        connection.execute("SELECT set_config('app.user_id', %s, true)", (user.uid,))
        connection.execute(
            "UPDATE app.subscriptions SET provider='stripe', external_customer_id=COALESCE(external_customer_id,%s) WHERE user_id=%s",
            (customer_id, user.uid),
        )


def rotate_checkout_attempt(user: Principal, previous_attempt_id: str) -> str:
    attempt_id = uuid4().hex
    with get_pool().connection() as connection, connection.transaction():
        connection.execute("SELECT set_config('app.user_id', %s, true)", (user.uid,))
        cursor = connection.execute(
            "UPDATE app.subscriptions SET checkout_session_id=NULL, checkout_plan=NULL, checkout_expires_at=NULL, checkout_attempt_id=%s WHERE user_id=%s AND checkout_attempt_id=%s",
            (attempt_id, user.uid, previous_attempt_id),
        )
        if cursor.rowcount != 1:
            raise HTTPException(409, "Der Checkout wurde in einem anderen Fenster aktualisiert. Bitte versuche es erneut.")
    return attempt_id


def store_checkout_session(user: Principal, session: Any, plan: str, attempt_id: str) -> None:
    with get_pool().connection() as connection, connection.transaction():
        connection.execute("SELECT set_config('app.user_id', %s, true)", (user.uid,))
        connection.execute(
            "UPDATE app.subscriptions SET checkout_session_id=%s, checkout_plan=%s, checkout_expires_at=%s WHERE user_id=%s AND checkout_attempt_id=%s",
            (session.id, plan, to_timestamp(session.expires_at), user.uid, attempt_id),
        )


def invoice_settings():
    tax_id = os.getenv("STRIPE_ACCOUNT_TAX_ID", "")
    footer = ("Paul Konstantin Regler · Polymath Productions · Kittenfeldstraße 2a · "
              "91795 Dollnstein · Deutschland · info@reglerproductions.com")
    tax_note = os.getenv("BILLING_INVOICE_TAX_NOTE", "").strip()
    return {
        "footer": footer + ("\n" + tax_note if tax_note else ""),
        **({"account_tax_ids": [tax_id]} if tax_id else {}),
    }


def validate_price(price, plan):
    recurring = price.get("recurring") or {}
    expected = ("day", 30, RENEWAL_CENTS)
    actual = (recurring.get("interval"), recurring.get("interval_count"), price.get("unit_amount"))
    if (plan != "monthly" or not price.get("active") or price.get("currency") != "eur" or actual != expected
            or price.get("tax_behavior") != "inclusive" or recurring.get("usage_type") != "licensed"):
        raise HTTPException(503, "Stripe-Preis stimmt nicht mit dem Angebot überein")


def verify_customer_owner(customer: Any, customer_id: str, user_id: str) -> None:
    """Validate the authoritative Stripe customer before exposing or mutating it."""
    if (
        not isinstance(customer_id, str) or not customer_id
        or customer.get("id") != customer_id or customer.get("deleted")
        or get_nested(customer, "metadata", "kitchenmum_user_id") != user_id
    ):
        raise HTTPException(409, "Die Stripe-Kundenzuordnung konnte nicht sicher geprüft werden")


def verify_checkout_owner(session: Any, customer_id: str, user_id: str) -> None:
    """A stale or inconsistent local checkout pointer must never expose another checkout."""
    if (
        not isinstance(customer_id, str) or not customer_id
        or session.get("customer") != customer_id
        or session.get("client_reference_id") != user_id
    ):
        raise HTTPException(409, "Die Stripe-Checkout-Zuordnung konnte nicht sicher geprüft werden")


@router.post("/billing/checkout")
def create_checkout(
    body: CheckoutRequest,
    user: Principal = Depends(current_user),
):
    if not BILLING_CHECKOUT_ENABLED:
        raise HTTPException(status_code=503, detail="Der Abo-Checkout ist für diesen Teststand noch nicht freigegeben")
    if BILLING_CHECKOUT_ALLOWED_UIDS and user.uid not in BILLING_CHECKOUT_ALLOWED_UIDS:
        raise HTTPException(status_code=403, detail="Der Abo-Checkout ist für dieses Konto noch nicht freigegeben")
    if not STRIPE_WEBHOOK_SECRET or not STRIPE_PORTAL_CONFIGURATION_ID:
        raise HTTPException(status_code=503, detail="Der Abo-Checkout ist noch nicht vollständig konfiguriert")
    if body.offer != INTRO_OFFER:
        raise HTTPException(409, "Bitte lade die Angebotsseite neu, um die aktuellen Abo-Bedingungen zu sehen.")
    price_id = PRICE_IDS[body.plan]
    if not price_id or not INTRO_PRICE_ID:
        raise HTTPException(status_code=503, detail="Der gewählte Abo-Preis ist nicht konfiguriert")
    if STRIPE_SECRET_KEY.startswith(("sk_live_", "rk_live_")) and os.getenv("BILLING_LIVE_ENABLED") != "true":
        raise HTTPException(503, "Live-Zahlungen sind deaktiviert")
    if os.getenv("BILLING_INVOICING_READY") != "true":
        raise HTTPException(503, "Rechnungsversand ist noch nicht freigegeben")
    publishable_key = os.getenv("STRIPE_PUBLISHABLE_KEY", "")
    expected_prefix = "pk_live_" if STRIPE_SECRET_KEY.startswith(("sk_live_", "rk_live_")) else "pk_test_"
    if not publishable_key.startswith(expected_prefix):
        raise HTTPException(503, "Stripe Checkout ist noch nicht vollständig konfiguriert")
    client = stripe_client()
    try:
        price = client.v1.prices.retrieve(price_id).to_dict()
        intro_price = client.v1.prices.retrieve(INTRO_PRICE_ID).to_dict()
    except stripe.StripeError as exc:
        raise HTTPException(502, "Preisprüfung fehlgeschlagen") from exc
    validate_price(price, body.plan)
    if (not intro_price.get("active") or intro_price.get("type") != "one_time"
            or intro_price.get("currency") != "eur" or intro_price.get("unit_amount") != INTRO_CENTS
            or intro_price.get("tax_behavior") != "inclusive"):
        raise HTTPException(503, "Stripe-Einstiegspreis stimmt nicht mit dem Angebot überein")
    state = billing_state(user)
    if state["status"] in {"active", "trialing", "past_due"}:
        raise HTTPException(
            status_code=409,
            detail="Ein bestehendes Abo kannst du im Stripe-Kundenportal verwalten",
        )
    app_url = require_public_app_url()
    customer_id = state["external_customer_id"]
    if not customer_id:
        try:
            customer = client.v1.customers.create(
                {"email": user.email, "name": user.display_name, "metadata": {"kitchenmum_user_id": user.uid}},
                {"idempotency_key": f"kitchenmum-customer-{state['customer_attempt_id']}"},
            )
        except stripe.StripeError as exc:
            raise HTTPException(status_code=502, detail="Stripe Customer konnte nicht angelegt werden") from exc
        customer_id = customer.id
        verify_customer_owner(customer.to_dict(), customer_id, user.uid)
        store_customer(user, customer_id)
    else:
        try:
            customer = client.v1.customers.retrieve(customer_id)
        except stripe.StripeError as exc:
            raise HTTPException(502, "Die Stripe-Kundenzuordnung konnte nicht geprüft werden") from exc
        verify_customer_owner(customer.to_dict(), customer_id, user.uid)
    attempt_id = state["checkout_attempt_id"]
    if state["checkout_session_id"]:
        try:
            pending = client.v1.checkout.sessions.retrieve(state["checkout_session_id"])
        except stripe.StripeError as exc:
            raise HTTPException(status_code=502, detail="Der offene Stripe-Checkout konnte nicht geprüft werden") from exc
        verify_checkout_owner(pending.to_dict(), customer_id, user.uid)
        if pending.status == "open":
            if state["checkout_plan"] != body.plan:
                raise HTTPException(409, "Für einen anderen Tarif ist bereits ein Checkout offen")
            if (pending.ui_mode == "elements" and pending.client_secret
                    and get_nested(pending.to_dict(), "metadata", "kitchenmum_offer") == INTRO_OFFER):
                return {"clientSecret": pending.client_secret, "publishableKey": publishable_key}
            try:
                client.v1.checkout.sessions.expire(pending.id)
            except stripe.StripeError as exc:
                raise HTTPException(409, "Der bisherige Checkout konnte nicht geschlossen werden. Bitte versuche es erneut.") from exc
        if pending.status == "complete":
            if state["status"] not in {"cancelled", "expired"}:
                raise HTTPException(status_code=409, detail="Die Zahlung wird bereits verarbeitet")
        attempt_id = rotate_checkout_attempt(user, attempt_id)
    try:
        session = client.v1.checkout.sessions.create(
            {
                "customer": customer_id,
                "mode": "subscription",
                "ui_mode": "elements",
                "allowed_payment_method_types": ["card"],
                "adaptive_pricing": {"enabled": False},
                "billing_address_collection": "required",
                "customer_update": {"address": "auto", "name": "auto"},
                "automatic_tax": {"enabled": os.getenv("STRIPE_AUTOMATIC_TAX") == "true"},
                "line_items": [{"price": price_id, "quantity": 1}, {"price": INTRO_PRICE_ID, "quantity": 1}],
                "locale": "de",
                "metadata": {"kitchenmum_offer": INTRO_OFFER},
                "return_url": f"{app_url}/app/plan?checkout=success",
                "client_reference_id": user.uid,
                "subscription_data": {
                    "invoice_settings": invoice_settings(),
                    "trial_period_days": INTRO_DAYS,
                    "metadata": {"kitchenmum_user_id": user.uid, "kitchenmum_offer": INTRO_OFFER},
                },
            },
            {"idempotency_key": f"kitchenmum-checkout-elements-{INTRO_OFFER}-{attempt_id}"},
        )
    except stripe.StripeError as exc:
        raise HTTPException(status_code=502, detail="Stripe Checkout konnte nicht gestartet werden") from exc
    verify_checkout_owner(session.to_dict(), customer_id, user.uid)
    if not session.client_secret:
        raise HTTPException(status_code=502, detail="Stripe hat keine Checkout-Sitzung geliefert")
    store_checkout_session(user, session, body.plan, attempt_id)
    return {"clientSecret": session.client_secret, "publishableKey": publishable_key}


@router.post("/billing/cancel")
def cancel_subscription(
    user: Principal = Depends(current_user),
    connection: Connection = Depends(user_connection),
):
    row = connection.execute(
        "SELECT external_subscription_id, external_customer_id FROM app.subscriptions "
        "WHERE user_id=%s AND provider='stripe' FOR UPDATE", (user.uid,),
    ).fetchone()
    if not row or not row["external_subscription_id"]:
        raise HTTPException(409, "Kein Stripe-Abo vorhanden")
    service = stripe_client().v1.subscriptions
    sid = row["external_subscription_id"]
    try:
        remote = service.retrieve(sid).to_dict()
        if remote.get("customer") != row["external_customer_id"] or remote.get("id") != sid:
            raise HTTPException(409, "Abo konnte nicht zugeordnet werden")
        if remote.get("status") not in {"active", "trialing", "past_due", "unpaid", "paused"}:
            raise HTTPException(409, "Kein laufendes Abo vorhanden")
        if not remote.get("cancel_at_period_end"):
            remote = service.update(sid, {"cancel_at_period_end": True}).to_dict()
    except stripe.StripeError as exc:
        raise HTTPException(502, "Stripe konnte die Kündigung nicht bestätigen. Bitte erneut versuchen.") from exc
    end = subscription_period(remote)[1]
    if not remote.get("cancel_at_period_end") or not end:
        raise HTTPException(502, "Stripe hat das Laufzeitende noch nicht bestätigt")
    connection.execute(
        "UPDATE app.subscriptions SET cancel_at_period_end=true,current_period_end=%s WHERE user_id=%s",
        (end, user.uid),
    )
    connection.execute(
        "SELECT app.enqueue_subscription_mail_event(%s,%s,%s,%s,true,%s)",
        (cancellation_key(remote), "customer.subscription.updated", row["external_customer_id"],
         remote["status"], end),
    )
    return {"currentPeriodEnd": end.isoformat(), "cancelAtPeriodEnd": True}


def cancellation_key(subscription):
    return f"cancel:{subscription['id']}:{subscription.get('canceled_at') or subscription_period(subscription)[1]}"


@router.post("/billing/portal")
def create_portal(
    user: Principal = Depends(current_user),
    connection: Connection = Depends(user_connection),
):
    row = connection.execute(
        "SELECT external_customer_id FROM app.subscriptions WHERE user_id = %s",
        (user.uid,),
    ).fetchone()
    if row is None or not row["external_customer_id"]:
        raise HTTPException(status_code=409, detail="Für dieses Konto gibt es noch kein Stripe-Abo")
    if not STRIPE_PORTAL_CONFIGURATION_ID:
        raise HTTPException(status_code=503, detail="Das KitchenMum-Kundenportal ist noch nicht konfiguriert")
    try:
        client = stripe_client()
        customer = client.v1.customers.retrieve(row["external_customer_id"])
        verify_customer_owner(customer.to_dict(), row["external_customer_id"], user.uid)
        session = client.v1.billing_portal.sessions.create(
            {
                "customer": row["external_customer_id"],
                "configuration": STRIPE_PORTAL_CONFIGURATION_ID,
                "return_url": f"{require_public_app_url()}/app/plan",
            }
        )
    except stripe.StripeError as exc:
        raise HTTPException(status_code=502, detail="Das Stripe-Kundenportal ist nicht erreichbar") from exc
    return {"url": session.url}


def remove_inactive_stripe_customer(connection: Connection, user: Principal) -> None:
    """Expire an open checkout and remove a customer only when Stripe has no live subscription."""
    row = connection.execute(
        "SELECT external_customer_id, checkout_session_id FROM app.subscriptions WHERE user_id = %s FOR UPDATE",
        (user.uid,),
    ).fetchone()
    if not row or not row["external_customer_id"]:
        return
    client = stripe_client()
    try:
        customer = client.v1.customers.retrieve(row["external_customer_id"])
        verify_customer_owner(customer.to_dict(), row["external_customer_id"], user.uid)
        checkout = None
        if row["checkout_session_id"]:
            checkout = client.v1.checkout.sessions.retrieve(row["checkout_session_id"])
            verify_checkout_owner(checkout.to_dict(), row["external_customer_id"], user.uid)
        subscriptions = client.v1.subscriptions.list(
            {"customer": row["external_customer_id"], "status": "all", "limit": 100}
        )
        # Stripe lists are paginated. A first page cannot prove that there is no
        # active subscription elsewhere. Fail closed if reconciliation is incomplete.
        if subscriptions.has_more is not False:
            raise HTTPException(409, "Die vollständige Stripe-Abo-Historie konnte nicht geprüft werden")
        if any(item.status not in {"canceled", "incomplete_expired"} for item in subscriptions.data):
            raise HTTPException(
                status_code=409,
                detail="Bitte kündige dein Stripe-Abo und warte bis zum Laufzeitende, bevor du App-Daten löschst",
            )
        # Do not modify checkout until all read-only deletion guards pass.
        # If payment completed while checking, expiry fails and deletion stops.
        if checkout is not None and checkout.status == "open":
            client.v1.checkout.sessions.expire(checkout.id)
        client.v1.customers.delete(row["external_customer_id"])
    except HTTPException:
        raise
    except stripe.StripeError as exc:
        raise HTTPException(
            status_code=502,
            detail="Die Stripe-Zuordnung konnte nicht sicher aufgelöst werden",
        ) from exc


def apply_subscription_event(
    event_id: str,
    event_type: str,
    event_created: datetime,
    subscription: Any,
    mail_event_type: str | None = None,
    invoice: dict | None = None,
) -> bool:
    customer_id = subscription.get("customer")
    subscription_id = subscription.get("id")
    if not isinstance(customer_id, str) or not isinstance(subscription_id, str):
        return False
    state = subscription_state(subscription)
    with get_pool().connection() as connection, connection.transaction():
        row = connection.execute(
            "SELECT app.apply_stripe_subscription_event(%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s) AS applied",
            (
                event_id,
                event_type,
                event_created,
                customer_id,
                subscription_id,
                state["price_id"],
                state["product_id"],
                state["plan"],
                state["status"],
                state["period_start"],
                state["period_end"],
                state["cancel_at_period_end"],
            ),
        ).fetchone()
        applied = bool(row and row["applied"])
        if invoice and state["plan"] != "free" and invoice.get("amount_paid", 0) > 0:
            if (invoice.get("customer") != customer_id or invoice.get("status") != "paid"
                    or not invoice.get("invoice_pdf") or not invoice.get("number")):
                raise HTTPException(503, "Die bezahlte Rechnung ist noch nicht verfügbar")
            connection.execute(
                "SELECT app.queue_paid_invoice(%s,%s,%s,%s)",
                (customer_id, invoice["id"], invoice["invoice_pdf"], invoice["number"]),
            )
        if applied:
            connection.execute(
                "SELECT app.enqueue_subscription_mail_event(%s,%s,%s,%s,%s,%s)",
                (
                    cancellation_key(subscription) if (mail_event_type or event_type) == "customer.subscription.updated"
                    and state["cancel_at_period_end"] else event_id,
                    mail_event_type or event_type,
                    customer_id,
                    state["status"],
                    state["cancel_at_period_end"],
                    state["period_end"],
                ),
            )
        return applied


def subscription_from_event(client: stripe.StripeClient, event: Any) -> Any | None:
    event_type = str(event.get("type") or "")
    event_object = get_nested(event, "data", "object")
    if event_type.startswith("customer.subscription."):
        subscription_id = event_object.get("id") if event_object else None
        if isinstance(subscription_id, str):
            return client.v1.subscriptions.retrieve(subscription_id, {"expand": ["latest_invoice"]}).to_dict()
    if event_type in {"checkout.session.completed", "checkout.session.async_payment_succeeded"}:
        subscription_id = event_object.get("subscription") if event_object else None
        if isinstance(subscription_id, str):
            return client.v1.subscriptions.retrieve(subscription_id, {"expand": ["latest_invoice"]}).to_dict()
    if event_type in {"invoice.paid", "invoice.payment_failed", "invoice.payment_action_required"}:
        subscription_id = event_object.get("subscription") if event_object else None
        if not isinstance(subscription_id, str):
            subscription_id = get_nested(
                event_object,
                "parent",
                "subscription_details",
                "subscription",
            )
        if isinstance(subscription_id, str):
            return client.v1.subscriptions.retrieve(subscription_id, {"expand": ["latest_invoice"]}).to_dict()
    return None


def notification_event_type(event: Any) -> str:
    event_type = str(event.get("type") or "")
    event_object = get_nested(event, "data", "object") or {}
    if event_type == "invoice.paid" and event_object.get("billing_reason") == "subscription_create":
        return "invoice.initial_paid"
    if event_type == "checkout.session.completed" and event_object.get("payment_status") != "paid":
        return "checkout.session.awaiting_payment"
    if event_type == "customer.subscription.updated":
        previous = get_nested(event, "data", "previous_attributes") or {}
        if "cancel_at_period_end" not in previous:
            return "customer.subscription.updated.no_mail"
    return event_type


@router.post("/webhooks/stripe")
async def stripe_webhook(
    request: Request,
    stripe_signature: str | None = Header(default=None, alias="Stripe-Signature"),
):
    if not STRIPE_WEBHOOK_SECRET or not stripe_signature:
        raise HTTPException(status_code=400, detail="Ungültige Webhook-Signatur")
    payload = await request.body()
    if len(payload) > 1_000_000:
        raise HTTPException(status_code=413, detail="Webhook ist zu groß")
    try:
        event = stripe.Webhook.construct_event(
            payload,
            stripe_signature,
            STRIPE_WEBHOOK_SECRET,
        ).to_dict()
    except (ValueError, stripe.SignatureVerificationError) as exc:
        raise HTTPException(status_code=400, detail="Ungültige Webhook-Signatur") from exc

    if event.get("livemode") != STRIPE_SECRET_KEY.startswith(("sk_live_", "rk_live_")):
        raise HTTPException(400, "Stripe-Modus stimmt nicht überein")
    try:
        subscription = await asyncio.to_thread(subscription_from_event, stripe_client(), event)
        if subscription is not None:
            event_created = to_timestamp(event["created"]) or datetime.now(tz=timezone.utc)
            await asyncio.to_thread(
                apply_subscription_event,
                event["id"],
                event["type"],
                event_created,
                subscription,
                notification_event_type(event),
                event["data"]["object"] if event["type"] == "invoice.paid" else None,
            )
    except stripe.StripeError as exc:
        raise HTTPException(status_code=503, detail="Stripe-Ereignis konnte nicht abgeglichen werden") from exc
    return {"received": True}

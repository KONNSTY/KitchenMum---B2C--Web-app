"use client";

import { CancelSubscription } from "@/components/cancel-subscription";
import { PlusPaymentForm, type PlusCheckout } from "@/components/plus-payment-form";

import { useLanguage } from "@/components/language";
import { useEffect, useState } from "react";
import { Check, Sparkles, X } from "lucide-react";
import { apiRequest } from "@/lib/api";
import { FREE_SUBSCRIPTION, FREE_CREDIT_NOTICE, IMPORT_RULES, PLUS_CREDIT_NOTICE, PLUS_INTRO_PRICE, PLUS_OFFER, PLUS_RENEWAL_NOTICE, subscriptionLabel, type Subscription } from "@/lib/billing";
import { useAuth } from "@/lib/contexts/auth-context";

type SessionResponse = { url: string } | PlusCheckout;
const checkoutEnabled = process.env.NEXT_PUBLIC_BILLING_CHECKOUT_ENABLED === "true";

export default function PlanPage() {
  const { t, language } = useLanguage();
  const { user } = useAuth();
  const [subscription, setSubscription] = useState<Subscription>(FREE_SUBSCRIPTION);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [subscriptionLoading, setSubscriptionLoading] = useState(true);
  const [checkoutSession, setCheckoutSession] = useState<PlusCheckout | null>(null);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    const loadSubscription = () => apiRequest<Subscription>(user, "v1/subscription")
      .then((currentSubscription) => {
        if (cancelled) return;
        setSubscription(currentSubscription);
        const checkout = new URLSearchParams(window.location.search).get("checkout");
        if (checkout === "success") setNotice("Danke! Stripe verarbeitet dein Abo. Der Status wird nach dem bestätigten Webhook aktualisiert.");
        if (checkout === "cancelled") setNotice("Der Checkout wurde beendet. Es wurde kein neues Abo aktiviert.");
      })
      .catch((reason: unknown) => { if (!cancelled) setError(reason instanceof Error ? reason.message : "Abo-Status konnte nicht geladen werden."); })
      .finally(() => { if (!cancelled) setSubscriptionLoading(false); });
    void loadSubscription();
    const checkout = new URLSearchParams(window.location.search).get("checkout");
    const timer = checkout === "success" ? window.setInterval(() => void loadSubscription(), 3000) : undefined;
    const stop = checkout === "success" ? window.setTimeout(() => { if (timer) window.clearInterval(timer); }, 30000) : undefined;
    return () => {
      cancelled = true;
      if (timer) window.clearInterval(timer);
      if (stop) window.clearTimeout(stop);
    };
  }, [user]);

  const openSession = async (path: string, body?: object) => {
    if (!user) return;
    setLoading(true);
    setError("");
    try {
      const result = await apiRequest<SessionResponse>(user, path, {
        method: "POST",
        body: body ? JSON.stringify(body) : undefined,
      });
      if ("clientSecret" in result) setCheckoutSession(result);
      else window.location.assign(result.url);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Stripe konnte nicht geöffnet werden.");
    } finally {
      setLoading(false);
    }
  };

  const hasPlusAccess = subscription.plan !== "free" && ["active", "trialing"].includes(subscription.status);
  const hasStripeSubscription = subscription.plan !== "free" && ["active", "trialing", "past_due"].includes(subscription.status);
  const periodEnd = subscription.currentPeriodEnd
    ? new Intl.DateTimeFormat(language, { dateStyle: "long" }).format(new Date(subscription.currentPeriodEnd))
    : null;

  return (
    <div className="page-content">
      <div className="page-heading">
        <div>
          <span className="eyebrow">{t("Mehr Raum für deine Ideen")}</span>
          <h1>{t("Dein KitchenMum Abo")}</h1>
          <p>{t("Starte kostenlos. Wechsle zu Plus, wenn du mehr möchtest.")}</p>
        </div>
        <span className="status-pill">{t("Aktuell:")} {t(subscriptionLabel(subscription))}</span>
      </div>
      {checkoutEnabled && checkoutSession && (
        <PlusPaymentForm session={checkoutSession} onClose={() => setCheckoutSession(null)} />
      )}
      <div className="plan-grid">
        <article className="plan-card">
          <span className="eyebrow">{t("Zum Ausprobieren")}</span>
          <h2>{t("Free")}</h2>
          <div className="plan-price">0 € <small>{t("/ dauerhaft")}</small></div>
          <p className="plan-lead">{t("Deine digitale Rezeptsammlung für den Anfang.")}</p>
          <ul className="feature-list">
            <li><Check size={16} /> {t("Bis zu 30 Rezepte speichern")}</li>
            <li><Check size={16} /> {t("Kategorien & Favoriten")}</li>
            <li><Check size={16} /> {t("Rezepte bearbeiten")}</li>
            <li><Check size={16} /> {t(FREE_CREDIT_NOTICE)}</li>
          </ul>
          <button className="btn-secondary btn-full" disabled>{t("Free verfügbar")}</button>
        </article>
        <article className="plan-card featured">
          <span className="popular-badge"><Sparkles size={13} /> {t("BELIEBT")}</span>
          <span className="eyebrow">{t("Für deine ganze Sammlung")}</span>
          <h2>KitchenMum Plus</h2>
          <div className="plan-price">
            {PLUS_INTRO_PRICE} <small>{t("für die ersten 14 Tage")}</small>
          </div>
          <p className="plan-lead">{t(PLUS_RENEWAL_NOTICE)} {t("Gesamtpreise inkl. ggf. anfallender Umsatzsteuer.")}</p>
          <ul className="feature-list">
            <li><Check size={16} /> {t("Mehr als 30 Rezepte speichern")}</li>
            <li><Check size={16} /> {t(PLUS_CREDIT_NOTICE)}</li>
            <li><Check size={16} /> {t("Sicherer Abo- und Kontostatus")}</li>
            <li><Check size={16} /> {t("Kategorien, Favoriten und Datenexport")}</li>
          </ul>
          <button className="btn-primary btn-full" onClick={() => void openSession("v1/billing/checkout", { plan: "monthly", offer: PLUS_OFFER })} disabled={!checkoutEnabled || loading || subscriptionLoading || hasStripeSubscription || checkoutSession !== null}>
            {!checkoutEnabled ? t("Verkaufsstart wird vorbereitet") : loading || subscriptionLoading ? t("Wird geprüft …") : hasPlusAccess ? t("Plus ist aktiv") : subscription.status === "past_due" ? t("Zahlung ausstehend") : t("Weiter zum Testabo-Checkout")}
          </button>
        </article>
      </div>
      <p className="plan-note">{t(IMPORT_RULES)}</p>
      <p className="plan-note">
        {t("Das Abo verlängert sich automatisch um 30 Tage, wenn du es nicht vor Ablauf kündigst. Bei einer Kündigung bleibt Plus bis zum Ende der laufenden Abrechnungsperiode aktiv.")} <a href="/kuendigung">{t("Verträge hier kündigen")}</a> · <a href="/agb">{t("AGB & Abo")}</a> · <a href="/widerruf">{t("Widerruf")}</a>
      </p>
      <div className="panel billing-panel">
        <div>
          <h3>{t("Abo verwalten")}</h3>
          <p>
            {subscription.cancelAtPeriodEnd && periodEnd
              ? t("Dein Abo endet am XXX. Bis dahin bleibt Plus aktiv.").replace("XXX", periodEnd)
              : periodEnd
                ? t("Deine aktuelle Periode läuft bis XXX.").replace("XXX", periodEnd)
                : t("Rechnungen, Zahlungsart und Kündigung werden sicher bei Stripe verwaltet.")}
          </p>
        </div>
        <button className="btn-secondary" onClick={() => void openSession("v1/billing/portal")} disabled={loading || !hasStripeSubscription}>{t("Abo verwalten")}</button>
        <CancelSubscription subscription={subscription} onChange={setSubscription} />
      </div>
      {(notice || error) && (
        <div className={error ? "form-error" : "notice-bar"} role={error ? "alert" : "status"}>
          <span>{t(error || notice)}</span>
          <button className="icon-button" onClick={() => { setNotice(""); setError(""); }} aria-label={t("Hinweis schließen")}><X size={15} /></button>
        </div>
      )}
    </div>
  );
}

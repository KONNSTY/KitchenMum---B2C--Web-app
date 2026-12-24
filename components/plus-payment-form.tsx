"use client";

import Script from "next/script";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useLanguage } from "@/components/language";
import { PLUS_INTRO_PRICE, PLUS_RENEWAL_NOTICE } from "@/lib/billing";

export type PlusCheckout = { clientSecret: string; publishableKey: string };

type StripeElement = { mount: (node: HTMLElement) => void; destroy: () => void };
type StripeSession = { canConfirm: boolean };
type StripeActions = {
  getSession: () => StripeSession;
  confirm: (options: { redirect: "if_required" }) => Promise<
    { type: "success" } | { type: "error"; error: { message: string } }
  >;
};
type StripeCheckout = {
  createPaymentElement: () => StripeElement;
  createBillingAddressElement: () => StripeElement;
  loadActions: () => Promise<{ type: "success"; actions: StripeActions } | { type: "error"; error: { message: string } }>;
  on: (event: "change", callback: (session: StripeSession) => void) => void;
};
type StripeWindow = Window & {
  Stripe?: (key: string) => {
    initCheckoutElementsSdk: (options: { clientSecret: string }) => StripeCheckout;
  };
};

export function PlusPaymentForm({ session, onClose }: { session: PlusCheckout; onClose: () => void }) {
  const { t } = useLanguage();
  const [scriptReady, setScriptReady] = useState(false);
  const [canConfirm, setCanConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submitting = useRef(false);
  const actions = useRef<StripeActions | null>(null);
  const section = useRef<HTMLElement>(null);
  const payment = useRef<HTMLDivElement>(null);
  const address = useRef<HTMLDivElement>(null);
  useEffect(() => { section.current?.focus(); }, []);

  useEffect(() => {
    if (!scriptReady || !payment.current || !address.current) return;
    let mounted = true;
    const elements: StripeElement[] = [];
    async function load() {
      const stripe = (window as StripeWindow).Stripe;
      if (!stripe) throw new Error("Stripe is unavailable");
      const checkout = stripe(session.publishableKey).initCheckoutElementsSdk({ clientSecret: session.clientSecret });
      checkout.on("change", (state) => { if (mounted) setCanConfirm(state.canConfirm); });
      const result = await checkout.loadActions();
      if (!mounted || !payment.current || !address.current) return;
      if (result.type === "error") throw new Error(result.error.message);
      actions.current = result.actions;
      const paymentElement = checkout.createPaymentElement();
      elements.push(paymentElement);
      paymentElement.mount(payment.current);
      const billingAddress = checkout.createBillingAddressElement();
      elements.push(billingAddress);
      billingAddress.mount(address.current);
      setCanConfirm(result.actions.getSession().canConfirm);
    }
    void load().catch(() => {
      if (mounted) setError("Stripe konnte nicht geöffnet werden.");
    });
    return () => {
      mounted = false;
      actions.current = null;
      for (const element of elements) element.destroy();
    };
  }, [scriptReady, session.clientSecret, session.publishableKey]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canConfirm || submitting.current || !actions.current) return;
    submitting.current = true;
    setBusy(true);
    setError("");
    try {
      const result = await actions.current.confirm({ redirect: "if_required" });
      if (result.type === "error") setError(result.error.message);
      else {
        window.location.assign(new URL("/app/plan?checkout=success", window.location.origin));
        return;
      }
    } catch {
      setError("Die Zahlung konnte nicht bestätigt werden.");
    }
    submitting.current = false;
    setBusy(false);
  }

  return (
    <section ref={section} tabIndex={-1} className="panel mt-4" aria-labelledby="plus-payment-heading">
      <Script src="https://js.stripe.com/clover/stripe.js" onReady={() => setScriptReady(true)}
        onError={() => setError("Stripe konnte nicht geöffnet werden.")} />
      <h2 id="plus-payment-heading">KitchenMum Plus</h2>
      <p><strong>{PLUS_INTRO_PRICE} {t("für die ersten 14 Tage")}</strong></p>
      <p>{t(PLUS_RENEWAL_NOTICE)} {t("Gesamtpreise inkl. ggf. anfallender Umsatzsteuer.")}</p>
      <p><Link href="/kuendigung">{t("Abo kündigen")}</Link></p>
      <form onSubmit={(event) => void submit(event)}>
        <div id="plus-payment-method" ref={payment} />
        <div id="plus-billing-address" className="mt-3" ref={address} />
        {error && <p className="form-error" role="alert">{t(error)}</p>}
        <div className="d-flex flex-wrap gap-2 mt-3">
          <button className="btn-primary" type="submit" disabled={!canConfirm || busy}>
            {t(busy ? "Wird geprüft …" : "Zahlen und kostenpflichtig abonnieren")}
          </button>
          <button className="btn-secondary" type="button" onClick={onClose} disabled={busy}>
            {t("Abbrechen")}
          </button>
        </div>
      </form>
    </section>
  );
}

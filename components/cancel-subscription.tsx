"use client";

import { useState } from "react";
import { useAuth } from "@/lib/contexts/auth-context";
import { apiRequest } from "@/lib/api";
import type { Subscription } from "@/lib/billing";

export function CancelSubscription({ subscription, onChange }: {
  subscription: Subscription | null;
  onChange: (value: Subscription) => void;
}) {
  const { user } = useAuth();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (!user || !subscription || !["active", "trialing", "past_due"].includes(subscription.status)) return null;
  const end = subscription.currentPeriodEnd
    ? new Date(subscription.currentPeriodEnd).toLocaleString("de-DE", { dateStyle: "long", timeStyle: "short" })
    : null;
  if (subscription.cancelAtPeriodEnd) return (
    <p role="status">Kündigung bestätigt. Dein Abo endet {end ? `am ${end} Uhr` : "zum Laufzeitende"}. Es verlängert sich nicht mehr.</p>
  );

  async function cancel() {
    if (!user || !subscription || busy) return;
    setBusy(true);
    setError("");
    try {
      const result = await apiRequest<Pick<Subscription, "cancelAtPeriodEnd" | "currentPeriodEnd">>(
        user, "v1/billing/cancel", { method: "POST" },
      );
      onChange({ ...subscription, ...result });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Kündigung konnte nicht bestätigt werden.");
    } finally {
      setBusy(false);
    }
  }

  return confirm ? (
    <section aria-label="Kündigung bestätigen">
      <p>KitchenMum Plus {end ? `zum ${end} Uhr` : "zum Laufzeitende"} kündigen? Dein bezahlter Zugang bleibt bis dahin erhalten. Wir senden die Bestätigung per E-Mail.</p>
      {error && <p role="alert">{error}</p>}
      <button type="button" className="btn-danger-soft" disabled={busy} onClick={() => void cancel()}>{busy ? "Wird bestätigt …" : "Jetzt kündigen"}</button>{" "}
      <button type="button" className="btn-secondary" disabled={busy} onClick={() => setConfirm(false)}>Zurück</button>
    </section>
  ) : <button className="btn-secondary" type="button" onClick={() => setConfirm(true)}>Abo kündigen</button>;
}

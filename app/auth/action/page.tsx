"use client";

import { LanguageSelect, useLanguage } from "@/components/language";
import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { applyActionCode, confirmPasswordReset, verifyPasswordResetCode } from "firebase/auth";
import { auth } from "@/lib/firebase";

function subscribeToFragment(callback: () => void) {
  window.addEventListener("hashchange", callback);
  return () => window.removeEventListener("hashchange", callback);
}

export default function AccountActionPage() {
  const { t } = useLanguage();
  const fragment = useSyncExternalStore(subscribeToFragment, () => window.location.hash, () => "");
  const params = new URLSearchParams(fragment.slice(1));
  const mode = params.get("mode");
  const code = params.get("oobCode");
  const [completion, setCompletion] = useState<"verifyEmail" | "resetPassword" | null>(null);
  const reset = mode === "resetPassword" || completion === "resetPassword";
  const validLink = Boolean(code) && (reset || mode === "verifyEmail");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!code || !validLink) return;
    if (reset && password !== confirmation) {
      setError("Die Passwörter stimmen nicht überein.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      if (reset) {
        await verifyPasswordResetCode(auth, code);
        await confirmPasswordReset(auth, code, password);
      } else {
        await applyActionCode(auth, code);
      }
      setPassword("");
      setConfirmation("");
      setCompletion(reset ? "resetPassword" : "verifyEmail");
      window.history.replaceState(null, "", window.location.pathname);
    } catch {
      setError("Der Link ist ungültig oder abgelaufen. Fordere auf der Anmeldeseite einen neuen Link an.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-card-wrap">
      <section className="auth-card">
          <LanguageSelect />
        <h1>{reset ? t("Passwort zurücksetzen") : t("E-Mail-Adresse bestätigen")}</h1>
        {completion ? (
          <p role="status">{reset ? t("Dein neues Passwort wurde gespeichert.") : t("Deine E-Mail-Adresse ist bestätigt.")}</p>
        ) : validLink ? (
          <form onSubmit={submit}>
            {reset && <>
              <div className="field">
                <label htmlFor="new-password">{t("Neues Passwort")}</label>
                <input id="new-password" type="password" autoComplete="new-password" minLength={8} required value={password} onChange={event => setPassword(event.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="confirm-password">{t("Passwort wiederholen")}</label>
                <input id="confirm-password" type="password" autoComplete="new-password" minLength={8} required value={confirmation} onChange={event => setConfirmation(event.target.value)} />
              </div>
            </>}
            {error && <p className="form-error" role="alert">{t(error)}</p>}
            <button className="btn-primary btn-full" type="submit" disabled={busy}>
              {reset ? t("Neues Passwort speichern") : t("E-Mail-Adresse bestätigen")}
            </button>
          </form>
        ) : <p>{t("Öffne den KitchenMum-Link aus deiner E-Mail oder fordere einen neuen Link an.")}</p>}
        <Link className="btn-secondary btn-full" href="/login">{t("Zur Anmeldung")}</Link>
      </section>
    </main>
  );
}

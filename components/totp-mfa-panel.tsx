"use client";

import { useLanguage } from "@/components/language";
import { useState } from "react";
import { Copy, KeyRound, ShieldCheck, Trash2 } from "lucide-react";
import { EmailAuthProvider, GoogleAuthProvider, multiFactor, reauthenticateWithCredential, reauthenticateWithPopup, TotpMultiFactorGenerator, type TotpSecret, type User } from "firebase/auth";
import { apiRequest } from "@/lib/api";

const totpSetting = process.env.NEXT_PUBLIC_FIREBASE_TOTP_ENABLED;
const totpFeatureEnabled = totpSetting === "true" ||
  (totpSetting === undefined && process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID === "kitchenmum-app");

export function TotpMfaPanel({ user }: { user: User }) {
  const { t } = useLanguage();
  const [password, setPassword] = useState("");
  const [secret, setSecret] = useState<TotpSecret | null>(null);
  const [verificationCode, setVerificationCode] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [, setFactorVersion] = useState(0);
  const factors = multiFactor(user).enrolledFactors;
  const usesGoogle = user.providerData.some((provider) => provider.providerId === "google.com");

  const reauthenticate = async () => {
    if (usesGoogle) {
      await reauthenticateWithPopup(user, new GoogleAuthProvider());
      return;
    }
    if (!user.email || !password) throw new Error(t("Gib zur Bestätigung dein aktuelles Passwort ein."));
    await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password));
  };

  const beginEnrollment = async () => {
    setBusy(true); setError(""); setNotice("");
    try {
      await reauthenticate();
      const session = await multiFactor(user).getSession();
      setSecret(await TotpMultiFactorGenerator.generateSecret(session));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "TOTP konnte nicht vorbereitet werden.");
    } finally { setPassword(""); setBusy(false); }
  };

  const finishEnrollment = async () => {
    if (!secret || !/^\d{6}$/.test(verificationCode)) {
      setError("Gib den sechsstelligen Code aus deiner Authenticator-App ein.");
      return;
    }
    setBusy(true); setError("");
    try {
      const assertion = TotpMultiFactorGenerator.assertionForEnrollment(secret, verificationCode);
      await multiFactor(user).enroll(assertion, t("Authenticator-App"));
      setSecret(null); setVerificationCode(""); setFactorVersion((value) => value + 1);
      setNotice("Zwei-Faktor-Schutz wurde aktiviert.");
      void apiRequest(user, "v1/mail/security-event", { method: "POST", body: JSON.stringify({ event: "mfa_enabled" }) }).catch(() => undefined);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Der Authenticator-Code konnte nicht bestätigt werden.");
    } finally { setBusy(false); }
  };

  const removeFactor = async (uid: string) => {
    if (!window.confirm(t("Zwei-Faktor-Schutz für dieses Konto wirklich deaktivieren?"))) return;
    setBusy(true); setError("");
    try {
      await multiFactor(user).unenroll(uid);
      setFactorVersion((value) => value + 1);
      setNotice("Zwei-Faktor-Schutz wurde deaktiviert.");
      void apiRequest(user, "v1/mail/security-event", { method: "POST", body: JSON.stringify({ event: "mfa_disabled" }) }).catch(() => undefined);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Der zweite Faktor konnte nicht entfernt werden. Melde dich erneut an und versuche es noch einmal.");
    } finally { setBusy(false); }
  };

  const qrCodeUrl = secret ? secret.generateQrCodeUrl(user.email || user.uid, "KitchenMum") : "";

  return (
    <section className="panel">
      <div className="account-section-title">
        <span className="stat-icon"><ShieldCheck size={18} /></span>
        <div><h2>{t("Zwei-Faktor-Schutz")}</h2><p>{t("Schütze dein Konto mit einem zeitbasierten Code aus einer Authenticator-App.")}</p></div>
      </div>
      {totpFeatureEnabled && <p>Bewahre den Einrichtungsschlüssel sicher getrennt vom Gerät auf. Gib ihn niemals an den Support weiter. Ohne Zugriff auf die App oder die Sicherung kann eine Anmeldung scheitern.</p>}
      {!totpFeatureEnabled ? (
        <p className="form-message">{t("TOTP ist im Code vorbereitet und wird nach Aktivierung von Firebase Authentication with Identity Platform freigeschaltet.")}</p>
      ) : (
        <>
          {factors.map((factor) => (
            <div className="account-row" key={factor.uid}>
              <span><strong><KeyRound size={15} /> {factor.displayName || t("Authenticator-App")}</strong><small>{t("Aktiver zweiter Faktor")}</small></span>
              <button className="btn-danger-soft" type="button" onClick={() => void removeFactor(factor.uid)} disabled={busy}><Trash2 size={15} /> {t("Entfernen")}</button>
            </div>
          ))}
          {!secret && factors.length === 0 && (
            <>
              {!usesGoogle && <div className="field"><label htmlFor="mfa-password">{t("Aktuelles Passwort")}</label><input id="mfa-password" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} /></div>}
              <button className="btn-secondary" type="button" onClick={() => void beginEnrollment()} disabled={busy}>{busy ? t("Wird vorbereitet …") : t("Authenticator-App einrichten")}</button>
            </>
          )}
          {secret && (
            <div className="mfa-enrollment">
              <p><strong>1.</strong> {t("Füge den folgenden Schlüssel in deiner Authenticator-App hinzu. Der Schlüssel wird nach Abschluss nicht erneut angezeigt.")}</p>
              <div className="account-row"><code>{secret.secretKey}</code><button className="icon-button" type="button" aria-label={t("TOTP-Schlüssel kopieren")} onClick={() => void navigator.clipboard.writeText(secret.secretKey)}><Copy size={15} /></button></div>
              <details><summary>{t("Einrichtungs-URI anzeigen")}</summary><code className="mfa-uri">{qrCodeUrl}</code></details>
              <div className="field"><label htmlFor="mfa-enrollment-code">{t("2. Sechsstelligen Code bestätigen")}</label><input id="mfa-enrollment-code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={verificationCode} onChange={(event) => setVerificationCode(event.target.value.replace(/\D/g, ""))} /></div>
              <div className="account-row"><button className="btn-primary" type="button" onClick={() => void finishEnrollment()} disabled={busy}>{t("Aktivieren")}</button><button className="btn-quiet" type="button" onClick={() => { setSecret(null); setVerificationCode(""); }}>{t("Abbrechen")}</button></div>
            </div>
          )}
        </>
      )}
      {(notice || error) && <p className={error ? "form-error" : "form-message"} role={error ? "alert" : "status"}>{t(error || notice)}</p>}
    </section>
  );
}

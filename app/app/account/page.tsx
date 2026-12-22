"use client";

import { CancelSubscription } from "@/components/cancel-subscription";

import { useLanguage } from "@/components/language";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Download, LogOut, ShieldCheck, UserRound } from "lucide-react";
import { deleteUser, updateProfile } from "firebase/auth";
import { signOut } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { useAuth } from "@/lib/contexts/auth-context";
import { apiRequest, closedPilot, closePilotSession } from "@/lib/api";
import { useRecipes } from "@/lib/contexts/recipe-context";
import { deleteAccountDocument, updateAccountName } from "@/lib/firestore-account";
import { subscriptionLabel, type Subscription } from "@/lib/billing";
import { TotpMfaPanel } from "@/components/totp-mfa-panel";

type Profile = { userId: string; name: string; email: string; createdAt: string; updatedAt: string };
type MailPreferences = { product_updates: boolean; recipe_followups: boolean };
export default function AccountPage() {
  const { t } = useLanguage();
  const router = useRouter();
  const { user } = useAuth();
  const { recipes } = useRecipes();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [mailPreferences, setMailPreferences] = useState<MailPreferences>({ product_updates: false, recipe_followups: false });
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!user) return;
    Promise.all([
      apiRequest<Profile>(user, "v1/profile"),
      apiRequest<Subscription>(user, "v1/subscription"),
      apiRequest<MailPreferences>(user, "v1/mail/preferences"),
    ]).then(([profileData, subscriptionData, preferences]) => {
      setProfile(profileData);
      setSubscription(subscriptionData);
      setMailPreferences(preferences);
    }).catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "Kontodaten konnten nicht geladen werden."));
  }, [user]);
  const saveProfile = async () => {
    if (!user || !profile) return;
    setBusy(true); setError("");
    try {
      const name = profile.name.trim();
      await updateProfile(user, { displayName: name });
      const saved = await apiRequest<Profile>(user, "v1/profile", { method: "PUT", body: JSON.stringify({ display_name: name }) });
      if (!closedPilot) await updateAccountName(user, name);
      setProfile(saved); setNotice("Dein Profil wurde gespeichert.");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Speichern fehlgeschlagen."); }
    finally { setBusy(false); }
  };
  const saveMailPreferences = async () => {
    if (!user) return;
    setBusy(true); setError("");
    try {
      const saved = await apiRequest<MailPreferences>(user, "v1/mail/preferences", { method: "PUT", body: JSON.stringify(mailPreferences) });
      setMailPreferences(saved); setNotice("Deine E-Mail-Auswahl wurde gespeichert.");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "E-Mail-Auswahl konnte nicht gespeichert werden."); }
    finally { setBusy(false); }
  };
  const exportData = async () => {
    if (!user || !profile) return;
    setBusy(true); setError("");
    try {
      const [currentRecipes, preferences, currentSubscription] = await Promise.all([
        apiRequest<import("@/lib/types").Recipe[]>(user, "v1/recipes"),
        apiRequest<Record<string, unknown>>(user, "v1/preferences"),
        apiRequest<Subscription>(user, "v1/subscription"),
      ]);
      const data = { profile, exportedAt: new Date().toISOString(), recipes: currentRecipes, preferences, subscription: currentSubscription };
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
      const anchor = document.createElement("a"); anchor.href = url; anchor.download = "kitchenmum-export.json"; anchor.click(); URL.revokeObjectURL(url);
      setNotice("Dein Datenexport wurde heruntergeladen.");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Export fehlgeschlagen."); }
    finally { setBusy(false); }
  };
  const deleteData = async () => {
    const deletionPrompt = closedPilot
      ? t("Dein KitchenMum-Konto, Rezepte und Einstellungen dauerhaft löschen? Melde dich dafür innerhalb der letzten fünf Minuten an.")
      : t("Alle KitchenMum-Profildaten, Rezepte und Einstellungen dauerhaft löschen? Dein Firebase-Anmeldekonto bleibt bestehen. Deine letzte Anmeldung darf höchstens fünf Minuten zurückliegen. Ein aktives Abo muss vorher auslaufen.");
    if (!user || !window.confirm(deletionPrompt)) return;
    setBusy(true); setError("");
    try {
      await apiRequest<void>(user, "v1/account", { method: "DELETE" });
      if (closedPilot) await deleteUser(user);
      else await deleteAccountDocument(user);
      setProfile(null); setSubscription(null);
      await signOut(auth);
      router.push("/");
      setNotice(closedPilot ? "Dein KitchenMum-Konto wurde gelöscht." : "Deine KitchenMum-Daten wurden gelöscht. Das Anmeldekonto bleibt bestehen.");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Löschen fehlgeschlagen."); }
    finally { setBusy(false); }
  };
  const logout = async () => {
    try { await closePilotSession(user); }
    finally { await signOut(auth); router.push("/"); }
  };
  return (
    <div className="page-content">
      <div className="page-heading"><div><span className="eyebrow">{t("Deine Daten & Einstellungen")}</span><h1>{t("Mein Konto")}</h1><p>{t("Verwalte dein Profil und deine KitchenMum Sammlung.")}</p></div></div>
      <div className="account-layout">
        <div className="account-main-column">
          <section className="panel">
          <div className="account-section-title"><span className="stat-icon"><UserRound size={18} /></span><div><h2>{t("Persönliche Angaben")}</h2><p>{t("Diese Angaben sind mit deinem Firebase-Konto verknüpft.")}</p></div></div>
          <div className="field"><label htmlFor="profile-name">{t("Name")}</label><input id="profile-name" value={profile?.name ?? user?.displayName ?? ""} onChange={(e) => setProfile((current) => current ? { ...current, name: e.target.value } : null)} maxLength={120} /></div>
          <div className="field"><label htmlFor="profile-email">{t("E-Mail-Adresse")}</label><input id="profile-email" type="email" value={user?.email ?? ""} readOnly /></div>
          <button className="btn-primary" onClick={() => void saveProfile()} disabled={busy || !profile}><Check size={16} /> {t("Änderungen speichern")}</button>
          <hr className="divider" />
          <div className="account-row"><div><strong>{t("Mitgliedschaft")}</strong><p>KitchenMum {t(subscriptionLabel(subscription))} · {t(subscription ? ({ free: "Kostenlos", trialing: "Testphase", active: "aktiv", past_due: "Zahlung ausstehend", cancelled: "Gekündigt", expired: "Abgelaufen" })[subscription.status] : "wird geladen")}</p></div><Link className="btn-secondary" href="/app/plan">{t("Abo ansehen")}</Link></div>
          <CancelSubscription subscription={subscription} onChange={setSubscription} />
          <hr className="divider" />
          <div className="account-section-title"><div><h2>{t("E-Mail-Begleitung")}</h2><p>{t("Transaktions- und Sicherheitsmails bleiben notwendig. Optionale Follow-ups erhältst du nur mit deiner Auswahl.")}</p></div></div>
          <label className="account-row"><span><strong>{t("Rezept-Follow-ups")}</strong><small>{t("Gelegentliche Tipps und Erinnerungen rund um deine Sammlung.")}</small></span><input type="checkbox" checked={mailPreferences.recipe_followups} onChange={(event) => setMailPreferences((current) => ({ ...current, recipe_followups: event.target.checked }))} /></label>
          <label className="account-row"><span><strong>{t("Produkt-Neuigkeiten")}</strong><small>{t("Updates zu neuen KitchenMum-Funktionen.")}</small></span><input type="checkbox" checked={mailPreferences.product_updates} onChange={(event) => setMailPreferences((current) => ({ ...current, product_updates: event.target.checked }))} /></label>
          <button className="btn-secondary" onClick={() => void saveMailPreferences()} disabled={busy}>{t("E-Mail-Auswahl speichern")}</button>
          </section>
          {user && (closedPilot ? <section className="panel"><h2>{t("Anmeldesicherheit")}</h2><p>{t("Bei der Anmeldung erhältst du einen zusätzlichen Code per E-Mail.")}</p></section> : <TotpMfaPanel user={user} />)}
        </div>
        <aside className="account-aside">
          <section className="panel"><ShieldCheck size={23} className="account-shield" /><h3>{t("Deine Sammlung gehört dir.")}</h3><p>{t("Profil, Rezepte, Einstellungen und Abo-Metadaten werden deinem angemeldeten Konto zugeordnet gespeichert.")}</p><button className="btn-secondary btn-full" onClick={() => void exportData()} disabled={busy || !profile}><Download size={16} /> {t("Meine Daten exportieren")}</button></section>
          <section className="panel account-delete-panel"><h3>{closedPilot ? t("Konto löschen") : t("KitchenMum-Daten löschen")}</h3><p>{closedPilot ? t("Entfernt dein Anmeldekonto, dein Profil, deine Rezepte und Einstellungen. Deine letzte Anmeldung darf höchstens fünf Minuten zurückliegen.") : t("Entfernt dein Profil, deine Rezepte und Einstellungen. Deine letzte Anmeldung darf höchstens fünf Minuten zurückliegen. Ein aktives Abo muss vorher auslaufen. Dein Firebase-Anmeldekonto bleibt erhalten.")}</p><button className="btn-danger-soft btn-full" onClick={() => void deleteData()} disabled={busy}>{closedPilot ? t("Konto endgültig löschen") : t("Meine App-Daten löschen")}</button></section>
          {closedPilot && <a className="btn-secondary btn-full" href="mailto:info@reglerproductions.com?subject=KitchenMum%20Pilot-Feedback">{t("Feedback zum Test senden")}</a>}
          <button className="btn-secondary btn-full logout-button" onClick={() => void logout()}><LogOut size={16} /> {t("Abmelden")}</button>
        </aside>
      </div>
      {(notice || error) && <div className={error ? "form-error" : "notice-bar"} role={error ? "alert" : "status"}><span>{t(error || notice)}</span><button className="btn-quiet" onClick={() => { setNotice(""); setError(""); }}>{t("Schließen")}</button></div>}
    </div>
  );
}

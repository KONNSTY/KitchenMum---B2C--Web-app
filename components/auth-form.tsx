"use client";

import { LanguageSelect, useLanguage } from "@/components/language";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, ChefHat, Mail, Sparkles } from "lucide-react";
import { FirebaseError } from "firebase/app";
import { createUserWithEmailAndPassword, deleteUser, getAdditionalUserInfo, getMultiFactorResolver, GoogleAuthProvider, signInWithEmailAndPassword, signInWithPopup, signOut, TotpMultiFactorGenerator, updateProfile, type MultiFactorError, type MultiFactorResolver, type User } from "firebase/auth";
import { auth, firebaseConfigured } from "@/lib/firebase";
import { apiRequest, closedPilot, publicSignup } from "@/lib/api";
import { ensureAccountDocument } from "@/lib/firestore-account";

async function authRequest<T>(user: User, path: string, init?: RequestInit) {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error("Die Anfrage konnte gerade nicht verarbeitet werden. Bitte versuche es später erneut."));
      controller.abort();
    }, 35_000);
  });
  try {
    // The deadline also covers Firebase's token refresh before fetch starts.
    return await Promise.race([
      apiRequest<T>(user, path, { ...init, signal: controller.signal }),
      deadline,
    ]);
  } finally {
    clearTimeout(timer);
  }
}

function recordTermsConsent(user: User, source: "email_signup" | "google_signup") {
  return authRequest(user, "v1/consents/terms", {
    method: "POST",
    body: JSON.stringify({ terms_version: "2026-12-22", source }),
  });
}

function signupErrorMessage(code: string) {
  switch (code) {
    case "auth/email-already-in-use":
    case "auth/account-exists-with-different-credential":
      return "Mit dieser E-Mail-Adresse konnte kein neues Konto angelegt werden. Wenn du schon ein Konto hast, melde dich an oder setze dein Passwort zurück.";
    case "auth/weak-password":
    case "auth/password-does-not-meet-requirements":
      return "Wähle ein stärkeres Passwort mit mindestens 8 Zeichen. Kombiniere Groß- und Kleinbuchstaben, Zahlen und Sonderzeichen.";
    case "auth/invalid-email":
      return "Prüfe, ob deine E-Mail-Adresse richtig geschrieben ist.";
    case "auth/network-request-failed":
      return "Die Verbindung wurde unterbrochen. Prüfe dein Internet und versuche es erneut.";
    case "auth/too-many-requests":
      return "Es gab zu viele Versuche. Warte kurz und probiere es erneut.";
    case "auth/popup-closed-by-user":
    case "auth/cancelled-popup-request":
      return "Die Google-Registrierung wurde abgebrochen. Versuche es erneut.";
    case "auth/popup-blocked":
      return "Der Browser hat das Google-Fenster blockiert. Erlaube Pop-ups für KitchenMum oder registriere dich mit E-Mail.";
    default:
      return "Die Registrierung konnte gerade nicht abgeschlossen werden. Bitte versuche es später erneut.";
  }
}

const appDestinations = ["/app", "/app/recipes", "/app/import", "/app/favorites", "/app/plan", "/app/account"];

export function AuthForm({ mode, next }: { mode: "login" | "signup"; next?: string | string[] }) {
  const destination = typeof next === "string" && appDestinations.includes(next) ? next : "/app";
  const nextQuery = destination === "/app" ? "" : `?next=${encodeURIComponent(destination)}`;
  const { t } = useLanguage();
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [mfaResolver, setMfaResolver] = useState<MultiFactorResolver | null>(null);
  const [mfaCode, setMfaCode] = useState("");
  const [emailChallenge, setEmailChallenge] = useState<string | null>(null);
  const signup = mode === "signup";
  const openApp = (authenticatedUser: User) => {
    if (closedPilot) {
      window.location.assign(destination);
    } else {
      // The Firestore mirror can be initialized again on the next sign-in.
      void ensureAccountDocument(authenticatedUser).catch(() => {});
      router.push(destination);
    }
  };
  const requestEmailCode = async (authenticatedUser: User) => {
    const challenge = await authRequest<{ challenge_id: string }>(authenticatedUser, "v1/pilot/code", { method: "POST" });
    setEmailChallenge(challenge.challenge_id);
    setMfaCode("");
    setMessage("Wir haben dir einen sechsstelligen Anmeldecode geschickt.");
  };
  const finishLogin = async (authenticatedUser: User) => {
    if (!authenticatedUser.emailVerified) {
      try {
        await authRequest(authenticatedUser, "v1/mail/verification", { method: "POST" });
        setMessage("Bitte bestätige zuerst deine E-Mail. Wir haben dir einen neuen Bestätigungslink geschickt.");
      } finally {
        await signOut(auth);
      }
    } else if (closedPilot) {
      await requestEmailCode(authenticatedUser);
    } else {
      openApp(authenticatedUser);
    }
  };
  const verifyEmailCode = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const user = auth.currentUser;
    if (!user || !emailChallenge) return;
    setLoading(true); setError("");
    try {
      await authRequest(user, "v1/pilot/verify", {
        method: "POST",
        body: JSON.stringify({ challenge_id: emailChallenge, code: mfaCode }),
      });
      openApp(user);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Der Anmeldecode konnte nicht bestätigt werden.");
    } finally { setLoading(false); }
  };
  const beginMfaChallenge = (reason: unknown) => {
    if (!(reason instanceof FirebaseError) || reason.code !== "auth/multi-factor-auth-required") return false;
    const resolver = getMultiFactorResolver(auth, reason as MultiFactorError);
    const hasTotp = resolver.hints.some((hint) => hint.factorId === TotpMultiFactorGenerator.FACTOR_ID);
    if (!hasTotp) {
      setError("Für dieses Konto ist ein nicht unterstützter zweiter Faktor eingerichtet.");
      return true;
    }
    setMfaResolver(resolver);
    setMfaCode("");
    setMessage("Gib den aktuellen Code aus deiner Authenticator-App ein.");
    return true;
  };
  const verifyMfaCode = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!mfaResolver || !/^\d{6}$/.test(mfaCode)) {
      setError("Bitte gib einen sechsstelligen Authenticator-Code ein.");
      return;
    }
    setLoading(true); setError("");
    try {
      const hint = mfaResolver.hints.find((item) => item.factorId === TotpMultiFactorGenerator.FACTOR_ID);
      if (!hint) throw new Error(t("TOTP-Faktor nicht verfügbar"));
      const assertion = TotpMultiFactorGenerator.assertionForSignIn(hint.uid, mfaCode);
      const credential = await mfaResolver.resolveSignIn(assertion);
      setMfaResolver(null);
      setMessage("");
      await finishLogin(credential.user);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Der Authenticator-Code konnte nicht bestätigt werden.");
    } finally { setLoading(false); }
  };
  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setMessage("");
    setLoading(true);
    let createdEmailUser: User | null = null;
    let consentRecorded = false;
    try {
      if (!firebaseConfigured) throw new Error(t("Firebase ist noch nicht vollständig konfiguriert."));
      if (signup) {
        const cleanName = name.trim();
        if (!termsAccepted) throw new Error(t("Bitte akzeptiere zuerst die Nutzungsbedingungen."));
        if (cleanName.length < 2 || cleanName.length > 120) throw new Error(t("Der Name muss zwischen 2 und 120 Zeichen lang sein."));
        const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
        createdEmailUser = credential.user;
        await updateProfile(credential.user, { displayName: cleanName });
        await recordTermsConsent(credential.user, "email_signup");
        consentRecorded = true;
        setMessage("Dein Konto wurde angelegt. Wir fordern den Bestätigungslink an.");
        await authRequest(credential.user, "v1/mail/verification", { method: "POST" });
        await signOut(auth);
        setMessage("Dein Konto ist angelegt. Bitte bestätige deine E-Mail über den Link, den wir dir geschickt haben, und melde dich danach an.");
      } else {
        const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
        await finishLogin(credential.user);
      }
    } catch (reason) {
      if (createdEmailUser && !consentRecorded) {
        try {
          await deleteUser(createdEmailUser);
        } catch {
          if (auth.currentUser === createdEmailUser) await signOut(auth).catch(() => {});
        }
      } else if (createdEmailUser) {
        setMessage("");
        if (auth.currentUser === createdEmailUser) await signOut(auth).catch(() => {});
        setError("Dein Konto wurde angelegt, aber die Bestätigungs-Mail konnte nicht abgeschlossen werden. Melde dich an, um sie erneut anzufordern.");
        return;
      }
      if (beginMfaChallenge(reason)) return;
      if (signup && reason instanceof FirebaseError) {
        setError(signupErrorMessage(reason.code));
        return;
      }
      if (!signup && reason instanceof FirebaseError && [
        "auth/invalid-credential",
        "auth/wrong-password",
        "auth/user-not-found",
      ].includes(reason.code)) {
        setError("E-Mail-Adresse oder Passwort stimmen nicht. Prüfe deine Eingaben, nutze „Passwort vergessen?“ oder registriere dich, wenn du noch kein Konto hast.");
        return;
      }
      setError(
        reason instanceof Error
          ? reason.message
          : "Das hat nicht geklappt. Bitte versuche es erneut.",
      );
    } finally {
      setLoading(false);
    }
  };
  const signInWithGoogle = async () => {
    setError(""); setMessage(""); setLoading(true);
    try {
      if (!firebaseConfigured) throw new Error(t("Firebase ist noch nicht vollständig konfiguriert."));
      if (signup && !termsAccepted) throw new Error(t("Bitte akzeptiere zuerst die Nutzungsbedingungen."));
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: "select_account" });
      const credential = await signInWithPopup(auth, provider);
      const newGoogleAccount = getAdditionalUserInfo(credential)?.isNewUser === true;
      const mustRecordConsent = newGoogleAccount || signup;
      if (mustRecordConsent && !termsAccepted) {
        if (newGoogleAccount) await deleteUser(credential.user);
        else await signOut(auth);
        throw new Error(t("Für ein neues Konto musst du zuerst die Nutzungsbedingungen akzeptieren."));
      }
      if (mustRecordConsent) {
        try {
          await recordTermsConsent(credential.user, "google_signup");
        } catch (reason) {
          if (newGoogleAccount) await deleteUser(credential.user);
          else await signOut(auth);
          throw reason;
        }
      }
      await finishLogin(credential.user);
    } catch (reason) {
      if (beginMfaChallenge(reason)) return;
      if (signup && reason instanceof FirebaseError) {
        setError(signupErrorMessage(reason.code));
        return;
      }
      setError(reason instanceof Error ? reason.message : "Google-Anmeldung fehlgeschlagen.");
    } finally { setLoading(false); }
  };
  return (
    <main className="auth-page">
      <div className="auth-art">
        <Image
          src="https://images.unsplash.com/photo-1556911220-bff31c812dba?w=1500&q=90"
          alt={t("Warme Küche mit hausgemachtem Essen")}
          fill
          priority
          sizes="50vw"
        />
        <div className="auth-quote">
          <span>
            <Sparkles size={15} /> {t("Für deine Lieblingsrezepte")}
          </span>
          <h2>{t("Die guten Rezepte verdienen einen festen Platz.")}</h2>
          <p>{t("Speichere, sortiere und mach sie zu deinen eigenen.")}</p>
        </div>
      </div>
      <div className="auth-card-wrap">
        <section className="auth-card">
          <LanguageSelect />
          <Link href="/" className="brand">
            <span className="brand-mark">
              <ChefHat size={20} />
            </span>
            <span>KitchenMum</span>
          </Link>
          <h1>
            {signup
              ? t("Willkommen in deiner Küche.")
              : t("Schön, dass du wieder da bist.")}
          </h1>
          <p>
            {signup
              ? closedPilot && !publicSignup ? t("Erstelle dein Konto mit der E-Mail-Adresse, für die du eine Einladung erhalten hast.") : t("Erstelle dein kostenloses Konto und sammle deine ersten Rezepte.")
              : t("Melde dich an und mach da weiter, wo du aufgehört hast.")}
          </p>
          {mfaResolver && (
            <form onSubmit={verifyMfaCode} className="mfa-challenge-form">
              <div className="field">
                <label htmlFor="mfa-code">{t("Authenticator-Code")}</label>
                <input id="mfa-code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={mfaCode} onChange={(event) => setMfaCode(event.target.value.replace(/\D/g, ""))} required autoFocus />
              </div>
              {error && <p className="form-error" role="alert">{t(error)}</p>}
              {message && <p className="form-message" role="status">{t(message)}</p>}
              <button className="btn-primary btn-full" type="submit" disabled={loading}>{loading ? t("Wird geprüft …") : t("Anmeldung abschließen")}</button>
              <button className="btn-quiet btn-full" type="button" disabled={loading} onClick={() => { setMfaResolver(null); setMfaCode(""); setMessage(""); setError(""); }}>{t("Zurück")}</button>
            </form>
          )}
          {emailChallenge && (
            <form onSubmit={verifyEmailCode} className="mfa-challenge-form">
              <div className="field">
                <label htmlFor="email-code">{t("E-Mail-Anmeldecode")}</label>
                <input id="email-code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={mfaCode} onChange={(event) => setMfaCode(event.target.value.replace(/\D/g, ""))} required autoFocus />
              </div>
              {error && <p className="form-error" role="alert">{t(error)}</p>}
              {message && <p className="form-message" role="status">{t(message)}</p>}
              <button className="btn-primary btn-full" type="submit" disabled={loading}>{t("Anmeldung abschließen")}</button>
              <button className="btn-quiet btn-full" type="button" disabled={loading} onClick={async () => {
                if (!auth.currentUser) return;
                setLoading(true); setError("");
                try { await requestEmailCode(auth.currentUser); }
                catch (reason) { setError(reason instanceof Error ? reason.message : "Ein neuer Code konnte nicht verschickt werden."); }
                finally { setLoading(false); }
              }}>{t("Neuen Code anfordern")}</button>
              <button className="btn-quiet btn-full" type="button" disabled={loading} onClick={async () => {
                setLoading(true);
                try {
                  await signOut(auth);
                  setEmailChallenge(null); setMfaCode(""); setMessage(""); setError("");
                } catch {
                  setError("Das hat nicht geklappt. Bitte versuche es erneut.");
                } finally { setLoading(false); }
              }}>{t("Zurück")}</button>
            </form>
          )}
          <button
            className="social-button"
            type="button"
            onClick={() => void signInWithGoogle()}
            disabled={loading}
            hidden={Boolean(mfaResolver || emailChallenge)}
          >
            <span className="google-mark">G</span> {signup ? t("Mit Google registrieren") : t("Mit Google anmelden")}
          </button>
          <div className="auth-divider" hidden={Boolean(mfaResolver || emailChallenge)}>
            <span>{t("oder mit E-Mail")}</span>
          </div>
          <form onSubmit={submit} hidden={Boolean(mfaResolver || emailChallenge)}>
            {signup && (
              <div className="field">
                <label htmlFor="auth-name">{t("Dein Name")}</label>
                <input
                  id="auth-name"
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t("Wie dürfen wir dich nennen?")}
                  required
                  minLength={2}
                  maxLength={120}
                />
              </div>
            )}
            <div className="field">
              <label htmlFor="auth-email">{t("E-Mail-Adresse")}</label>
              <span className="input-icon">
                <Mail size={16} />
                <input
                  id="auth-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="du@beispiel.de"
                  required
                />
              </span>
            </div>
            <div className="field">
              <label htmlFor="auth-password">{t("Passwort")}</label>
              <input
                id="auth-password"
                type="password"
                autoComplete={signup ? "new-password" : "current-password"}
                minLength={signup ? 8 : 6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={
                  signup ? t("Mindestens 8 Zeichen") : t("Mindestens 6 Zeichen")
                }
                required
              />
            </div>
            {!signup && (
              <button
                type="button"
                className="forgot-link"
                disabled={loading}
                onClick={() => {
                  setLoading(true);
                  setError("");
                  setMessage("");
                  if (!email.trim()) {
                    setError("Gib zuerst deine E-Mail-Adresse ein.");
                    setLoading(false);
                    return;
                  }
                  if (!firebaseConfigured) {
                    setError("Firebase ist noch nicht vollständig konfiguriert.");
                    setLoading(false);
                    return;
                  }
                  void fetch("/api/mail/password-reset", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ email: email.trim() }),
                    signal: AbortSignal.timeout(30_000),
                  })
                    .then((response) => {
                      if (!response.ok) throw new Error();
                      setMessage("Wenn ein Konto zu dieser Adresse existiert, erhältst du eine E-Mail zum Zurücksetzen des Passworts.");
                    })
                    .catch(() => setError("Die Anfrage konnte gerade nicht verarbeitet werden. Bitte versuche es später erneut."))
                    .finally(() => setLoading(false));
                }}
              >
                {t("Passwort vergessen?")}
              </button>
            )}
            <div className="auth-terms">
              <input
                id="auth-terms"
                type="checkbox"
                checked={termsAccepted}
                onChange={(event) => setTermsAccepted(event.target.checked)}
                required={signup}
              />
              <div>
                <label htmlFor="auth-terms">
                  {signup ? t("Ich akzeptiere die Nutzungsbedingungen.") : t("Falls mit Google ein neues Konto entsteht, akzeptiere ich die Nutzungsbedingungen.")}
                </label>
                <p>
                  <Link href="/agb">{t("AGB")}</Link> ·{" "}
                  <Link href="/datenschutz">{t("Datenschutzhinweise")}</Link>{t(". Mit der Registrierung wird noch kein kostenpflichtiges Abo geschlossen.")}
                </p>
              </div>
            </div>
            {error && (
              <p className="form-error" role="alert">
                {t(error)}
              </p>
            )}
            {message && (
              <p className="form-message" role="status">
                {t(message)}
              </p>
            )}
            <button
              className="btn-primary btn-full auth-submit"
              type="submit"
              disabled={loading}
            >
              {loading
                ? t("Einen Moment …")
                : signup
                  ? t("Kostenloses Konto erstellen")
                  : t("Anmelden")}
            </button>
          </form>
          <p className="auth-switch">
            {signup ? t("Du hast schon ein Konto?") : t("Noch kein Konto?")}{" "}
            <Link href={`${signup ? "/login" : "/signup"}${nextQuery}`}>
              {signup ? t("Jetzt anmelden") : t("Kostenlos registrieren")}
            </Link>
          </p>
          <p className="auth-legal">
            {signup
              ? t("Dein Konto wird mit Firebase Auth geschützt. Deine Rezepte und Profildaten werden in deiner KitchenMum-Datenbank gespeichert.")
              : t("Melde dich mit deinem Firebase-Konto an. Deine Daten bleiben deinem Konto zugeordnet.")}
          </p>
          <p><Link href="/hilfe">{t("Hilfezentrum")}</Link></p>
          <Link href="/" className="back-link">
            <ArrowLeft size={15} /> {t("Zurück zur Startseite")}
          </Link>
        </section>
      </div>
    </main>
  );
}

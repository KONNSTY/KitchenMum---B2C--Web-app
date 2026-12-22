import { PLUS_CREDIT_NOTICE, PLUS_INTRO_PRICE, PLUS_RENEWAL_NOTICE } from "@/lib/billing";

export type HelpArticle = {
  id: string;
  category: string;
  title: string;
  keywords: string[];
  answer: string;
  href: string;
};

const pilot = process.env.NEXT_PUBLIC_KITCHENMUM_CLOSED_PILOT === "true";
const inviteOnly = pilot && process.env.NEXT_PUBLIC_KITCHENMUM_PUBLIC_SIGNUP !== "true";
const checkout = !pilot && process.env.NEXT_PUBLIC_BILLING_CHECKOUT_ENABLED === "true";

const groups = {
  "Konto & Anmeldung": [
    ["registrierung", "Wie erstelle ich ein Konto?", "registrierung registrieren anmelden anmeldung signup register login einladung", inviteOnly
      ? "Der geschlossene Test ist nur mit Einladung zugänglich. Registriere dich mit der eingeladenen E-Mail-Adresse und öffne den Bestätigungslink in deinem Postfach."
      : "Öffne die Registrierung und erstelle ein Konto. Bestätige deine E-Mail-Adresse, falls du dazu aufgefordert wirst. Mit der Registrierung wird kein kostenpflichtiges Abo abgeschlossen.", "/signup"],
    ["passwort", "Ich habe mein Passwort vergessen", "passwort kennwort password zurücksetzen reset vergessen", "Gib unter „Anmelden“ deine E-Mail-Adresse ein und wähle „Passwort vergessen?“. Öffne den Link aus der E-Mail und vergib ein neues Passwort. Prüfe auch den Spamordner.", "/login"],
    ["bestaetigung", "Die Bestätigungsmail kommt nicht an", "bestätigungsmail verifizierung verifizieren bestätigungslink spam mail email e-mail postfach", "Prüfe E-Mail-Adresse und Spamordner. Wenn die Anmeldung eine erneute Zusendung anbietet, öffne den neuesten Bestätigungslink. Falls die Nachricht fehlt, kontaktiere den Support.", "/login"],
    ["anmeldecode", "Mein Anmeldecode fehlt oder funktioniert nicht", "anmeldecode code sicherheitscode 2fa mfa authenticator totp otp zweifaktor", pilot
      ? "Nach der Anmeldung erhältst du einen zusätzlichen Code per E-Mail. Prüfe den Spamordner. Falls der letzte Code abgelaufen ist, fordere einen neuen an."
      : "Wenn die Zwei-Faktor-Anmeldung eingerichtet ist, verwende den aktuellen Code aus deiner Authenticator-App. Prüfe die automatische Uhrzeit am Gerät. Bei Zugriffsverlust hilft der Support.", "/login"],
    ["profil", "Profil und E-Mail-Benachrichtigungen verwalten", "name profil konto account einstellungen newsletter benachrichtigungen abmelden logout", "Unter Einstellungen kannst du deinen Namen und optionale E-Mails verwalten. Die Anmelde-E-Mail wird dort angezeigt. Wenn du sie ändern möchtest, wende dich an den Support.", "/app/account"],
  ],
  "Abo & Zahlung": [
    ["tarife", "Was ist in Free und Plus enthalten?", "free plus abo abonnement preis preise kosten kostenlos tarif testabo upgrade probeabo subscription", pilot
      ? "Im geschlossenen Pilot ist der Checkout deaktiviert. Die angezeigten Rezept- und Importfunktionen stehen eingeladenen Testkonten zur Verfügung."
      : `Mit Free speicherst du bis zu 30 Rezepte. Du erhältst einmalig drei kostenlose KI-Importe. Plus erhöht den Speicherumfang und das Importkontingent. Das Plus-Testabo kostet ${PLUS_INTRO_PRICE} für die ersten 14 Tage. ${PLUS_RENEWAL_NOTICE}`, "/app/plan"],
    ["checkout", "Wie buche ich Plus oder prüfe die Freischaltung?", "checkout buchen abschließen freischaltung aktivierung zahlungsbestätigung upgrade", checkout
      ? "Öffne „Abo & Vorteile“ und starte den Stripe-Checkout. Prüfe nach der Rückkehr deinen Abo-Status und lade die Seite bei Bedarf neu. Falls Plus trotz bestätigter Zahlung fehlt, kontaktiere den Support."
      : "Der Checkout ist derzeit deaktiviert. Den aktuellen Status findest du unter „Abo & Vorteile“.", "/app/plan"],
    ["rechnung", "Wo finde ich Rechnungen und die Zahlungsart?", "rechnung rechnungen beleg quittung invoice zahlungsart karte kreditkarte stripe", "Öffne „Abo & Vorteile“ und dann „Abo verwalten“, wenn dein Stripe-Abo verbunden ist. Im Stripe-Portal findest du deine Rechnungen und die Zahlungsart.", "/app/plan"],
    ["zahlung", "Was tun bei einer fehlgeschlagenen oder doppelten Zahlung?", "zahlung zahlungen fehlgeschlagen abgelehnt abbuchung doppelt belastung ausstehend bezahlt payment", "Prüfe bei vorhandenem Stripe-Abo den Status und die Zahlungsart unter „Abo & Vorteile“ → „Abo verwalten“. Bei einer doppelten oder unklaren Abbuchung kontaktiere den Support. Lass Karten- und Bankdaten weg.", "/app/plan"],
    ["kuendigung", "Wie kündige ich mein Abo?", "kündigen kündige kündigst gekündigt kündigung kündigungsbestätigung beenden laufzeit verlängerung cancel", "Nutze das Kündigungsformular oder verwalte dein Stripe-Abo unter „Abo & Vorteile“. Bei einer Kündigung bleibt Plus bis zum Ende der laufenden Abrechnungsperiode verfügbar. Prüfe die Bestätigung und das Datum.", "/kuendigung"],
    ["widerruf", "Widerruf und Rückerstattung", "widerruf widerrufen rückerstattung erstattung zurückerstattung refund geld", "Die Widerrufsseite erklärt den vorgesehenen Ablauf und nennt die Kontaktdaten. Bei einer individuellen Rückerstattungsfrage kontaktiere den Support.", "/widerruf"],
  ],
  "Rezepte & Import": [
    ["rezepte", "Wie erstelle, bearbeite und lösche ich Rezepte?", "rezept rezepte erstellen bearbeiten speichern ändern entfernen manuell löschen rezeptbuch", "Öffne „Rezept hinzufügen“, um ein Rezept anzulegen. Für Änderungen oder zum Löschen öffnest du das Rezept über „Meine Rezepte“. Prüfe den Entwurf und speichere deine Änderungen.", "/app/recipes"],
    ["textimport", "Wie übernehme ich ein Rezept aus Instagram oder TikTok?", "import importieren instagram tiktok link video reel caption rezepttext einfügen entwurf", "Kopiere die Zutaten und Zubereitung aus dem Beitrag und füge sie unter „Rezept hinzufügen“ ein. Eine URL hilft als Quellenangabe. Bei einem reinen Link ergänze Zutaten und Schritte selbst.", "/app/import"],
    ["ki-import", "KI-Import und tägliche Credits", "ki ki-import credits credit guthaben limit kontingent azure", pilot
      ? "Du hast einmalig drei kostenlose KI-Importe. Entwürfe ohne KI sind kostenlos. Prüfe den Entwurf vor dem Speichern."
      : `Drei KI-Importe sind kostenlos. Maximal zehn pro UTC-Tag, Wiederholungen sind kostenlos. ${PLUS_CREDIT_NOTICE} Wenn der KI-Import ausfällt, kannst du einen Entwurf ohne KI erstellen. Prüfe Mengen, Garzeiten und Schritte vor dem Speichern.`, "/app/import"],
    ["suche", "Rezepte suchen und nach Kategorien filtern", "suche suchen filter filtern kategorie kategorien sortieren finden", "Öffne „Meine Rezepte“ und verwende die Suche oder die Kategorien. Prüfe bei fehlenden Treffern, ob ein Filter aktiv ist.", "/app/recipes"],
    ["favoriten", "Wie nutze ich meine Favoriten?", "favorit favoriten merkliste merken herz lieblingsrezepte favorites", "Markiere Lieblingsrezepte mit dem Herz. Unter „Favoriten“ findest du die markierten Rezepte. Tippe erneut auf das Herz, um die Markierung zu entfernen.", "/app/favorites"],
    ["kochmodus", "Wie öffne ich den Kochmodus?", "kochmodus kochansicht kochen schritte zubereitung", "Öffne ein gespeichertes Rezept und starte den Kochmodus. Dort kannst du die Zubereitung Schritt für Schritt durchgehen.", "/app/recipes"],
  ],
  "Daten & Datenschutz": [
    ["export", "Wie exportiere ich meine Daten?", "export exportieren download sicherung herunterladen json", "Öffne Einstellungen und wähle „Meine Daten exportieren“. Du erhältst eine JSON-Datei mit deinen Daten. Bewahre sie geschützt auf.", "/app/account"],
    ["loeschen", "Wie lösche ich mein Konto oder meine App-Daten?", "kontolöschung löschung löschen delete", pilot
      ? "Unter Einstellungen wählst du „Konto endgültig löschen“. Melde dich dafür innerhalb der letzten fünf Minuten an. Die Aktion entfernt dein Anmeldekonto und deine KitchenMum-Daten."
      : "Unter Einstellungen wählst du „Meine App-Daten löschen“. Melde dich dafür innerhalb der letzten fünf Minuten an und lasse ein aktives Abo vorher auslaufen. Dein Firebase-Anmeldekonto bleibt bestehen.", "/app/account"],
    ["datenschutz", "Datenschutz, Cookies und private Daten", "datenschutz auskunft cookie cookies tracking privacy personenbezogen", "Die Datenschutzhinweise erläutern die Verarbeitung und nennen die Kontaktstelle für Datenschutzanfragen. Deine Cookie-Auswahl kannst du über „Cookie-Einstellungen“ im Seitenfuß ändern.", "/datenschutz"],
  ],
  "Technische Hilfe": [
    ["fehler", "Die App lädt nicht oder Änderungen fehlen", "fehler störung lädt laden funktioniert bug browser synchronisierung verschwunden problem", "Prüfe die Internetverbindung, lade die Seite neu und stelle sicher, dass du im richtigen Konto angemeldet bist. Falls der Fehler bleibt, nenne dem Support Funktion, Browser und Fehlermeldung ohne vertrauliche Angaben.", "/hilfe#kontakt"],
  ],
} as const;

export const helpArticles: HelpArticle[] = Object.entries(groups).flatMap(([category, entries]) =>
  entries.map(([id, title, keywords, answer, href]) => ({ id, category, title, keywords: keywords.split(" "), answer, href })),
);

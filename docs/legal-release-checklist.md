# KitchenMum legal release checklist

This is an implementation handoff for the prototype. It is not a legal sign-off.

## Prüfstand 22. Dezember 2026

**Öffentlicher Verkauf bleibt gesperrt.** Der geschlossene Pilot wurde auf den VPS ausgerollt. Das [Abnahmeprotokoll](vps-abnahme-2026-12-22.md) trennt Live-Tests, isolierte Vertragsprüfungen und die ausstehende Stripe-Sandbox. Firmengründung und Steuern sind zurückgestellt.

### Erledigt und lokal geprüft

- [x] Die [Standardfassung](legal-archive/2026-12-22-standard.md) und die [Pilotfassung mit KI](legal-archive/2026-12-22-pilot-ai.md) der deutschen Entwürfe sind archiviert. Die API hat die Versionskennung 2026-12-22 unter der Anwendungsrolle in PostgreSQL gespeichert. Das Archiv belegt keine Zustimmung einer bestimmten Person.
- [x] Öffentliche Formulare unter /widerruf und /kuendigung mit Bestätigung, Belegdownload und alternativer E-Mail-Adresse. Im geschlossenen Test bleiben die Formulare deaktiviert. Grundlage sind [§ 356a BGB](https://www.gesetze-im-internet.de/bgb/__356a.html), [§ 312k BGB](https://www.gesetze-im-internet.de/bgb/__312k.html) und [§ 357 BGB](https://www.gesetze-im-internet.de/bgb/__357.html).
- [x] Die Migration 014 legt jede Erklärung und zwei Mailaufträge in einer Transaktion ab. Der öffentliche Weg bestätigt den Eingang. Er ändert kein Abo allein anhand unbestätigter Formularangaben. Den authentifizierten Stripe-Kündigungsweg separat behandeln.
- [x] Firebase Identity Platform meldet MFA und TOTP als ENABLED, ein benachbartes Zeitintervall ist zugelassen. Kein Zwang zur Einrichtung. Der geschlossene Pilot nutzt weiter E-Mail-Codes. Explizites NEXT_PUBLIC_FIREBASE_TOTP_ENABLED=false deaktiviert das Einrichtungsmenü.
- [x] KI-Import mit HTTPS, ohne Redirects, 35 Sekunden Gesamtzeit, höchstens 128 KiB Antwort und strukturierten Rezeptdaten. Vorläufige Limits je Stunde sind zehn Anfragen je Konto und 60 insgesamt pro Betriebsmodus. Kein Nachweis über Azure-Kosten, Inhaltsfilter oder eine tatsächliche Modellantwort.

### Technische Nachweise

- 75 Backend-Tests und zwei Sprachtests bestanden. Eine Warnung betrifft den verwendeten Starlette-Testclient. Die Stripe-, KI- und Mailtests verwenden Testdaten oder simulierte Dienste.
- PostgreSQL mit frischem Schema und Migrationen 008 bis 014. Drei SQL-Tests bestanden. Der Pilot-Integrationstest prüft E-Mail-Code, Wiederholsperre, Cookie, Zustimmung, Profil, Rezeptanlage, Favorit, Löschung und Abmeldung. Firebase-Identität und Mailversand simuliert.
- Lokale Firebase Auth- und Firestore-Emulatoren mit Java 25. Anlegen, Umbenennen und Löschen des Profils erfolgreich. Änderung des Abo-Plans durch den Client und anonymer Lesezugriff wurden erwartungsgemäß abgewiesen.
- TypeScript, Pilot-Build und Build ohne Pilot erfolgreich. ESLint ohne Fehler mit einer Warnung zum vollständigen Neuladen nach dem Pilotlogin. Lokale Testkopien wegen iCloud-Platzhaltern. Vor Auslieferung den finalen Git-Stand in CI reproduzieren.
- Chrome bei 390 und 1440 Pixeln. Startseite, Rechtsseiten, Login, Registrierung, Weiterleitung aus /app und /app/import. Widerruf sowie ordentliche und außerordentliche Kündigung jeweils aus dem Footer aufgerufen. Sechs Downloads geprüft, zwölf Mailaufträge vom Testworker mit simuliertem Versand abgearbeitet.

### Wiederholung in einer isolierten Testumgebung

1. Im Backend mit den gesperrten Abhängigkeiten `python -m pytest -q` aufrufen. Im Projektstamm `node --test tests/*.test.mjs` ausführen.
2. In einer separaten Python-Umgebung mit Backend-Abhängigkeiten und pgserver 0.1.4 aus dem Projektstamm `python tests/release_postgres.py` aufrufen. Der Test erzeugt einen temporären Cluster.
3. Mit Java 25 und Firebase CLI `firebase emulators:exec --project demo-kitchenmum --only auth,firestore "node tests/firebase-emulator.mjs"` ausführen.
4. Für `KITCHENMUM_QA_LOCAL=true node tests/contracts-browser.mjs` Chrome und Playwright bereitstellen. Auf 127.0.0.1 Port 38934 den Build ohne Pilot mit ausschließlich lokalem Backend, frischer Testdatenbank und abgefangenem SMTP betreiben. Niemals gegen produktive Dienste ausführen.

### Vor Verkaufsfreigabe

- [x] Migrationen 013 und 014 angewendet, API, Frontend und Worker aktualisiert. Sechs Vertragsmails im QA-Postfach bestätigt.
- [ ] Vor Verkaufsstart Mailworker aktivieren. Zustellung an den Betreiber und Bearbeitungszeiten prüfen.
- [ ] Eingehende Vorgänge anhand der Referenz in app.contract_notices unter einer berechtigten Betreiberrolle zuordnen. Fristen ab Eingang beachten. Vertragsende beziehungsweise Erstattung durchführen und bestätigen. Erst dann resolved_at setzen. Ungeklärte Vorgänge, Mailwarteschlange und Löschfristen regelmäßig prüfen.
- [ ] [Stripe-Sandbox](billing-sandbox.md) einschließlich [Bestellabschluss](https://www.gesetze-im-internet.de/bgb/__312j.html), Wiederholungszahlung, Kündigung und Erstattung Ende zu Ende prüfen. Die rechtlichen Entwürfe mit dem endgültigen Angebot abgleichen.
- [x] Firebase-MFA und Pilotanmeldung mit echten QA-Konten geprüft. Live-Regeln abgeglichen.
- [ ] Geräteverlust und Wiederherstellung testen.
- [x] Firestore-Abo-Felder mit Migration 013 abgestimmt. Am 22.12.2026 mit Auth und Firestore im Emulator getestet und ausschließlich die Regeln für kitchenmum-app veröffentlicht. Rückvergleich identisch. Profiländerung mit synchronisierten Abo-Daten erlaubt, clientseitige Tarif-, Zeit- und Kündigungsänderungen abgewiesen.
- [ ] Azure-Region, Modellbereitstellung, Filter, Protokollierung und Kostenalarme im Anbieterzugang belegen. Kein abgeschlossener Deep Scan und keine externe Rechtsfreigabe.
- [ ] [Anbieterangaben](https://www.gesetze-im-internet.de/ddg/__5.html), [DSGVO](https://eur-lex.europa.eu/legal-content/DE/TXT/?uri=CELEX:32016R0679), Verträge, Speicherfristen und [§ 25 TDDDG](https://www.gesetze-im-internet.de/ttdsg/__25.html) abschließend prüfen.

## Confirm operator details

- Recheck the business name, legal form, service address, email and phone against the current Regler Productions imprint.
- Confirm whether a commercial register entry, VAT ID, tax ID or competent supervisory authority must be listed for KitchenMum.
- Confirm whether a data protection officer is required and who handles consumer requests.

## Confirm processing before enabling production services

- VPS: hosting company, country/region, access controls, backups, log fields and retention, deletion and incident process.
- Firebase Authentication: actual account region, contracting entity, subprocessors, DPA and transfer safeguards.
- Stripe: contracting Stripe entity, data roles, payment methods, billing period, VAT-inclusive price, renewal, confirmation email, customer portal and a working cancellation path.
- Azure AI Foundry: selected model/deployment and region, retention/logging settings, training use, subprocessors, DPA, transfer safeguards and deletion behavior for screenshots, recipe text and model output.
- User uploads: file size/type limits, malware checks, storage location, retention, deletion and whether screenshots are retained after extraction.
- Cookies: inventory actual cookies/local storage and SDKs, classify each purpose, implement consent-gated loading, and verify reject/withdraw behavior before activating any optional service.

## Current prototype facts

- Firebase Auth, the Python API, and VPS PostgreSQL now process account and recipe data. Confirm disclosures, hosting location, legal bases, and retention before public account registration.
- The closed pilot can send recipe text to Azure AI Foundry. Verify the public UI flag, API flag, deployment and contract together. Screenshot upload is unavailable.
- Stripe Checkout, signed webhook handling, subscription mirroring and the customer portal are implemented but both the public and backend checkout gates remain disabled. No payment can be accepted until the Stripe account catalog and webhook are configured and verified.
- Supabase is not connected; PostgreSQL and the API run on the VPS. Object storage and offsite backups are not configured.
- No analytics or marketing service is currently connected. The preference interface records a local UI choice only.
- Agrave Pro is self-hosted under the SIL Open Font License; this avoids a Google Fonts request from the user's browser.
- The Figma capture helper is development-only. Production builds do not load its external script.

## Sources reviewed for the prototype

- German Digital Services Act (DDG), § 5: provider information.
- TDDDG, § 25: storage/access on end-user devices.
- German Civil Code (BGB), §§ 312j and 312k: online ordering and cancellation interface.
- GDPR, Articles 6, 13, 28 and 44: lawful basis, transparency, processors and international transfers.

## Product launch gate

Do not activate account sync, payment collection, AI image/text processing, analytics or advertising until the corresponding provider contract, data flow, retention, user notice and required consent/order/cancellation flows are configured and reviewed.

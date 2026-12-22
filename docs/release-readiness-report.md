# KitchenMum prototype release readiness

Stand: 2026-11-30  
Ausgangsrevision: `98141ff4f8fdbcde4b91031265bbeab08f30b443`  
Ziel: geschlossener Live-Test mit echten Konten und Sandbox-Zahlungen; Azure-AI-Modell bleibt austauschbar und wird noch nicht produktiv verbunden.

## Umsetzungsstand nach Milestone 2 (30. November 2026)

### Release-Stand am 12. Dezember 2026

Die öffentliche HTTPS-Startseite ist erreichbar. Die .com-Registry antwortet für `kitchenmum.com` mit HTTP 200, die Hauptdomain liefert per HTTPS HTTP 200 und `www` leitet mit HTTP 308 auf die Hauptdomain um. Auf dem VPS liefern die API-Endpunkte `/health/live` und `/health/ready` jeweils HTTP 200. App, API und PostgreSQL laufen.

Die Freigabe für externe Tester und echte Zahlungen bleibt offen. Stripe-Checkout, Billing-Reconciliation und der Mail-Worker sind deaktiviert. Stripe-API-Schlüssel und Webhook-Signaturgeheimnis fehlen in der API-Konfiguration. Die drei produktiven `.env`-Dateien auf dem VPS gehören `root:root` und haben Modus `0600`. Für den angeforderten verwalteten Codex-Security-Scan liegt kein bestätigter Abschluss vor.

Stripe-Live-Pilot: Ein KitchenMum-spezifisches Kundenportal mit Kündigung zum Laufzeitende und eine deaktivierte Live-Webhook-Destination sind jetzt in Stripe angelegt. Der öffentliche Endpunkt weist Anfragen ohne gültige Signatur ab. Live-Katalog, geschützte Einrichtung der Zugangsdaten, Freischaltung für das Testkonto und der echte Kauf- und Kündigungstest stehen aus.

**Release-Entscheidung bleibt NO-GO für externe Tester und Zahlungen.** Der Checkout ist in Frontend und Backend gesperrt. Der SMTP-Transport ist bis zum eigenen Postfach getestet. Für die Abnahme der Anwendungs-Mails fehlen Firebase-Admin-Zugang und die öffentliche HTTPS-Linkbasis. Stripe-Sandbox, Identity-Platform-TOTP und die rechtliche Freigabe bleiben offen.

Nachprüfung am 4. Dezember 2026: Frontend, API und PostgreSQL waren auf dem VPS healthy. Die KitchenMum-Subdomain zeigte weiterhin auf das KAS-Webhosting. Der Stripe-Connector verlangte eine erneute Anmeldung. Die Firebase-Abfrage lief in ein Timeout, daher wurde der aktuelle Firebase-Projektstatus nicht erneut bestätigt.

Domain-Nachtrag am 4. Dezember 2026: ALL-INKL hat die Bestellung von `kitchenmum.com` angenommen. In der neuen DNS-Zone zeigen Hauptdomain und `www` per A-Record auf `169.58.121.93`. Caddy leitet HTTP zu HTTPS um, bedient die Hauptdomain über das KitchenMum-Frontend und leitet `www` zur Hauptdomain um. Konfigurationsprüfung und Verbindung vom Proxy zum Frontend waren erfolgreich. Die `.com`-Registry meldete weiterhin `NXDOMAIN`, daher war das öffentliche Zertifikat noch nicht ausstellbar. Stripe-Webhook und Firebase-Links bleiben bis zum öffentlichen HTTPS-Test offen.

Stripe-Nachtrag am 4. Dezember 2026: Im Chrome-Dashboard wurde die separate Sandbox `KitchenMum` ohne Kopie des Live-Kontos angelegt. `KitchenMum Plus` enthält nachweislich zwei EUR-Testpreise: 4,99 € je 30 Tage und 39,96 € pro Jahr. Beide Preis-IDs sind in der geschützten VPS-Konfiguration hinterlegt. Die Kurzlaufzeit weicht bewusst vom Text „monatlich“ in der bisherigen App ab, der vor Freigabe auf „alle 30 Tage“ umgestellt werden muss. Kundenportal, API-Schlüssel, Webhook und Kauf-, Verlängerungs- und Kündigungstests sind offen. Checkout bleibt gesperrt.

### Fertig implementiert

- Stripe Checkout, Customer Portal, signaturgeprüfter Webhook und serverautoritatives PostgreSQL-Abo-Mirror;
- Monats-/Jahrespreis-Konfiguration ausschließlich über Server-Secrets;
- Kündigung zum Periodenende wird im lokalen Abozustand abgebildet;
- Checkout-Race-Guard mit persistierter offener Session, Stripe-Idempotency-Key und Löschsperre bei Stripe-Zuordnung;
- Free-Limit (30 Rezepte) und Plus-/KI-Entitlements serverseitig;
- Transaktionsmail-Adapter für Verifizierung und Passwort-Reset mit erzwungener `reglerproductions.com`-Absenderdomain;
- dokumentierte Opt-ins sowie eine idempotente, least-privilege Mail-Outbox für Abo-, Kündigungs-, Zahlungsfehler- und 14-Tage-Rezept-Follow-ups; SMTP TLS/Auth ist verifiziert, der Worker bleibt bis zum kontrollierten Zustelltest deaktiviert;
- Azure-AI-Foundry-Port mit deaktivierter Konfiguration, validiertem JSON-Contract und warmem Mutter-/Oma-Systemprompt;
- Firebase-TOTP-Enrollment, Re-Authentifizierung, Login-Challenge und Abmeldung hinter einem standardmäßig deaktivierten Feature-Flag;
- AGB-Einwilligungsnachweis pro Version; neue Google-Konten ohne Zustimmung werden zurückgerollt;
- getrennte Browser- und Backend-Freigabeschalter für Stripe Checkout; ohne beide Schalter ist kein Kauf möglich;
- idempotenter Stripe-Reconciliation-Worker mit eigener Least-Privilege-Datenbankrolle; bis zum Sandbox-E2E deaktiviert;
- öffentliche Rechts-/Datenschutztexte an den tatsächlichen technischen Stand angepasst; fachliche Rechtsprüfung bleibt erforderlich;
- Security Header, Request-Größen-/Timeout-Grenzen, RLS/FORCE RLS und Secret-Grenzen;
- reproduzierbares, unprivilegiertes Next-16-Standalone-Frontend-Image mit Loopback-only-Compose-Vorlage und Healthcheck;
- lokaler systemd-Gesundheitscheck für Frontend, API, PostgreSQL und beide Worker im Fünf-Minuten-Takt;
- täglicher atomarer PostgreSQL-Custom-Format-Dump mit Archivvalidierung und Dateimodus `0600`;
- Live-Migrationen 004–011 nach verifizierten Datenbankbackups; aktueller API-Container meldet live/ready `200`.

### Verifizierte aktuelle Evidenz

| Prüfung | Ergebnis |
| --- | --- |
| VPS `kitchenmum-api` | healthy |
| `/health/live`, `/health/ready` | 200 / 200 |
| PostgreSQL Migrationen 006–011 | Checkout-/Attempt-Spalten, Consent, Mail-Outbox, Billing-Reconciliation und persistenter Request-Limiter vorhanden |
| Backend Contract Smoke im laufenden Container | Pass, 22 FastAPI-Routen |
| Backend Unit-, Security-, Reconciliation-, Rate-Limit- und Template-Tests | 23/23 Pass (erneut am 30.11.2026) |
| Targeted Frontend-ESLint durch unabhängigen QA-Strang | Pass |
| Frisches PostgreSQL-17-Schema (synthetisch) | Pass: 5 Checkout-/Attempt-Spalten, 1 Consent-Tabelle |
| CI-Workflow | implementiert; erster GitHub-Lauf noch offen |
| Aktueller isolierter Linux-Lauf | Pass: ESLint, TypeScript, Next-16-Production-Build mit 18 statischen Seiten |
| Frontend-Container | Pass: Standalone-Image gebaut, unprivilegierter Benutzer, Loopback-Smoke 200 und Security Header |
| VPS Frontend-Deployment | healthy auf `127.0.0.1:3002`; privater API-Ready-Check 200; Billing/TOTP deaktiviert |
| PostgreSQL Restore-Probe | Pass: Custom-Format-Backup vollständig auf PostgreSQL 17 restauriert; Kernzählwerte und RLS stimmen |
| Lokales Monitoring | systemd-Timer aktiv/aktiviert; manueller Vollcheck erfolgreich für HTTP, Frontend, API, PostgreSQL und beide Worker |
| Automatische Backups | täglicher Timer aktiv/aktiviert; atomarer `0600`-Dump und doppelte Archivvalidierung erfolgreich; 14-Tage-Retention beibehalten |
| Produktionsserver-Smoke | Pass: `/`, Login, Signup, AGB, Datenschutz und `/app` liefern 200; Security Header vorhanden |
| High-Signal-Secret-Review | keine eingebetteten Stripe-/Webhook-/SMTP-/Azure-Secrets oder privaten Schlüssel gefunden |
| ReglerProductions Mail-E2E | SMTPS TLS/Auth erfolgreich; eindeutig markierte QA-Mail gesendet und read-only per IMAPS im eigenen Postfach gefunden |

### Noch offene Release-Blocker

1. **Recht/Produkt:** AGB, Datenschutz und Release-Checkliste beschreiben jetzt den tatsächlichen deaktivierten Stripe-/Azure-Stand. Anbieter-, Steuer-, Widerrufs-, Bestell- und Datenschutzangaben brauchen weiterhin fachliche/juristische Freigabe, bevor Checkout oder öffentliche Registrierung aktiviert werden.
2. **Stripe:** Die separate Sandbox, das Produkt und die zwei EUR-Testpreise sind eingerichtet. Portal, Webhook-Ziel, Restricted Key und E2E-Test fehlen.
3. **Öffentliches Hosting:** DNS, HTTPS und die Weiterleitung von `www` sind bestätigt. Die Stripe-Webhook-Zustellung und die Firebase-Links über die öffentliche Domain stehen zur End-to-End-Abnahme aus.
4. **Mail:** Outbox, Retry, Abo-/Kündigungs-/Payment-Failure-Templates und Opt-in-Follow-up-Scheduler sind implementiert und mit getrennter Worker-Rolle deployt. ReglerProductions SMTPS auf Port 465 ist serverseitig konfiguriert; TLS, Login, Versand und Inbox-Empfang über IMAPS sind erfolgreich geprüft. `MAIL_WORKER_ENABLED=false` bleibt gesetzt, weil geschützter Firebase-Admin-Mount, öffentliche HTTPS-Linkbasis, echte Verify-/Reset-/Abo-Linktests sowie Bounce-/Suppression-Verarbeitung fehlen.
5. **MFA:** TOTP-Enrollment, Re-Authentifizierung und Login-Challenge sind implementiert und standardmäßig deaktiviert. Firebase Billing/Authentication with Identity Platform muss aktiviert und die Strecke mit echten Konten getestet werden; Recovery-Codes sind noch nicht umgesetzt.
6. **QA/CI:** Isolierter Lint/Typcheck/Build, Backendtests, synthetische DB-/Outbox-/Rollenprüfungen und HTTP-Smoke sind grün; ein CI-Gate ist angelegt, sein erster GitHub-Lauf steht aus. Echte Stripe-Webhook-, SMTP-Zustell-, Firestore-Regel- und authentifizierte Browser-E2E fehlen. Der lokale macOS-Workspace zeigte weiter ungewöhnlich blockierende Datei-Imports, der identische bereinigte Quellstand lief unter Linux durch.
7. **Betrieb:** Der periodische Stripe-Reconciliation-Job ist implementiert und wird bis zur Sandbox-Abnahme deaktiviert betrieben. Eine isolierte PostgreSQL-17-Restore-Probe ist bestanden und dokumentiert. Ein lokaler systemd-Healthcheck läuft alle fünf Minuten; externe Alarmierung und verschlüsselte Offsite-Backups fehlen weiterhin.

### Unabhängige QA-Befunde, die nicht verschwiegen werden

- Checkout und Kontolöschung hatten ein P0-Race sowie potenzielle Mehrfach-Checkouts; persistente Customer-/Checkout-Attempts und autoritative Löschprüfungen sichern den Codepfad jetzt ab, E2E gegen Stripe steht aber noch aus.
- Plus-Rezepte werden aktuell mit maximal 500 Einträgen zurückgegeben; für „unbegrenzt“ fehlt Pagination.
- Lifecycle-Webhooks holen den aktuellen Stripe-Subscription-Snapshot; der periodische Reconciliation-Worker ist implementiert, aber mangels Sandbox-Konfiguration noch nicht gegen Stripe ausgeführt.
- Die endgültige App-Datenlöschung verlangt serverseitig eine höchstens fünf Minuten alte Firebase-Anmeldung; TOTP-Änderungen verwenden Firebase-Re-Authentifizierung beziehungsweise Provider-Schutz.
- Der öffentliche Reset-Rate-Limiter verwendet einen atomaren PostgreSQL-Store und HMAC-gehashte Buckets; echte SMTP-/Lasttests stehen noch aus.

## Entscheidung zum Ausgangsstand

**Nicht bereit für einen öffentlichen oder zahlenden Live-Test.** Die Kernimplementierungen für Billing, eigene Transaktionsmails, TOTP und Azure-AI-Port sind vorhanden, bleiben aber bewusst deaktiviert, solange Anbieterzugänge, öffentliche URL, echte Zustell-/Zahlungs-E2E-Tests, Rechtsprüfung und Betriebs-Gates fehlen. Ein privater UI-Test ohne Zahlung ist möglich.

## Belegte Ausgangslage

| Gate | Status | Evidenz | Ergebnis |
| --- | --- | --- | --- |
| Frontend Lint | Pass | `./node_modules/.bin/eslint .` | keine Fehler |
| TypeScript | Pass | `./node_modules/.bin/tsc --noEmit` | keine Fehler |
| Production Build | Pass | `./node_modules/.bin/next build` mit Next.js 16.4.6 | 16 Routen gebaut |
| Python Syntax | Pass | `python3 -m compileall -q backend` | keine Fehler |
| VPS API/DB | Pass (Smoke) | Docker-Status auf dem autorisierten VPS | `kitchenmum-api` und `kitchenmum-postgres` healthy |
| Firebase Auth/Firestore | Teilweise | Source Review und vorhandene Konfiguration | Auth und Owner-Regeln vorhanden; vollständiger E2E-Test fehlt |
| Stripe | Fail | Source Review | Checkout/Portal sind Mocks; keine Webhooks |
| Mail/Follow-ups/MFA | Fail | Source Review und VPS-Konfigurationsinventar | kein KitchenMum-Mailer; Firebase-Standardmails; keine MFA |
| KI-Schnittstelle | Fail | Source Review | nur Frontend-Mock; kein sicherer Backend-Adapter |
| Automatisierte Tests/CI | Fail | Repository-Inventar | keine Unit-, API-, Firestore- oder Playwright-Tests; keine CI |
| Security Scan | Teilweise | lokaler read-only Core-Scan | keine eingebetteten privaten Schlüssel/Stripe-/SMTP-Secrets gefunden; Managed-Workbench-Start lief in Timeout |
| Legal/Privacy | Unknown/Blocker | `docs/legal-release-checklist.md` | Anbieter-, Steuer-, Abo- und KI-Datenflüsse müssen vor öffentlichem Start bestätigt werden |

Hinweis: Der erste `pnpm`-Aufruf wurde durch die lokale Supply-Chain-Policy wegen nicht genehmigter Buildskripte von `@firebase/util` und `protobufjs` beendet. Die Prüfungen wurden danach direkt mit den bereits installierten Projekt-Binaries ausgeführt. Die Freigabe dieser Dependency-Skripte bleibt eine bewusste Betreiberentscheidung.

## Was für den Prototypstart fehlt

### P0 – vor jedem Test mit echten Zahlungen

1. **Stripe-Sandbox und Katalog**
   - getrennte Sandbox/Testumgebung statt sofortiger Live-Daten;
   - Produkt `KitchenMum Plus` mit monatlichem und jährlichem EUR-Preis;
   - Restricted API Key und Webhook-Signing-Secret nur im Server-Secret-Store;
   - Checkout Session im Subscription-Modus und Customer Portal;
   - verpflichtende Webhooks für Checkout, Subscription-Lifecycle, bezahlte/fehlgeschlagene Rechnungen sowie Refund/Dispute/Fraud-Signale;
   - idempotente Event-Verarbeitung und serverautoritatives Abo in PostgreSQL;
   - Firestore-Spiegel nur über vertrauenswürdigen Admin-Code;
   - Kündigung zum Periodenende; Zugriff bleibt bis `current_period_end`, danach Rückfall auf Free;
   - Preise, Laufzeit, Verlängerung, Kündigung und Widerruf vor dem zahlungspflichtigen Abschluss korrekt darstellen;
   - Stripe Tax/Registrierung prüfen, bevor automatische Steuerberechnung aktiviert wird.

2. **Account- und Berechtigungslogik**
   - geschützte App-Routen mit klarer Login-/Verifizierungsumleitung;
   - Abo-Entitlements serverseitig durchsetzen, nicht nur in der UI;
   - vollständige Kontolöschung einschließlich Firebase-Login oder transparent getrennte Wahl;
   - Re-Authentifizierung für sensible Aktionen;
   - MFA mit Firebase/Identity-Platform-Funktionalität (bevorzugt TOTP/Passkey, keine eigene unsichere OTP-Authentifizierung).

3. **Transactional Mail**
   - KitchenMum-eigener Absendername auf einer verifizierten `reglerproductions.com`-Identität;
   - serverseitig erzeugte Firebase-Action-Links für E-Mail-Verifizierung und Passwort-Reset;
   - Bestätigung für Aboabschluss, Kündigung und relevante Sicherheitsereignisse;
   - keine Secrets oder Empfänger-PII in Logs;
   - Bounce-/Suppression-/Unsubscribe-Verarbeitung;
   - Follow-ups nur mit dokumentierter Einwilligung bzw. zulässiger Rechtsgrundlage und jederzeitiger Abmeldung;
   - der bestehende CRM-Cold-Outbound-Relay darf nicht ungeprüft für transaktionale KitchenMum-Mails wiederverwendet werden.

4. **Betriebssicherheit**
   - Rate Limits für öffentliche Mail- und Checkout-Endpunkte;
   - CSP, HSTS und weitere Security Header;
   - strukturierte, redigierte Logs, Monitoring und Alarmierung;
   - Datenbankmigrationen mit dokumentiertem Rollback;
   - getestete Offsite-Backups und Restore-Probe;
   - Staging/Preview vor Live, getrennte Secrets für Test und Produktion.

### P1 – vor breiterem Nutzer-Test

1. **KI-Adapter für Azure AI Foundry**
   - Backend-Port mit konfigurierbarem Endpoint/Deployment/API-Version;
   - kein Modellname und kein API-Key im Client;
   - strukturierte Ausgabevalidierung, Größen-/Typgrenzen und Timeout;
   - Prompt: warm, liebevoll und ermutigend wie eine erfahrene Mutter oder Oma, aber ohne Fakten zu erfinden; unklare Zutaten/Schritte markieren; Ergebnis bleibt editierbarer Entwurf;
   - Feature bleibt deaktiviert, solange Endpoint/Deployment/Secret fehlen.

2. **QA-Automation**
   - Unit-Tests für Abo-Mapping, Webhook-Idempotenz, Mail-Templates und KI-Validierung;
   - API-Tests mit Firebase-Token-Stubs und PostgreSQL-Testdatenbank;
   - Firestore-Regeltests;
   - Playwright für Registrierung, Verifizierung, Login, Reset, Checkout, Portal/Kündigung, Abo-Status, Rezepte und Kontolöschung;
   - Responsive, Accessibility, Fehlerzustände und Browser-Smokes;
   - CI-Gates für Lint, Typen, Tests, Build, Dependency-/Secret-Scan.

3. **Datenschutz und Produkttext**
   - Datenschutzerklärung an tatsächliche Anbieter, Regionen, Speicherfristen und Datenflüsse anpassen;
   - AGB/Widerruf/Impressum und Bestellbutton juristisch prüfen lassen;
   - Consent-Texte aktualisieren, sobald Mail-Follow-ups oder optionale Dienste aktiv werden;
   - Screenshot-Upload erst mit Storage-, Malware-, Lösch- und Retention-Konzept aktivieren.

## Security-Ausgangsmodell

- **Assets:** Firebase-Identitäten, private Rezepte, Profil-/Abo-Daten, Zahlungsbezug, Mail- und KI-Credentials.
- **Grenzen:** Browser → Next Route Handler → FastAPI → PostgreSQL; Browser → Firebase Auth/Firestore; Stripe → Webhook; Backend → Mailserver/Azure.
- **Bestehende Kontrollen:** serverseitige Firebase-Tokenprüfung und E-Mail-Verifizierung, PostgreSQL RLS/FORCE RLS, parametrisierte SQL-Abfragen, Firestore Owner-Regeln und clientseitig unveränderliche Abo-Felder, ignorierte lokale Secret-Dateien.
- **Offene Risiken:** keine echte Stripe-/SMTP-/TOTP-End-to-End-Abnahme, keine Offsite-Sicherung, keine Betriebsalarmierung und kein produktiver Entitlement-Test. Der persistente Reset-Limiter ist implementiert; die Restore-Probe ist bestanden; der Stripe-Abgleich bleibt bis zur Sandbox-Abnahme deaktiviert.
- **Secret-Befund:** Im aktuellen getrackten Quellstand wurden keine echten Stripe-/SMTP-Secrets oder privaten Schlüssel gefunden. Firebase Web SDK-Werte in `.env.example` sind öffentliche Client-Konfiguration und keine Admin-Credentials.

## Meilensteine und Abnahmekriterien

1. **Foundation:** Bericht, Test-Baseline, Security Header, Konfigurationsvalidierung, Testskelett.
2. **Stripe Sandbox:** Katalog, Checkout, Portal, Webhooks, DB-Mirror und Kündigung funktionieren im E2E-Test.
3. **Mail/Account:** eigene verifizierte Transactional-Mails, Reset/Verify, Abo-/Kündigungsbestätigungen und opt-in Follow-ups sind testbar; MFA-Status ist geklärt und umgesetzt oder als Provider-Gate dokumentiert.
4. **AI Port:** deaktivierter, vollständig konfigurierbarer Azure-Adapter mit validierter Mock-/Contract-Teststrecke.
5. **Release QA:** alle anwendbaren Gates mit Evidenz, keine offenen P0/P1, Rollback/Monitoring vorhanden.
6. **Live-Test:** erst nach ausdrücklicher Betreiberfreigabe und mit Sandbox/Testzahlung; Umschaltung auf Stripe-Live-Mode ist ein separater kontrollierter Schritt.

## Aktuelle Empfehlung

Die nächste sichere Umsetzung ist extern konfigurationsabhängig: Stripe-Dashboard erneut authentifizieren, eine Sandbox mit Produkt/Monats-/Jahrespreis/Portal/Webhook anlegen, eine öffentliche HTTPS-Frontend-URL festlegen und anschließend den kompletten Kauf-/Kündigungs-E2E-Test durchführen. Parallel müssen SMTP/Firebase-Admin sicher bereitgestellt und ein echter Verify-/Reset-/Abo-Mail-Zustelltest abgeschlossen werden. Der einzige bislang über den Connector sichtbare Stripe-Kontext ist **live**; deshalb wurde der Live-Katalog nicht verändert.

# KitchenMum-Nachtcheck · 24.12.2026 (WIB)

## Release-Kandidat und Umfang

Weiterarbeit auf dem bereits getesteten Draft PR #2, GitHub main `c93e495`, vorheriger PR-Head `b1cb07f`. Die zusätzlich gemeldete lokale Arbeitskopie (Basis `98141ff`) und die VPS-Images `km-plus-cooking-web:20261223` / `km-plus-cooking-api:20261223` waren nicht verfügbar. Auf keinem GitHub-Branch in diesem Checkout lagen die Kochhilfe, Benachrichtigungsroute und Migrationen 017/018 vor. Deshalb wurden diese Dateien nicht nachgebaut und nichts von der lokalen Arbeit überschrieben. Keine Live-Zahlung, kein produktiver Datenbankzugriff, kein Deployment und keine Änderung der Release-Gates.

## Behoben

- **P1: reproduzierbare Release-Abhängigkeiten.** Das API-Dockerfile installierte noch requests 2.32.5, obwohl CI den aktualisierten Lockfile mit 2.33.0 nutzte. Es verwendet nun die eingefrorenen Produktionsabhängigkeiten aus `uv.lock`; CI prüft den Image-Import und die installierte requests-Version gegen die Testumgebung. Frontend-Dockerfile übernimmt auch pnpm-workspace.yaml (einschließlich der Security-Overrides); CI und Docker verwenden dieselbe pnpm-Version. Beide Bilder erhalten optional den tatsächlichen Commit als OCI-Revisionslabel. Build-Kontexte schließen lokale Zugangsdaten/Toolzustand und beim API-Image alle nicht erforderlichen Dateien aus.
- **P1: Release-Abnahme.** CI startet das isolierte Next.js-Standalone-Artefakt außerhalb des Quellverzeichnisses; prüft Assets, öffentliche Seiten, Sicherheitsheader und unautorisierte Routen. Die isolierte PostgreSQL-CI führt zusätzlich zur Credit-Suite den frischen Schemaaufbau, Migrationen 008–016, drei SQL-Tests (Rechnung, Vertragsmitteilung, Mail-Outbox), Pilot-Anmeldung mit gemockter Mail, Consent/Profile, Rezept-CRUD, RLS-Trennung und Logout aus. Der externe Test-DSN ist auf die disposable CI-Testdatenbank beschränkt.
- **P2: Social-/Foto-Import.** Abgeschnittene übergroße Beitragsseiten werden nicht als vollständiges Rezept ausgewertet. Tests für private/entfernte/nicht abrufbare Posts und Foto-Modellfehler belegen, dass kein Credit bei einem fehlgeschlagenen Import verbraucht wird. Fehlende Foto-/KI-Fehlerübersetzungen sind für alle fünf Nicht-DE-Kataloge ergänzt. Der synchrone Request-Guard verhindert doppelte Generationsanfragen vor dem nächsten React-Render.
- **P2: Rezeptanzeige.** Ein ungültiger, unfertiger oder von der Next.js/CSP-Allowlist nicht unterstützter Bildlink konnte die Rezeptansicht brechen. Karten, Detailseite und Editor zeigen jetzt einen lokal verfügbaren Placeholder; vorhandene gültige Unsplash- und WebP-Thumbnail-Quellen bleiben erhalten. Nur HTTP(S)-Quellen ohne eingebettete Credentials werden als Links dargestellt. Keine Bestandsdaten migriert oder gelöscht.

## Nachweis (isolierte Testdaten)

| Test | Resultat |
| --- | --- |
| Frozen pnpm 10.18.3 Installation, ESLint, TypeScript, Next.js 16.4.6 Build | bestanden |
| Node-Testläufe: Sprache, Body-Limits, Credit-Reset, Medien-URLs | 10/10 bestanden |
| Standalone HTTP-Smoke im separaten temporären Release-Verzeichnis | bestanden |
| Pytest mit isoliertem PostgreSQL 16.2 auf Loopback | 192 bestanden, 0 übersprungen; 1 bestehende Starlette-TestClient-Deprecation |
| Tatsächlicher Schemaaufbau + Migrationen 008–016, SQL-Tests, Pilot/Consent/CRUD/RLS/Logout | bestanden |
| Frozen Python-Produktionsumgebung + API-Import | bestanden, requests 2.33.0 |
| pnpm audit --prod (207 Produktionsabhängigkeiten) | 0 bekannte Advisories in diesem Scan |
| Backend-Docker-Image, PostgreSQL 17 auf GitHub CI | Prüfung durch neuen Workflow vorgesehen; lokal kein Docker |
| Pillow | Vorher festgestelltes ImageMath-Advisory bleibt offen: 13.1.0 beim erneuten Registry-Resolver nicht verfügbar; aktuelle Upload-Pfade rufen ImageMath nicht auf. Kein ungeprüfter Versionswechsel. |

## Nächste Schritte vor Veröffentlichung

1. Lokalen Kochhilfe-/Benachrichtigungsstand samt Migrationen 017/018 und dem tatsächlichen VPS-Build getrennt versionieren. Keine vertraulichen Laufzeitdateien mitcommitten. Vor Zusammenführung den Draft PR gegen diesen neuen Stand rebasen oder die geprüften Änderungen kontrolliert übernehmen, danach CI erneut ausführen.
2. Build aus sauberem Commit erstellen und Revisionslabel + Image-ID protokollieren; vorige Image-IDs und getesteten Restore/kompatibles Schema als Rückfall sichern. Keine unüberlegte Rückmigration. Im Rollout die Produkt- und Release-Gates bis zum erfolgreichen Zieltest geschlossen halten.
3. Benachrichtigungsfeed: echten Ereignissender, wiederholte Zustellung und Kontentrennung gegen Migration 017 prüfen. Kochhilfe: Credit-Regel für leere Aufnahmen bzw. Providerfehler und Tarifwechsel festlegen und mit echter Implementierung/Migration 018 testen. iOS Safari/Android Chrome mit physischen Mikrofonen, Fotoimport, Google Login und Social-Import ohne produktive Kundendaten abnehmen.
4. Öffentlicher Plus-Verkauf bleibt gesperrt: Stripe-Test/Live-Angebot (inkl. abweichender Trial-Anzeige), Webhook/Firestore/PostgreSQL/App-Berechtigung, Rechnungs- und Vertragsmail bis Abschluss, Kündigung/Erstattung, Monitoring und Offsite-Backup müssen separat abgenommen werden. Keine echten Käufe aus diesem QA-Branch.

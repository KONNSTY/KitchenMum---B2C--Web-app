# KitchenMum – gezielter Nachtcheck (23.12.2026 WIB)

Basis: `c93e495b5acf6b657437d216b88653ad20e3131a`, neuer wöchentlicher KI-Import.
Scope: kürzlich geänderte Import-, Rezept-, Authentifizierungs- und öffentliche API-Pfade; kein vollständiges Penetrationstest-Zertifikat.

## Änderungen
- Unprivilegierte HTTP-Anfragen an Passwort-Reset, Support und Stripe-Webhook werden byteweise mit Größen- und Zeitgrenze gelesen. Gleiches Hilfsmodul für vorhandenen API-Proxy/Vertragsformular; Stripe-Signatur und unveränderte Rohdaten bleiben erhalten.
- Rezeptbereich zeigt Ladefehler und Retry statt falscher leerer Sammlung. Kontowechsel setzt den gesamten Workspace samt Entwürfen zurück; abgeschlossene alte Requests können keine neue Kontoansicht befüllen. Editor blockiert paralleles Speichern und behandelt auch synchrone Fehler.
- Wöchentliche KI-Importe: fehlendes oder ungültiges Reset-Datum erzeugt keine Null-Millisekunden-Refresh-Schleife; nach temporärem Ladefehler Wiederholung in 60 Sekunden. Kein Eingriff in Tarifgrenzen, Abrechnung oder Live-Konfiguration.
- Fehlende Übersetzungen für bestehende UI und neue Fehlerzustände in allen fünf nicht-deutschen Katalogen ergänzt.
- Backend-CI arbeitet aus dem korrekten Verzeichnis und provisioniert PostgreSQL 17 ausschließlich für die vorhandenen isolierten Quota-Integrationstests.
- Firebase 13.4.0 → 13.5.1 (grpc-js 1.9.16 → 1.14.7), websocket-driver 0.8.0 → 0.8.3; Lockfile gezielt aktualisiert.
  npm/pnpm Production-Audit vorher 6 High + 1 Low, nachher 0 bekannte Advisory-Treffer. Betroffene Advisories: GHSA-m9gg-hp2v-232j, GHSA-f596-whhp-79r4, GHSA-7487-9gcw-9w8w, GHSA-v674-7268-hvqh, GHSA-j7r2-xppq-m353, GHSA-mxfr-rg9v-vp3c, GHSA-pgmr-8h6h-x8vv. Audit-Treffer belegen die betroffene Abhängigkeit, nicht automatisch eine im Produkt ausnutzbare Lücke.

- Python-Audit über 62 installierte Pakete: ursprünglich zwei Befunde mit jeweils doppeltem Advisory-Eintrag für requests und pytest plus Pillow. requests 2.32.5 → 2.33.0 ([PYSEC-2026-2275](https://osv.dev/vulnerability/PYSEC-2026-2275)); pytest 9.0.1 → 9.0.3 ([PYSEC-2026-1845](https://osv.dev/vulnerability/PYSEC-2026-1845)). Erneuter Audit: nur Pillow 13.0.0 ([CVE-2026-137940](https://github.com/python-pillow/Pillow/security/advisories/GHSA-rr9w-vmjp-9cg9)) offen. Upstream nennt 13.1.0, aber die Registry liefert diese Version noch nicht. Der untersuchte Foto-/Thumbnailimport verwendet keine ImageMath-Division/Modulo-Funktion und lässt nur JPEG, PNG und WebP zu; daher keine konkrete Ausnutzbarkeit des genannten ImageMath-Pfads nachgewiesen. Nach Veröffentlichung der gepatchten Version aktualisieren und Foto-/Thumbnailtests erneut ausführen.

## Nachweis
| Gate | Ergebnis |
|---|---|
| Frozen install, ESLint, TypeScript, Next production build | bestanden am aktualisierten Abhängigkeitsstand |
| Node-Tests (Übersetzungen, Body-Limits, Reset-Timer) | 7/7 bestanden |
| Python-Tests (im Backend-Verzeichnis) | 180 bestanden, 5 PostgreSQL-Tests übersprungen; nach Python-Updates erneut bestanden |
| Produktion-Build, 17 lokale HTTP-Checks mit ausschließlich synthetischem Mock-Backend | bestanden; unautorisierte Route 401, unbekannte Route 404, übergroße Body 413, Stripe-Rohbytes identisch, 10 Seiten HTTP 200 mit nosniff |
| Vollständiger DB-/Pilot-Test | blockiert: lokale PostgreSQL-Instanz darf in der Umgebung keinen Unix-Socket öffnen; CI-Service vorbereitet |
| Vollständiger Browser-E2E | blockiert: Chromium fehlt, Download abgewiesen; Cloud-Browser erreicht lokalen Testserver nicht |
| Verwalteter Codex-Security-Scan | nicht ausführbar; manuelle fokussierte Source- und Dependency-Prüfung statt verifiziertem Scan |
| VPS/Deployment | nicht durchgeführt; kein konfigurierter mc-vps-Zugang oder Deployment-Workflow in der Arbeitsumgebung |

## Release-Gate
Nicht als vollständig freigegebener Live-Release einstufen, bevor CI inkl. PostgreSQL grün ist, Login mit zwei isolierten Pilotkonten sowie Rezept speichern/neu laden, Importbilder und KI-Credits über Browser geprüft sind und der VPS-Release samt Rollback eindeutig identifiziert ist. Vorhandene Zahlungs- und Pilot-Flags nicht ändern. Stripe-Sandbox bleibt separat offen; keine echten Zahlungen, externen Mails, Datenmigrationen oder Produktivdaten wurden ausgelöst. Bei Freigabe zuerst Backend-Kompatibilität/Health prüfen, anschließend Frontend aktualisieren; nach Deployment dieselben Smoke-Gates erneut prüfen. Kein automatischer Rollback einer Datenbankmigration.

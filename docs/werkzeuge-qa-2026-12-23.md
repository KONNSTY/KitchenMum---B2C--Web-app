# Offene KitchenMum-Funktionen und Release-Arbeiten

**Prüfstand 23. Dezember 2026 · Web QA & Release**

## Stripe-Sandbox-Abnahme des Angebots mit 7,99 € am 24. Dezember 2026

KitchenMum zeigt im eingebetteten Checkout **1,49 € für die ersten 14 Tage** und anschließend **7,99 € je 30 Tage**. Stripe Elements verarbeitet die Kartendaten. Der Browser zeigte bei beiden Testzahlungen die korrekten Beträge und keinen Hinweis auf „14 kostenlose Tage“. Die bisherige Stripe-Sitzung mit bezahltem Einstieg und automatischer Verlängerung bleibt die Abrechnungsgrundlage. [Stripe Checkout Elements](https://docs.stripe.com/js/custom_checkout/init)

| Prüfung | Ergebnis |
| --- | --- |
| Erstzahlung | Zwei Kartenzahlungen über je 1,49 € im eingebetteten Sandbox-Checkout. Bis zur Zahlung Free, danach 14 Tage Plus mit Status `trialing` in App-API, PostgreSQL und Firestore-Emulator. [Erstrechnung](https://dashboard.stripe.com/acct_1UintqQ3bfyoYCKS/test/invoices/in_1Uq1JdQ3bfyoYCKSqD7uvpPE) |
| Verlängerung | Stripe zog nach Vorrücken der Testuhr 7,99 € für weitere 30 Tage ein. In der App-API, in PostgreSQL und im Firestore-Emulator wechselte der Status auf `active`. [Folgerechnung](https://dashboard.stripe.com/acct_1UintqQ3bfyoYCKS/test/invoices/in_1Uq1KIQ3bfyoYCKScjgmBm1l) |
| Webhooks und Rechnung | Echte signierte Stripe-Sandbox-Ereignisse kamen über den Stripe-CLI-Listener. Eine ungültige Signatur wurde abgewiesen. Pro Rechnung wurde ein Auftrag gespeichert. Die Stripe-PDFs wurden anhand von Rechnungsnummer und Betrag im isolierten SMTP-Testpostfach geprüft. |
| Kündigung | Zwei Aufrufe bestätigten dasselbe Laufzeitende. Eine Kündigungsbestätigung wurde zugestellt. Der Zugang blieb bis zum Periodenende aktiv. Danach meldeten Stripe und KitchenMum das Ende des Abos. Es wurde kein weiteres Entgelt eingezogen. |
| Widerruf | Die Test-API lieferte den Eingangsbeleg. Das Testpostfach erhielt die Kundenbestätigung und den Betreiberhinweis. Das separate Abo wurde in der Sandbox storniert, die 1,49 € manuell vollständig erstattet und der Vorgang abgeschlossen. |

Die Webhook-Korrektur verlagert synchrone Stripe- und Datenbankarbeit aus der Event Loop. Die API `km-stripe-elements-api:20261224` und das Frontend `km-stripe-elements-web:20261224` laufen auf dem VPS. Beide Container melden `healthy`. Der Live-Checkout ist in API und Frontend deaktiviert. Die Abnahme nutzte getrennte Testdaten und hat keine Live-Transaktion ausgelöst.

## Live-Abnahme des Fotoimports am 24. Dezember 2026

Im Browser bei 390 Pixeln importierte ein verifiziertes Free-QA-Konto das JPEG-Foto einer handgeschriebenen Kochbuchseite. Der Entwurf „Irish Stew“ enthielt sechs Zutaten, vier Schritte und zwei Prüfhinweise. Die App speicherte das Rezept mit HTTP 201. Nach dem Neuladen war es sichtbar. Der authentifizierte API-Abruf bestätigte Titel, Zutaten und Schritte des gespeicherten Rezepts.

| Aktion | Ergebnis | Verfügbare Foto- und KI-Importcredits |
| --- | --- | --- |
| Gültiges PNG ohne Rezept | Bildprüfung lehnte ab, HTTP 422 | 3 → 3 |
| Kochbuchfoto importiert | Entwurf erstellt, HTTP 200 | 3 → 2 |
| Entwurf gespeichert und neu geladen | Rezept gespeichert, HTTP 201 | 2 → 2 |

PostgreSQL bestätigte beim Negativtest null abgeschlossene oder offene Reservierungen. Nach dem erfolgreichen Entwurf und nach dem Speichern lag genau eine abgeschlossene Buchung und keine offene Reservierung vor. Der Plus-Checkout blieb in API und Oberfläche deaktiviert. Die temporären Testkonten samt Testrezept wurden nach der Prüfung gelöscht.

## VPS-Rollout der Kochhilfe-Credits am 24. Dezember 2026

Die API `km-cooking-credit-after-answer:20261224` bucht den Credit nach einer vollständigen Antwort. Die bestehende Datenbanktabelle wurde weiterverwendet. Der Plus-Checkout blieb in der Live-API und in der Oberfläche deaktiviert.

Der Live-Test über die öffentliche App-API verwendete ein vorübergehend manuell freigeschaltetes Plus-QA-Konto. Gemessen wurde die Summe seiner verbuchten Kochcredits in PostgreSQL.

| Anfrage | Antwort | Verbuchte Credits |
| --- | --- | --- |
| Zwei Sekunden Stille vor der Kochfrage | HTTP 422, keine Sprache erkannt | 0 → 0 |
| „Wie dünste ich Zwiebeln glasig?“ | HTTP 200, vollständige Foundry-Antwort | 0 → 1 |
| Zwei Sekunden Stille nach der Kochfrage | HTTP 422, keine Sprache erkannt | 1 → 1 |

Das QA-Abo wurde auf Free zurückgesetzt und das Testkonto gelöscht. Die Prüfung hat keine Stripe-Transaktion ausgelöst.

## VPS-Rollout der Benachrichtigungen am 24. Dezember 2026

Migrationen 017 und 019 wurden gemeinsam in einer Transaktion angewendet. Vorher wurde ein PostgreSQL-Dump erstellt und dessen Archivkatalog geprüft. Die Datenbank bestätigt Row-Level Security und den aktiven Trigger für Abo-Änderungen.

Die VPS-Images `km-notifications-api:20261224` und `km-notifications-web:20261224-mobile-final` enthalten die Benachrichtigungsänderungen auf Basis der zuvor laufenden Version. Die mobile CSS-Regel blendet weiterhin die vorgesehenen Navigationssymbole aus und lässt die Glocke eingeblendet. API, Frontend und PostgreSQL melden `healthy`. Der Live-Checkout ist im API-Container deaktiviert. Der Feed antwortet ohne Anmeldung mit HTTP 401.

Die Live-Abnahme im Browser bei 390 Pixeln war erfolgreich. Ein verifiziertes QA-Konto begann mit leerem Feed. Nach einer echten Änderung des manuellen Abos in der Produktionsdatenbank erschien „KitchenMum Plus ist aktiv“ genau einmal. Die Rückstufung auf Free erzeugte „KitchenMum Plus ist beendet“. Beide Meldungen wurden im authentifizierten API-Feed und sichtbar in der Glocke bestätigt. Die Checkout-Schaltfläche war deaktiviert. Alle vier temporären QA-Konten sind aus Firebase entfernt. In der App-Datenbank verbleiben keine Profile dieser QA-Serie. Es gab keine Stripe-Transaktion.

Ein nachfolgender Frontend-Rollout auf `km-preferred-voice-web:20261224-final` hat die Benachrichtigungskomponente, deren Styles, den API-Proxy und die Plus-Seite unverändert übernommen. Der Feed antwortete auch mit diesem Frontend ohne Sitzung mit HTTP 401.

## Umsetzung nach dem Audit

- **Benachrichtigungen.** Migration 019 verbindet Abo-Aktivierung, Zahlungsausstand, bestätigte Kündigung und Abo-Ende mit dem bestehenden Feed. Zwei isolierte Tests prüfen die Meldungen nach einem App-Update und nach einem Stripe-Ereignis, einschließlich Wiederholung und Kontentrennung. Der Next.js-Proxy wurde mit einem lokalen Test-Backend geprüft. Migration und aktualisierte Anwendung liegen im Arbeitsstand. [API und Rollout](../backend/README.md#in-app-benachrichtigungen)
- **Kochhilfe.** Der Arbeitsstand bucht einen Credit erst bei einer vollständigen Antwort. Transkription ohne Ergebnis und fehlgeschlagene Modellantworten verbrauchen keinen Nutzer-Credit. Die technischen Anfragelimits gelten weiterhin. [Credit-Tests](../backend/tests/test_cooking_assistant.py)
- **Release.** 197 Backend-Tests mit isolierter PostgreSQL-Datenbank, beide Sprachtests, ESLint, TypeScript, der Next.js-Build und der Standalone-Start liefen lokal erfolgreich. Vier öffentliche Seiten wurden in Chromium mit zwei mobilen Geräteprofilen geöffnet. Eine angemeldete Abnahme von Kochhilfe und Fotoimport auf physischen Geräten steht aus. Der aktualisierte GitHub-Actions-Workflow liegt lokal vor.
- **Plus.** Der aktive VPS erwartet 1,49 € für 14 Tage und anschließend 6,99 € je 30 Tage. Der frühere Sandbox-Nachweis mit 4,99 € bleibt als historischer Test dokumentiert. Die aktive API hat den Checkout deaktiviert und meldet weder einen Live-Key noch ein Webhook-Signaturgeheimnis. Die Sandbox-Anleitung verwendet jetzt das aktuelle Angebot. [Sandbox-Ablauf](billing-sandbox.md)

## Ursprünglicher Auditbefund

**Öffentlicher Plus-Verkauf noch nicht freigabereif.** Der Checkout, der Mailworker und der Stripe-Abgleich sind auf dem VPS deaktiviert. Die Stripe-Sandbox belegt Bezahlung, Verlängerung und Kündigung des Einstiegsabos. Für die Freigabe fehlen die durchgehende Live-Abnahme der Zahlungskette und der Betriebsablauf für Kündigung und Widerruf.

**Größter offener Funktionsumfang ist der Benachrichtigungsfeed.** Die Kochhilfe und der Fotoimport sind auf dem VPS bereits vorhanden. Bei beiden fehlen Abnahmen mit echten Geräten beziehungsweise repräsentativen Eingaben.

## Priorisierte Arbeitsliste

| Priorität | Funktion | Belegter Stand | Was noch fertig werden muss |
| --- | --- | --- | --- |
| P1 vor Verkauf | **Stripe Plus und Abo-Verwaltung** | Checkout, Kundenportal und Abo-Verarbeitung sind implementiert. In der Sandbox wurden 1,49 € für den Einstieg und 4,99 € bei der Verlängerung geprüft. Der Live-Checkout ist deaktiviert. | Live-Preise und Checkout-Anzeige mit dem Angebot abgleichen, einschließlich des im Sandbox-Test sichtbaren Zusatzes „14 kostenlose Tage“. In einer kontrollierten Abnahme Stripe-Zustellung, Abo-Status in PostgreSQL und Firestore, Plus-Zugang in der App, Rechnungseingang, fehlgeschlagene Folgezahlung, Kündigung und Erstattung bis zum Ergebnis prüfen. [Sandbox-Protokoll](billing-paid-intro-sandbox.md) · [Stripe und Firestore](stripe-firestore-qa-2026-12-22.md) |
| P1 vor Verkauf | **Vertragsformulare, Rechnungsversand und Stripe-Abgleich** | Kündigungs- und Widerrufsformulare sowie SMTP-Zustellung wurden in einer isolierten Umgebung geprüft. Die beiden Hintergrunddienste für Mail und Stripe-Abgleich sind auf dem VPS deaktiviert. | Zustellung an das tatsächliche Betreiberpostfach und Bearbeitung bis zur Abschlussbestätigung prüfen. Mailwarteschlange, fehlgeschlagene Webhooks und Abweichungen beim Abo-Status überwachen. Rechts- und Datenschutzhinweise mit dem endgültigen Verkaufsangebot und den tatsächlichen Datenflüssen abgleichen. [Verkaufscheckliste](legal-release-checklist.md) · [VPS-Abnahme](vps-abnahme-2026-12-22.md) · [Stripe-Betrieb](billing-operations.md) |
| P1 vor Veröffentlichung neuer Funktionen | **Reproduzierbarer Release und CI** | GitHub `main` steht auf `c93e495`. Der lokale Checkout hat Basis `98141ff` und umfangreiche Änderungen, darunter unversionierte Kochhilfe- und Benachrichtigungsdateien. Die aktiven VPS-Images sind `km-plus-cooking-web:20261223` und `km-plus-cooking-api:20261223`. Der Backend-Testaufruf aus der CI scheitert bei lokaler Reproduktion aus dem Repo-Root beim Import. | Den vorgesehenen Release-Build einem versionierten Stand zuordnen. Pytest in CI mit dem passenden Arbeitsverzeichnis ausführen und Sprachtests sowie isolierte PostgreSQL-Tests für Credits und Migrationen in den Release-Nachweis aufnehmen. Ein Rollback mit dem vorherigen Image und dem dazu kompatiblen Datenbankschema prüfen. [CI-Workflow](../.github/workflows/ci.yml) · [Credit-Tests](../backend/tests/test_import_quota.py) |
| P2 | **Benachrichtigungen** | Glocke, Feed, Webhook und Migration 017 liegen im Arbeitsstand vor. Der VPS hat weder die Benachrichtigungsrouten noch die Tabelle `app.notifications`. Ein produktiver Ereignissender ist im geprüften Stand nicht belegt. | Festlegen, welche realen Ereignisse Meldungen auslösen. Sender anbinden, Migration und Anwendung gemeinsam bereitstellen und ein tatsächliches Ereignis bis zur Glocke testen. Wiederholte Zustellung und die Trennung zweier Konten mitprüfen. [Glocke](../components/notification-bell.tsx) · [API](../backend/kitchenmum/notifications.py) · [Migration](../database/migrations/017_notifications.sql) |
| P2 | **Sprach-Kochhilfe und Kochcredits** | Foundry-Antwort, Suche im Wissensbestand und Azure-Sprachausgabe sind live dokumentiert. Sechs Sprachen wurden mit virtueller Mikrofonquelle geprüft. Auf dem VPS ist der Kochcredit-Schalter aktiv, die Tabelle aus Migration 018 ist vorhanden. Der aktive API-Quellstand bucht einen Credit vor Transkription und Modellantwort. Dadurch können auch Anfragen ohne verwertbare Antwort Credits verbrauchen. | Mit physischen Mikrofonen in iOS Safari und Android Chrome testen. Sprach- und Rezeptschrittwechsel während der Wiedergabe, abgelehnte Mikrofonrechte und den Sprachausgabe-Fallback prüfen. Die Credit-Regel für leere Aufnahmen und Providerfehler festlegen und absichern. Grenze und Reset beim Tarifwechsel oder bei Verlängerung mit einem Testkonto prüfen. [Credit- und Antwortlogik](../backend/kitchenmum/cooking_assistant.py) |
| P2 | **Foto- und Screenshot-Import** | Die aktive API meldet den Fotoimport als verfügbar. Bildprüfung, Transkription und OCR-Abgleich für Zutatenmengen sind implementiert. Die lokale Backend-Suite enthält Foto-Tests. | Mit einem angemeldeten Konto auf Mobilgeräten fotografierte Rezepte und Screenshots bis zum gespeicherten Rezept prüfen. Unscharfe Fotos, Brüche und Mengen, fehlerhafte Dateien, Ablehnung durch die Inhaltsprüfung und Credit-Verhalten bei Fehlern abnehmen. [Import-Oberfläche](../app/app/import/page.tsx) · [Fotoverarbeitung](../backend/kitchenmum/recipe_photo.py) · [Tests](../backend/tests/test_recipe_photo.py) |
| P2 | **Instagram- und TikTok-Import** | Je ein öffentliches Rezept aus Instagram und TikTok wurde im früheren Live-Test per API gespeichert und erneut gelesen. | Den Ablauf im mobilen Browser vom Einfügen über die Vorschau bis zum gespeicherten Rezept abnehmen. Ein privater oder gelöschter Beitrag sowie ein Beitrag ohne vollständiges Rezept im Text brauchen verständliche Rückmeldungen und einen funktionierenden Wechsel zum Textimport. [Linkimport](../backend/kitchenmum/recipe_link.py) · [Import-Oberfläche](../app/app/import/page.tsx) |
| P2 | **Google-Anmeldung und Kontowiederherstellung** | Registrierung und Anmeldung mit echten Bestätigungs- und Code-Mails sind in früherer Live-QA belegt. Der Google-Kontowähler wurde geöffnet. TOTP-Einrichtung und Anmeldung wurden im Pilot getestet. | Google-Anmeldung mit Weiterleitung zurück zur App, Zustimmung und erstem Profilaufbau bis zum nutzbaren Konto abschließen. Geräteverlust und Wiederherstellung eines Kontos mit TOTP prüfen. [VPS-Abnahme](vps-abnahme-2026-12-22.md) · [Kontocheckliste](legal-release-checklist.md) |
| P2 | **Übersetzungen** | Der Sprachtest scheitert lokal und auf GitHub `main` zuerst bei „App ansehen“. Im Arbeitsstand fehlen für fünf literale UI-Texte Katalogeinträge, darunter „Plus Testabo“ und „Hilfezentrum“. | Fehlende Einträge in den fünf Übersetzungskatalogen ergänzen. Anschließend Startseite, Plus-Texte, Hilfezentrum und relevante Mailtexte in den unterstützten Sprachen prüfen. [Sprachtest](../tests/languages.test.mjs) · [Kataloge](../lib/i18n/) |
| P2 vor öffentlichem Betrieb | **Datensicherung und Wiederherstellung** | Lokale VPS-Sicherungen und ein früherer isolierter Restore sind dokumentiert. Eine getrennte Offsite-Kopie ist laut Betriebsdokumentation offen. | Verschlüsselte Offsite-Sicherung und Alarm bei Sicherungsfehlern einrichten. Wiederherstellung mit einem aktuellen Dump inklusive Credits und Vertragsdaten nachweisen. [Backup und Restore](backup-restore-operations.md) |
| P3 | **Hilfezentrum und OpenRouter** | Der öffentliche Support-Endpunkt lieferte in diesem Audit den passenden Passwort-Artikel. Frühere Modellaufrufe scheiterten. Die öffentliche Antwort lässt offen, ob der Artikel lokal oder mit Modellhilfe ausgewählt wurde. | Falls die Modellunterstützung zum Lieferumfang gehört, einen erfolgreichen Anbieteraufruf nachweisen und Kosten, Datenschutzvorgaben sowie Rückfall auf die Artikelsuche im Betrieb prüfen. [Support-Betrieb](support-chat.md) · [Support-Endpunkt](../app/api/support/route.ts) |
| P3, Produktentscheidung | **Rezepte entdecken** | Der frühere Commit `2238277` enthält eine Katalogsuche. In GitHub `main` fehlen Seite und Backend-Modul. Live liefert `/app/discover` HTTP 404. | Entscheiden, ob die Katalogsuche Teil des nächsten Releases ist. Bei Aufnahme Index-Bereitstellung, Quellen- und Lizenzanzeige, Suchergebnisse und Kontingentverhalten erneut abnehmen. [Früherer Katalogstand](https://github.com/KONNSTY/KitchenMum---B2C--Web-app/blob/22382772e96b839399af8e73abbca9c099df6477/docs/recipe-catalog.md) |

P1 bezeichnet Freigabebedingungen für den jeweils genannten Umfang. P2 bezeichnet offene Produkt- oder Abnahmearbeit. P3 bezeichnet optionale Integrationen oder eine ausstehende Entscheidung zum Lieferumfang.

## Prüfungen in diesem Audit

| Prüfung | Ergebnis |
| --- | --- |
| Backend lokal mit Python 3.12.15, `cd backend && .venv/bin/python -m pytest -q` | 186 bestanden, 6 PostgreSQL-Integrationstests übersprungen, da keine isolierte Testdatenbank konfiguriert war. |
| CI-Aufruf lokal aus dem Projektstamm | Pytest bricht beim Sammeln mit `ModuleNotFoundError: kitchenmum` ab. Der tatsächliche GitHub-Actions-Lauf wurde hier nicht geprüft. |
| Frontend lokal mit Node 24.18.0 und Next.js 16.4.6 | ESLint bestanden. TypeScript und Webpack-Build bestanden in einer separaten Kopie mit frisch erzeugten Routentypen. In der Arbeitskopie stören doppelte generierte Dateien unter `.next/types` den direkten TypeScript-Lauf. Der Build in der Kopie meldet wegen der verlinkten Abhängigkeiten 27 ausgelassene Dateien im Standalone-Paket. Die Startfähigkeit dieses Pakets ist offen. |
| Sprachtest | 1 bestanden, 1 fehlgeschlagen. Der Fehler bei „App ansehen“ ist im Arbeitsstand und in einem Export von `c93e495` reproduzierbar. |
| HTTP und VPS | Startseite, Registrierung, Login, Hilfe und Kündigungsseite antworteten mit HTTP 200. Die öffentliche Kochhilfe-Route antwortete ohne Sitzung auf POST mit 401. Die Benachrichtigungsroute und „Rezepte entdecken“ antworteten mit 404. Containerstatus, ausgewählte Konfigurationsschalter, API-Routen und Tabellenexistenz wurden auf dem VPS lesend geprüft. |

Frühere Nachweise für Zahlungen, E-Mail-Anmeldung, Social-Import und Sprachverarbeitung sind bei den jeweiligen Funktionen angegeben. Bei diesem Audit wurden öffentliche HTTP-Prüfungen und lesende VPS-Checks ausgeführt. Angemeldete Browserabläufe, echte Zahlungen und eine neue Datenschutz- oder Sicherheitsfreigabe waren nicht Teil dieses Durchlaufs.

## Reihenfolge für die Fertigstellung

1. Den aktuellen VPS-Stand als reproduzierbaren Release-Kandidaten versionieren und die CI-Fehler beheben. Vor dem nächsten Rollout den Kandidaten mit isolierter Datenbank und einem startfähigen Build prüfen.
2. Für den öffentlichen Plus-Verkauf einen durchgängigen Abnahmelauf für Checkout, Webhook, Berechtigungen, Rechnungszustellung und Vertragsbearbeitung durchführen. Während des Rollouts Webhook-Fehler, offene Mailaufträge und Abweichungen im Abo-Status beobachten. Bei Zahlungsproblemen den Einstieg für neue Checkouts geschlossen halten oder wieder schließen. Webhook und Kundenportal für bestehende Abos verfügbar halten.
3. Benachrichtigungen mit einem echten Ereignissender fertigstellen. Kochhilfe, Credits, Foto- und Social-Import danach mit realen Geräten und Konten abnehmen. Google-Anmeldung und Übersetzungen im selben Browserdurchlauf prüfen.

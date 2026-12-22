# Geschlossener KitchenMum-Test

Der Pilot nutzt Firebase Authentication, die vorhandene PostgreSQL-Datenbank und den ReglerProductions-Mailserver. Die Live-Domain ist `https://kitchenmum.com`. Stripe-Checkout und Stripe-Abgleich bleiben aus. Eingeladene Konten können zum Textimport Mistral Large 4 verwenden oder einen lokalen Entwurf erstellen.

## Bereitstellung

1. Die Datenbankmigration `012_pilot_email_sessions.sql` nach einer geprüften Sicherung anwenden.
2. Die Live-Domain in Firebase Authentication als autorisierte Domain eintragen. Das dedizierte Firebase-Dienstkonto braucht nur die Berechtigungen zum Erzeugen von Konto-Links und Lesen des Kontostatus. Zugangsdaten ausschließlich über den schreibgeschützten Secret-Mount bereitstellen.
3. Im Backend `KITCHENMUM_CLOSED_PILOT=true` setzen. `KITCHENMUM_PILOT_EMAILS` enthält die exakten, freigegebenen Adressen, getrennt durch Leerzeichen. Eine leere Liste sperrt den Zugang. Im Frontend `NEXT_PUBLIC_KITCHENMUM_CLOSED_PILOT=true` beim Build setzen.
4. Den vorhandenen SMTP-Account über TLS auf Port 465 einsetzen. Als Absender und Antwortadresse dient das bestehende Postfach `noreply@reglerproductions.com`. Die Anmeldung setzt eine verifizierte E-Mail-Adresse und anschließend den sechsstelligen Anmeldecode per Mail voraus.
5. Nur interne Testadressen in die Freigabeliste aufnehmen. Erst nach bestandener Abnahme die 3–5 vorgesehenen Adressen hinzufügen und die API mit der aktualisierten Liste neu starten.

Eine Einladung lässt sich durch Entfernen aus der Freigabeliste und Neustart der API widerrufen. Für eine Pause die Liste leeren und den Pilotmodus aktiv lassen. Zur technischen Wiederherstellung stehen die zuletzt laufenden Images und die Datenbanksicherung bereit.

## Abnahme

- Zwei kontrollierte Konten registrieren, Bestätigungslinks aus dem Postfach öffnen und mit E-Mail-Code anmelden. Direkten Zugriff auf Rezepte vor dem Code und Zugriff über das zweite Konto prüfen. Einen unzulässigen Code und eine Wiederverwendung zurückweisen.
- Beide Konten importieren und bearbeiten ein eigenes Textrezept, speichern es und öffnen die Kochansicht. Nach Abmeldung und neuer Anmeldung bleibt die Sammlung erhalten. Favoriten und Änderungen sind kontogebunden.
- Passwort-Reset anfordern, den Link aus dem Postfach verwenden, altes Passwort ablehnen und mit neuem Passwort plus E-Mail-Code anmelden.
- Datenexport und Kontolöschung prüfen. Der Zugriff mit dem gelöschten Konto muss anschließend scheitern.
- Abo- und Kündigungsbestätigung als gekennzeichnete Testmails zustellen. Der echte Versand für ein erworbenes oder gekündigtes Abo setzt eine spätere Stripe-Abnahme voraus.

Feedback kann für diesen Pilot an das betreuende Team außerhalb der App gehen. Personenbezogene Informationen, Anmeldecodes und Reset-Links gehören weder in den Abnahmebericht noch in Support-Nachrichten.

## Live-Version

- Quellstand `e58c521` auf `codex/kitchenmum-closed-pilot`. Der gebaute Arbeitsstand liegt auf dem VPS unter `/opt/kitchenmum/releases/pilot-20261221-175007`.
- Datenbanksicherung vor der Migration liegt im Release-Verzeichnis. Das Archivverzeichnis wurde mit `pg_restore -l` geprüft. PostgreSQL, API und Frontend melden sich gesund, die Monitoring- und Backup-Timer sind aktiv.
- Chrome bei 390 × 844 und 1280 × 900. Zwei getrennte Firebase-Konten mit kontrollierten Adressen im selben ReglerProductions-Postfach. Die Testadressen sind die einzigen Einträge in der aktiven Freigabeliste.
- Abo-Aktivierung und Kündigung als gekennzeichnete Testnachrichten im Postfach bestätigt. Der Stripe-Lebenszyklus bleibt außerhalb des Piloten.
- Für beide Konten bestanden Registrierung, Verifizierungslink, Anmeldung mit E-Mail-Code, Rezeptimport, Speichern, Kochmodus, Passwort-Reset, neue Anmeldung, Datenexport und Kontolöschung. Vor der Codeprüfung, mit einem falschen oder erneut verwendeten Code und beim Abruf fremder Rezepte blieb der Zugriff gesperrt. Die alten Passwörter wurden nach dem Reset abgelehnt.
- Produktionsbuild mit TypeScript und 25 Backendtests bestanden. ESLint meldet keine Fehler und einen Hinweis zur bewussten vollständigen Navigation nach der Codeprüfung, damit der aktuelle Anmeldestatus beim Eintritt in die App frisch geladen wird.
- Tester außerhalb des internen Laufs wurden noch nicht freigeschaltet.

## Cohere-Rezeptimport

- Vorgänger-Release auf dem VPS unter `/opt/kitchenmum/releases/cohere-20261221-185754`. Die API verwendet dort `cohere-command-a` über die Foundry-Ressourcenroute `/openai/v1/chat/completions`.
- Den [Master-Prompt](kitchenmum-rezeptimport-master-prompt.md) sendet das Backend direkt als Systemnachricht. Der API-Key wird nur als schreibgeschützte Datei in den API-Container gemountet.
- Live in Chrome mit internem Konto geprüft. Mengen, Portionen, Kochzeit und Kochschritte entsprachen dem synthetischen Rezept. Fehlende Temperatur blieb leer. Rezept gespeichert, nach Neuladen im Kochmodus geöffnet und Testkonto gelöscht.
- 26 Backendtests und der Produktionsbuild sind bestanden. Die Prüfung der 328 Frontend-Artefakte und der Live-HTML-Antwort ergab keine Treffer für API-Key oder Foundry-Endpunkte.

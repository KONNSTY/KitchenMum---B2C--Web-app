# KitchenMum · VPS-Abnahme am 22. Dezember 2026

**Ergebnis** Der geschlossene Pilot unter [kitchenmum.com](https://kitchenmum.com) läuft mit Release `qa-20261222-1409`. Der öffentliche Verkauf bleibt deaktiviert. Keine Stripe-Live-Transaktion und keine Änderung an einem Kundenvertrag.

## Bereitstellung

- PostgreSQL-Dump vor der Umstellung erstellt und das Archiv mit pg_restore gelesen. Kein vollständiger Wiederherstellungstest. Migrationen 013 und 014 gemeinsam in einer Transaktion angewendet.
- API und Frontend mit Docker Compose aktualisiert. Beide Container meldeten healthy. Die zusätzlichen Änderungen für die Rezeptkategorien und die Google-Anmeldung sind im Build enthalten. Das KI-Limit des VPS von 3.500 Ausgabetokens blieb erhalten.
- Mailworker und Abrechnungsabgleich aktualisiert. Beide Hintergrunddienste bleiben im Pilot deaktiviert. Verifikationslinks und Anmeldecodes werden direkt durch die API versandt. Die manuelle TOTP-Einrichtung wurde im Test über das Firebase SDK durchgeführt, die Anmeldung auch im mobilen Browser.
- Release-Verzeichnis auf dem VPS unter `/opt/kitchenmum/releases/qa-20261222-1409`. Die Skripte `rollback-api.sh` und `rollback-frontend.sh` schalten jeweils auf das vorherige Image zurück. Sie setzen weder die Datenbank noch die Worker zurück. Die Datenbanksicherungen liegen zugriffsbeschränkt im Release-Verzeichnis.

## Testnachweise

| Test | Beobachtung |
| --- | --- |
| Automatisierte Prüfung | 75 Backend-Tests, drei PostgreSQL-Tests und der lokale Pilot-Integrationstest erfolgreich |
| Öffentliche Seiten | Chrome mit 390 und 1440 Pixeln. Startseite, Login, Registrierung, Widerruf, Kündigung und Datenschutz erreichbar. Ohne Anmeldung führte /app zum Login. Keine Browser-Ausnahme. Die Datenschutzseite war beim Laden kurz 5 px breiter, nach dem Laden der Schriften bei 320, 360 und 390 px ohne Überlauf. |
| Firebase und Postfach | Zwei neue, zugelassene QA-Konten. Verifikationslinks und beide Pilotcodes aus dem echten Postfach verarbeitet. TOTP eingerichtet. Ein unmittelbar erneut verwendeter Code wurde abgelehnt. Mit frischem Code war die Anmeldung erfolgreich. |
| Live-Import | Zitronenkuchen mit vier Zutaten, drei Schritten, vier Portionen, 180 °C und 25 Minuten erkannt. Entwurf gespeichert, aus der API abgerufen und gelöscht. Im zweiten Test über die mobile Oberfläche einen Dinkelbrot-Entwurf erzeugt. |
| Testbereinigung | Beide Firebase-Konten entfernt und Abwesenheit kontrolliert. Die API wies die Bereinigung des zweiten Kontos mit getrennten Sitzungen mit 403 zurück. Profil, kostenlose Abo-Zeile und Sitzung wurden nach Abgleich von UID, QA-Adresse und fehlender Stripe-Zuordnung gezielt entfernt. AGB-Nachweise und Testmails sind nicht Bestandteil der Kontolöschung. |
| Vertragsformulare | Lokaler Browser mit Build ohne Pilot, über SSH mit separater API und temporärer PostgreSQL-Instanz auf dem VPS verbunden. Widerruf, ordentliche und außerordentliche Kündigung mit Belegdownload erfolgreich. Drei Bestätigungen und drei intern umgeleitete Bearbeitungshinweise über SMTP versandt und im QA-Postfach per IMAP geprüft. Keine Erklärung in der Pilotdatenbank. Testinstanz und Tunnel entfernt. |
| Stripe | Kein Sandbox-Zugang. Der Connector fordert eine erneute Anmeldung, die lokale Stripe-CLI und der VPS haben keinen passenden Sandbox-Schlüssel. Frühere simulierte SDK-Tests ersetzen keinen Sandbox-Durchlauf. |

## Offene Schritte

1. Stripe-Sandbox erneut verbinden und die [Sandbox-Abnahme](billing-sandbox.md) für Checkout, Verlängerung, signierte Webhooks, Kündigung und Rückzahlung durchführen. Die öffentliche Erklärung bestätigt den Eingang. Sie löst keine automatische Stripe-Erstattung aus.
2. Vor Freigabe der Abo-Synchronisierung Firestore-Regeln abstimmen. Die derzeit veröffentlichte Fassung akzeptiert im Abo-Objekt nur Plan und Status. Die lokale Fassung erlaubt zusätzlich Periodenbeginn, Periodenende und Kündigungsmerkmal. Keine Firestore-Regeln geändert.
3. Vor dem Verkauf die Zustellung an das tatsächliche Betreiberpostfach, die Bearbeitung eingehender Erklärungen und die Wiederherstellung bei verlorenem Authenticator prüfen. Die Onlineformulare sind auf der Pilotdomain bewusst deaktiviert.

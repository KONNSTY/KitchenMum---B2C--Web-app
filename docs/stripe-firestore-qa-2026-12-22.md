# KitchenMum · Sandbox und Firestore am 22.12.2026

## Testumgebung

KitchenMum-Sandbox mit Stripe CLI, gehostetem Checkout im Browser und Stripe-Testuhr. Das lokale FastAPI-Backend nutzte eine temporäre PostgreSQL-Datenbank und den Firestore-Emulator. Ein Testbenutzer ersetzte im Backend die Firebase-Anmeldung. Der Stripe-SDK-Transport leitete Anfragen über die angemeldete Sandbox-CLI und ordnete den Kunden einer Testuhr zu. Echte Sandbox-Ereignisse wurden per API abgerufen, lokal signiert und an den Webhook-Handler gesendet. Die Erfolgsseite und der E-Mail-Versand wurden lokal abgefangen.

## Ergebnisse

| Prüfung | Beobachtung |
| --- | --- |
| Start | Vor der Zahlung blieb der Zugang kostenlos. Die Sandbox bestätigte 1,49 EUR per Testkarte. API und Firestore zeigten 14 Tage Plus. Das Kundenportal lieferte eine Sitzungs-URL. |
| Verlängerung | 4,99 EUR für weitere 30 Tage. API und Firestore wechselten auf active. |
| Ereignisse | Bei je zwei Zustellungen von invoice.paid entstand je Rechnung genau ein Auftrag. Beide echten PDF-Dateien wurden nach Korrektur des Downloads als einseitige Dokumente gelesen. |
| Kündigung | Zwei Aufrufe mit gleichem Enddatum, eine Bestätigung. Am Laufzeitende blieb es bei zwei bezahlten Rechnungen. Nach Korrektur und erneutem Abgleich stand in API und Firestore cancelled mit cancelAtPeriodEnd=false. |
| Rückzahlung | Stripe meldete für beide vollständigen Sandbox-Erstattungen succeeded. Die Erstattungen wurden direkt in der Sandbox nach Vertragsende ausgelöst. |
| Zahlungsausfall | Separates Testabo mit abgelehnter Folgezahlung. API und Firestore zeigten past_due und die Warteschlange enthielt einen payment_failed-Auftrag. |
| Checkout erneut öffnen | Bei einem zweiten Test mit deaktivierter Währungsumrechnung lieferte Stripe EUR und 149 Cent. Ein erneuter Aufruf gab dieselbe Sitzung zurück. Die unbenutzte Sitzung wurde geschlossen. |
| Firestore | Emulator mit Auth getestet. Benutzer dürfen ihr Profil umbenennen, aber keine Abo-Daten ändern. Am 22.12.2026 um 14:32 UTC ausschließlich die Regeln für kitchenmum-app veröffentlicht und bytegleich zurückgelesen. |

## Offene Abnahme

- Die erste Checkout-Seite zeigte neben dem fälligen Einstiegspreis auch „14 kostenlose Tage“. Vor dem Verkauf den Widerspruch im gehosteten Checkout beseitigen und die finale Anzeige prüfen. Die erste Zahlung erfolgte nach manueller EUR-Auswahl. Der spätere Test der festen EUR-Konfiguration umfasste die Sitzungserstellung und Wiederverwendung.
- Öffentlichen Webhook mit Stripe-Zustellung, reale Anmeldung, Weiterleitung zur App, Portalbedienung, Rechnungseingang im Postfach und den Widerruf bis zur Erstattung gemeinsam in einer isolierten Testinstallation prüfen. Der lokale Mailtest hat keine Nachrichten an Kunden versandt.
- Der VPS erhielt in diesem Durchlauf keine Backend-Änderungen. Die Sandbox-Konfiguration gehört nicht ins Produktivsystem.

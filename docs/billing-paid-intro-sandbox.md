# KitchenMum Plus in der Stripe-Sandbox

Geprüft am 22. Dezember 2026 mit Stripe API `2026-11-18.endive`. Beide Erstzahlungen erfolgten im gehosteten Checkout mit Testkarte. Der Checkout zeigte 1,49 € sofort, 4,99 € je 30 Tage danach und „Zahlen und kostenpflichtig abonnieren“. Die Stripe-Testuhr wurde über das Ende der 14 Tage hinaus vorgespult.

| Szenario | Erstzahlung | Ergebnis nach 14 Tagen |
| --- | --- | --- |
| Kündigung in der Einstiegsphase | [1,49 € bezahlt](https://dashboard.stripe.com/acct_1UintqQ3bfyoYCKS/test/invoices/in_1UpUBeQ3bfyoYCKSU57mgzsV) | Status `canceled`. Keine weitere bezahlte Rechnung. |
| Automatische Verlängerung | [1,49 € bezahlt](https://dashboard.stripe.com/acct_1UintqQ3bfyoYCKS/test/invoices/in_1UpUCMQ3bfyoYCKSe1Dtldal) | [4,99 € automatisch bezahlt](https://dashboard.stripe.com/acct_1UintqQ3bfyoYCKS/test/invoices/in_1UpUDgQ3bfyoYCKS4aX5okEK). Status `active`. |

## Korrekturen

- Die eingesetzte Stripe-API akzeptiert für Checkout `allowed_payment_method_types`. Der ältere Parameter führte zu einer Ablehnung vor der Anzeige des Checkout.
- Adaptive Pricing ist für diesen Checkout deaktiviert. Zuvor bot Stripe beispielsweise IDR an, während das Angebot in EUR beschrieben war und die Aktivierung EUR voraussetzt.
- Der Hinweis am Bestellbutton erklärt den bezahlten Einstieg und den Zeitpunkt der ersten regulären Abbuchung. Die Preisübersicht von Stripe verwendet für den aufgeschobenen wiederkehrenden Posten weiterhin den Zusatz „14 kostenlose Tage“.

## App-Verarbeitung und Live-Freigabe

21 lokale Billing-Tests wurden bestanden. Ein zusätzliches lokales Replay mit den Sandbox-Rechnungen und Abo-Daten prüfte signierte Test-Webhooks gegen PostgreSQL. Es ergab `cancelled` mit einer und `active` mit zwei Rechnungen in der Mail-Warteschlange. Ein wiederholtes Rechnungsereignis legte keine doppelte Rechnung an. Im Replay wurden keine E-Mails versendet.

Der Produktiv-Checkout ist separat freizugeben. Dafür die beiden inklusiven EUR-Preise im Live-Katalog hinterlegen, Migration 015 anwenden und Live-Webhooks, Rechnungsversand, Kündigungsseite sowie die Kundentexte einschließlich der Stripe-Beschriftung mit der tatsächlich verwendeten Konfiguration abnehmen. Die Testuhr bleibt eingefroren. Der Test hat keine Live-Zahlungen ausgelöst.

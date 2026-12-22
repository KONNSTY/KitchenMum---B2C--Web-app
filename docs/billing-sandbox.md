# KitchenMum Plus im Stripe-Sandboxtest

Der geschlossene Pilot bleibt unverändert. Diese Anleitung gilt für eine isolierte Testinstallation mit eigenem Firebase-Projekt und PostgreSQL. Bestehende Live-IDs und Schlüssel bleiben ungenutzt.

## Vorbereitung

1. Migrationen bis einschließlich 014 mit dem vorgesehenen Datenbankadministrator anwenden. 013 verlangt eindeutige Stripe-Kunden pro Account. Bei Duplikaten zuerst die Kontozuordnung prüfen. Die Funktionen benötigen Zugriff trotz Row Level Security. Den Anwendungskonten keine zusätzlichen Tabellenrechte geben.
2. In der Stripe-Sandbox einen aktiven EUR-Preis für KitchenMum Plus anlegen. Der aktuelle Beispielpreis beträgt 499 Cent brutto, inklusive Steuer, wiederkehrend alle 30 Tage (day, 30, licensed). Der interne Name monthly steht für 30 Tage. Jahrespreise bleiben nur zur Bestandsverwaltung. Portal auf Kündigung zum Periodenende beschränken.
3. [Konfigurationsvorlage](../backend/billing.env.example) pro Prozess ergänzen. Der API-Prozess benötigt PUBLIC_APP_URL mit HTTPS, den eingeschränkten Sandboxtestschlüssel, die Preis-ID, die Portal-ID, den Signaturschlüssel und eine explizite Test-UID. Stripe-Rechte für Kunden, Preise, Checkout, Abos und Portalsitzungen prüfen. Keine Schlüssel in Next.js ausliefern. KITCHENMUM_API_URL serverseitig setzen.
4. Snapshot-Webhook an https://TESTHOST/api/stripe/webhook mit der API-Version des SDK einrichten. Ereignisse sind checkout.session.completed, checkout.session.async_payment_succeeded, customer.subscription.created, customer.subscription.updated, customer.subscription.deleted, invoice.paid, invoice.payment_failed und invoice.payment_action_required. Signaturprüfung benötigt unveränderte Body-Bytes.
5. Die Worker separat aus backend starten. Die jeweiligen DATABASE_URLs gehören zu unterschiedlichen Rollen. Nur der Firestore-Prozess braucht Schreibrechte auf Firebase. Das Account-Dokument muss über die App angelegt sein. Firestore-Regeln im Testprojekt aktualisieren.

| Prozess | Datenbankrolle | Konfiguration |
| --- | --- | --- |
| python -m kitchenmum.subscription_sync | kitchenmum_billing_worker | BILLING_FIRESTORE_ENABLED=true, FIREBASE_PROJECT_ID und Application Default Credentials |
| python -m kitchenmum.mail_worker | kitchenmum_worker | MAIL_WORKER_ENABLED=true, PUBLIC_APP_URL, SMTP_HOST, SMTP_PORT, SMTP_SECURITY, SMTP_USER, SMTP_PASSWORD, MAIL_FROM_EMAIL unter reglerproductions.com, MAIL_REPLY_TO |
| python -m kitchenmum.billing_reconcile | kitchenmum_billing_worker | Erst nach erfolgreichem Webhook-Test BILLING_RECONCILIATION_ENABLED=true, Stripe-Sandboxschlüssel und Preis-IDs |

## Rechnung und Kündigung

Stripe erstellt das Original. Für jede bezahlte Rechnung mit positivem Betrag erhält der Mailworker einen Auftrag je Rechnungs-ID. Die PDF-URL ist vertraulich. Ausgehendes HTTPS zu invoice.stripe.com und pay.stripe.com zulassen. Fehlgeschlagene Downloads und SMTP-Fehler werden erneut versucht. Nach SMTP-Annahme und vor Datenbankbestätigung sind Doppelzustellungen möglich. Das Postfach ersetzt kein Rechnungsarchiv.

Im Stripe-Konto die Angaben aus dem [Impressum](https://reglerproductions.com/impressum.html) prüfen. Paul Konstantin Regler, Polymath Productions, Kittenfeldstraße 2a, 91795 Dollnstein, Deutschland. Vor Verkauf Steuerstatus, Leistungsort, Steuersatz oder Befreiung sowie elektronische Zustellung prüfen. STRIPE_ACCOUNT_TAX_ID erwartet die Stripe-Referenz der hinterlegten Steuerkennung. BILLING_INVOICE_TAX_NOTE nur für einen geprüften Hinweis verwenden. STRIPE_AUTOMATIC_TAX nur bei eingerichteten Registrierungen und passendem Produktsteuercode aktivieren. PDF auf Anbieter, Empfänger, Nummer, Datum, Leistung, Zeitraum, Entgelt und Steuerangaben gemäß [§ 14 UStG](https://www.gesetze-im-internet.de/ustg_1980/__14.html) prüfen. AGB und Preise vor Freigabe abstimmen.

Der Kontobutton kündigt über Stripe zum Periodenende. Der öffentliche Weg über /kuendigung erfasst Erklärungen ohne Login. Offene Vorgänge in app.contract_notices unverzüglich zuordnen, bearbeiten, bei Stripe umsetzen und den Beendigungszeitpunkt bestätigen. Der Eingang allein stoppt keine Abbuchung. Ablauf vor Verkauf gegen [§ 312k BGB](https://www.gesetze-im-internet.de/bgb/__312k.html) prüfen.

## Abnahme ohne Live-Schaltung

Nur in der isolierten Sandbox BILLING_INVOICING_READY und BILLING_CHECKOUT_ENABLED auf true setzen und das Frontend mit NEXT_PUBLIC_BILLING_CHECKOUT_ENABLED=true bauen. BILLING_LIVE_ENABLED bleibt false. Testpostfach verwenden. Stripe-eigenen Rechnungsversand auf Doppelversand prüfen.

- Erstzahlung und Wiederholung desselben Webhooks prüfen. Ein PDF, ein Auftrag je Rechnungs-ID, 30 Tage Zugriff im Backend und in accounts/{uid}.subscription.
- Mit einer Stripe-Testuhr die Verlängerung und eine fehlgeschlagene Folgezahlung prüfen. Keine Freischaltung allein durch die Rückleitung von Checkout.
- In den Einstellungen kündigen. Stripe muss cancel_at_period_end bestätigen. Mail und unverändertes Enddatum prüfen. Nach Ablauf keine neue Abbuchung und kein Plus-Zugriff.
- SMTP und Firestore getrennt unterbrechen und Wiederanlauf testen. app.subscription_sync, fehlgeschlagene app.mail_outbox-Einträge und Stripe-Zustellfehler überwachen. Bei verpassten Rechnungen invoice.paid erneut zustellen. Der Statusabgleich ersetzt keine Rechnungszustellung.

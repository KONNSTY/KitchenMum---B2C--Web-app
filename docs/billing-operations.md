# KitchenMum billing operations

The Stripe webhook is the primary subscription-state source. The reconciliation worker is a repair path for missed or delayed webhooks and must not be enabled before the Stripe sandbox catalog is verified.

## Safe default

`BILLING_RECONCILIATION_ENABLED=false` is the default. In this state the worker starts, reports that it is disabled, and makes no Stripe requests.

The worker uses the dedicated `kitchenmum_billing_worker` PostgreSQL role. That role can list reconciliation targets and invoke the two state/outbox security-definer functions. It cannot select subscription rows directly, claim mail, or use normal application privileges.

## Enablement checklist

1. Configure a Stripe sandbox restricted key and the verified monthly/yearly price IDs in `/opt/kitchenmum/api/.env`.
2. Confirm the public webhook succeeds with a signed sandbox event and the database mirror changes correctly.
3. Run one manual reconciliation cycle in the sandbox and verify `reconciled=0 failed=0` after state has converged.
4. Keep `BILLING_RECONCILIATION_INTERVAL_SECONDS` at 3600 or longer for the prototype and configure an alert for any non-zero `failed` count.
5. Set `BILLING_RECONCILIATION_ENABLED=true`, recreate only the reconciliation worker, and inspect its first cycle.

The worker refuses to grant access for an active Stripe subscription whose price ID is not one of the two configured catalog prices. It records a failure count instead of silently mapping that subscription to a paid KitchenMum plan.

## Recovery

Set `BILLING_RECONCILIATION_ENABLED=false` and recreate the worker. The webhook remains operational and the worker will stop making Stripe requests. Reconciliation snapshots have deterministic event IDs, so restarting the same state does not duplicate database changes or email events.

## KitchenMum live payment pilot

The dedicated live Stripe portal configuration is `bpc_1UlkGlLvA2UOuT2pJZGVEqQS`. It supports cancellation at the end of the current billing period. The live snapshot webhook `we_1UlkJILvA2UOuT2pMgvIaFCW` points to `https://kitchenmum.com/api/stripe/webhook` and was created disabled pending its server configuration. It subscribes to checkout completion, subscription lifecycle and invoice payment events.

1. Configure the restricted live key, matching live publishable key (`STRIPE_PUBLISHABLE_KEY`), webhook signing secret, verified live price IDs and dedicated portal configuration in the server-only API configuration. The 30-day price must have a recurring interval of `day` and a count of `30`.
2. Enable the Stripe event destination and verify delivery to the public HTTPS endpoint. Allow only the Firebase UID of the test account via `BILLING_CHECKOUT_ALLOWED_UIDS` before enabling the checkout flags for the pilot.
3. Have the tester complete the real payment. Verify the signed delivery in Stripe, then check that the paid subscription and its period end appear in the app and in PostgreSQL. Schedule cancellation through the app and verify that access remains active through the current period and that renewal is disabled.
4. Stop offering new checkouts by setting `BILLING_CHECKOUT_ENABLED=false` and building the frontend with `NEXT_PUBLIC_BILLING_CHECKOUT_ENABLED=false`. Keep the webhook and portal working for subscriptions that already exist.

## Plus-Einstiegsabo und KI-Kalkulation

Das Einstiegsabo kostet 1,49 € brutto für 14 Tage. Danach kostet es 7,99 € brutto je 30 Tage und verlängert sich automatisch, sofern es bis zum Periodenende nicht gekündigt wird. In Stripe ist `STRIPE_PRICE_PLUS_INTRO` ein einmaliger, steuerinklusiver EUR-Preis mit 149 Cent. `STRIPE_PRICE_PLUS_MONTHLY` bleibt der steuerinklusive wiederkehrende EUR-Preis mit 799 Cent pro 30 Tage. Checkout setzt beide Positionen und verschiebt den ersten wiederkehrenden Einzug um 14 Tage. Plus wird in der Einstiegsphase erst bei bestätigter bezahlter Einstiegsrechnung freigeschaltet. Bisherige monatliche Stripe-Preis-IDs können für bestehende Abos über `STRIPE_LEGACY_PLUS_MONTHLY_PRICE_IDS` als durch Leerzeichen getrennte Liste hinterlegt werden.

| Konto | Erfolgreiche KI-Entwürfe | Zeitraum |
| --- | ---: | --- |
| Kostenlos | 3 | einmalig je Konto |
| Bezahlter Einstieg | 30 | erste 14 Tage |
| Plus | 150 | je 30 Tage |

Maximal 70 erfolgreiche KI-Entwürfe pro Konto und UTC-Kalenderwoche, auch bei Tarifwechsel. Das Wochenlimit beginnt montags um 00:00 UTC neu. Ein Entwurf zählt bei erfolgreicher Erzeugung, unabhängig vom Speichern. Ungenutzte Plus-Importe verfallen. Nach Aboende gilt das verbleibende Gratisguthaben. Lokale Entwürfe verbrauchen keine Importe.

Migration 016 vor der API ausrollen. GET /api/v1/ai/credits liefert den verbleibenden Vorrat und das in dieser Woche verfügbare Kontingent. POST /api/v1/ai/recipes/extract reserviert vor Azure einen Platz. Beide Modellversuche teilen sich diese Reservierung. Endgültige Fehler geben den Platz frei, verwaiste Reservierungen werden nach drei Minuten ignoriert. Azure kann auch fehlgeschlagene Versuche berechnen. Für die Kalkulation alle Modellaufrufe einschließlich der Wiederholungen einbeziehen.

Zum Testen eine isolierte, leere PostgreSQL-Instanz mit lokaler Vertrauensauthentifizierung über KITCHENMUM_TEST_DB angeben und im Backend python -m pytest ausführen. Der Integrationstest legt Schema und Rolle selbst an. Keine produktive Datenbank verwenden.

Vor Verkaufsstart in der Stripe-Sandbox Erstzahlung, Folgerechnung, Zahlungsfehler, Kündigung und Webhooks prüfen. Die bisherige Migration 015 mit Tagescredits wird vom Import nicht verwendet.

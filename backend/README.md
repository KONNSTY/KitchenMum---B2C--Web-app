# KitchenMum API

FastAPI verifies Firebase ID tokens and stores each account's profile, recipes, preferences, and subscription metadata in the VPS PostgreSQL database. It never accepts an owner UID from request data. PostgreSQL row-level security receives the UID from the verified token in a transaction-local setting.

## Current deployment

- VPS deployment directory: `/opt/kitchenmum/api`
- Container: `kitchenmum-api`
- API health: `http://127.0.0.1:8000/health/ready` on the VPS
- The API port is bound to VPS loopback only. Local development reaches it with `ssh -N -L 8000:127.0.0.1:8000 mc-vps`.
- Production access is not public. Before hosting the web app publicly, choose HTTPS routing or attach the web container to a private Docker network and set server-only `KITCHENMUM_API_URL` accordingly.

## Deploy updates

Copy `Dockerfile`, `compose.yml`, and `main.py` to `/opt/kitchenmum/api`. Keep `.env` on the VPS with mode `0600`; its `DATABASE_URL` uses the `kitchenmum_app` role and the private hostname `kitchenmum-postgres`. Do not copy database credentials into the repository or browser configuration. Then run:

```bash
cd /opt/kitchenmum/api
docker compose --env-file .env -f compose.yml up -d --build
curl --fail http://127.0.0.1:8000/health/ready
```

The API verifies Firebase tokens against project `kitchenmum-app`. This environment uses public certificate verification and does not require a Firebase Admin private key. Account passwords remain exclusively in Firebase Authentication.

`GET /api/v1/subscription` creates/returns the account's free metadata row. Subscription changes are intentionally not exposed to clients; Stripe billing is not configured. Recipe images and uploaded files are not persisted yet; the current schema stores recipe text, metadata, and image URLs.

## In-App-Benachrichtigungen

Vor dem API- und Frontend-Rollout die noch ausstehenden Migrationen
`017_notifications.sql` und `019_subscription_notifications.sql` in dieser
Reihenfolge als Datenbankadministrator anwenden. Migration 019 schreibt Meldungen
bei Plus-Aktivierung, Zahlungsausstand, bestätigter Kündigung und Abo-Ende in
derselben Transaktion wie die Abo-Änderung. Wiederholte Zustandsupdates bleiben
ohne zweite Meldung. Für bestehende Abos findet kein nachträglicher Versand statt.

Der Feed und die automatischen Abo-Meldungen funktionieren ohne Webhook-Schlüssel.
Für externe Absender `NOTIFICATIONS_WEBHOOK_SECRET` in der Backend-Umgebung
setzen. Verwende einen eigenen zufälligen Schlüssel und hinterlege ihn auch beim
sendenden System.

Das sendende System ruft `POST /api/v1/webhooks/notifications` über die HTTPS-URL
von KitchenMum auf. Die Anfrage braucht `Content-Type: application/json` und
`Authorization: Bearer <NOTIFICATIONS_WEBHOOK_SECRET>`. Beispiel für den JSON-Body:

```json
{
  "event_id": "ad6fdede-a695-4af9-98fe-bb69a332f31f",
  "user_id": "<Firebase-UID eines bestehenden KitchenMum-Profils>",
  "title": "<Titel>",
  "body": "<Nachricht>"
}
```

Der Sender verwendet bei Wiederholungen dieselbe Ereignis-ID und denselben
Inhalt. `200` mit `created: false` bestätigt eine bereits gespeicherte Zustellung.
Eine wiederverwendete ID mit geändertem Inhalt liefert `409`, ein unbekannter
Empfänger `404`. `GET /api/v1/notifications` liefert über die normale
KitchenMum-Anmeldung die 50 neuesten Einträge des eigenen Kontos.

Für eine isolierte Abnahme `tests/release_postgres.py` aus dem Repository-Stamm
ausführen. Der Test prüft den Feed, Zustandswechsel aus Abrechnung und App,
Webhook-Wiederholungen und Kontentrennung. Falls die automatische Erzeugung nach
einem Rollout zurückgenommen werden muss, kann der Datenbankadministrator den
Trigger `subscriptions_notify_change` auf `app.subscriptions` entfernen. Die
gespeicherten Meldungen und der Feed bleiben erhalten.

BEGIN;

ALTER TABLE app.subscriptions
  ADD COLUMN IF NOT EXISTS customer_attempt_id text,
  ADD COLUMN IF NOT EXISTS checkout_attempt_id text;

COMMIT;

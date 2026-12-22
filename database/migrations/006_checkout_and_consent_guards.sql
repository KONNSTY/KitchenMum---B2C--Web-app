BEGIN;

ALTER TABLE app.subscriptions
  ADD COLUMN IF NOT EXISTS checkout_session_id text,
  ADD COLUMN IF NOT EXISTS checkout_plan text,
  ADD COLUMN IF NOT EXISTS checkout_expires_at timestamptz;

CREATE TABLE IF NOT EXISTS app.terms_consents (
  user_id text NOT NULL,
  terms_version text NOT NULL,
  source text NOT NULL,
  consented_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, terms_version)
);

ALTER TABLE app.terms_consents ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.terms_consents FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS terms_consents_owner ON app.terms_consents;
CREATE POLICY terms_consents_owner ON app.terms_consents
  USING (user_id = app.current_user_id())
  WITH CHECK (user_id = app.current_user_id());

GRANT SELECT, INSERT ON app.terms_consents TO kitchenmum_app;

COMMIT;

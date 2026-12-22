BEGIN;

ALTER TABLE app.profiles ADD COLUMN IF NOT EXISTS email text;

CREATE TABLE IF NOT EXISTS app.email_preferences (
  user_id text PRIMARY KEY,
  product_updates boolean NOT NULL DEFAULT false,
  recipe_followups boolean NOT NULL DEFAULT false,
  consented_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS email_preferences_set_updated_at ON app.email_preferences;
CREATE TRIGGER email_preferences_set_updated_at BEFORE UPDATE ON app.email_preferences
  FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();

ALTER TABLE app.email_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.email_preferences FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS email_preferences_owner ON app.email_preferences;
CREATE POLICY email_preferences_owner ON app.email_preferences
  USING (user_id = app.current_user_id())
  WITH CHECK (user_id = app.current_user_id());

GRANT SELECT, INSERT, UPDATE, DELETE ON app.email_preferences TO kitchenmum_app;

COMMIT;

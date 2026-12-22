BEGIN;

CREATE TABLE app.ai_daily_credits (
  user_id text PRIMARY KEY REFERENCES app.profiles(user_id) ON DELETE CASCADE,
  usage_day date NOT NULL,
  credits_used integer NOT NULL CHECK (credits_used BETWEEN 1 AND 8)
);

ALTER TABLE app.ai_daily_credits ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.ai_daily_credits FORCE ROW LEVEL SECURITY;
CREATE POLICY ai_daily_credits_owner ON app.ai_daily_credits
  USING (user_id = current_setting('app.user_id', true))
  WITH CHECK (user_id = current_setting('app.user_id', true));
GRANT SELECT, INSERT, UPDATE ON app.ai_daily_credits TO kitchenmum_app;

COMMIT;

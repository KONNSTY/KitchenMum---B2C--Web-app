BEGIN;
CREATE TABLE app.cooking_credits (
    user_id text NOT NULL REFERENCES app.profiles(user_id) ON DELETE CASCADE,
    period_start timestamptz NOT NULL,
    spent integer NOT NULL CHECK (spent > 0),
    PRIMARY KEY (user_id, period_start)
);
ALTER TABLE app.cooking_credits ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.cooking_credits FORCE ROW LEVEL SECURITY;
CREATE POLICY cooking_credits_owner ON app.cooking_credits
    USING (user_id = current_setting('app.user_id', true))
    WITH CHECK (user_id = current_setting('app.user_id', true));
GRANT SELECT, INSERT, UPDATE (spent) ON app.cooking_credits TO kitchenmum_app;
COMMIT;

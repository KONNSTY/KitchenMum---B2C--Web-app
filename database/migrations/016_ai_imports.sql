BEGIN;
-- Only account, reservation and accounting metadata. No source or generated text.
CREATE TABLE app.ai_imports (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id text NOT NULL REFERENCES app.profiles(user_id) ON DELETE CASCADE,
    period_start timestamptz, -- NULL means the lifetime free allocation.
    reserved_at timestamptz NOT NULL,
    completed boolean NOT NULL DEFAULT false
);
CREATE INDEX ai_imports_owner_time ON app.ai_imports(user_id, reserved_at);
CREATE INDEX ai_imports_owner_period ON app.ai_imports(user_id, period_start);
ALTER TABLE app.ai_imports ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.ai_imports FORCE ROW LEVEL SECURITY;
CREATE POLICY ai_imports_owner ON app.ai_imports
    USING (user_id = current_setting('app.user_id', true))
    WITH CHECK (user_id = current_setting('app.user_id', true));
GRANT SELECT, INSERT, UPDATE (completed), DELETE ON app.ai_imports TO kitchenmum_app;
COMMIT;

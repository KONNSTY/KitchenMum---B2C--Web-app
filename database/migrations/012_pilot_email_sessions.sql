BEGIN;

CREATE TABLE app.pilot_email_sessions (
    id uuid PRIMARY KEY,
    user_id text NOT NULL,
    auth_time bigint NOT NULL,
    code_digest text,
    session_digest text UNIQUE,
    expires_at timestamptz NOT NULL,
    CHECK ((code_digest IS NULL) <> (session_digest IS NULL))
);

ALTER TABLE app.pilot_email_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.pilot_email_sessions FORCE ROW LEVEL SECURITY;
CREATE POLICY pilot_email_sessions_own ON app.pilot_email_sessions
    FOR ALL TO kitchenmum_app
    USING (user_id = nullif(current_setting('app.user_id', true), ''))
    WITH CHECK (user_id = nullif(current_setting('app.user_id', true), ''));
GRANT SELECT, INSERT, UPDATE, DELETE ON app.pilot_email_sessions TO kitchenmum_app;
CREATE INDEX pilot_email_sessions_user_idx ON app.pilot_email_sessions (user_id);

COMMIT;

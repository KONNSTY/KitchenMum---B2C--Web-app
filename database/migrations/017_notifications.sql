BEGIN;
CREATE TABLE app.notifications (
    user_id text NOT NULL REFERENCES app.profiles(user_id) ON DELETE CASCADE,
    event_id uuid NOT NULL,
    title text NOT NULL,
    body text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, event_id)
);
CREATE INDEX notifications_feed ON app.notifications (user_id, created_at DESC, event_id DESC);
ALTER TABLE app.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.notifications FORCE ROW LEVEL SECURITY;
CREATE POLICY notifications_owner ON app.notifications
    USING (user_id = current_setting('app.user_id', true))
    WITH CHECK (user_id = current_setting('app.user_id', true));
GRANT SELECT, INSERT ON app.notifications TO kitchenmum_app;
COMMIT;

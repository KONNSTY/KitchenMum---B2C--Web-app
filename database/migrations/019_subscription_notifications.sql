BEGIN;

CREATE FUNCTION app.notify_subscription_change()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
    notification_title text;
    notification_body text;
BEGIN
    IF NEW.plan_key <> 'free' AND NEW.status = 'past_due' AND OLD.status IS DISTINCT FROM NEW.status THEN
        notification_title := 'Zahlung ausstehend';
        notification_body := 'Bitte prüfe deine Zahlungsmethode in der Abo-Verwaltung.';
    ELSIF NEW.status IN ('cancelled', 'expired', 'free')
          AND OLD.status IN ('active', 'trialing', 'past_due')
          AND OLD.plan_key <> 'free' THEN
        notification_title := 'KitchenMum Plus ist beendet';
        notification_body := 'Du kannst KitchenMum mit dem kostenlosen Tarif weiter nutzen.';
    ELSIF NEW.cancel_at_period_end AND NOT OLD.cancel_at_period_end
          AND NEW.status IN ('active', 'trialing', 'past_due') THEN
        notification_title := 'Kündigung bestätigt';
        notification_body := 'Dein Abo endet zum Ende der laufenden Periode. Das genaue Datum steht in deinem Konto.';
    ELSIF NEW.plan_key <> 'free' AND NEW.status IN ('active', 'trialing')
          AND (OLD.plan_key = 'free' OR OLD.status NOT IN ('active', 'trialing')) THEN
        notification_title := 'KitchenMum Plus ist aktiv';
        notification_body := 'Dein Plus-Zugang ist freigeschaltet. Die Laufzeit steht in deinem Konto.';
    ELSE
        RETURN NEW;
    END IF;

    INSERT INTO app.notifications(user_id, event_id, title, body)
    SELECT user_id, pg_catalog.gen_random_uuid(), notification_title, notification_body
    FROM app.profiles WHERE user_id = NEW.user_id;
    RETURN NEW;
END;
$$;

CREATE TRIGGER subscriptions_notify_change
AFTER UPDATE OF status, plan_key, cancel_at_period_end ON app.subscriptions
FOR EACH ROW
WHEN (OLD.status IS DISTINCT FROM NEW.status OR OLD.plan_key IS DISTINCT FROM NEW.plan_key
      OR OLD.cancel_at_period_end IS DISTINCT FROM NEW.cancel_at_period_end)
EXECUTE FUNCTION app.notify_subscription_change();

COMMIT;

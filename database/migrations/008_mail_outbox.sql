BEGIN;

ALTER TABLE app.email_preferences
  ADD COLUMN IF NOT EXISTS last_recipe_followup_at timestamptz;

CREATE TABLE IF NOT EXISTS app.mail_outbox (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  dedupe_key text NOT NULL UNIQUE,
  user_id text NOT NULL,
  recipient_email text NOT NULL,
  recipient_name text NOT NULL DEFAULT 'KitchenMum Mitglied',
  template_key text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(payload) = 'object'),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'sent', 'failed')),
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  available_at timestamptz NOT NULL DEFAULT now(),
  locked_at timestamptz,
  sent_at timestamptz,
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS mail_outbox_pending_idx
  ON app.mail_outbox (available_at, created_at)
  WHERE status = 'pending';

REVOKE ALL ON app.mail_outbox FROM PUBLIC;
REVOKE ALL ON app.mail_outbox FROM kitchenmum_app;

CREATE OR REPLACE FUNCTION app.enqueue_subscription_mail_event(
  p_event_id text,
  p_event_type text,
  p_customer_id text,
  p_status text,
  p_cancel_at_period_end boolean,
  p_period_end timestamptz
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_template text;
  v_user_id text;
  v_email text;
  v_name text;
BEGIN
  v_template := CASE
    WHEN p_event_type IN ('checkout.session.completed', 'checkout.session.async_payment_succeeded') THEN 'subscription_started'
    WHEN p_event_type = 'invoice.paid' THEN 'subscription_renewed'
    WHEN p_event_type IN ('invoice.payment_failed', 'invoice.payment_action_required') THEN 'payment_failed'
    WHEN p_event_type = 'customer.subscription.deleted' OR p_status = 'cancelled' THEN 'subscription_ended'
    WHEN p_event_type = 'customer.subscription.updated' AND p_cancel_at_period_end THEN 'cancellation_scheduled'
    ELSE NULL
  END;
  IF v_template IS NULL THEN
    RETURN false;
  END IF;

  SELECT s.user_id, p.email, p.display_name
  INTO v_user_id, v_email, v_name
  FROM app.subscriptions s
  JOIN app.profiles p ON p.user_id = s.user_id
  WHERE s.external_customer_id = p_customer_id;

  IF v_email IS NULL OR btrim(v_email) = '' THEN
    RETURN false;
  END IF;

  INSERT INTO app.mail_outbox(
    dedupe_key, user_id, recipient_email, recipient_name, template_key, payload
  ) VALUES (
    'stripe:' || p_event_id || ':' || v_template,
    v_user_id,
    v_email,
    COALESCE(NULLIF(btrim(v_name), ''), 'KitchenMum Mitglied'),
    v_template,
    jsonb_build_object('period_end', p_period_end, 'status', p_status)
  )
  ON CONFLICT (dedupe_key) DO NOTHING;
  RETURN FOUND;
END
$$;

CREATE OR REPLACE FUNCTION app.enqueue_due_recipe_followups(p_limit integer DEFAULT 100)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_count integer := 0;
BEGIN
  WITH due AS (
    SELECT ep.user_id, p.email, p.display_name
    FROM app.email_preferences ep
    JOIN app.profiles p ON p.user_id = ep.user_id
    WHERE ep.recipe_followups
      AND ep.consented_at IS NOT NULL
      AND p.email IS NOT NULL
      AND btrim(p.email) <> ''
      AND (ep.last_recipe_followup_at IS NULL OR ep.last_recipe_followup_at <= now() - interval '14 days')
    ORDER BY ep.last_recipe_followup_at NULLS FIRST, ep.user_id
    LIMIT GREATEST(1, LEAST(p_limit, 500))
    FOR UPDATE OF ep SKIP LOCKED
  ), queued AS (
    INSERT INTO app.mail_outbox(
      dedupe_key, user_id, recipient_email, recipient_name, template_key, payload
    )
    SELECT
      'recipe-followup:' || due.user_id || ':' || to_char(current_date, 'YYYY-MM-DD'),
      due.user_id,
      due.email,
      COALESCE(NULLIF(btrim(due.display_name), ''), 'KitchenMum Mitglied'),
      'recipe_followup',
      '{}'::jsonb
    FROM due
    ON CONFLICT (dedupe_key) DO NOTHING
    RETURNING user_id
  )
  UPDATE app.email_preferences ep
  SET last_recipe_followup_at = now()
  WHERE ep.user_id IN (SELECT user_id FROM queued);
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END
$$;

CREATE OR REPLACE FUNCTION app.claim_mail_outbox(p_limit integer DEFAULT 10)
RETURNS TABLE(
  id uuid,
  recipient_email text,
  recipient_name text,
  template_key text,
  payload jsonb,
  attempts integer
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  UPDATE app.mail_outbox
  SET status = 'pending', locked_at = NULL
  WHERE status = 'processing' AND locked_at < now() - interval '15 minutes';

  RETURN QUERY
  WITH picked AS (
    SELECT o.id
    FROM app.mail_outbox o
    WHERE o.status = 'pending' AND o.available_at <= now()
    ORDER BY o.available_at, o.created_at
    LIMIT GREATEST(1, LEAST(p_limit, 50))
    FOR UPDATE SKIP LOCKED
  )
  UPDATE app.mail_outbox o
  SET status = 'processing', locked_at = now(), attempts = o.attempts + 1
  FROM picked
  WHERE o.id = picked.id
  RETURNING o.id, o.recipient_email, o.recipient_name, o.template_key, o.payload, o.attempts;
END
$$;

CREATE OR REPLACE FUNCTION app.complete_mail_outbox(p_id uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  UPDATE app.mail_outbox
  SET status = 'sent', sent_at = now(), locked_at = NULL, last_error = NULL
  WHERE id = p_id AND status = 'processing'
$$;

CREATE OR REPLACE FUNCTION app.fail_mail_outbox(p_id uuid, p_error text, p_retry_seconds integer)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  UPDATE app.mail_outbox
  SET status = CASE WHEN attempts >= 5 THEN 'failed' ELSE 'pending' END,
      available_at = CASE WHEN attempts >= 5 THEN available_at ELSE now() + make_interval(secs => GREATEST(60, LEAST(p_retry_seconds, 3600))) END,
      locked_at = NULL,
      last_error = left(COALESCE(p_error, 'MailError'), 120)
  WHERE id = p_id AND status = 'processing'
$$;

REVOKE ALL ON FUNCTION app.enqueue_subscription_mail_event(text,text,text,text,boolean,timestamptz) FROM PUBLIC;
REVOKE ALL ON FUNCTION app.enqueue_due_recipe_followups(integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION app.claim_mail_outbox(integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION app.complete_mail_outbox(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION app.fail_mail_outbox(uuid,text,integer) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION app.enqueue_subscription_mail_event(text,text,text,text,boolean,timestamptz) TO kitchenmum_app;
GRANT USAGE ON SCHEMA app TO kitchenmum_worker;
GRANT EXECUTE ON FUNCTION app.enqueue_due_recipe_followups(integer) TO kitchenmum_worker;
GRANT EXECUTE ON FUNCTION app.claim_mail_outbox(integer) TO kitchenmum_worker;
GRANT EXECUTE ON FUNCTION app.complete_mail_outbox(uuid) TO kitchenmum_worker;
GRANT EXECUTE ON FUNCTION app.fail_mail_outbox(uuid,text,integer) TO kitchenmum_worker;

COMMIT;

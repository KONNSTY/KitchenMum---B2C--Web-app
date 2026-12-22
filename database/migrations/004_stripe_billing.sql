BEGIN;

ALTER TABLE app.subscriptions
  ADD COLUMN IF NOT EXISTS external_price_id text,
  ADD COLUMN IF NOT EXISTS external_product_id text;

CREATE TABLE IF NOT EXISTS app.stripe_webhook_events (
  event_id text PRIMARY KEY,
  event_type text NOT NULL,
  processed_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION app.apply_stripe_subscription_event(
  p_event_id text,
  p_event_type text,
  p_event_created timestamptz,
  p_customer_id text,
  p_subscription_id text,
  p_price_id text,
  p_product_id text,
  p_plan_key text,
  p_status text,
  p_period_start timestamptz,
  p_period_end timestamptz,
  p_cancel_at_period_end boolean
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO app.stripe_webhook_events(event_id, event_type)
  VALUES (p_event_id, p_event_type)
  ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN
    RETURN false;
  END IF;

  PERFORM 1 FROM app.subscriptions WHERE external_customer_id = p_customer_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Stripe customer is not mapped';
  END IF;

  UPDATE app.subscriptions
  SET provider = 'stripe',
      external_subscription_id = p_subscription_id,
      external_price_id = p_price_id,
      external_product_id = p_product_id,
      plan_key = p_plan_key,
      status = p_status,
      current_period_start = p_period_start,
      current_period_end = p_period_end,
      cancel_at_period_end = p_cancel_at_period_end,
      provider_data = jsonb_build_object(
        'last_event_type', p_event_type,
        'last_event_created', p_event_created
      )
  WHERE external_customer_id = p_customer_id
    AND COALESCE((provider_data->>'last_event_created')::timestamptz, '-infinity'::timestamptz) <= p_event_created;
  RETURN true;
END
$$;

REVOKE ALL ON FUNCTION app.apply_stripe_subscription_event(text,text,timestamptz,text,text,text,text,text,text,timestamptz,timestamptz,boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.apply_stripe_subscription_event(text,text,timestamptz,text,text,text,text,text,text,timestamptz,timestamptz,boolean) TO kitchenmum_app;

COMMIT;

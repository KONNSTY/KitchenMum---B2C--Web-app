BEGIN;

CREATE UNIQUE INDEX subscriptions_stripe_customer ON app.subscriptions(external_customer_id)
  WHERE external_customer_id IS NOT NULL;

-- Keep only the latest account snapshot. A rollback also rolls back the job.
CREATE TABLE app.subscription_sync (
  user_id text PRIMARY KEY,
  snapshot jsonb NOT NULL,
  available_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON app.subscription_sync FROM PUBLIC, kitchenmum_app;
GRANT SELECT, DELETE, UPDATE(available_at) ON app.subscription_sync TO kitchenmum_billing_worker;

CREATE FUNCTION app.queue_subscription_sync() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    DELETE FROM app.subscription_sync WHERE user_id = OLD.user_id;
    RETURN OLD;
  END IF;
  IF NEW.provider = 'stripe' THEN
    INSERT INTO app.subscription_sync(user_id,snapshot)
    VALUES (NEW.user_id,jsonb_build_object(
      'plan',NEW.plan_key,'status',NEW.status,
      'currentPeriodStart',NEW.current_period_start,'currentPeriodEnd',NEW.current_period_end,
      'cancelAtPeriodEnd',NEW.cancel_at_period_end))
    ON CONFLICT(user_id) DO UPDATE SET snapshot=excluded.snapshot,available_at=now();
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION app.queue_subscription_sync() FROM PUBLIC;
CREATE TRIGGER sync_subscription AFTER INSERT OR UPDATE OR DELETE ON app.subscriptions
FOR EACH ROW EXECUTE FUNCTION app.queue_subscription_sync();

CREATE FUNCTION app.queue_paid_invoice(customer text, invoice text, pdf text, number text)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  INSERT INTO app.mail_outbox(dedupe_key,user_id,recipient_email,recipient_name,template_key,payload)
  SELECT 'invoice:'||invoice,s.user_id,p.email,coalesce(p.display_name,''),'paid_invoice',
         jsonb_build_object('pdf',pdf,'number',number)
  FROM app.subscriptions s JOIN app.profiles p USING(user_id)
  WHERE s.external_customer_id=customer
  ON CONFLICT(dedupe_key) DO NOTHING
$$;
REVOKE ALL ON FUNCTION app.queue_paid_invoice(text,text,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.queue_paid_invoice(text,text,text,text) TO kitchenmum_app;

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
    AND (external_subscription_id IS NULL OR external_subscription_id=p_subscription_id
         OR (status IN ('cancelled','expired','free') AND p_status IN ('active','trialing','past_due')))
    AND COALESCE((provider_data->>'last_event_created')::timestamptz, '-infinity'::timestamptz) <= p_event_created;
  RETURN FOUND;
END
$$;

COMMIT;

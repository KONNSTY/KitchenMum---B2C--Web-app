BEGIN;

CREATE OR REPLACE FUNCTION app.list_billing_reconciliation_targets(p_limit integer DEFAULT 200)
RETURNS TABLE(
  external_customer_id text,
  external_subscription_id text,
  local_status text,
  local_cancel_at_period_end boolean,
  local_period_end timestamptz
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT
    s.external_customer_id,
    s.external_subscription_id,
    s.status,
    s.cancel_at_period_end,
    s.current_period_end
  FROM app.subscriptions s
  WHERE s.provider = 'stripe'
    AND s.external_customer_id IS NOT NULL
  ORDER BY s.updated_at, s.user_id
  LIMIT GREATEST(1, LEAST(p_limit, 500))
$$;

REVOKE ALL ON FUNCTION app.list_billing_reconciliation_targets(integer) FROM PUBLIC;
GRANT USAGE ON SCHEMA app TO kitchenmum_billing_worker;
GRANT EXECUTE ON FUNCTION app.list_billing_reconciliation_targets(integer) TO kitchenmum_billing_worker;
GRANT EXECUTE ON FUNCTION app.apply_stripe_subscription_event(text,text,timestamptz,text,text,text,text,text,text,timestamptz,timestamptz,boolean) TO kitchenmum_billing_worker;
GRANT EXECUTE ON FUNCTION app.enqueue_subscription_mail_event(text,text,text,text,boolean,timestamptz) TO kitchenmum_billing_worker;

COMMIT;

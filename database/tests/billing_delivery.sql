BEGIN;
INSERT INTO app.profiles(user_id,display_name,email) VALUES ('uid','Test','test@example.org');
INSERT INTO app.subscriptions(user_id,provider,external_customer_id) VALUES ('uid','stripe','cus_demo');
SET LOCAL ROLE kitchenmum_app;
SELECT app.apply_stripe_subscription_event('evt_a','invoice.paid',now(),'cus_demo','sub_a','price','prod',
'plus_monthly','active',now(),now()+interval '30 days',false);
SELECT app.queue_paid_invoice('cus_demo','in_a','https://invoice.stripe.com/test','A');
SELECT app.queue_paid_invoice('cus_demo','in_a','https://invoice.stripe.com/test','A');
SELECT app.apply_stripe_subscription_event('evt_b','customer.subscription.updated',now(),'cus_demo','sub_a',
'price','prod','plus_monthly','active',now(),now()+interval '30 days',true);
SELECT app.apply_stripe_subscription_event('evt_b','customer.subscription.updated',now(),'cus_demo','sub_a',
'price','prod','plus_monthly','active',now(),now()+interval '30 days',true);
RESET ROLE;
DO $$
BEGIN
 IF (SELECT count(*) FROM app.mail_outbox WHERE dedupe_key='invoice:in_a') <> 1
 OR NOT EXISTS (SELECT 1 FROM app.subscription_sync WHERE user_id='uid'
 AND snapshot->>'status'='active' AND snapshot->>'cancelAtPeriodEnd'='true')
 THEN RAISE EXCEPTION 'Incorrect invoice or mirror state'; END IF;
 IF (SELECT array_agg(title ORDER BY title COLLATE "C") FROM app.notifications WHERE user_id='uid')
    IS DISTINCT FROM ARRAY['KitchenMum Plus ist aktiv','Kündigung bestätigt']
 THEN RAISE EXCEPTION 'Incorrect billing notifications or duplicate delivery'; END IF;
END $$;
SET LOCAL ROLE kitchenmum_billing_worker;
SELECT * FROM app.subscription_sync FOR UPDATE SKIP LOCKED;
DELETE FROM app.subscription_sync WHERE user_id='uid';
ROLLBACK;

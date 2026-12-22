\set ON_ERROR_STOP on
BEGIN;

INSERT INTO app.profiles(user_id, display_name, email)
VALUES ('mail-test-user', 'Ada', 'ada@example.test');
INSERT INTO app.subscriptions(user_id, provider, external_customer_id)
VALUES ('mail-test-user', 'stripe', 'cus_mail_test');
INSERT INTO app.email_preferences(user_id, recipe_followups, consented_at)
VALUES ('mail-test-user', true, now());

SET LOCAL ROLE kitchenmum_app;

DO $$
DECLARE
  queued boolean;
BEGIN
  SELECT app.enqueue_subscription_mail_event(
    'evt_mail_test',
    'checkout.session.completed',
    'cus_mail_test',
    'active',
    false,
    now() + interval '30 days'
  ) INTO queued;
  IF NOT queued THEN
    RAISE EXCEPTION 'subscription mail was not queued';
  END IF;
END
$$;

RESET ROLE;
SET LOCAL ROLE kitchenmum_worker;

DO $$
DECLARE
  followups integer;
  claimed integer;
BEGIN

  SELECT app.enqueue_due_recipe_followups(10) INTO followups;
  IF followups <> 1 THEN
    RAISE EXCEPTION 'expected one followup, got %', followups;
  END IF;

  SELECT count(*) FROM app.claim_mail_outbox(10) INTO claimed;
  IF claimed <> 2 THEN
    RAISE EXCEPTION 'expected two claimed mails, got %', claimed;
  END IF;
END
$$;

ROLLBACK;

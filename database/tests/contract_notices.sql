BEGIN;
SET LOCAL ROLE kitchenmum_app;
SELECT app.record_contract_notice('11111111-aaaa-4444-8888-111111111111', now(), 'ordinary',
  'qa@example.com', 'Nur Test');
DO $$
BEGIN
  IF has_table_privilege(current_user, 'app.contract_notices', 'SELECT') THEN
    RAISE EXCEPTION 'Application role can read private notices';
  END IF;
  IF NOT app.consume_request_rate_limit(repeat('a',64),1,60)
     OR app.consume_request_rate_limit(repeat('a',64),1,60) THEN
    RAISE EXCEPTION 'Unexpected rate limit';
  END IF;
END $$;
RESET ROLE;
DO $$
BEGIN
  IF (SELECT count(*) FROM app.mail_outbox
      WHERE user_id='notice:11111111-aaaa-4444-8888-111111111111') <> 2
    OR NOT EXISTS (SELECT FROM app.contract_notices n JOIN app.mail_outbox m
      ON m.dedupe_key='notice:'||n.id AND m.payload->>'receipt'=n.receipt
      WHERE n.id='11111111-aaaa-4444-8888-111111111111' AND n.email=m.recipient_email)
  THEN RAISE EXCEPTION 'Missing receipt or operator task';
  END IF;
END $$;
ROLLBACK;

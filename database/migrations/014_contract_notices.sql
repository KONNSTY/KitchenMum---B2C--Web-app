BEGIN;

-- Only the operator can read notices. Account deletion must not discard them.
CREATE TABLE app.contract_notices (
  id uuid PRIMARY KEY,
  received_at timestamptz NOT NULL,
  kind text NOT NULL CHECK (kind IN ('withdrawal','ordinary','extraordinary')),
  email text NOT NULL,
  receipt text NOT NULL,
  resolved_at timestamptz
);
REVOKE ALL ON app.contract_notices FROM PUBLIC, kitchenmum_app;
CREATE INDEX contract_notices_pending ON app.contract_notices(received_at) WHERE resolved_at IS NULL;

CREATE FUNCTION app.record_contract_notice(
  p_id uuid, p_received timestamptz, p_kind text, p_email text, p_receipt text
) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  INSERT INTO app.contract_notices(id, received_at, kind, email, receipt)
    VALUES (p_id, p_received, p_kind, p_email, p_receipt);
  INSERT INTO app.mail_outbox(dedupe_key, user_id, recipient_email, template_key, payload)
    VALUES ('notice:' || p_id, 'notice:' || p_id, p_email, 'contract_receipt',
            jsonb_build_object('receipt', p_receipt)),
           ('operator:' || p_id, 'notice:' || p_id, 'info@reglerproductions.com', 'contract_review',
            jsonb_build_object('reference', p_id));
END
$$;
REVOKE ALL ON FUNCTION app.record_contract_notice(uuid,timestamptz,text,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.record_contract_notice(uuid,timestamptz,text,text,text) TO kitchenmum_app;

COMMIT;

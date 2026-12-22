BEGIN;

GRANT USAGE ON SCHEMA app TO kitchenmum_worker;

REVOKE EXECUTE ON FUNCTION app.enqueue_due_recipe_followups(integer) FROM kitchenmum_app;
REVOKE EXECUTE ON FUNCTION app.claim_mail_outbox(integer) FROM kitchenmum_app;
REVOKE EXECUTE ON FUNCTION app.complete_mail_outbox(uuid) FROM kitchenmum_app;
REVOKE EXECUTE ON FUNCTION app.fail_mail_outbox(uuid,text,integer) FROM kitchenmum_app;

GRANT EXECUTE ON FUNCTION app.enqueue_due_recipe_followups(integer) TO kitchenmum_worker;
GRANT EXECUTE ON FUNCTION app.claim_mail_outbox(integer) TO kitchenmum_worker;
GRANT EXECUTE ON FUNCTION app.complete_mail_outbox(uuid) TO kitchenmum_worker;
GRANT EXECUTE ON FUNCTION app.fail_mail_outbox(uuid,text,integer) TO kitchenmum_worker;

COMMIT;

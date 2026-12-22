# KitchenMum transactional mail operations

## Current safety state

The API and mail worker use separate PostgreSQL logins. `kitchenmum_app` may enqueue a Stripe lifecycle notification but cannot inspect or claim the outbox. `kitchenmum_worker` may schedule opted-in recipe follow-ups, claim queued messages, and update delivery status, but has no direct table grants.

The worker is deployed with `MAIL_WORKER_ENABLED=false`. Keep it disabled until all checks below pass. Secrets belong only in `/opt/kitchenmum/api/.env` (mode `0600`), never in this repository or a browser environment.

## Enablement checklist

1. Configure an approved transactional SMTP identity using a verified `reglerproductions.com` sender.
2. Confirm TLS connection, authentication, SPF, DKIM and DMARC alignment without printing credentials.
3. Mount the Firebase Admin credential using `backend/compose.secrets.example.yml`, or use an equivalent workload identity.
4. Set a public HTTPS `PUBLIC_APP_URL`; verification, reset and account-management links reject non-HTTPS origins.
5. Send verification, password-reset, subscription-start, cancellation, payment-failure and follow-up messages to controlled test recipients.
6. Check headers, links, mobile rendering, spam placement and reply handling.
7. Set `MAIL_WORKER_ENABLED=true`, recreate only `mail_worker`, and watch its redacted logs and outbox counts.

## Implemented messages

- Firebase verification and password-reset links, generated server-side;
- subscription activation and renewal;
- cancellation scheduled at period end and subscription ended;
- failed or action-required Stripe payments;
- recipe follow-up every 14 days, only while `recipe_followups=true` and consent remains recorded;
- MFA security-event templates (the actual MFA enrollment feature remains gated).

Optional follow-ups link back to the account preferences where they can be disabled. Product updates are stored as a separate preference but are not sent automatically without an explicit campaign and content review.

## Delivery guarantees

- Stripe event IDs and template names form a unique deduplication key.
- Workers claim rows with `FOR UPDATE SKIP LOCKED`.
- Processing leases older than 15 minutes are recovered.
- Failures retry with exponential backoff and stop after five attempts.
- Stored errors contain only the exception class, not credentials, recipients or provider responses.
- Follow-up scheduling is capped per cycle and records its last queued time.

On 2026-11-30 the ReglerProductions endpoint was verified as implicit TLS/SMTPS on port 465. TCP, TLS 1.3 certificate validation, SMTP authentication and `NOOP` succeeded. A uniquely labelled KitchenMum QA message was then sent to the same controlled mailbox and found read-only in its inbox through authenticated IMAPS on port 993. The earlier greeting timeout was caused by attempting a plaintext STARTTLS greeting against the implicit-TLS port. KitchenMum now stores the same SMTP identity server-side with `SMTP_SECURITY=ssl`, while `MAIL_WORKER_ENABLED=false` remains enforced. Do not enable the worker until a public HTTPS origin, Firebase Admin credentials and real verification/reset/subscription-link tests are complete.

#!/usr/bin/env bash
set -euo pipefail

action=${1:-}
email=${2:-}
if [[ $# != 2 || ! "$action" =~ ^(grant|revoke)$ || "$email" != *@* ]]; then
  echo "Usage: bash deploy/manual-plus.sh grant|revoke account@example.com" >&2
  exit 2
fi

result=$(
  docker exec -i kitchenmum-postgres psql -X -qAt +    -U km_db_admin -d kitchenmum -v ON_ERROR_STOP=1 -v email="$email" -v action="$action" <<'SQL'
WITH account AS (
  SELECT min(user_id) AS user_id
  FROM app.profiles
  WHERE lower(email) = lower(:'email')
  HAVING count(*) = 1
)
UPDATE app.subscriptions AS subscription
SET plan_key = CASE WHEN :'action' = 'grant' THEN 'plus_monthly' ELSE 'free' END,
    status = CASE WHEN :'action' = 'grant' THEN 'active' ELSE 'free' END,
    current_period_start = NULL,
    current_period_end = NULL,
    cancel_at_period_end = false
FROM account
WHERE subscription.user_id = account.user_id
  AND subscription.provider = 'manual'
  AND subscription.external_customer_id IS NULL
  AND subscription.external_subscription_id IS NULL
  AND subscription.checkout_session_id IS NULL
RETURNING subscription.plan_key || '/' || subscription.status;
SQL
)
if [[ -z "$result" ]]; then
  echo "No unique KitchenMum account eligible for a manual change. The account must have completed its first login." >&2
  exit 1
fi
printf '%s\n' "$result"

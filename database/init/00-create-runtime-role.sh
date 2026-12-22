#!/bin/bash
set -euo pipefail

psql --set ON_ERROR_STOP=1 \
  --username "$POSTGRES_USER" \
  --dbname "$POSTGRES_DB" \
  --set app_password="$KM_APP_PASSWORD" \
  --set worker_password="$KM_WORKER_PASSWORD" \
  --set billing_worker_password="$KM_BILLING_WORKER_PASSWORD" <<'SQL'
CREATE ROLE kitchenmum_app
  LOGIN
  PASSWORD :'app_password'
  NOSUPERUSER
  NOCREATEDB
  NOCREATEROLE
  NOINHERIT;

CREATE ROLE kitchenmum_worker
  LOGIN
  PASSWORD :'worker_password'
  NOSUPERUSER
  NOCREATEDB
  NOCREATEROLE
  NOINHERIT;

CREATE ROLE kitchenmum_billing_worker
  LOGIN
  PASSWORD :'billing_worker_password'
  NOSUPERUSER
  NOCREATEDB
  NOCREATEROLE
  NOINHERIT;
SQL

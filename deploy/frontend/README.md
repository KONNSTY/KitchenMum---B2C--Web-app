# Frontend deployment

This deployment uses the Next.js 16 standalone server behind a reverse proxy. Do not expose port 3000 directly to the public internet.

## Required deployment configuration

Create `deploy/frontend/.env` only on the target server and keep it out of Git. Use `../../.env.example` as the field list. Required values are the Firebase Web SDK configuration and the private-network URL of the KitchenMum API. By default, Compose joins the existing `api_kitchenmum_api_outbound` network; override `KITCHENMUM_API_NETWORK` only if the API Compose project uses a different network name.

The two release gates default to `false`:

- `NEXT_PUBLIC_BILLING_CHECKOUT_ENABLED` is embedded at build time. Enable it only after Stripe catalog, portal, webhook, legal copy and E2E tests pass.
- `NEXT_PUBLIC_FIREBASE_TOTP_ENABLED` is embedded at build time. Enable it only after Authentication with Identity Platform and TOTP E2E tests pass.

The backend `BILLING_CHECKOUT_ENABLED` gate remains authoritative even when the public billing flag is enabled.

## Build and local-only smoke

From this directory on the target server:

```sh
# From a clean, versioned checkout:
export VCS_REF="$(git rev-parse HEAD)"
docker compose --env-file .env build --pull
docker image inspect "$(docker compose --env-file .env images -q frontend)" \
  --format '{{ index .Config.Labels "org.opencontainers.image.revision" }}'
docker compose --env-file .env up -d --no-build
curl --fail --show-error http://127.0.0.1:3002/
```

Connect the reverse proxy to this service only after DNS, TLS, request limits and the public hostname are fixed. Keep the API URL on a private Docker network or another authenticated internal route; never bake server credentials into `NEXT_PUBLIC_*` values.

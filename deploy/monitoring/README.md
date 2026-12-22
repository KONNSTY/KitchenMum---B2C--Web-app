# KitchenMum local monitoring

The systemd timer verifies both loopback HTTP endpoints plus the expected state of the frontend, API, PostgreSQL, mail-worker and billing-reconciliation containers every five minutes. It does not read application secrets or make external provider calls.

Failures produce a non-zero oneshot service result and are visible with:

```sh
systemctl status kitchenmum-healthcheck.service
journalctl -u kitchenmum-healthcheck.service
```

This is local detection, not external alerting. Before a public test, connect failed service executions or journal events to an access-separated monitoring destination.

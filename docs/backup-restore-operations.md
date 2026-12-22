# KitchenMum backup and restore operations

## Current prototype policy

Database backups are PostgreSQL custom-format dumps stored with mode `0600` under `/var/backups/kitchenmum` on the VPS. This is not yet an offsite backup; loss of the VPS can still remove both the database and local backups.

The installed `kitchenmum-backup.timer` creates and archive-validates one local backup per day. It publishes the result atomically and retains matching local dumps for 14 days under the established server policy.

## Create and verify a backup

Run the dump from the database container, set the resulting file to `0600`, and verify that PostgreSQL can read its archive catalog with `pg_restore -l`. Never print database URLs or passwords into logs.

## Isolated restore probe

Use the same PostgreSQL major version as production. Restore into a temporary database/container with:

- `--exit-on-error` so any failed object aborts the probe;
- `--no-owner --no-privileges` when the isolated environment does not use production role ownership;
- placeholder roles for RLS policies referenced by the dump;
- count comparisons for core tables and verification that RLS remains enabled.

Remove the temporary restore container and its volume after verification. Do not restore over the production database as a test.

## Evidence from 30 November 2026

`kitchenmum-pre-reconciliation-20261130T174000Z.dump` passed archive-catalog validation and an isolated PostgreSQL 17 restore with `--exit-on-error`. Production and restored row counts matched for profiles, recipes, subscriptions, mail outbox and Stripe webhook events. Eight app tables and six RLS-enabled tables were present after restore.

## Remaining production work

- encrypt and copy backups to an access-separated offsite location;
- periodically review whether the current 14-day local retention remains appropriate;
- alert on backup or verification failure;
- schedule recurring restore probes;
- document full disaster recovery, DNS and secret rotation steps.

# KitchenMum automated local backup

The daily systemd timer creates a PostgreSQL custom-format dump in `/var/backups/kitchenmum`. A temporary file is published atomically only after it is non-empty and `pg_restore --list` can parse the archive. Result files use mode `0600`.

The established server policy retains local `kitchenmum-*.dump` files for 14 days. This local timer does not protect against loss of the VPS; an encrypted, access-separated offsite copy remains required.

Useful checks:

```sh
systemctl status kitchenmum-backup.timer
systemctl status kitchenmum-backup.service
journalctl -u kitchenmum-backup.service
```

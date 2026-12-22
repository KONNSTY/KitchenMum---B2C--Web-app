#!/bin/sh
set -eu

DOCKER_CONFIG=${DOCKER_CONFIG:-/tmp/kitchenmum-docker-config}
export DOCKER_CONFIG
mkdir -p "$DOCKER_CONFIG"

backup_dir=/var/backups/kitchenmum
timestamp=$(date -u +%Y%m%dT%H%M%SZ)
final_path="$backup_dir/kitchenmum-$timestamp.dump"
temporary_path=$(mktemp "$backup_dir/.kitchenmum-$timestamp.XXXXXX")

cleanup() {
  rm -f "$temporary_path"
}
trap cleanup EXIT HUP INT TERM

docker exec kitchenmum-postgres pg_dump \
  --username km_db_admin \
  --dbname kitchenmum \
  --format custom \
  --compress 6 > "$temporary_path"

test -s "$temporary_path"
docker exec -i kitchenmum-postgres pg_restore --list < "$temporary_path" > /dev/null
chmod 0600 "$temporary_path"
mv "$temporary_path" "$final_path"
trap - EXIT HUP INT TERM

size=$(wc -c < "$final_path" | tr -d ' ')
printf 'backup=ok bytes=%s file=%s\n' "$size" "$(basename "$final_path")"

# Preserve the established 14-day local retention. Pre-release and automatic
# backups intentionally share the same protected retention policy.
find "$backup_dir" -type f -name 'kitchenmum-*.dump' -mtime +13 -delete

#!/bin/sh
set -eu
# Install as an executable host script and call daily from root's crontab.
cd "${FLUX_DIR:-/opt/flux}"
exec 9>/var/lock/flux-backup.lock
flock -n 9 || exit 0
# Stop writers so SQL + uploaded files form one consistent application snapshot.
running=$(docker compose --profile telegram ps --services --status running | grep -E '^(web|bot|scheduler)$' || true)
resume() { for service in $running; do docker compose --profile telegram start "$service"; done; }
trap resume EXIT
for service in $running; do docker compose --profile telegram stop "$service"; done
docker compose --profile maintenance run --rm backup

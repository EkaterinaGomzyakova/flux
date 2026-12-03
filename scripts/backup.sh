#!/bin/sh
set -eu
umask 077
stamp=$(date -u +%Y%m%dT%H%M%SZ)
directory="/backups/$stamp"
mkdir -p "$directory"
# Custom pg_dump format supports pg_restore on another PostgreSQL server.
pg_dump -Fc --no-owner --no-acl -f "$directory/database.dump.tmp"
mv "$directory/database.dump.tmp" "$directory/database.dump"
tar -czf "$directory/uploads.tar.gz.tmp" -C /uploads .
mv "$directory/uploads.tar.gz.tmp" "$directory/uploads.tar.gz"
cd "$directory"
sha256sum database.dump uploads.tar.gz > SHA256SUMS
printf '%s\n' "Backup complete: $directory"

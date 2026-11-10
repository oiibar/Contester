#!/bin/sh
# Restores a dump made by scripts/backup.sh. This REPLACES the current data.
#
#   scripts/restore.sh backups/contester-20260101T000000Z.dump
#
# The API is stopped during the restore and started again afterwards.
set -eu

COMPOSE="${COMPOSE:-docker compose}"
file="${1:?Usage: scripts/restore.sh <dump file>}"
[ -f "$file" ] || { echo "No such file: $file" >&2; exit 1; }

if [ "${CONFIRM:-}" != "yes" ]; then
  printf 'This replaces ALL data in the database with %s. Type "yes" to continue: ' "$file"
  read -r answer
  [ "$answer" = "yes" ] || { echo "Aborted."; exit 1; }
fi

$COMPOSE stop api
$COMPOSE exec -T db sh -c 'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists --no-owner --single-transaction' < "$file"
$COMPOSE start api
echo "Restored $file. Check: scripts/smoke.sh"

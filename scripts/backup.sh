#!/bin/sh
# Dumps the database to backups/contester-<UTC timestamp>.dump (custom format,
# compressed) and keeps the newest $KEEP dumps (default 14).
#
#   scripts/backup.sh                       # development stack
#   COMPOSE="docker compose -f compose.yml -f compose.prod.yml" scripts/backup.sh
#
# Copy the dumps off the host as well (see docs/disaster-recovery.md).
set -eu

COMPOSE="${COMPOSE:-docker compose}"
KEEP="${KEEP:-14}"
DIR="${BACKUP_DIR:-backups}"
mkdir -p "$DIR"

stamp=$(date -u +%Y%m%dT%H%M%SZ)
file="$DIR/contester-$stamp.dump"

# pg_dump runs inside the db container, so no password leaves it.
$COMPOSE exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --format=custom --no-owner' > "$file.part"
mv "$file.part" "$file"

# A dump that pg_restore cannot list is not a backup.
$COMPOSE exec -T db pg_restore --list < "$file" > /dev/null

echo "Backup written: $file ($(wc -c < "$file") bytes)"

# Retention: delete all but the newest $KEEP dumps.
ls -1t "$DIR"/contester-*.dump 2>/dev/null | tail -n +"$((KEEP + 1))" | while read -r old; do
  rm -f "$old"
  echo "Removed old backup: $old"
done

#!/bin/sh
# Deploys a released version on the production host:
# backup -> pull images -> restart -> smoke test.
#
#   APP_VERSION=1.0.0 scripts/deploy.sh
#
# Rollback: run again with the previous APP_VERSION. Database migrations are
# forward-only, so a rollback across a schema change needs the backup made
# here (docs/runbook.md, "Rollback").
set -eu

: "${APP_VERSION:?Set APP_VERSION, e.g. APP_VERSION=1.0.0}"
export APP_VERSION
COMPOSE="docker compose -f compose.yml -f compose.prod.yml"
export COMPOSE

cd "$(dirname "$0")/.."

echo "==> Backup"
if $COMPOSE ps --status running db >/dev/null 2>&1 && [ -n "$($COMPOSE ps -q db)" ]; then
  scripts/backup.sh
else
  echo "(database not running yet; skipping backup)"
fi

echo "==> Pull $APP_VERSION"
$COMPOSE pull api web

echo "==> Start"
$COMPOSE up -d --remove-orphans
$COMPOSE run --rm piston-install

echo "==> Wait for the API"
i=0
until $COMPOSE exec -T api wget -qO- http://127.0.0.1:8080/actuator/health/readiness 2>/dev/null | grep -q '"UP"'; do
  i=$((i + 1)); [ "$i" -lt 60 ] || { echo "API did not become ready"; $COMPOSE logs --tail 100 api; exit 1; }
  sleep 2
done

echo "==> Smoke test"
BASE_URL="https://${DOMAIN:?Set DOMAIN}" scripts/smoke.sh

#!/bin/sh
# Installs the Piston language packages Contester needs (see
# backend/src/main/java/com/contester/judge/Language.java). Idempotent: packages
# already installed are skipped. Installs run one at a time, because Piston
# crashes when the same package is installed twice concurrently.
#
#   PISTON_URL=http://localhost:2000 scripts/piston-install.sh
#
# The first run downloads about 1.5 GB (gcc and java are the largest).
set -eu

PISTON_URL="${PISTON_URL:-http://piston:2000}"
PACKAGES="python:3.12.0 node:20.11.1 gcc:10.2.0 java:15.0.2"

echo "Waiting for Piston at $PISTON_URL ..."
i=0
until curl -fsS "$PISTON_URL/api/v2/runtimes" >/dev/null 2>&1; do
  i=$((i + 1))
  if [ "$i" -ge 60 ]; then
    echo "Piston did not become reachable" >&2
    exit 1
  fi
  sleep 2
done

installed=$(curl -fsS "$PISTON_URL/api/v2/packages" | tr -d ' \n')

for pkg in $PACKAGES; do
  name=${pkg%%:*}
  version=${pkg#*:}
  if printf '%s' "$installed" | grep -q "\"language\":\"$name\",\"language_version\":\"$version\",\"installed\":true"; then
    echo "$name $version: already installed"
    continue
  fi
  echo "$name $version: installing ..."
  curl -fsS --max-time 1800 -X POST -H 'Content-Type: application/json' \
    -d "{\"language\":\"$name\",\"version\":\"$version\"}" \
    "$PISTON_URL/api/v2/packages" >/dev/null
  echo "$name $version: done"
done

echo "Installed runtimes:"
curl -fsS "$PISTON_URL/api/v2/runtimes"
echo

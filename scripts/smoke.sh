#!/bin/sh
# Post-deploy smoke test: the site, the API, the database and the judge.
#
#   scripts/smoke.sh                         # http://localhost:3200
#   BASE_URL=https://contester.example.com scripts/smoke.sh
set -eu

BASE_URL="${BASE_URL:-http://localhost:3200}"
fail=0

check() {
  name=$1; url=$2; expect=$3
  body=$(curl -fsS --max-time 10 "$url" 2>/dev/null) || { echo "FAIL $name ($url unreachable)"; fail=1; return; }
  case "$body" in
    *"$expect"*) echo "ok   $name" ;;
    *) echo "FAIL $name (expected '$expect')"; fail=1 ;;
  esac
}

check "web page"        "$BASE_URL/"                          "<div id=\"root\">"
check "API contests"    "$BASE_URL/api/v1/contests?size=1"    "\"items\""
check "API languages"   "$BASE_URL/api/v1/languages"          "\"python\""
check "CSRF endpoint"   "$BASE_URL/api/v1/auth/csrf"          ""

# Actuator is internal; through the public site it must not be reachable.
code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 "$BASE_URL/actuator/health")
if [ "$code" = "404" ]; then echo "ok   actuator hidden"; else echo "FAIL actuator returned $code publicly"; fail=1; fi

# Inside the stack: readiness (database) and the judge.
COMPOSE="${COMPOSE:-docker compose}"
if $COMPOSE ps --status running api >/dev/null 2>&1; then
  if $COMPOSE exec -T api wget -qO- http://127.0.0.1:8080/actuator/health/readiness | grep -q '"UP"'; then
    echo "ok   API readiness (database)"
  else
    echo "FAIL API readiness"; fail=1
  fi
  if $COMPOSE exec -T api wget -qO- http://127.0.0.1:8080/actuator/health 2>/dev/null | grep -q '"UP"'; then
    echo "ok   overall health (includes judge runtimes)"
  else
    echo "WARN overall health is not UP: the judge may still be installing runtimes (docker compose logs piston-install)"
  fi
fi

[ "$fail" = 0 ] && echo "Smoke test passed." || { echo "Smoke test FAILED."; exit 1; }

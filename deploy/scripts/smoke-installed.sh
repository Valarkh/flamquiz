#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${1:?Usage: sudo bash deploy/scripts/smoke-installed.sh https://your-approved-domain}"
BASE_URL="${BASE_URL%/}"
if [[ ! "$BASE_URL" =~ ^https://[^/]+$ ]]; then
  echo "BASE_URL must be an HTTPS origin without a path" >&2
  exit 2
fi

for command in systemctl curl ss node awk grep; do
  command -v "$command" >/dev/null || { echo "Missing required command: $command" >&2; exit 1; }
done

echo "[1/7] systemd service active"
systemctl is-active --quiet flamquiz-api

echo "[2/7] backend health on loopback"
LOCAL_HEALTH="$(curl --fail --silent --show-error --max-time 10 http://127.0.0.1:43229/health)"
node -e 'const d=JSON.parse(process.argv[1]); if(d.ok !== true) process.exit(1)' "$LOCAL_HEALTH"

echo "[3/7] API port bound to loopback only"
LISTENERS="$(ss -ltnH 'sport = :43229')"
[[ -n "$LISTENERS" ]] || { echo "No listener found on 43229" >&2; exit 1; }
BAD_LISTENERS="$(awk '$4 != "127.0.0.1:43229" { print }' <<<"$LISTENERS")"
[[ -z "$BAD_LISTENERS" ]] || { echo "API listener is not loopback-only:" >&2; echo "$BAD_LISTENERS" >&2; exit 1; }

echo "[4/7] public HTTPS health through Nginx"
REMOTE_HEALTH="$(curl --fail --silent --show-error --max-time 15 "$BASE_URL/health")"
node -e 'const d=JSON.parse(process.argv[1]); if(d.ok !== true) process.exit(1)' "$REMOTE_HEALTH"

echo "[5/7] browser security headers"
ROOT_HEADERS="$(curl --fail --silent --show-error --head --max-time 15 "$BASE_URL/")"
grep -qi '^Permissions-Policy:.*camera=(self)' <<<"$ROOT_HEADERS"
grep -qi '^X-Frame-Options: DENY' <<<"$ROOT_HEADERS"
grep -qi '^X-Content-Type-Options: nosniff' <<<"$ROOT_HEADERS"

echo "[6/7] offline shell files are served and revalidated"
for path in /sw.js /offline-shell-manifest.json; do
  HEADERS="$(curl --fail --silent --show-error --head --max-time 15 "$BASE_URL$path")"
  grep -qi '^Cache-Control:.*no-cache' <<<"$HEADERS"
done

echo "[7/7] SPA fallback responds with HTML"
FALLBACK="$(curl --fail --silent --show-error --max-time 15 "$BASE_URL/__flamquiz_install_smoke_route__")"
node -e 'const s=process.argv[1]; if(!/<!doctype html/i.test(s)) process.exit(1)' "$FALLBACK"

echo "Installed FlamQuiz smoke checks: PASS"

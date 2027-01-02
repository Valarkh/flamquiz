#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
NGINX_CONF="$ROOT/deploy/nginx/flamquiz.conf"
UNIT="$ROOT/deploy/systemd/flamquiz-api.service"
ENV_EXAMPLE="$ROOT/deploy/backend.env.example"

for command in nginx openssl systemd-analyze node curl; do
  command -v "$command" >/dev/null || { echo "Missing required validator: $command" >&2; exit 1; }
done

bash -n "$ROOT/deploy/scripts/smoke-installed.sh"
node --input-type=module - "$ROOT" <<'NODE'
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const root = process.argv[2];
const nginx = readFileSync(root + '/deploy/nginx/flamquiz.conf', 'utf8');
const app = readFileSync(root + '/backend/src/app.js', 'utf8');
const unit = readFileSync(root + '/deploy/systemd/flamquiz-api.service', 'utf8');
const env = readFileSync(root + '/deploy/backend.env.example', 'utf8');

const apiRoots = ['health', 'revision-keyring', 'devices', 'guest', 'account', 'family', 'profiles', 'curator', 'sessions'];
assert.ok(nginx.includes('location ~ ^/(' + apiRoots.join('|') + ')(/|$)'), 'Nginx API route allow-list is missing or unexpectedly shaped');
for (const rootName of apiRoots) {
  assert.ok(app.includes('/' + rootName), 'Backend route root missing: ' + rootName);
  assert.ok(nginx.includes(rootName), 'Nginx does not proxy backend route root: ' + rootName);
}
assert.ok(nginx.includes('proxy_pass http://127.0.0.1:43229;'), 'API upstream must remain loopback-only');
assert.ok(!/listen\s+[^;]*43229/.test(nginx), 'Backend port must not be exposed by Nginx');
assert.ok(nginx.indexOf('location ~ ^/') < nginx.indexOf('location / {'), 'API proxy must precede SPA fallback');
assert.ok(nginx.includes('camera=(self), microphone=(), geolocation=()'), 'Camera must be allowed only for same-origin application use');
for (const file of ['sw.js', 'offline-shell-manifest.json']) {
  assert.ok(nginx.includes(file.replace('.', '[.]')), 'Missing explicit no-cache rule for ' + file);
}
assert.ok(unit.includes('User=flamquiz') && unit.includes('Group=flamquiz'), 'systemd must use the dedicated unprivileged account');
assert.ok(unit.includes('NoNewPrivileges=true') && unit.includes('ProtectSystem=strict'), 'systemd hardening directives missing');
assert.ok(env.includes('REPLACE_WITH_SERVER_ONLY_SECRET') && env.includes('YOUR_PROJECT.supabase.co'), 'Environment example must retain safe placeholders');
assert.ok(!/SUPABASE_SERVICE_ROLE_KEY=(?!REPLACE_WITH_SERVER_ONLY_SECRET)/.test(env), 'Environment example contains a non-placeholder service-role key');
console.log('Static deployment contract checks: PASS');
NODE

TMP="$(mktemp -d)"
chmod 0755 "$TMP"
MOCK_PID=""
cleanup() {
  if [ -f "$TMP/nginx.pid" ]; then nginx -p "$TMP/" -c "$TMP/nginx.conf" -s quit >/dev/null 2>&1 || true; fi
  if [ -n "$MOCK_PID" ]; then kill "$MOCK_PID" >/dev/null 2>&1 || true; fi
  rm -rf "$TMP"
}
trap cleanup EXIT

mkdir -p "$TMP/www"
chmod 0755 "$TMP/www"
printf '<!doctype html><title>FlamQuiz proxy test</title><h1>SPA shell OK</h1>' > "$TMP/www/index.html"
printf 'console.log("asset ok")' > "$TMP/www/app.js"
printf '/* service worker test */' > "$TMP/www/sw.js"
printf '{"version":"test"}' > "$TMP/www/offline-shell-manifest.json"
chmod 0644 "$TMP/www/index.html" "$TMP/www/app.js" "$TMP/www/sw.js" "$TMP/www/offline-shell-manifest.json"

openssl req -x509 -nodes -newkey rsa:2048 -days 1 \
  -keyout "$TMP/key.pem" -out "$TMP/cert.pem" \
  -subj '/CN=localhost' >/dev/null 2>&1

sed \
  -e 's/flamquiz.example.invalid/localhost/g' \
  -e 's/listen 80;/listen 18080;/g' \
  -e 's/listen \[::\]:80;/listen [::]:18080;/g' \
  -e 's/listen 443 ssl http2;/listen 18443 ssl http2;/g' \
  -e 's/listen \[::\]:443 ssl http2;/listen [::]:18443 ssl http2;/g' \
  -e 's#https://\$host\$request_uri;#https://$host:18443$request_uri;#' \
  -e "s#/etc/letsencrypt/live/localhost/fullchain.pem#$TMP/cert.pem#g" \
  -e "s#/etc/letsencrypt/live/localhost/privkey.pem#$TMP/key.pem#g" \
  -e "s#/var/www/flamquiz/current#$TMP/www#g" \
  "$NGINX_CONF" > "$TMP/site.conf"

cat > "$TMP/nginx.conf" <<EOF
pid $TMP/nginx.pid;
error_log stderr;
events {}
http {
  access_log off;
  include $TMP/site.conf;
}
EOF

cat > "$TMP/mock-api.mjs" <<'NODE'
import { createServer } from 'node:http';
const server = createServer((req, res) => {
  res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
  res.end(JSON.stringify({ ok: true, path: req.url, service: 'mock-api' }));
});
server.listen(43229, '127.0.0.1');
NODE

node "$TMP/mock-api.mjs" >"$TMP/mock-api.log" 2>&1 &
MOCK_PID=$!
for _ in $(seq 1 40); do
  if curl -fsS http://127.0.0.1:43229/health >/dev/null 2>&1; then break; fi
  sleep 0.2
done
curl -fsS http://127.0.0.1:43229/health >/dev/null

nginx -t -p "$TMP/" -c "$TMP/nginx.conf"
nginx -p "$TMP/" -c "$TMP/nginx.conf"
for _ in $(seq 1 40); do
  if curl -kfsS https://127.0.0.1:18443/health >/dev/null 2>&1; then break; fi
  sleep 0.2
done

REDIRECT="$(curl -sSI http://127.0.0.1:18080/ | tr -d '\r')"
grep -q '301 Moved Permanently' <<<"$REDIRECT"
grep -q 'Location: https://127.0.0.1:18443/' <<<"$REDIRECT"

HEALTH="$(curl -kfsS https://127.0.0.1:18443/health)"
grep -q '"path":"/health"' <<<"$HEALTH"
GUEST="$(curl -kfsS https://127.0.0.1:18443/guest/bootstrap)"
grep -q '"path":"/guest/bootstrap"' <<<"$GUEST"
curl -kfsS https://127.0.0.1:18443/parent/dashboard | grep -q 'SPA shell OK'
curl -kfsS https://127.0.0.1:18443/app.js | grep -q 'asset ok'
ASSET_HEADERS="$(curl -ksSI https://127.0.0.1:18443/app.js)"
grep -qi '^X-Frame-Options: DENY' <<<"$ASSET_HEADERS"
grep -qi '^X-Content-Type-Options: nosniff' <<<"$ASSET_HEADERS"
grep -qi '^Permissions-Policy: camera=(self), microphone=(), geolocation=()' <<<"$ASSET_HEADERS"
curl -kfsS https://127.0.0.1:18443/sw.js | grep -q 'service worker test'
curl -kfsS https://127.0.0.1:18443/offline-shell-manifest.json | grep -q '"version":"test"'
SW_HEADERS="$(curl -ksSI https://127.0.0.1:18443/sw.js)"
MANIFEST_HEADERS="$(curl -ksSI https://127.0.0.1:18443/offline-shell-manifest.json)"
grep -qi '^Cache-Control: no-cache' <<<"$SW_HEADERS"
grep -qi '^Cache-Control: no-cache' <<<"$MANIFEST_HEADERS"
HEADERS="$(curl -ksSI https://127.0.0.1:18443/)"
grep -qi '^Permissions-Policy: camera=(self), microphone=(), geolocation=()' <<<"$HEADERS"
grep -qi '^X-Frame-Options: DENY' <<<"$HEADERS"
grep -qi '^X-Content-Type-Options: nosniff' <<<"$HEADERS"

if ! id flamquiz >/dev/null 2>&1; then
  sudo useradd --system --no-create-home --shell /usr/sbin/nologin flamquiz
fi
if [ ! -x /usr/bin/node ]; then
  sudo ln -s "$(command -v node)" /usr/bin/node
fi
systemd-analyze verify "$UNIT"

echo "Nginx syntax, HTTPS redirect, API proxy, SPA/static delivery, service-worker no-cache headers, camera policy and systemd unit verification: PASS"

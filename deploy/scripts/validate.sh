#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
NGINX_CONF="$ROOT/deploy/nginx/flamquiz.conf"
UNIT="$ROOT/deploy/systemd/flamquiz-api.service"
ENV_EXAMPLE="$ROOT/deploy/backend.env.example"

for command in nginx openssl systemd-analyze node; do
  command -v "$command" >/dev/null || { echo "Missing required validator: $command" >&2; exit 1; }
done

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
assert.ok(unit.includes('User=flamquiz') && unit.includes('Group=flamquiz'), 'systemd must use the dedicated unprivileged account');
assert.ok(unit.includes('NoNewPrivileges=true') && unit.includes('ProtectSystem=strict'), 'systemd hardening directives missing');
assert.ok(env.includes('REPLACE_WITH_SERVER_ONLY_SECRET') && env.includes('YOUR_PROJECT.supabase.co'), 'Environment example must retain safe placeholders');
assert.ok(!/SUPABASE_SERVICE_ROLE_KEY=(?!REPLACE_WITH_SERVER_ONLY_SECRET)/.test(env), 'Environment example contains a non-placeholder service-role key');
console.log('Static deployment contract checks: PASS');
NODE

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
openssl req -x509 -nodes -newkey rsa:2048 -days 1 \
  -keyout "$TMP/key.pem" -out "$TMP/cert.pem" \
  -subj '/CN=localhost' >/dev/null 2>&1
sed \
  -e 's/flamquiz.example.invalid/localhost/g' \
  -e 's/listen 80;/listen 18080;/g' \
  -e 's/listen \[::\]:80;/listen [::]:18080;/g' \
  -e 's/listen 443 ssl http2;/listen 18443 ssl http2;/g' \
  -e 's/listen \[::\]:443 ssl http2;/listen [::]:18443 ssl http2;/g' \
  -e "s#/etc/letsencrypt/live/localhost/fullchain.pem#$TMP/cert.pem#g" \
  -e "s#/etc/letsencrypt/live/localhost/privkey.pem#$TMP/key.pem#g" \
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
nginx -t -p "$TMP/" -c "$TMP/nginx.conf"

if ! id flamquiz >/dev/null 2>&1; then
  sudo useradd --system --no-create-home --shell /usr/sbin/nologin flamquiz
fi
if [ ! -x /usr/bin/node ]; then
  sudo ln -s "$(command -v node)" /usr/bin/node
fi
systemd-analyze verify "$UNIT"

echo "Nginx syntax and systemd unit verification: PASS"

#!/usr/bin/bash
set -euo pipefail
repo=$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)
tap_dir=${P9R6DB_TAP_DIR:-/tmp}
mkdir -p "$tap_dir"
cd "$repo"
export API_BASE_URL=http://127.0.0.1:43231
export AI_BASE_URL=http://127.0.0.1:43330/v1/chat/completions
export AI_PROVIDER=openai
export AI_API_KEY=p9r6db-integrated-synthetic-key
export AI_MODEL=p9r6db-integrated-synthetic-model
export AI_RUNTIME_PROVIDER=server
export CORS_ALLOWED_ORIGINS=http://127.0.0.1:4173
export PORT=43231
backend_pid=''
vite_pid=''
cleanup() {
  set +e
  if [ -n "$backend_pid" ]; then
    kill "$backend_pid" 2>/dev/null || true
    wait "$backend_pid" 2>/dev/null || true
  fi
  if [ -n "$vite_pid" ]; then
    kill "$vite_pid" 2>/dev/null || true
    wait "$vite_pid" 2>/dev/null || true
  fi
  rm -f "$repo/runtime-app/public/runtime-config.json"
}
trap cleanup EXIT
node tests/l3/p9_r6_d_b_legacy_server.mjs > /tmp/p9r6db-integrated-backend.log 2>&1 &
backend_pid=$!
cd "$repo/runtime-app"
node scripts/write-runtime-config.mjs > /tmp/p9r6db-integrated-config.log 2>&1
npm run build > /tmp/p9r6db-integrated-build.log 2>&1
node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port 4173 --strictPort > /tmp/p9r6db-integrated-vite.log 2>&1 &
vite_pid=$!
ready=0
for attempt in $(seq 1 100); do
  if ! kill -0 "$backend_pid" 2>/dev/null || ! kill -0 "$vite_pid" 2>/dev/null; then
    break
  fi
  if curl --fail --silent http://127.0.0.1:43231/health >/dev/null 2>&1 && curl --fail --silent http://127.0.0.1:4173/ >/dev/null 2>&1; then
    ready=1
    break
  fi
  sleep 0.1
done
if [ "$ready" -ne 1 ]; then
  echo 'Integrated legacy services readiness failed; logs are withheld'
  exit 1
fi
set -o pipefail
node --test --test-concurrency=1 test/integrated/m166.e2e.test.js 2>&1 | tee "$tap_dir/p9r6db-m166-integrated.tap"
node --test --test-concurrency=1 test/integrated/m169.e2e.test.js 2>&1 | tee "$tap_dir/p9r6db-m169-integrated.tap"
node --test --test-concurrency=1 test/integrated/m168.e2e.test.js 2>&1 | tee "$tap_dir/p9r6db-m168-integrated.tap"
node --test --test-concurrency=1 test/integrated/m170b1.e2e.test.js test/integrated/m170b2.e2e.test.js 2>&1 | tee "$tap_dir/p9r6db-m170-integrated.tap"

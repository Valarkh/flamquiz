import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const backendDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const repositoryDir = resolve(backendDir, '..');
const cli = resolve(backendDir, 'node_modules/.bin/supabase');

function parseEnv(text) {
  const values = {};
  for (const line of text.split(/\r?\n/)) {
    const match = /^([A-Z0-9_]+)=(.*)$/.exec(line);
    if (!match) continue;
    values[match[1]] = match[2].replace(/^['"]|['"]$/g, '');
  }
  return values;
}

function readStatus() {
  if (process.env.M159_SKIP_STATUS === '1') return { ...process.env };
  const result = spawnSync(cli, ['status', '--workdir', backendDir, '-o', 'env'], {
    cwd: repositoryDir,
    env: process.env,
    encoding: 'utf8',
    maxBuffer: 1024 * 1024
  });
  if (result.status !== 0) {
    throw new Error('supabase status failed; check that the local stack is running and healthy');
  }
  return { ...process.env, ...parseEnv(result.stdout) };
}

function first(values, names) {
  for (const name of names) if (values[name]) return values[name];
  return undefined;
}

function assertLoopbackUrl(value, label, protocols) {
  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error(`${label} is not a valid URL`);
  }
  if (!protocols.includes(parsed.protocol) || !['127.0.0.1', 'localhost', '::1'].includes(parsed.hostname)) {
    throw new Error(`${label} must target a loopback address for this test runner`);
  }
}

const values = readStatus();
const env = {
  ...process.env,
  SUPABASE_URL: first(values, ['SUPABASE_URL', 'API_URL']),
  DATABASE_URL: first(values, ['DATABASE_URL', 'DB_URL']),
  SUPABASE_SERVICE_ROLE_KEY: first(values, ['SUPABASE_SERVICE_ROLE_KEY', 'SERVICE_ROLE_KEY', 'SECRET_KEY']),
  SUPABASE_PUBLISHABLE_KEY: first(values, ['SUPABASE_PUBLISHABLE_KEY', 'PUBLISHABLE_KEY', 'SUPABASE_ANON_KEY', 'ANON_KEY'])
};

for (const name of ['SUPABASE_URL', 'DATABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_PUBLISHABLE_KEY']) {
  if (!env[name]) throw new Error(`${name} could not be resolved from local Supabase status`);
}
assertLoopbackUrl(env.SUPABASE_URL, 'SUPABASE_URL', ['http:', 'https:']);
assertLoopbackUrl(env.DATABASE_URL, 'DATABASE_URL', ['postgres:', 'postgresql:']);

const artifacts = resolve(repositoryDir, 'tests/l3/artifacts');
mkdirSync(artifacts, { recursive: true });
const child = spawn(process.execPath, ['--test', '--test-concurrency=1', resolve(repositoryDir, 'tests/l3/m159.test.js')], {
  cwd: backendDir,
  env,
  stdio: ['ignore', 'pipe', 'pipe']
});
let tap = '';
child.stdout.on('data', (chunk) => {
  tap += chunk.toString();
  process.stdout.write(chunk);
});
child.stderr.on('data', (chunk) => process.stderr.write(chunk));
child.on('error', () => {
  console.error('L3 test process could not be started');
  process.exitCode = 1;
});
child.on('exit', (code, signal) => {
  writeFileSync(resolve(artifacts, 'l3-results.tap'), tap);
  if (signal) {
    console.error(`L3 runner terminated by ${signal}`);
    process.exitCode = 1;
    return;
  }
  process.exitCode = code ?? 1;
});

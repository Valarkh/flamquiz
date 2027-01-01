import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseEnv, resolveEnvironment, serializeEnvironment, shellQuote } from '../scripts/ci-supabase-env.mjs';

const SCRIPT = fileURLToPath(new URL('../scripts/ci-supabase-env.mjs', import.meta.url));

function sourceValues(file) {
  const result = spawnSync('bash', ['-c', 'set -a; source "$1"; set +a; node -e \'process.stdout.write(JSON.stringify({url:process.env.SUPABASE_URL,key:process.env.SUPABASE_PUBLISHABLE_KEY,service:process.env.SUPABASE_SERVICE_ROLE_KEY}))\'', 'bash', file], {
    encoding: 'utf8'
  });
  assert.equal(result.status, 0, result.stderr);
  return JSON.parse(result.stdout);
}

function writeFakeStatus(root, source) {
  const file = join(root, 'fake-status.mjs');
  writeFileSync(file, source);
  return file;
}

function runCli(root, fake, expectedStatus) {
  const artifacts = join(root, 'artifacts');
  const raw = join(root, 'status.raw');
  const safe = join(artifacts, 'status.log');
  const envFile = join(root, 'supabase.env');
  const metadata = join(artifacts, 'status.json');
  const result = spawnSync(process.execPath, [
    SCRIPT,
    '--raw', raw,
    '--safe', safe,
    '--env', envFile,
    '--metadata', metadata,
    '--', process.execPath, fake
  ], {
    encoding: 'utf8',
    env: {
      ...process.env,
      CI_HEAD_SHA: '0123456789abcdef0123456789abcdef01234567',
      CI_MERGE_SHA: '89abcdef0123456789abcdef0123456789abcdef',
      GITHUB_RUN_ID: '123456',
      GITHUB_RUN_ATTEMPT: '2'
    }
  });
  assert.equal(result.status, expectedStatus, result.stderr);
  return { result, raw, safe, envFile, metadata };
}

test('environment parsing resolves local aliases and shell quotes special characters literally', () => {
  const root = mkdtempSync(join(tmpdir(), 'flamquiz-supabase-env-'));
  const marker = join(root, 'injection-marker');
  const special = `space '; $(touch ${marker}) \`touch ${marker}\` \\ " $HOME`;
  const values = resolveEnvironment(parseEnv([
    'API_URL="http://127.0.0.1:54321"',
    'DB_URL="postgresql://user:pass@127.0.0.1:54322/postgres"',
    'SECRET_KEY="synthetic-service-key"',
    `PUBLISHABLE_KEY="${special}"`,
    'IGNORED diagnostic line'
  ].join('\n')));
  const file = join(root, 'supabase env with spaces.env');
  writeFileSync(file, serializeEnvironment(values), { mode: 0o600 });
  assert.equal(statSync(file).mode & 0o777, 0o600);
  assert.equal(shellQuote("a'b"), "'a'\\''b'");
  assert.deepEqual(sourceValues(file), {
    url: 'http://127.0.0.1:54321',
    key: special,
    service: 'synthetic-service-key'
  });
  assert.equal(existsSync(marker), false);
  assert.equal(values.get('SUPABASE_ANON_KEY'), special);
  assert.equal(values.get('API_BASE_URL'), 'http://127.0.0.1:43229');
});

test('environment validation fails closed for malformed quotes, missing keys and remote URLs', () => {
  assert.throws(() => parseEnv('SECRET_KEY="unterminated'), /Unterminated quoted value/);
  assert.throws(() => resolveEnvironment(new Map()), /SUPABASE_URL could not be resolved/);
  const remote = parseEnv([
    'API_URL="https://example.test"',
    'DB_URL="postgresql://user:pass@127.0.0.1:54322/postgres"',
    'SECRET_KEY="synthetic-service"',
    'PUBLISHABLE_KEY="synthetic-publishable"'
  ].join('\n'));
  assert.throws(() => resolveEnvironment(remote), /SUPABASE_URL must target a loopback address/);
});

test('CLI publishes only sanitized status and variable names while preserving a private shell environment', () => {
  const root = mkdtempSync(join(tmpdir(), 'flamquiz-supabase-env-cli-'));
  const secret = 'synthetic-secret-$&*-value';
  const publishable = 'synthetic-publishable-$&*-value';
  const fake = writeFakeStatus(root, [
    'console.log(\'API_URL="http://127.0.0.1:54321"\')',
    'console.log(\'DB_URL="postgresql://user:pass@127.0.0.1:54322/postgres"\')',
    `console.log('SECRET_KEY="${secret}"')`,
    `console.log('PUBLISHABLE_KEY="${publishable}"')`
  ].join('\n'));
  const { result, raw, safe, envFile, metadata } = runCli(root, fake, 0);
  for (const output of [result.stdout, result.stderr, readFileSync(safe, 'utf8')]) {
    assert.equal(output.includes(secret), false);
    assert.equal(output.includes(publishable), false);
    assert.equal(output.includes('user:pass'), false);
  }
  assert.match(result.stdout, /variable names \(values withheld\)/i);
  assert.equal(existsSync(raw), false);
  assert.equal(statSync(envFile).mode & 0o777, 0o600);
  assert.equal(sourceValues(envFile).service, secret);
  const proof = JSON.parse(readFileSync(metadata, 'utf8'));
  assert.equal(proof.exitCode, 0);
  assert.equal(proof.ci.headSha, '0123456789abcdef0123456789abcdef01234567');
  assert.equal(proof.ci.mergeSha, '89abcdef0123456789abcdef0123456789abcdef');
  assert.equal(proof.ci.runId, '123456');
  assert.equal(proof.ci.runAttempt, '2');
  assert.ok(proof.environment.variables.includes('SUPABASE_SERVICE_ROLE_KEY'));
  assert.equal(JSON.stringify(proof).includes(secret), false);
});

test('CLI preserves status failure codes, removes raw output and never creates an environment file', () => {
  const root = mkdtempSync(join(tmpdir(), 'flamquiz-supabase-env-failure-'));
  const secret = 'synthetic-failure-secret';
  const fake = writeFakeStatus(root, `console.error('SECRET_KEY="${secret}"'); process.exit(7)`);
  const { result, raw, safe, envFile, metadata } = runCli(root, fake, 7);
  assert.equal(result.stdout.includes(secret), false);
  assert.equal(result.stderr.includes(secret), false);
  assert.equal(readFileSync(safe, 'utf8').includes(secret), false);
  assert.equal(existsSync(raw), false);
  assert.equal(existsSync(envFile), false);
  assert.equal(JSON.parse(readFileSync(metadata, 'utf8')).exitCode, 7);
});

test('CLI refuses raw and environment files inside the upload directory before executing the command', () => {
  const root = mkdtempSync(join(tmpdir(), 'flamquiz-supabase-env-paths-'));
  const marker = join(root, 'executed');
  const fake = writeFakeStatus(root, `import {writeFileSync} from 'node:fs'; console.log('API_URL="http://127.0.0.1:54321"'); console.log('DB_URL="postgresql://user:pass@127.0.0.1:54322/postgres"'); console.log('SECRET_KEY="synthetic-service"'); console.log('PUBLISHABLE_KEY="synthetic-publishable"'); writeFileSync(${JSON.stringify(marker)}, 'executed')`);
  for (const target of ['raw', 'env']) {
    const artifacts = join(root, target);
    const raw = target === 'raw' ? join(artifacts, 'status.raw') : join(root, 'status.raw');
    const envFile = target === 'env' ? join(artifacts, 'supabase.env') : join(root, 'supabase.env');
    const result = spawnSync(process.execPath, [
      SCRIPT,
      '--raw', raw,
      '--safe', join(artifacts, 'status.log'),
      '--env', envFile,
      '--metadata', join(artifacts, 'status.json'),
      '--', process.execPath, fake
    ], { encoding: 'utf8' });
    assert.equal(result.status, 2);
    assert.match(result.stderr, /outside the artifact directory/);
  }
  assert.equal(existsSync(marker), false);
});

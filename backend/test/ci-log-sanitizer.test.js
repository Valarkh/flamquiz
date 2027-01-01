import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { isSensitiveName, sanitizeDirectory, sanitizeText, sha256 } from '../scripts/ci-log-sanitizer.mjs';

const SECRET_VALUES = [
  'service-$ecret-%^&*()-value',
  'service-role-$ecret-%^&*()-value',
  'supabase-$ecret-%^&*()-value',
  'anon-$ecret-%^&*()-value',
  'json-array-$ecret-value',
  'json-object-$ecret-value',
  'json-token-$ecret-value',
  'error-$ecret-%^&*()-value'
];

function assertSecretsRemoved(output, values = SECRET_VALUES) {
  for (const value of values) assert.equal(output.includes(value), false, `sensitive value remained: ${value}`);
}

test('sensitive variable names accept dashes, underscores, prefixes and suffixes without matching ordinary words', () => {
  for (const name of ['service_role_key', 'service-role-key', 'SUPABASE_SERVICE_ROLE_KEY', 'anon-key', 'serviceRoleKey', 'apikey', 'refreshToken', 'Secret', 'Publishable']) {
    assert.equal(isSensitiveName(name), true, name);
  }
  for (const name of ['monkey', 'keyboard', 'status', 'SUPABASE_URL', 'API URL', 'message']) {
    assert.equal(isSensitiveName(name), false, name);
  }
});

test('assignments and error messages redact complete special-character values while preserving diagnostics', () => {
  const input = [
    'service_role_key=service-$ecret-%^&*()-value',
    'service-role-key: service-role-$ecret-%^&*()-value',
    'SUPABASE_SERVICE_ROLE_KEY="supabase-$ecret-%^&*()-value with spaces"',
    "anon-key='anon-$ecret-%^&*()-value'",
    'request failed token=error-$ecret-%^&*()-value; status=retryable',
    'status=running',
    'message=diagnostic readable'
  ].join('\n');
  const output = sanitizeText(input);
  assertSecretsRemoved(output);
  assert.match(output, /service_role_key=<redacted>/);
  assert.match(output, /service-role-key: "<redacted>"/);
  assert.match(output, /SUPABASE_SERVICE_ROLE_KEY="<redacted>"/);
  assert.match(output, /anon-key='<redacted>'/);
  assert.match(output, /token=<redacted>/);
  assert.match(output, /status=retryable/);
  assert.match(output, /status=running/);
  assert.match(output, /message=diagnostic readable/);
});

test('JSON outputs redact nested keys and arrays and remain valid JSON', () => {
  const input = JSON.stringify({
    service_role_key: ['json-array-$ecret-value'],
    'service-role-key': { nested: 'json-object-$ecret-value' },
    SUPABASE_SERVICE_ROLE_KEY: 'supabase-$ecret-%^&*()-value',
    'anon-key': 'anon-$ecret-%^&*()-value',
    tokens: [{ value: 'json-token-$ecret-value' }],
    nested: { error: 'failure token=error-$ecret-%^&*()-value' },
    tap: { tests: 1, pass: 1, fail: 0, skipped: 0 },
    safe: 'diagnostic readable'
  }, null, 2);
  const output = sanitizeText(input);
  assertSecretsRemoved(output);
  const parsed = JSON.parse(output);
  assert.equal(parsed.safe, 'diagnostic readable');
  assert.equal(parsed.service_role_key, '<redacted>');
  assert.equal(parsed['service-role-key'], '<redacted>');
  assert.equal(parsed.tokens, '<redacted>');
  assert.deepEqual(parsed.tap, { tests: 1, pass: 1, fail: 0, skipped: 0 });
  assert.doesNotMatch(parsed.nested.error, /error-\$ecret/);
  assert.match(parsed.nested.error, /failure token=<redacted>/);
  assert.equal(sanitizeText(output), output);
});

test('Supabase tables, bearer tokens, JWTs and URL credentials are fully redacted', () => {
  const values = [
    'sb_publishable_SYNTHETIC-abc_DEF-123',
    'sb_secret_SYNTHETIC-abc_DEF-123',
    'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0In0.c2lnbmF0dXJlX3ZhbHVl',
    'postgres://user:password@127.0.0.1:54322/database',
    'synthetic-auth-token'
  ];
  const input = [
    '│ Publishable │ sb_publishable_SYNTHETIC-abc_DEF-123 │',
    '│ Secret │ sb_secret_SYNTHETIC-abc_DEF-123 │',
    '│ Status │ running │',
    '│ auth │ running · healthy · eager │',
    '│ auth │ synthetic-auth-token │',
    'Authorization: Bearer abc.def+ghi/=_-',
    'token=eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0In0.c2lnbmF0dXJlX3ZhbHVl',
    'database=postgres://user:password@127.0.0.1:54322/database',
    'url=https://user:password@example.test/path'
  ].join('\n');
  const output = sanitizeText(input);
  assertSecretsRemoved(output, values);
  assert.equal(output.includes('abc.def+ghi/=_-'), false);
  assert.equal(output.includes('user:password'), false);
  assert.match(output, /│ Status │ running │/);
  assert.match(output, /│ auth │ running · healthy · eager │/);
  assert.match(output, /│ auth │ <redacted> │/);
  assert.match(output, /Bearer <redacted>/);
  assert.match(output, /<DATABASE_URL_REDACTED>/);
});

test('multiline quoted values, continuations and private keys never leak subsequent lines', () => {
  const values = ['first-$ecret-value', 'second-$ecret-value', 'third-$ecret-value', 'continuation-one-$ecret', 'continuation-two-$ecret', 'private-key-body-$ecret'];
  const input = [
    'service-role-key="first-$ecret-value',
    'second-$ecret-value',
    'third-$ecret-value"',
    'safe=visible',
    'TOKEN=continuation-one-$ecret\\',
    'continuation-two-$ecret\\',
    'finished-$ecret',
    'after=ok',
    '-----BEGIN PRIVATE KEY-----',
    'private-key-body-$ecret',
    '-----END PRIVATE KEY-----',
    'final=visible'
  ].join('\n');
  const output = sanitizeText(input);
  assertSecretsRemoved(output, values);
  assert.equal(output.includes('finished-$ecret'), false);
  assert.match(output, /safe=visible/);
  assert.match(output, /after=ok/);
  assert.match(output, /final=visible/);
  assert.match(output, /<PRIVATE_KEY_REDACTED>/);
  assert.equal(sanitizeText(output), output);
});

test('non-sensitive loopback diagnostics remain readable', () => {
  const input = 'SUPABASE_URL=http://127.0.0.1:54321\nstatus=running\nmonkey=banana\nkeyboard=visible\nmessage=all systems operational';
  assert.equal(sanitizeText(input), input);
});

test('directory sanitization publishes only sanitized text, review-marked images and a SHA-bound manifest', () => {
  const root = mkdtempSync(join(tmpdir(), 'flamquiz-sanitizer-'));
  const input = join(root, 'input');
  const output = join(root, 'output');
  mkdirSync(input);
  const secret = 'artifact-$ecret-%^&*()-value';
  writeFileSync(join(input, 'result.tap'), `TOKEN=${secret}\n# tests 1\n# pass 1\n# fail 0\n# skipped 0\n`);
  writeFileSync(join(input, 'capture.png'), Buffer.from([0x89, 0x50, 0x4e, 0x47]));
  const env = {
    GITHUB_SHA: '5e98303e783e5ba8717c425a2fd782646b51a0ba',
    GITHUB_WORKFLOW: 'synthetic-workflow',
    GITHUB_RUN_ID: '123456',
    GITHUB_RUN_ATTEMPT: '2'
  };
  const proof = sanitizeDirectory(input, output, env);
  assert.equal(proof.ci.headSha, env.GITHUB_SHA);
  assert.equal(proof.ci.runId, '123456');
  assert.equal(proof.ci.runAttempt, '2');
  assert.equal(proof.files.length, 2);
  const tap = readFileSync(join(output, 'result.tap'), 'utf8');
  assert.equal(tap.includes(secret), false);
  assert.match(tap, /TOKEN=<redacted>/);
  assert.match(tap, /# tests 1/);
  for (const file of proof.files) {
    const content = readFileSync(join(output, file.path));
    assert.equal(sha256(content), file.sha256);
    assert.equal(statSync(join(output, file.path)).mode & 0o777, 0o600);
  }
  assert.equal(proof.files.find(file => file.path === 'capture.png').kind, 'binary-copied-review-required');
  const manifest = JSON.parse(readFileSync(join(output, 'proof-manifest.json'), 'utf8'));
  assert.equal(manifest.ci.headSha, env.GITHUB_SHA);
  assert.throws(() => sanitizeDirectory(input, input), /must not overlap/);
});

test('unknown artifact extensions fail closed before publication', () => {
  const root = mkdtempSync(join(tmpdir(), 'flamquiz-sanitizer-unknown-'));
  const input = join(root, 'input');
  const output = join(root, 'output');
  mkdirSync(input);
  writeFileSync(join(input, 'credentials.env'), 'TOKEN=synthetic-value\n');
  assert.throws(() => sanitizeDirectory(input, output), /Unsupported artifact extension/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, existsSync, copyFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { createHash, generateKeyPairSync } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const sourceScript = fileURLToPath(new URL('../../scripts/write-runtime-config.mjs', import.meta.url));
const sourceKeyring = fileURLToPath(new URL('../../../runtime/src/revision-keyring.js', import.meta.url));
const sourceContract = fileURLToPath(new URL('../../../runtime/src/revision-contract.js', import.meta.url));
const baseEnv = () => {
  const env = { ...process.env };
  for (const key of [
    'API_BASE_URL', 'SUPABASE_URL', 'API_URL', 'SUPABASE_ANON_KEY',
    'SUPABASE_PUBLISHABLE_KEY', 'ANON_KEY', 'PUBLISHABLE_KEY',
    'AI_RUNTIME_PROVIDER', 'DATABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY',
    'SERVICE_ROLE_KEY', 'SECRET_KEY', 'PIN_PEPPER',
    'REVISION_OFFLINE_PRIVATE_KEY', 'REVISION_OFFLINE_PUBLIC_KEY',
    'REVISION_OFFLINE_KEYRING', 'REVISION_OFFLINE_PUBLIC_KEYRING'
  ]) delete env[key];
  return env;
};

function runGenerator(overrides = {}) {
  const root = mkdtempSync(join(tmpdir(), 'flamquiz-runtime-config-'));
  const appDir = join(root, 'runtime-app');
  const scriptsDir = join(appDir, 'scripts');
  const publicDir = join(appDir, 'public');
  const runtimeDir = join(root, 'runtime', 'src');
  mkdirSync(scriptsDir, { recursive: true });
  mkdirSync(publicDir, { recursive: true });
  mkdirSync(runtimeDir, { recursive: true });
  const script = join(scriptsDir, 'write-runtime-config.mjs');
  copyFileSync(sourceScript, script);
  copyFileSync(sourceKeyring, join(runtimeDir, 'revision-keyring.js'));
  copyFileSync(sourceContract, join(runtimeDir, 'revision-contract.js'));
  const env = baseEnv();
  for (const [key, value] of Object.entries(overrides)) {
    if (value === undefined) delete env[key];
    else env[key] = value;
  }
  const result = spawnSync(process.execPath, [script], { cwd: root, env, encoding: 'utf8' });
  const configPath = join(publicDir, 'runtime-config.json');
  const config = existsSync(configPath) ? JSON.parse(readFileSync(configPath, 'utf8')) : null;
  return { root, result, config };
}

const valid = {
  SUPABASE_URL: 'http://127.0.0.1:54321',
  SUPABASE_ANON_KEY: 'sb_publishable_test_key'
};

function revisionKeys() {
  const { privateKey, publicKey } = generateKeyPairSync('ed25519');
  const encodedPublicKey = publicKey.export({ format: 'der', type: 'spki' }).toString('base64url');
  return {
    privateKey: privateKey.export({ format: 'der', type: 'pkcs8' }).toString('base64url'),
    publicKey: encodedPublicKey,
    keyId: createHash('sha256').update(Buffer.from(encodedPublicKey, 'base64url')).digest('hex')
  };
}

function publicKeyring(keys) {
  return {
    contractVersion: 1,
    keyringVersion: 1,
    activeKeyId: keys.keyId,
    keys: [{
      keyId: keys.keyId,
      publicKey: keys.publicKey,
      status: 'active',
      activatedAt: '2026-12-31T00:00:00.000Z',
      retiredAt: null,
      acceptUntil: null,
      revokedAt: null
    }]
  };
}

test('writes only the public allowlisted shape and defaults AI to unconfigured', () => {
  const run = runGenerator({
    ...valid,
    DATABASE_URL: 'postgres://private-secret',
    SUPABASE_SERVICE_ROLE_KEY: 'service-role-secret',
    PIN_PEPPER: 'pepper-secret'
  });
  try {
    assert.equal(run.result.status, 0, run.result.stderr);
    assert.deepEqual(run.config, {
      schemaVersion: 1,
      api: { baseUrl: 'http://127.0.0.1:43229' },
      supabase: { url: 'http://127.0.0.1:54321', anonKey: 'sb_publishable_test_key' },
      ai: { provider: 'unconfigured' }
    });
    const serialized = JSON.stringify(run.config);
    for (const secret of ['postgres://private-secret', 'service-role-secret', 'pepper-secret']) {
      assert.equal(serialized.includes(secret), false);
    }
  } finally { rmSync(run.root, { recursive: true, force: true }); }
});

test('accepts the documented legacy aliases and only enables the explicit server AI value', () => {
  const run = runGenerator({
    API_URL: 'http://localhost:54321/',
    PUBLISHABLE_KEY: 'sb_publishable_alias',
    AI_RUNTIME_PROVIDER: 'server'
  });
  try {
    assert.equal(run.result.status, 0, run.result.stderr);
    assert.equal(run.config.supabase.url, 'http://localhost:54321');
    assert.equal(run.config.supabase.anonKey, 'sb_publishable_alias');
    assert.equal(run.config.ai.provider, 'server');
  } finally { rmSync(run.root, { recursive: true, force: true }); }
});

test('rejects a missing public key without creating a config file', () => {
  const run = runGenerator({ SUPABASE_URL: valid.SUPABASE_URL });
  try {
    assert.notEqual(run.result.status, 0);
    assert.match(run.result.stderr, /anon\/publishable key could not be resolved/);
    assert.equal(run.config, null);
  } finally { rmSync(run.root, { recursive: true, force: true }); }
});

test('rejects secret-style Supabase keys without creating a config file', () => {
  const run = runGenerator({ SUPABASE_URL: valid.SUPABASE_URL, SUPABASE_ANON_KEY: 'sb_secret_do_not_publish' });
  try {
    assert.notEqual(run.result.status, 0);
    assert.match(run.result.stderr, /refusing to write a secret key/);
    assert.equal(run.config, null);
  } finally { rmSync(run.root, { recursive: true, force: true }); }
});

test('rejects a legacy JWT whose role is not anon', () => {
  const payload = Buffer.from(JSON.stringify({ role: 'service_role' })).toString('base64url');
  const run = runGenerator({ ...valid, SUPABASE_ANON_KEY: `eyJhbGciOiJub25lIn0.${payload}.signature` });
  try {
    assert.notEqual(run.result.status, 0);
    assert.match(run.result.stderr, /non-anon JWT/);
    assert.equal(run.config, null);
  } finally { rmSync(run.root, { recursive: true, force: true }); }
});

test('rejects remote, credentialed, queried, and fragmented API URLs', () => {
  for (const apiBaseUrl of [
    'https://api.example.com',
    'http://127.0.0.1:43229@evil.example',
    'http://user:pass@127.0.0.1:43229',
    'http://127.0.0.1:43229/?token=secret',
    'http://127.0.0.1:43229/#fragment'
  ]) {
    const run = runGenerator({ ...valid, API_BASE_URL: apiBaseUrl });
    try {
      assert.notEqual(run.result.status, 0, `unexpected acceptance: ${apiBaseUrl}`);
      assert.equal(run.config, null, `config written for: ${apiBaseUrl}`);
    } finally { rmSync(run.root, { recursive: true, force: true }); }
  }
});

test('rejects a non-loopback Supabase URL', () => {
  const run = runGenerator({ ...valid, SUPABASE_URL: 'https://project.supabase.co' });
  try {
    assert.notEqual(run.result.status, 0);
    assert.equal(run.config, null);
  } finally { rmSync(run.root, { recursive: true, force: true }); }
});


test('accepts a legacy JWT only when its decoded role is anon', () => {
  const payload = Buffer.from(JSON.stringify({ role: 'anon' })).toString('base64url');
  const run = runGenerator({ ...valid, SUPABASE_ANON_KEY: `eyJhbGciOiJub25lIn0.${payload}.signature` });
  try {
    assert.equal(run.result.status, 0, run.result.stderr);
    assert.equal(run.config.supabase.anonKey, `eyJhbGciOiJub25lIn0.${payload}.signature`);
  } finally { rmSync(run.root, { recursive: true, force: true }); }
});

test('rejects a malformed legacy JWT payload without creating a config file', () => {
  const run = runGenerator({ ...valid, SUPABASE_ANON_KEY: 'eyJhbGciOiJub25lIn0.not-json.signature' });
  try {
    assert.notEqual(run.result.status, 0);
    assert.match(run.result.stderr, /anon key JWT is malformed/);
    assert.equal(run.config, null);
  } finally { rmSync(run.root, { recursive: true, force: true }); }
});

test('unknown AI provider values remain unconfigured', () => {
  const run = runGenerator({ ...valid, AI_RUNTIME_PROVIDER: 'third-party-provider' });
  try {
    assert.equal(run.result.status, 0, run.result.stderr);
    assert.equal(run.config.ai.provider, 'unconfigured');
  } finally { rmSync(run.root, { recursive: true, force: true }); }
});

test('rejects Supabase URLs containing credentials, query, or fragment', () => {
  for (const supabaseUrl of [
    'http://user:pass@127.0.0.1:54321',
    'http://127.0.0.1:54321/?apikey=secret',
    'http://127.0.0.1:54321/#fragment'
  ]) {
    const run = runGenerator({ ...valid, SUPABASE_URL: supabaseUrl });
    try {
      assert.notEqual(run.result.status, 0, `unexpected acceptance: ${supabaseUrl}`);
      assert.equal(run.config, null, `config written for: ${supabaseUrl}`);
    } finally { rmSync(run.root, { recursive: true, force: true }); }
  }
});

test('writes an Ed25519 public revision key without requiring the private key', () => {
  const keys = revisionKeys();
  const run = runGenerator({ ...valid, REVISION_OFFLINE_PUBLIC_KEY: keys.publicKey });
  try {
    assert.equal(run.result.status, 0, run.result.stderr);
    assert.deepEqual(run.config.revisionResources, { publicKey: keys.publicKey });
    assert.equal(JSON.stringify(run.config).includes(keys.privateKey), false);
  } finally { rmSync(run.root, { recursive: true, force: true }); }
});

test('accepts a matching key pair and rejects mismatched revision keys', () => {
  const keys = revisionKeys();
  const matching = runGenerator({
    ...valid,
    REVISION_OFFLINE_PRIVATE_KEY: keys.privateKey,
    REVISION_OFFLINE_PUBLIC_KEY: keys.publicKey
  });
  try {
    assert.equal(matching.result.status, 0, matching.result.stderr);
    assert.deepEqual(matching.config.revisionResources, { publicKey: keys.publicKey });
  } finally { rmSync(matching.root, { recursive: true, force: true }); }
  const mismatched = runGenerator({
    ...valid,
    REVISION_OFFLINE_PRIVATE_KEY: keys.privateKey,
    REVISION_OFFLINE_PUBLIC_KEY: revisionKeys().publicKey
  });
  try {
    assert.notEqual(mismatched.result.status, 0);
    assert.match(mismatched.result.stderr, /public and private keys differ/);
    assert.equal(mismatched.config, null);
  } finally { rmSync(mismatched.root, { recursive: true, force: true }); }
});

test('writes a validated public keyring without any private key', () => {
  const keys = revisionKeys();
  const keyring = publicKeyring(keys);
  const run = runGenerator({ ...valid, REVISION_OFFLINE_PUBLIC_KEYRING: JSON.stringify(keyring) });
  try {
    assert.equal(run.result.status, 0, run.result.stderr);
    assert.deepEqual(run.config.revisionResources, { keyring });
    assert.equal(JSON.stringify(run.config).includes(keys.privateKey), false);
  } finally { rmSync(run.root, { recursive: true, force: true }); }
});

test('rejects private inputs and private fields in public keyring builds', () => {
  const keys = revisionKeys();
  const keyring = publicKeyring(keys);
  const privateEnvironment = runGenerator({
    ...valid,
    REVISION_OFFLINE_PUBLIC_KEYRING: JSON.stringify(keyring),
    REVISION_OFFLINE_KEYRING: JSON.stringify({ private: true })
  });
  try {
    assert.notEqual(privateEnvironment.result.status, 0);
    assert.match(privateEnvironment.result.stderr, /public keyring build must not receive/);
    assert.equal(privateEnvironment.config, null);
  } finally { rmSync(privateEnvironment.root, { recursive: true, force: true }); }
  const privateField = runGenerator({
    ...valid,
    REVISION_OFFLINE_PUBLIC_KEYRING: JSON.stringify({
      ...keyring,
      keys: [{ ...keyring.keys[0], privateKey: keys.privateKey }]
    })
  });
  try {
    assert.notEqual(privateField.result.status, 0);
    assert.match(privateField.result.stderr, /invalid revision public keyring/);
    assert.equal(privateField.config, null);
    assert.equal(privateField.result.stdout.includes(keys.privateKey), false);
    assert.equal(privateField.result.stderr.includes(keys.privateKey), false);
  } finally { rmSync(privateField.root, { recursive: true, force: true }); }
});

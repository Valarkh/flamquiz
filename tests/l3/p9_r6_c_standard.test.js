import assert from 'node:assert/strict';
import test from 'node:test';
import { randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { closeSync, openSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createDatabase } from '../../backend/src/db.js';
import { createAuthenticator } from '../../backend/src/auth.js';
import { canonicalizeDecisionJson, createDecisionEngine } from '../../backend/src/p9-decision-engine.js';
import { createPostgresDecisionRepository } from '../../backend/src/p9-postgres-repository.js';
import { P9_OPERATION_RULE_IDS, createP9AuthorizationService } from '../../backend/src/p9-authorization.js';

const SUPABASE_URL = (process.env.SUPABASE_URL || process.env.API_URL || '').replace(/\/$/, '');
const ANON_KEY = process.env.SUPABASE_ANON_KEY || process.env.ANON_KEY || '';
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SERVICE_ROLE_KEY || '';
const DATABASE_URL = process.env.DATABASE_URL || process.env.DB_URL || '';
const HOOK_SECRET = process.env.P9_AUTH_HOOK_SECRET || '';
const PORT = 43229;
const BASE = `http://127.0.0.1:${PORT}`;

assert.ok(SUPABASE_URL && ANON_KEY && SERVICE_KEY && DATABASE_URL && HOOK_SECRET, 'standard L3 environment is incomplete');
for (const value of [SUPABASE_URL, DATABASE_URL]) {
  assert.match(value, /127\.0\.0\.1|localhost|::1/, 'standard L3 services must be loopback');
}

const sql = createDatabase(DATABASE_URL);
const sqlB = createDatabase(DATABASE_URL);
const root = fileURLToPath(new URL('../../', import.meta.url));

function makeService(query) {
  const repository = createPostgresDecisionRepository({ sql: query });
  const engine = createDecisionEngine({ repository });
  return createP9AuthorizationService({ engine, sql: query, repository });
}

const service = makeService(sql);
const authenticator = createAuthenticator({ sql, supabaseUrl: SUPABASE_URL, serviceRoleKey: SERVICE_KEY });
let child = null;
let logFd = null;

async function response(request) {
  const result = await request;
  const text = await result.text();
  let body = {};
  try { body = JSON.parse(text); } catch { body = { raw: text }; }
  return { status: result.status, body };
}

async function waitForStandardServer() {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    if (child.exitCode !== null || child.signalCode !== null) throw new Error('standard server exited before readiness');
    try {
      const result = await response(fetch(`${BASE}/health`));
      if (result.status === 200) return result;
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error('standard server readiness timeout');
}

test.before(async () => {
  logFd = openSync('/tmp/p9r6c-standard-server.log', 'w');
  child = spawn(process.execPath, ['backend/src/server.js'], {
    cwd: root,
    env: {
      ...process.env,
      PORT: String(PORT),
      AI_PROVIDER: 'openai',
      AI_API_KEY: 'p9r6c-standard-synthetic-provider-key',
      AI_MODEL: 'p9r6c-standard-synthetic-model',
      AI_BASE_URL: 'http://127.0.0.1:9/v1/chat/completions',
      PIN_PEPPER: 'p9r6c-standard-test-pepper-0123456789'
    },
    stdio: ['ignore', logFd, logFd]
  });
  await waitForStandardServer();
});

test.after(async () => {
  if (child && child.exitCode === null && child.signalCode === null) {
    const exited = once(child, 'exit');
    child.kill('SIGTERM');
    await exited;
  }
  if (logFd !== null) closeSync(logFd);
  await sql.end();
  await sqlB.end();
});

test.beforeEach(async () => {
  await sql`truncate table flamquiz.p9_decision_operations, flamquiz.p9_decision_proofs, flamquiz.p9_decision_rules`;
});

async function signup(operationId = null) {
  return response(fetch(`${SUPABASE_URL}/auth/v1/signup`, {
    method: 'POST',
    headers: { apikey: ANON_KEY, 'content-type': 'application/json' },
    body: JSON.stringify({
      data: operationId ? { p9_operation_id: operationId, p9_rule_version: 1 } : {}
    })
  }));
}

async function authUserCount() {
  const rows = await sql`select count(*)::int as count from auth.users`;
  return rows[0].count;
}

async function seedRule(operationType) {
  await sql`
    insert into flamquiz.p9_decision_rules(rule_id, operation_type, version, required, status)
    values (${P9_OPERATION_RULE_IDS[operationType]}, ${operationType}, 1, true, 'current')
  `;
}

async function seedProof(operationType, subject) {
  const proofId = `proof-${randomUUID()}`;
  await sql`
    insert into flamquiz.p9_decision_proofs(
      proof_id, operation_type, subject_canonical, rule_id, rule_version, valid, state
    ) values (
      ${proofId}, ${operationType}, ${canonicalizeDecisionJson(subject)},
      ${P9_OPERATION_RULE_IDS[operationType]}, 1, true, 'granted'
    )
  `;
  return proofId;
}

async function createAuthorizedSignup() {
  const operationId = randomUUID();
  const subject = { preIdentityIntentId: operationId };
  await seedRule('auth.user.create.intent');
  await seedRule('auth.user.create');
  await seedProof('auth.user.create.intent', subject);
  await seedProof('auth.user.create', subject);
  const preflight = await response(fetch(`${BASE}/p9/signup/preflight`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ operationId, ruleVersion: 1 })
  }));
  assert.equal(preflight.status, 200);
  assert.equal(preflight.body.decision.state, 'granted');
  const created = await signup(operationId);
  assert.ok([200, 201].includes(created.status), JSON.stringify(created.body));
  const session = created.body.session || created.body;
  const user = created.body.user || session.user;
  assert.ok(session.access_token && user.id);
  return { session, user };
}

function sessionScope(session) {
  const claims = JSON.parse(Buffer.from(session.access_token.split('.')[1], 'base64url').toString('utf8'));
  return { accountId: session.user.id, sessionId: claims.session_id };
}

async function enroll(session, operationId = null) {
  const headers = { 'content-type': 'application/json', authorization: `Bearer ${session.access_token}` };
  if (operationId) {
    headers['x-p9-operation-id'] = operationId;
    headers['x-p9-rule-version'] = '1';
  }
  return response(fetch(`${BASE}/devices/enroll`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ name: 'standard-synthetic-browser' })
  }));
}

async function deviceCount(accountId) {
  const rows = await sql`select count(*)::int as count from flamquiz.devices where account_id = ${accountId}`;
  return rows[0].count;
}

test('P9-R6-C L3 standard server activates P9 and the real GoTrue hook refuses by default', async () => {
  const health = await response(fetch(`${BASE}/health`));
  assert.equal(health.status, 200);
  assert.deepEqual(health.body.p9, { active: true, hookConfigured: true, transactional: true });
  assert.equal(JSON.stringify(health.body).includes(HOOK_SECRET), false);
  assert.equal(JSON.stringify(health.body).includes(SERVICE_KEY), false);
  const before = await authUserCount();
  const refused = await signup();
  assert.notEqual(refused.status, 200);
  assert.equal(await authUserCount(), before);
});

test('P9-R6-C L3 standard signup and device routes enforce metadata, grant and idempotence', async () => {
  const { session, user } = await createAuthorizedSignup();
  const missing = await enroll(session);
  assert.equal(missing.status, 403);
  assert.equal(missing.body.code, 'P9_AUTHORIZATION_REQUIRED');
  assert.equal(await deviceCount(user.id), 0);

  const scope = sessionScope(session);
  await seedRule('device.enroll');
  await seedProof('device.enroll', scope);
  const operationId = randomUUID();
  const first = await enroll(session, operationId);
  assert.equal(first.status, 201, JSON.stringify(first.body));
  assert.equal(first.body.duplicate, false);
  assert.equal(await deviceCount(user.id), 1);
  const second = await enroll(session, operationId);
  assert.equal(second.status, 201, JSON.stringify(second.body));
  assert.equal(second.body.duplicate, true);
  assert.equal(second.body.deviceId, first.body.deviceId);
  assert.equal(await deviceCount(user.id), 1);
  const intentions = await sql`select count(*)::int as count from flamquiz.p9_decision_operations where operation_id = ${operationId}`;
  assert.equal(intentions[0].count, 1);
});

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

async function within(promise, label) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${label} timed out`)), 5000);
  });
  try {
    return await Promise.race([promise, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

async function prepareDeviceSaga() {
  const { session, user } = await createAuthorizedSignup();
  const scope = sessionScope(session);
  await seedRule('device.enroll');
  const proofId = await seedProof('device.enroll', scope);
  const identity = {
    accountId: user.id,
    sessionId: scope.sessionId,
    user,
    family: null,
    kind: 'guest',
    state: 'guest_uninitialized',
    tokenIsAnonymous: true,
    authMethods: []
  };
  const body = { name: 'saga-synthetic-browser' };
  const operation = {
    operationId: randomUUID(),
    operationType: 'device.enroll',
    ruleVersion: 1,
    content: body
  };
  return { user, identity, proofId, body, operation };
}

async function runDeviceSaga(identity, operation, body, beforeBusiness = async () => {}) {
  return service.runAuthenticatedTransaction(identity, operation, {
    deviceId: null,
    profileId: null
  }, async ({ tx, principal }) => {
    await beforeBusiness();
    return authenticator.enrollInTransaction(tx, principal, body);
  });
}

test('P9-R6-C L3 saga withdrawal committed before decision prevents the device mutation', async () => {
  const { user, identity, proofId, body, operation } = await prepareDeviceSaga();
  const blockerReady = deferred();
  const allowCommit = deferred();
  const blocking = sqlB.begin(async tx => {
    await tx`select proof_id from flamquiz.p9_decision_proofs where proof_id = ${proofId} for update`;
    await tx`update flamquiz.p9_decision_proofs set state = 'withdrawn' where proof_id = ${proofId}`;
    blockerReady.resolve();
    await allowCommit.promise;
  });
  await within(blockerReady.promise, 'withdrawal lock');
  let businessCalls = 0;
  const pending = runDeviceSaga(identity, operation, body, async () => { businessCalls += 1; });
  await new Promise(resolve => setTimeout(resolve, 150));
  allowCommit.resolve();
  const [outcome] = await within(Promise.all([pending, blocking]), 'withdrawal-first saga');
  assert.equal(outcome.decision.state, 'withdrawn');
  assert.equal(outcome.result, undefined);
  assert.equal(businessCalls, 0);
  assert.equal(await deviceCount(user.id), 0);
});

test('P9-R6-C L3 saga mutation commits before a blocked withdrawal and later operations refuse', async () => {
  const { user, identity, proofId, body, operation } = await prepareDeviceSaga();
  const businessEntered = deferred();
  const allowBusiness = deferred();
  const withdrawalStarted = deferred();
  let businessCalls = 0;
  let settled = false;
  const pending = runDeviceSaga(identity, operation, body, async () => {
    businessCalls += 1;
    businessEntered.resolve();
    await allowBusiness.promise;
  });
  pending.then(() => { settled = true; }, () => { settled = true; });
  await within(businessEntered.promise, 'granted decision');
  const blocking = sqlB.begin(async tx => {
    withdrawalStarted.resolve();
    await tx`update flamquiz.p9_decision_proofs set state = 'withdrawn' where proof_id = ${proofId}`;
  });
  await within(withdrawalStarted.promise, 'concurrent withdrawal');
  await new Promise(resolve => setTimeout(resolve, 150));
  assert.equal(settled, false);
  assert.equal(await deviceCount(user.id), 0);
  allowBusiness.resolve();
  const outcome = await within(pending, 'mutation-first saga');
  await within(blocking, 'blocked withdrawal commit');
  assert.equal(outcome.decision.state, 'granted');
  assert.equal(businessCalls, 1);
  assert.equal(await deviceCount(user.id), 1);
  const proof = await sql`select state from flamquiz.p9_decision_proofs where proof_id = ${proofId}`;
  assert.equal(proof[0].state, 'withdrawn');

  let replayCalls = 0;
  const replay = await runDeviceSaga(identity, { ...operation, operationId: randomUUID() }, body, async () => {
    replayCalls += 1;
  });
  assert.equal(replay.decision.state, 'withdrawn');
  assert.equal(replay.result, undefined);
  assert.equal(replayCalls, 0);
  assert.equal(await deviceCount(user.id), 1);
});

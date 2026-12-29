import assert from 'node:assert/strict';
import test from 'node:test';
import { createHash, randomUUID } from 'node:crypto';
import { createDatabase } from '../../backend/src/db.js';
import { createApp } from '../../backend/src/app.js';
import { createDecisionEngine, canonicalizeDecisionJson } from '../../backend/src/p9-decision-engine.js';
import { createPostgresDecisionRepository } from '../../backend/src/p9-postgres-repository.js';
import {
  P9_OPERATION_RULE_IDS,
  createP9AuthorizationService
} from '../../backend/src/p9-authorization.js';
import { hashCanonical } from '../../prototype-local/m153-quiz-completion/src/canonical.js';

const SUPABASE_URL = (process.env.SUPABASE_URL || process.env.API_URL || '').replace(/\/$/, '');
const ANON_KEY = process.env.SUPABASE_ANON_KEY || process.env.ANON_KEY || '';
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SERVICE_ROLE_KEY || '';
const DATABASE_URL = process.env.DATABASE_URL || process.env.DB_URL || '';
const HOOK_SECRET = process.env.P9_AUTH_HOOK_SECRET || '';
const PORT_A = 43229;
const PORT_B = 43230;

assert.ok(SUPABASE_URL && ANON_KEY && SERVICE_KEY && DATABASE_URL && HOOK_SECRET, 'P9-R6-C L3 environment is incomplete');
for (const value of [SUPABASE_URL, DATABASE_URL]) {
  assert.match(value, /127\.0\.0\.1|localhost|::1/, 'P9-R6-C L3 services must be loopback');
}

const hashPort = {
  async sha256(value) {
    return createHash('sha256').update(value, 'utf8').digest('hex');
  }
};

function contentHash(content) {
  return createHash('sha256').update(canonicalizeDecisionJson(content), 'utf8').digest('hex');
}

function makeService(sql) {
  const repository = createPostgresDecisionRepository({ sql });
  const engine = createDecisionEngine({ repository });
  return { repository, engine, service: createP9AuthorizationService({ engine, sql, repository }) };
}

const sqlA = createDatabase(DATABASE_URL);
const sqlB = createDatabase(DATABASE_URL);
const harnessA = makeService(sqlA);
const harnessB = makeService(sqlB);
const appA = createApp({
  sql: sqlA,
  supabaseUrl: SUPABASE_URL,
  serviceRoleKey: SERVICE_KEY,
  p9Authorization: harnessA.service,
  p9AuthHookSecrets: [HOOK_SECRET]
});
const appB = createApp({
  sql: sqlB,
  supabaseUrl: SUPABASE_URL,
  serviceRoleKey: SERVICE_KEY,
  p9Authorization: harnessB.service,
  p9AuthHookSecrets: [HOOK_SECRET]
});

async function listen(server, port) {
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', resolve);
  });
}

async function close(server) {
  if (!server.listening) return;
  await new Promise(resolve => server.close(resolve));
}

test.before(async () => {
  await listen(appA.server, PORT_A);
  await listen(appB.server, PORT_B);
});

test.after(async () => {
  await close(appA.server);
  await close(appB.server);
  await sqlA.end();
  await sqlB.end();
});

test.beforeEach(async () => {
  await sqlA`truncate table flamquiz.p9_decision_operations, flamquiz.p9_decision_proofs, flamquiz.p9_decision_rules`;
});

async function response(request) {
  const result = await request;
  const text = await result.text();
  let body = {};
  try { body = JSON.parse(text); } catch { body = { raw: text }; }
  return { status: result.status, body };
}

async function signup(operationId = null, ruleVersion = 1) {
  return response(fetch(`${SUPABASE_URL}/auth/v1/signup`, {
    method: 'POST',
    headers: { apikey: ANON_KEY, 'content-type': 'application/json' },
    body: JSON.stringify({
      data: operationId ? { p9_operation_id: operationId, p9_rule_version: ruleVersion } : {}
    })
  }));
}

async function authUserCount() {
  const rows = await sqlA`select count(*)::int as count from auth.users`;
  return rows[0].count;
}

async function seedRule(operationType, { version = 1, status = 'current', required = true, query = sqlA } = {}) {
  await query`
    insert into flamquiz.p9_decision_rules(rule_id, operation_type, version, required, status)
    values (${P9_OPERATION_RULE_IDS[operationType]}, ${operationType}, ${version}, ${required}, ${status})
    on conflict (rule_id, operation_type, version) do nothing
  `;
}

async function seedProof(operationType, subject, { version = 1, state = 'granted', query = sqlA } = {}) {
  await query`
    insert into flamquiz.p9_decision_proofs(
      proof_id, operation_type, subject_canonical, rule_id, rule_version, valid, state
    ) values (
      ${`proof-${randomUUID()}`}, ${operationType}, ${canonicalizeDecisionJson(subject)},
      ${P9_OPERATION_RULE_IDS[operationType]}, ${version}, true, ${state}
    )
  `;
}

async function seedSignup(operationId) {
  const subject = { preIdentityIntentId: operationId };
  await seedRule('auth.user.create.intent');
  await seedRule('auth.user.create');
  await seedProof('auth.user.create.intent', subject);
  await seedProof('auth.user.create', subject);
}

async function createAuthorizedSignup() {
  const operationId = randomUUID();
  await seedSignup(operationId);
  const preflight = await response(fetch(`http://127.0.0.1:${PORT_A}/p9/signup/preflight`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ operationId, ruleVersion: 1 })
  }));
  assert.equal(preflight.status, 200);
  assert.equal(preflight.body.decision.state, 'granted');
  const created = await signup(operationId);
  assert.ok([200, 201].includes(created.status), 'authorized synthetic signup failed');
  const session = created.body.session || created.body;
  const user = created.body.user || session.user;
  assert.ok(session.access_token && user.id);
  return { operationId, session, user, created };
}

async function appRequest(port, path, {
  method = 'POST',
  token = null,
  deviceId = null,
  body = {},
  operationId = null,
  operationType = null,
  ruleVersion = 1,
  content = body
} = {}) {
  const headers = { 'content-type': 'application/json' };
  if (token) headers.authorization = `Bearer ${token}`;
  if (deviceId) headers['x-device-id'] = deviceId;
  if (operationId) {
    headers['x-p9-operation-id'] = operationId;
    headers['x-p9-rule-version'] = String(ruleVersion);
    headers['x-p9-content-hash'] = contentHash(content);
    if (operationType) headers['x-p9-operation-type'] = operationType;
  }
  return response(fetch(`http://127.0.0.1:${port}${path}`, {
    method,
    headers,
    body: method === 'GET' ? undefined : JSON.stringify(body)
  }));
}

async function preflight(port, session, operation) {
  return appRequest(port, '/p9/preflight', {
    token: session.access_token,
    body: operation,
    content: operation.content
  });
}

async function deviceCount(accountId, query = sqlA) {
  const rows = await query`select count(*)::int as count from flamquiz.devices where account_id = ${accountId}`;
  return rows[0].count;
}

async function enroll(session, user, port = PORT_A, operationId = randomUUID()) {
  const subject = { accountId: user.id, sessionId: sessionScope(session).sessionId };
  const existing = await sqlA`
    select 1 from flamquiz.p9_decision_rules
    where operation_type = 'device.enroll' and version = 1
  `;
  if (!existing[0]) {
    await seedRule('device.enroll');
    await seedProof('device.enroll', subject);
  }
  const body = { name: 'synthetic-browser' };
  const result = await appRequest(port, '/devices/enroll', {
    token: session.access_token,
    body,
    operationId,
    operationType: 'device.enroll',
    content: body
  });
  assert.equal(result.status, 201, JSON.stringify(result.body));
  return { deviceId: result.body.deviceId, operationId, body };
}

function sessionScope(session) {
  const claims = JSON.parse(Buffer.from(session.access_token.split('.')[1], 'base64url').toString('utf8'));
  return { accountId: session.user.id, sessionId: claims.session_id };
}

test('P9-R6-C L3 GoTrue refuse le signup direct par défaut sans créer auth.users', async () => {
  const before = await authUserCount();
  const refused = await signup();
  assert.notEqual(refused.status, 200);
  assert.equal(await authUserCount(), before);
  const preflightResult = await response(fetch(`http://127.0.0.1:${PORT_A}/p9/signup/preflight`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ operationId: randomUUID(), ruleVersion: 1 })
  }));
  assert.equal(preflightResult.body.decision.state, 'not_configured');
  assert.equal(preflightResult.body.decision.allowed, false);
  const badHook = await response(fetch(`http://127.0.0.1:${PORT_A}/auth/hooks/before-user-created`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'webhook-id': 'synthetic-message',
      'webhook-timestamp': String(Math.floor(Date.now() / 1000)),
      'webhook-signature': 'v1,AAAA'
    },
    body: '{}'
  }));
  assert.equal(badHook.status, 403);
  assert.equal(await authUserCount(), before);
});

test('P9-R6-C L3 hook signé autorise une preuve synthétique et bloque les rejeux à user.id différent', async () => {
  const before = await authUserCount();
  const created = await createAuthorizedSignup();
  assert.equal(await authUserCount(), before + 1);
  const intent = await harnessA.engine.getOperationIntent(created.operationId);
  assert.equal(intent.initialDecision.state, 'granted');
  assert.equal(intent.operationType, 'auth.user.create');
  const [firstReplay, secondReplay] = await Promise.all([
    signup(created.operationId),
    signup(created.operationId)
  ]);
  assert.notEqual(firstReplay.status, 200);
  assert.notEqual(secondReplay.status, 200);
  assert.equal(await authUserCount(), before + 1);

  const concurrentOperation = randomUUID();
  await seedSignup(concurrentOperation);
  const [first, second] = await Promise.all([
    signup(concurrentOperation),
    signup(concurrentOperation)
  ]);
  assert.equal([first.status, second.status].filter(status => [200, 201].includes(status)).length, 1);
  assert.equal(await authUserCount(), before + 2);
  const operations = await sqlA`
    select count(*)::int as count from flamquiz.p9_decision_operations
    where operation_id = ${concurrentOperation}
  `;
  assert.equal(operations[0].count, 1);
});

test('P9-R6-C L3 échec Auth après grant laisse une intention visible mais non réutilisable', async () => {
  const operationId = randomUUID();
  await seedSignup(operationId);
  const before = await authUserCount();
  await sqlA`
    create or replace function flamquiz.p9_r6c_test_reject_auth_insert()
    returns trigger language plpgsql as $$
    begin
      raise exception 'synthetic auth insertion failure' using errcode = '55000';
    end;
    $$
  `;
  await sqlA`
    create trigger p9_r6c_test_reject_auth_insert
    before insert on auth.users
    for each row execute function flamquiz.p9_r6c_test_reject_auth_insert()
  `;
  try {
    const failed = await signup(operationId);
    assert.notEqual(failed.status, 200);
    assert.equal(await authUserCount(), before);
    const orphan = await harnessA.engine.getOperationIntent(operationId);
    assert.equal(orphan.initialDecision.state, 'granted');
    assert.equal(orphan.initialDecision.allowed, true);
  } finally {
    await sqlA`drop trigger if exists p9_r6c_test_reject_auth_insert on auth.users`;
    await sqlA`drop function if exists flamquiz.p9_r6c_test_reject_auth_insert()`;
  }
  const replay = await signup(operationId);
  assert.notEqual(replay.status, 200);
  assert.equal(await authUserCount(), before);
  const conflict = await harnessA.engine.authorize({
    operationId,
    operationType: 'auth.user.create',
    ruleId: P9_OPERATION_RULE_IDS['auth.user.create'],
    ruleVersion: 1,
    subject: { preIdentityIntentId: operationId },
    content: { userId: randomUUID(), isAnonymous: true, provider: 'anonymous' }
  });
  assert.equal(conflict.reasonCode, 'P9_OPERATION_CONFLICT_CONTENT');
});

test('P9-R6-C L3 session, deux clients device, version stale et ancien JWT sont vérifiés réellement', async () => {
  const { session, user } = await createAuthorizedSignup();
  const scope = sessionScope(session);
  await seedRule('auth.session.restore');
  await seedProof('auth.session.restore', scope);
  const restoreOperation = {
    operationId: `restore-${randomUUID()}`,
    operationType: 'auth.session.restore',
    ruleVersion: 1,
    content: { event: 'restore' }
  };
  const restored = await preflight(PORT_A, session, restoreOperation);
  assert.equal(restored.body.decision.state, 'granted');
  assert.deepEqual(restored.body.decision.subject, scope);

  const refusedBody = { name: 'refused-device' };
  const refused = await appRequest(PORT_A, '/devices/enroll', {
    token: session.access_token,
    body: refusedBody,
    operationId: randomUUID(),
    operationType: 'device.enroll',
    content: refusedBody
  });
  assert.equal(refused.status, 403);
  assert.equal(await deviceCount(user.id), 0);

  const operationId = randomUUID();
  const body = { name: 'two-clients' };
  await seedRule('device.enroll');
  await seedProof('device.enroll', scope);
  const [first, second] = await Promise.all([PORT_A, PORT_B].map(port => appRequest(port, '/devices/enroll', {
    token: session.access_token,
    body,
    operationId,
    operationType: 'device.enroll',
    content: body
  })));
  assert.equal(first.status, 201, JSON.stringify(first.body));
  assert.equal(second.status, 201, JSON.stringify(second.body));
  assert.equal(first.body.deviceId, second.body.deviceId);
  assert.equal(await deviceCount(user.id), 1);
  const intents = await sqlA`
    select count(*)::int as count from flamquiz.p9_decision_operations where operation_id = ${operationId}
  `;
  assert.equal(intents[0].count, 1);

  await sqlA`update flamquiz.p9_decision_rules set status = 'retired' where operation_type = 'auth.session.restore' and version = 1`;
  await seedRule('auth.session.restore', { version: 2 });
  const stale = await preflight(PORT_A, session, restoreOperation);
  assert.equal(stale.body.decision.state, 'stale');
  assert.equal(stale.body.decision.requiredRuleVersion, 2);
  assert.equal(stale.body.decision.allowed, false);

  const logout = await appRequest(PORT_A, '/sessions/logout', {
    token: session.access_token,
    deviceId: first.body.deviceId,
    body: {}
  });
  assert.equal(logout.status, 200, JSON.stringify(logout.body));
  const oldToken = await preflight(PORT_A, session, {
    ...restoreOperation,
    operationId: `restore-${randomUUID()}`,
    ruleVersion: 2
  });
  assert.equal(oldToken.status, 401);
});

async function seedCompletionFixture(session, user) {
  const enrolled = await enroll(session, user);
  const deviceId = enrolled.deviceId;
  const familyId = randomUUID();
  const profileId = randomUUID();
  await sqlA`insert into flamquiz.families(family_id, owner_account_id, name) values (${familyId}, ${user.id}, 'Synthetic P9')`;
  await sqlA`insert into flamquiz.family_aggregates(family_id, revision) values (${familyId}, 0)`;
  await sqlA`
    insert into flamquiz.profiles(profile_id, family_id, display_name, level)
    values (${profileId}, ${familyId}, 'Synthetic profile', '6e')
  `;
  await sqlA`insert into flamquiz.profile_aggregates(family_id, profile_id, revision) values (${familyId}, ${profileId}, 0)`;
  const questions = [{
    id: 'q1',
    points: 1,
    choices: [{ id: 'c1' }, { id: 'c2' }],
    correctChoiceId: 'c1'
  }];
  await sqlA`
    insert into flamquiz.quiz_versions(
      family_id, profile_id, quiz_id, quiz_version, title, subject, level, quiz_type,
      chapter_id, questions, reward
    ) values (
      ${familyId}, ${profileId}, 'quiz-p9-r6c', 'v1', 'Synthetic', 'Maths', '6e', 'photo',
      'chapter-p9', ${sqlA.json(questions)}::jsonb,
      ${sqlA.json({ bonus: false, thresholds: [] })}::jsonb
    )
  `;
  const scope = {
    ...sessionScope(session),
    deviceId,
    familyId,
    profileId
  };
  await seedRule('quiz.completion.replay');
  await seedProof('quiz.completion.replay', scope);
  return { deviceId, familyId, profileId, scope };
}

function completionBody(fixture, operationId, attemptId) {
  return {
    operationId,
    attemptId,
    familyId: fixture.familyId,
    profileId: fixture.profileId,
    quizId: 'quiz-p9-r6c',
    quizVersion: 'v1',
    baseRevision: 0,
    answers: [{ questionId: 'q1', choiceId: 'c1' }]
  };
}

function completionContent(body) {
  return {
    familyId: body.familyId,
    profileId: body.profileId,
    attemptId: body.attemptId,
    quizId: body.quizId,
    quizVersion: body.quizVersion,
    answers: body.answers
  };
}

async function historyCount(fixture) {
  const rows = await sqlA`
    select count(*)::int as count from flamquiz.attempts
    where family_id = ${fixture.familyId} and profile_id = ${fixture.profileId}
  `;
  return rows[0].count;
}

test('P9-R6-C L3 complétion réelle, statut/reçu avant rejeu, refus withdrawn et règle stale', async () => {
  const { session, user } = await createAuthorizedSignup();
  const fixture = await seedCompletionFixture(session, user);
  const operationId = randomUUID();
  const body = completionBody(fixture, operationId, randomUUID());
  const content = completionContent(body);
  const first = await appRequest(PORT_A, `/profiles/${fixture.profileId}/completions`, {
    token: session.access_token,
    deviceId: fixture.deviceId,
    body,
    operationId,
    operationType: 'quiz.completion.replay',
    content
  });
  assert.equal(first.status, 200, JSON.stringify(first.body));
  assert.equal(await historyCount(fixture), 1);
  const expectedPayloadHash = await hashCanonical(hashPort, content);
  const expectedOperationFingerprint = await hashCanonical(hashPort, { operationId, business: content });
  const statusBody = {
    ...body,
    expectedPayloadHash,
    expectedOperationFingerprint
  };
  const status = await appRequest(PORT_A, `/profiles/${fixture.profileId}/completions/status`, {
    token: session.access_token,
    deviceId: fixture.deviceId,
    body: statusBody,
    operationId,
    operationType: 'quiz.completion.replay',
    content
  });
  assert.equal(status.status, 200, JSON.stringify(status.body));
  assert.equal(status.body.status, 'completed');
  assert.equal(status.body.receipt.operationId, operationId);
  assert.equal(await historyCount(fixture), 1);
  const replay = await appRequest(PORT_A, `/profiles/${fixture.profileId}/completions`, {
    token: session.access_token,
    deviceId: fixture.deviceId,
    body,
    operationId,
    operationType: 'quiz.completion.replay',
    content
  });
  assert.equal(replay.status, 200);
  assert.equal(replay.body.duplicate, true);
  assert.equal(await historyCount(fixture), 1);

  await sqlA`
    update flamquiz.p9_decision_proofs set state = 'withdrawn'
    where operation_type = 'quiz.completion.replay'
  `;
  const withdrawnBody = completionBody(fixture, randomUUID(), randomUUID());
  const withdrawn = await appRequest(PORT_A, `/profiles/${fixture.profileId}/completions`, {
    token: session.access_token,
    deviceId: fixture.deviceId,
    body: withdrawnBody,
    operationId: withdrawnBody.operationId,
    operationType: 'quiz.completion.replay',
    content: completionContent(withdrawnBody)
  });
  assert.equal(withdrawn.status, 403);
  assert.equal(withdrawn.body.details.state, 'withdrawn');
  assert.equal(await historyCount(fixture), 1);

  await sqlA`update flamquiz.p9_decision_proofs set state = 'granted' where operation_type = 'quiz.completion.replay'`;
  await sqlA`update flamquiz.p9_decision_rules set status = 'retired' where operation_type = 'quiz.completion.replay' and version = 1`;
  await seedRule('quiz.completion.replay', { version: 2 });
  const stale = await appRequest(PORT_A, `/profiles/${fixture.profileId}/completions`, {
    token: session.access_token,
    deviceId: fixture.deviceId,
    body,
    operationId,
    operationType: 'quiz.completion.replay',
    content
  });
  assert.equal(stale.status, 403);
  assert.equal(stale.body.details.state, 'stale');
  assert.equal(stale.body.details.requiredRuleVersion, 2);
  assert.equal(await historyCount(fixture), 1);
});

test('P9-R6-C L3 PostgreSQL indisponible produit unknown et jamais granted', async () => {
  const sql = createDatabase(DATABASE_URL);
  const harness = makeService(sql);
  await sql.end();
  const operationId = randomUUID();
  const decision = await harness.service.authorizeAuthUserCreated({
    metadata: { uuid: randomUUID(), name: 'before-user-created' },
    user: {
      id: randomUUID(),
      is_anonymous: true,
      app_metadata: { provider: 'anonymous' },
      user_metadata: { p9_operation_id: operationId, p9_rule_version: 1 }
    }
  });
  assert.equal(decision.state, 'unknown');
  assert.equal(decision.allowed, false);
});

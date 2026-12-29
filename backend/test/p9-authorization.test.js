import assert from 'node:assert/strict';
import test from 'node:test';
import { createHmac, randomBytes, randomUUID } from 'node:crypto';
import {
  P9_OPERATION_RULE_IDS,
  completionDecisionContent,
  createBeforeUserCreatedHook,
  createP9AuthorizationService,
  verifyStandardWebhook
} from '../src/p9-authorization.js';
import {
  canonicalizeDecisionJson,
  createDecisionEngine,
  createMemoryRepository
} from '../src/p9-decision-engine.js';

const KEY = randomBytes(32);
const SECRET = `v1,whsec_${KEY.toString('base64')}`;
const NOW = Date.parse('2026-12-29T12:00:00.000Z');

function signature(rawBody, { id = 'msg_synthetic', timestamp = Math.floor(NOW / 1000), key = KEY } = {}) {
  const digest = createHmac('sha256', key).update(`${id}.${timestamp}.${rawBody}`, 'utf8').digest('base64');
  return {
    'webhook-id': id,
    'webhook-timestamp': String(timestamp),
    'webhook-signature': `v1,${digest}`
  };
}

function authEvent(overrides = {}) {
  const operationId = overrides.operationId || randomUUID();
  return {
    metadata: {
      uuid: randomUUID(),
      time: new Date(NOW).toISOString(),
      name: 'before-user-created',
      ip_address: '127.0.0.1'
    },
    user: {
      id: overrides.userId || randomUUID(),
      aud: 'authenticated',
      role: '',
      email: '',
      phone: '',
      app_metadata: { provider: 'anonymous', providers: ['anonymous'] },
      user_metadata: {
        p9_operation_id: operationId,
        p9_rule_version: overrides.ruleVersion ?? 1,
        p9_decision: { state: 'granted', allowed: true }
      },
      identities: [],
      created_at: '0001-01-01T00:00:00Z',
      updated_at: '0001-01-01T00:00:00Z',
      is_anonymous: overrides.isAnonymous ?? true
    }
  };
}

function rule(operationType, version = 1, required = true, status = 'current') {
  return {
    ruleId: P9_OPERATION_RULE_IDS[operationType],
    operationType,
    version,
    required,
    status
  };
}

function proof(operationType, subject, version = 1, state = 'granted') {
  return {
    proofId: `proof-${randomUUID()}`,
    operationType,
    ruleId: P9_OPERATION_RULE_IDS[operationType],
    subject,
    ruleVersion: version,
    valid: true,
    state
  };
}

function harness({ rules = [], proofs = [], beforeCommit } = {}) {
  const repository = createMemoryRepository({ rules, proofs, beforeCommit });
  const engine = createDecisionEngine({ repository });
  const service = createP9AuthorizationService({ engine, sql: async () => [], repository });
  return { repository, engine, service };
}

const principal = {
  accountId: '11111111-1111-4111-8111-111111111111',
  sessionId: '22222222-2222-4222-8222-222222222222',
  deviceId: '33333333-3333-4333-8333-333333333333',
  familyId: '44444444-4444-4444-8444-444444444444',
  profileId: '55555555-5555-4555-8555-555555555555'
};

function authenticatedOperation(overrides = {}) {
  return {
    operationId: `operation-${randomUUID()}`,
    operationType: 'family.read',
    ruleVersion: 1,
    content: { method: 'GET', path: '/family/snapshot' },
    subject: { accountId: 'ffffffff-ffff-4fff-8fff-ffffffffffff' },
    ...overrides
  };
}

test('P9-R6-C L1 service is not_configured by default and ignores client decisions and scopes', async () => {
  const { service, engine } = harness();
  const decision = await service.authorizeAuthenticated(principal, authenticatedOperation());
  assert.equal(decision.state, 'not_configured');
  assert.equal(decision.allowed, false);
  assert.deepEqual(decision.subject, {
    accountId: principal.accountId,
    sessionId: principal.sessionId,
    deviceId: principal.deviceId,
    familyId: principal.familyId,
    profileId: principal.profileId
  });
  assert.equal(decision.subject.accountId === 'ffffffff-ffff-4fff-8fff-ffffffffffff', false);
  const intent = await engine.getOperationIntent(decision.operationId);
  assert.equal(intent.initialDecision.state, 'not_configured');
});

test('P9-R6-C L1 authenticated grant requires a server-side versioned proof', async () => {
  const subject = {
    accountId: principal.accountId,
    sessionId: principal.sessionId,
    deviceId: principal.deviceId,
    familyId: principal.familyId,
    profileId: principal.profileId
  };
  const { service } = harness({
    rules: [rule('family.read')],
    proofs: [proof('family.read', subject)]
  });
  const operation = authenticatedOperation();
  const first = await service.authorizeAuthenticated(principal, operation);
  const second = await service.authorizeAuthenticated(principal, operation);
  assert.equal(first.state, 'granted');
  assert.deepEqual(second, first);
  const conflict = await service.authorizeAuthenticated(principal, {
    ...operation,
    content: { method: 'GET', path: '/family/other' }
  });
  assert.equal(conflict.state, 'denied');
  assert.equal(conflict.reasonCode, 'P9_OPERATION_CONFLICT_CONTENT');
});

test('P9-R6-C L1 stale, withdrawn, unknown and unconfigured operations never authorize', async () => {
  const subject = {
    accountId: principal.accountId,
    sessionId: principal.sessionId,
    deviceId: principal.deviceId,
    familyId: principal.familyId,
    profileId: principal.profileId
  };
  const withdrawn = harness({
    rules: [rule('family.read')],
    proofs: [proof('family.read', subject, 1, 'withdrawn')]
  });
  assert.equal((await withdrawn.service.authorizeAuthenticated(principal, authenticatedOperation())).state, 'withdrawn');
  const stale = harness({
    rules: [rule('family.read', 1, true, 'retired'), rule('family.read', 2)],
    proofs: [proof('family.read', subject)]
  });
  const staleDecision = await stale.service.authorizeAuthenticated(principal, authenticatedOperation());
  assert.equal(staleDecision.state, 'stale');
  assert.equal(staleDecision.requiredRuleVersion, 2);
  const unknown = harness({ rules: [rule('family.read')], proofs: [{ ...proof('family.read', subject), valid: 'yes' }] });
  assert.equal((await unknown.service.authorizeAuthenticated(principal, authenticatedOperation())).state, 'required');
  await assert.rejects(
    unknown.service.authorizeAuthenticated(principal, authenticatedOperation({ operationType: 'client.invented' })),
    error => error.code === 'P9_OPERATION_TYPE_UNKNOWN'
  );
});

test('P9-R6-C L1 signup intent and Auth creation are distinct idempotent operations', async () => {
  const event = authEvent();
  const operationId = event.user.user_metadata.p9_operation_id;
  const preIdentitySubject = { preIdentityIntentId: operationId };
  const { service, engine } = harness({
    rules: [rule('auth.user.create.intent'), rule('auth.user.create')],
    proofs: [
      proof('auth.user.create.intent', preIdentitySubject),
      proof('auth.user.create', preIdentitySubject)
    ]
  });
  const hint = await service.authorizeSignupIntent({ operationId, ruleVersion: 1 });
  assert.equal(hint.state, 'granted');
  assert.equal(hint.operationId, `${operationId}:intent`);
  const created = await service.authorizeAuthUserCreated(event);
  const replay = await service.authorizeAuthUserCreated(event);
  assert.equal(created.state, 'granted');
  assert.deepEqual(replay, created);
  assert.equal(created.operationId, operationId);
  assert.equal((await engine.getOperationIntent(`${operationId}:intent`)).operationType, 'auth.user.create.intent');
  assert.equal((await engine.getOperationIntent(operationId)).operationType, 'auth.user.create');
  const differentUser = await service.authorizeAuthUserCreated(authEvent({
    operationId,
    userId: randomUUID()
  }));
  assert.equal(differentUser.state, 'denied');
  assert.equal(differentUser.reasonCode, 'P9_OPERATION_CONFLICT_CONTENT');
});

test('P9-R6-C L1 a client cannot select another rule or manufacture a signup grant', async () => {
  const event = authEvent();
  event.user.user_metadata.p9_rule_id = 'client-rule';
  event.user.user_metadata.p9_decision = { state: 'granted', allowed: true };
  const { service } = harness({
    rules: [{ ruleId: 'client-rule', operationType: 'auth.user.create', version: 1, required: false, status: 'current' }]
  });
  const decision = await service.authorizeAuthUserCreated(event);
  assert.equal(decision.state, 'not_configured');
  assert.equal(decision.ruleId, P9_OPERATION_RULE_IDS['auth.user.create']);
  assert.equal(decision.allowed, false);
});

test('P9-R6-C L1 signup rule change and proof withdrawal fail closed', async () => {
  const event = authEvent();
  const operationId = event.user.user_metadata.p9_operation_id;
  const subject = { preIdentityIntentId: operationId };
  const stale = harness({
    rules: [rule('auth.user.create', 1, true, 'retired'), rule('auth.user.create', 2)],
    proofs: [proof('auth.user.create', subject)]
  });
  const staleDecision = await stale.service.authorizeAuthUserCreated(event);
  assert.equal(staleDecision.state, 'stale');
  assert.equal(staleDecision.requiredRuleVersion, 2);
  const withdrawn = harness({
    rules: [rule('auth.user.create')],
    proofs: [proof('auth.user.create', subject, 1, 'withdrawn')]
  });
  assert.equal((await withdrawn.service.authorizeAuthUserCreated(event)).state, 'withdrawn');
});

test('P9-R6-C L1 completion content and scope come from the verified principal', () => {
  const content = completionDecisionContent(principal, {
    familyId: 'ffffffff-ffff-4fff-8fff-ffffffffffff',
    profileId: 'ffffffff-ffff-4fff-8fff-ffffffffffff',
    attemptId: 'attempt-1',
    quizId: 'quiz-1',
    quizVersion: 'version-1',
    answers: [{ questionId: 'q1', choiceId: 'c1' }],
    baseRevision: 4
  });
  assert.equal(content.familyId, principal.familyId);
  assert.equal(content.profileId, principal.profileId);
  assert.equal(Object.hasOwn(content, 'baseRevision'), false);
  assert.equal(canonicalizeDecisionJson(content).includes('ffffffff'), false);
});

test('P9-R6-C L1 Standard Webhooks verifies the exact raw body and timestamp', () => {
  const rawBody = JSON.stringify(authEvent());
  const headers = signature(rawBody);
  assert.equal(verifyStandardWebhook(rawBody, headers, SECRET, { now: NOW }), true);
  assert.equal(verifyStandardWebhook(rawBody + ' ', headers, SECRET, { now: NOW }), false);
  assert.equal(verifyStandardWebhook(rawBody, { ...headers, 'webhook-signature': 'v1,AAAA' }, SECRET, { now: NOW }), false);
  assert.throws(() => verifyStandardWebhook(rawBody, headers, SECRET, { now: NOW + 301000 }), /tolerance/);
  assert.throws(() => verifyStandardWebhook(rawBody, headers, '', { now: NOW }), /not configured|invalid webhook secret format/);
});

test('P9-R6-C L1 Auth hook allows only a verified granted decision', async () => {
  const event = authEvent();
  const operationId = event.user.user_metadata.p9_operation_id;
  const subject = { preIdentityIntentId: operationId };
  const { service } = harness({
    rules: [rule('auth.user.create')],
    proofs: [proof('auth.user.create', subject)]
  });
  const hook = createBeforeUserCreatedHook({ service, secrets: SECRET, now: () => NOW });
  const rawBody = JSON.stringify(event);
  const allowed = await hook.handle(rawBody, signature(rawBody));
  assert.deepEqual(allowed, { status: 200, body: {} });
  const tampered = await hook.handle(rawBody.replace('true', 'false'), signature(rawBody));
  assert.equal(tampered.status, 403);
  assert.equal(tampered.body.error.message, 'p9_authorization_refused');
  const badSignature = await hook.handle(rawBody, { ...signature(rawBody), 'webhook-signature': 'v1,AAAA' });
  assert.equal(badSignature.status, 403);
});

test('P9-R6-C L1 Auth hook refuses default, stale, malformed and unconfigured requests without internal details', async () => {
  const event = authEvent();
  const rawBody = JSON.stringify(event);
  const empty = createBeforeUserCreatedHook({
    service: harness().service,
    secrets: SECRET,
    now: () => NOW
  });
  const refused = await empty.handle(rawBody, signature(rawBody));
  assert.equal(refused.status, 403);
  assert.equal(JSON.stringify(refused).includes('P9_RULE_NOT_CONFIGURED'), false);
  const missingSecret = createBeforeUserCreatedHook({ service: harness().service, secrets: '', now: () => NOW });
  assert.equal((await missingSecret.handle(rawBody, signature(rawBody))).status, 500);
  const malformed = await empty.handle('{', signature('{'));
  assert.equal(malformed.status, 403);
  const staleEvent = authEvent({ ruleVersion: 1 });
  const staleService = harness({
    rules: [rule('auth.user.create', 1, true, 'retired'), rule('auth.user.create', 2)]
  }).service;
  const staleHook = createBeforeUserCreatedHook({ service: staleService, secrets: SECRET, now: () => NOW });
  const staleRaw = JSON.stringify(staleEvent);
  assert.equal((await staleHook.handle(staleRaw, signature(staleRaw))).status, 403);
});

test('P9-R6-C L1 a transaction failure leaves no partial Auth intent', async () => {
  const event = authEvent();
  const operationId = event.user.user_metadata.p9_operation_id;
  const subject = { preIdentityIntentId: operationId };
  const { service, engine } = harness({
    rules: [rule('auth.user.create')],
    proofs: [proof('auth.user.create', subject)],
    beforeCommit: async () => { throw new Error('synthetic rollback'); }
  });
  const decision = await service.authorizeAuthUserCreated(event);
  assert.equal(decision.state, 'unknown');
  assert.equal(decision.allowed, false);
  assert.equal(await engine.getOperationIntent(operationId), null);
});

function sagaHarness(options = {}) {
  const subject = { accountId: principal.accountId, sessionId: principal.sessionId };
  const context = harness({
    rules: [rule('family.read')],
    proofs: [proof('family.read', subject)],
    ...options
  });
  const operation = {
    operationId: `operation-${randomUUID()}`,
    operationType: 'family.read',
    ruleVersion: 1,
    content: { method: 'GET', path: '/family/snapshot' }
  };
  return { ...context, subject, identity: { ...subject, familyId: null }, operation };
}

test('P9-R6-C L1 saga commits the granted decision and business result in one transaction', async () => {
  const { service, engine, identity, operation } = sagaHarness();
  let calls = 0;
  const outcome = await service.runAuthenticatedTransaction(identity, operation, {
    deviceId: null,
    profileId: null
  }, async () => {
    calls += 1;
    return { applied: true };
  });
  assert.equal(outcome.decision.state, 'granted');
  assert.equal(outcome.contentHashMatches, true);
  assert.deepEqual(outcome.result, { applied: true });
  assert.equal(calls, 1);
  assert.equal((await engine.getOperationIntent(operation.operationId)).initialDecision.state, 'granted');
});

test('P9-R6-C L1 saga refusal and hash mismatch never invoke business', async () => {
  const empty = harness();
  const subject = { accountId: principal.accountId, sessionId: principal.sessionId };
  const operation = {
    operationId: `operation-${randomUUID()}`,
    operationType: 'family.read',
    ruleVersion: 1,
    content: { method: 'GET', path: '/family/snapshot' }
  };
  let refusedCalls = 0;
  const refused = await empty.service.runAuthenticatedTransaction({ ...subject, familyId: null }, operation, {
    deviceId: null,
    profileId: null
  }, async () => { refusedCalls += 1; });
  assert.equal(refused.decision.state, 'not_configured');
  assert.equal(refused.result, undefined);
  assert.equal(refusedCalls, 0);
  assert.equal((await empty.engine.getOperationIntent(operation.operationId)).initialDecision.state, 'not_configured');

  const granted = sagaHarness();
  let mismatchCalls = 0;
  const mismatch = await granted.service.runAuthenticatedTransaction(granted.identity, granted.operation, {
    deviceId: null,
    profileId: null,
    expectedContentHash: '0'.repeat(64)
  }, async () => { mismatchCalls += 1; });
  assert.equal(mismatch.decision.state, 'granted');
  assert.equal(mismatch.contentHashMatches, false);
  assert.equal(mismatch.result, undefined);
  assert.equal(mismatchCalls, 0);
  assert.equal((await granted.engine.getOperationIntent(granted.operation.operationId)).initialDecision.state, 'granted');
});

test('P9-R6-C L1 saga business failure rolls back the granted intent', async () => {
  const { service, engine, identity, operation } = sagaHarness();
  await assert.rejects(service.runAuthenticatedTransaction(identity, operation, {
    deviceId: null,
    profileId: null
  }, async () => { throw new Error('synthetic business rollback'); }), /synthetic business rollback/);
  assert.equal(await engine.getOperationIntent(operation.operationId), null);
});

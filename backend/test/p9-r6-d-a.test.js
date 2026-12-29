import assert from 'node:assert/strict';
import test from 'node:test';
import { randomUUID } from 'node:crypto';
import { createAuthenticator, hasRealEmailConfirmationProof } from '../src/auth.js';
import {
  createFamilyInTransaction,
  createProfileInTransaction,
  PROFILE_LEVELS,
  setProfileLevelInTransaction
} from '../src/family.js';
import { P9_OPERATION_RULE_IDS, createP9AuthorizationService } from '../src/p9-authorization.js';
import { createDecisionEngine, createMemoryRepository } from '../src/p9-decision-engine.js';

const ACCOUNT = '11111111-1111-4111-8111-111111111111';
const SESSION = '22222222-2222-4222-8222-222222222222';
const OTHER_SESSION = '33333333-3333-4333-8333-333333333333';
const FAMILY = '44444444-4444-4444-8444-444444444444';
const DEVICE = '55555555-5555-4555-8555-555555555555';
const PROFILE = '66666666-6666-4666-8666-666666666666';

function rule(operationType) {
  return {
    ruleId: P9_OPERATION_RULE_IDS[operationType],
    operationType,
    version: 1,
    required: true,
    status: 'current'
  };
}

function proof(operationType, subject) {
  return {
    proofId: `proof-${randomUUID()}`,
    operationType,
    ruleId: P9_OPERATION_RULE_IDS[operationType],
    subject,
    ruleVersion: 1,
    valid: true,
    state: 'granted'
  };
}

function harness({ granted = false } = {}) {
  const subject = { accountId: ACCOUNT, sessionId: SESSION };
  const repository = createMemoryRepository({
    rules: granted ? [rule('family.create')] : [],
    proofs: granted ? [proof('family.create', subject)] : []
  });
  const engine = createDecisionEngine({ repository });
  const service = createP9AuthorizationService({ engine, sql: async () => [], repository });
  return { engine, service, subject };
}

function operation() {
  return {
    operationId: `operation-${randomUUID()}`,
    operationType: 'family.create',
    ruleVersion: 1,
    content: { name: 'Famille synthetic' }
  };
}

function familyStateTx(state) {
  return async (strings, ...values) => {
    const query = strings.join(' ').replace(/\s+/g, ' ').trim();
    if (query.includes('pg_advisory_xact_lock')) return [];
    if (query.includes('flamquiz.session_devices')) return [state.session];
    if (query.includes('select family_id from flamquiz.families')) return state.family ? [state.family] : [];
    if (query.includes('insert into flamquiz.families')) {
      state.family = { family_id: FAMILY, name: values[1], created_at: '2026-12-29T12:00:00.000Z' };
      state.familyRevision = 0;
      return [state.family];
    }
    if (query.includes('insert into flamquiz.family_aggregates')) return [];
    if (query.includes('select revision from flamquiz.family_aggregates')) {
      return [{ revision: String(state.familyRevision) }];
    }
    if (query.includes('select revision, projection from flamquiz.profile_aggregates')) {
      return state.profile ? [{ revision: String(state.profileRevision), projection: null }] : [];
    }
    if (query.includes('insert into flamquiz.profiles')) {
      state.profile = {
        profile_id: PROFILE,
        family_id: values[0],
        display_name: values[1],
        status: 'active',
        level: values[2],
        created_at: '2026-12-29T12:00:00.000Z'
      };
      return [state.profile];
    }
    if (query.includes('insert into flamquiz.profile_aggregates')) {
      state.profileRevision = 0;
      return [];
    }
    if (query.includes('select level from flamquiz.profiles')) {
      return state.profile ? [{ level: state.profile.level }] : [];
    }
    if (query.startsWith('update flamquiz.profiles set level')) {
      state.profile.level = values[0];
      return [{ level: values[0] }];
    }
    if (query.startsWith('update flamquiz.profile_aggregates')) {
      const [nextRevision, , , currentRevision] = values;
      if (state.profileRevision !== currentRevision) return [];
      state.profileRevision = nextRevision;
      return [{ revision: nextRevision }];
    }
    if (query.startsWith('update flamquiz.family_aggregates')) {
      const [nextRevision, , currentRevision] = values;
      if (state.familyRevision !== currentRevision) return [];
      state.familyRevision = nextRevision;
      return [{ revision: nextRevision }];
    }
    throw new Error(`unexpected synthetic query: ${query}`);
  };
}

test('P9-R6-D-A L1 dedicated operation types have fixed server rule mappings', async () => {
  const expected = {
    'account.adult.provision': 'p9-account-adult-provision',
    'account.conversion.start': 'p9-account-conversion-start',
    'account.conversion.status': 'p9-account-conversion-status',
    'account.conversion.complete': 'p9-account-conversion-complete',
    'family.create': 'p9-family-create',
    'profile.create': 'p9-profile-create',
    'profile.level.change': 'p9-profile-level-change'
  };
  for (const [operationType, ruleId] of Object.entries(expected)) {
    assert.equal(P9_OPERATION_RULE_IDS[operationType], ruleId);
  }
  assert.equal(new Set(Object.values(expected)).size, Object.keys(expected).length);
  const { service, subject } = harness({ granted: true });
  const decision = await service.authorizeAuthenticated(subject, {
    ...operation(),
    ruleId: 'client-arbitrary-rule'
  });
  assert.equal(decision.state, 'granted');
  assert.equal(decision.ruleId, 'p9-family-create');
  assert.deepEqual(PROFILE_LEVELS, new Set(['6e', 'Seconde']));
});

test('P9-R6-D-A L1 refusal and hash mismatch never invoke family business', async () => {
  const refused = harness();
  let refusedCalls = 0;
  const refusedOutcome = await refused.service.runAuthenticatedTransaction(refused.subject, operation(), {
    deviceId: null,
    profileId: null
  }, async () => { refusedCalls += 1; });
  assert.equal(refusedOutcome.decision.state, 'not_configured');
  assert.equal(refusedCalls, 0);

  const granted = harness({ granted: true });
  let mismatchCalls = 0;
  const mismatch = await granted.service.runAuthenticatedTransaction(granted.subject, operation(), {
    deviceId: null,
    profileId: null,
    expectedContentHash: '0'.repeat(64)
  }, async () => { mismatchCalls += 1; });
  assert.equal(mismatch.decision.state, 'granted');
  assert.equal(mismatch.contentHashMatches, false);
  assert.equal(mismatchCalls, 0);
});

test('P9-R6-D-A L1 family business failure rolls back the P9 intention', async () => {
  const { service, engine, subject } = harness({ granted: true });
  const input = operation();
  await assert.rejects(service.runAuthenticatedTransaction(subject, input, {
    deviceId: null,
    profileId: null
  }, async () => { throw new Error('synthetic family rollback'); }), /synthetic family rollback/);
  assert.equal(await engine.getOperationIntent(input.operationId), null);
});

test('P9-R6-D-A L1 replay is stable and the same operation cannot change scope', async () => {
  const { service, engine, subject } = harness({ granted: true });
  const input = operation();
  const first = await service.authorizeAuthenticated(subject, input);
  const replay = await service.authorizeAuthenticated(subject, input);
  assert.equal(first.state, 'granted');
  assert.deepEqual(replay, first);
  const conflict = await service.authorizeAuthenticated({ ...subject, sessionId: OTHER_SESSION }, input);
  assert.equal(conflict.state, 'denied');
  assert.equal(conflict.reasonCode, 'P9_OPERATION_CONFLICT_SCOPE');
  assert.equal((await engine.getOperationIntent(input.operationId)).subject.sessionId, SESSION);
});

test('P9-R6-D-A L1 revoked session or device never invokes business', async () => {
  const { service, subject } = harness({ granted: true });
  let calls = 0;
  const business = async () => { calls += 1; };
  await assert.rejects(service.runAuthenticatedTransaction(subject, operation(), {
    deviceId: DEVICE,
    profileId: null
  }, business), error => error.code === 'DEVICE_REVOKED');
  assert.equal(calls, 0);
});

test('P9-R6-D-A L1 adult provisioning refuses unconfirmed or unauthenticated identities before mutation', async () => {
  const authenticator = createAuthenticator({
    sql: async () => [],
    supabaseUrl: 'http://127.0.0.1:9',
    serviceRoleKey: 'synthetic-unit-test-key'
  });
  const principal = {
    kind: 'adult_candidate',
    accountId: ACCOUNT,
    user: {
      is_anonymous: false,
      email: 'parent@example.test',
      email_confirmed_at: '2026-12-29T12:00:00.000Z'
    },
    tokenIsAnonymous: false,
    authMethods: ['password']
  };
  const tx = async () => { throw new Error('unexpected mutation'); };
  await assert.rejects(authenticator.provisionAdultInTransaction(tx, {
    ...principal,
    user: { ...principal.user, email_confirmed_at: null }
  }), error => error.code === 'EMAIL_CONFIRMATION_REQUIRED');
  await assert.rejects(authenticator.provisionAdultInTransaction(tx, {
    ...principal,
    user: { ...principal.user, is_anonymous: true }
  }), error => error.code === 'ADULT_IDENTITY_REQUIRED');
  await assert.rejects(authenticator.provisionAdultInTransaction(tx, {
    ...principal,
    tokenIsAnonymous: true
  }), error => error.code === 'ADULT_REAUTH_REQUIRED');
  await assert.rejects(authenticator.provisionAdultInTransaction(tx, {
    ...principal,
    authMethods: []
  }), error => error.code === 'ADULT_REAUTH_REQUIRED');
});

test('P9-R6-D-A L1 profile CAS, replay, unchanged level and real level change preserve revisions', async () => {
  const state = {
    session: { session_status: 'active', device_status: 'active' },
    family: { family_id: FAMILY, name: 'Famille', created_at: '2026-12-29T12:00:00.000Z' },
    familyRevision: 2,
    profile: null,
    profileRevision: null
  };
  const tx = familyStateTx(state);
  const principal = {
    kind: 'adult',
    familyId: FAMILY,
    profileId: PROFILE,
    accountId: ACCOUNT,
    sessionId: SESSION,
    deviceId: DEVICE
  };
  const input = { displayName: 'Profil', level: '6e', baseRevision: 1 };
  await assert.rejects(createProfileInTransaction(tx, principal, input), error => error.code === 'FAMILY_REVISION_CONFLICT');
  assert.equal(state.profile, null);
  const created = await createProfileInTransaction(tx, principal, { ...input, baseRevision: 2 });
  assert.equal(created.profile_id, PROFILE);
  assert.equal(state.familyRevision, 3);
  assert.equal(state.profileRevision, 0);
  await assert.rejects(createProfileInTransaction(tx, principal, { ...input, baseRevision: 2 }), error => error.code === 'FAMILY_REVISION_CONFLICT');
  assert.equal(state.familyRevision, 3);
  await assert.rejects(setProfileLevelInTransaction(tx, principal, { level: 'Seconde', baseRevision: 1 }), error => error.code === 'PROFILE_REVISION_CONFLICT');
  assert.equal(state.profile.level, '6e');
  const unchanged = await setProfileLevelInTransaction(tx, principal, { level: '6e', baseRevision: 0 });
  assert.deepEqual(unchanged, { level: '6e', revision: 0, familyRevision: 3, unchanged: true });
  const changed = await setProfileLevelInTransaction(tx, principal, { level: 'Seconde', baseRevision: 0 });
  assert.deepEqual(changed, { level: 'Seconde', revision: 1, familyRevision: 4, unchanged: false });
  assert.equal(state.profile.level, 'Seconde');
  await assert.rejects(setProfileLevelInTransaction(tx, principal, { level: 'Terminale', baseRevision: 1 }), error => error.code === 'INVALID_OPERATION');
  assert.equal(state.profile.level, 'Seconde');
  assert.equal(state.profileRevision, 1);
  assert.equal(state.familyRevision, 4);
});

test('P9-R6-D-A L1 family name length is checked after trimming and replay cannot duplicate', async () => {
  const principal = {
    kind: 'adult',
    familyId: null,
    accountId: ACCOUNT,
    sessionId: SESSION,
    deviceId: DEVICE
  };
  const families = [];
  const tx = async (strings, ...values) => {
    const query = strings.join(' ');
    if (query.includes('pg_advisory_xact_lock')) return [];
    if (query.includes('flamquiz.session_devices')) {
      return [{ session_status: 'active', device_status: 'active' }];
    }
    if (query.includes('select family_id from flamquiz.families')) return families;
    if (query.includes('insert into flamquiz.families')) {
      const family = { family_id: FAMILY, name: values[1], created_at: '2026-12-29T12:00:00.000Z' };
      families.push(family);
      return [family];
    }
    if (query.includes('insert into flamquiz.family_aggregates')) return [];
    throw new Error(`unexpected synthetic query: ${query}`);
  };
  const options = { provisionAdult: async () => {} };
  const family = await createFamilyInTransaction(tx, principal, { name: ` ${'F'.repeat(100)} ` }, options);
  assert.equal(family.name, 'F'.repeat(100));
  await assert.rejects(
    createFamilyInTransaction(tx, principal, { name: 'F'.repeat(101) }, options),
    error => error.code === 'INVALID_OPERATION'
  );
  await assert.rejects(
    createFamilyInTransaction(tx, principal, { name: 'Autre famille' }, options),
    error => error.code === 'FAMILY_ALREADY_EXISTS'
  );
  assert.equal(families.length, 1);
});

test('P9-R6-D-A L1 adult finalization requires matching confirmed email, OTP and a new session', () => {
  const intent = { email: 'parent@example.test', original_session_id: SESSION };
  const identity = {
    user: {
      email: 'Parent@Example.Test',
      email_confirmed_at: '2026-12-29T12:00:00.000Z',
      is_anonymous: false
    },
    tokenIsAnonymous: false,
    authMethods: ['otp'],
    sessionId: OTHER_SESSION
  };
  assert.equal(hasRealEmailConfirmationProof(identity, intent), true);
  assert.equal(hasRealEmailConfirmationProof({ ...identity, user: { ...identity.user, email_confirmed_at: null } }, intent), false);
  assert.equal(hasRealEmailConfirmationProof({ ...identity, user: { ...identity.user, email: 'other@example.test' } }, intent), false);
  assert.equal(hasRealEmailConfirmationProof({ ...identity, user: { ...identity.user, is_anonymous: true } }, intent), false);
  assert.equal(hasRealEmailConfirmationProof({ ...identity, tokenIsAnonymous: true }, intent), false);
  assert.equal(hasRealEmailConfirmationProof({ ...identity, authMethods: ['password'] }, intent), false);
  assert.equal(hasRealEmailConfirmationProof({ ...identity, sessionId: SESSION }, intent), false);
});

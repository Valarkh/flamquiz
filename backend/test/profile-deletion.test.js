import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createProfileDeletionService, PROFILE_DELETION_CONFIRMATION } from '../src/profile-deletion.js';

const accountId = '11111111-1111-4111-8111-111111111111';
const familyId = '22222222-2222-4222-8222-222222222222';
const profileId = '33333333-3333-4333-8333-333333333333';
const deletionId = '44444444-4444-4444-8444-444444444444';
const principal = { accountId, familyId, sessionId: '55555555-5555-4555-8555-555555555555', deviceId: '66666666-6666-4666-8666-666666666666' };
const body = {
  deletionId,
  displayName: 'Alice',
  confirmation: PROFILE_DELETION_CONFIRMATION,
  reauthPassword: 'parent-pass-123',
  baseRevision: 2
};

function fakeSql(handler, events = []) {
  const query = (strings, ...values) => {
    const text = strings.join(' ').replace(/\s+/g, ' ').trim();
    events.push({ text, values });
    return handler(text, values);
  };
  query.begin = async callback => {
    events.push({ text: 'BEGIN', values: [] });
    try {
      const result = await callback(query);
      events.push({ text: 'COMMIT', values: [] });
      return result;
    } catch (error) {
      events.push({ text: 'ROLLBACK', values: [] });
      throw error;
    }
  };
  return query;
}

function deletionRow(hash = 'a'.repeat(64)) {
  return {
    deletion_id: deletionId,
    family_id: familyId,
    profile_id: profileId,
    deleted_by: accountId,
    request_hash: hash,
    family_revision: 3,
    created_at: new Date('2027-01-01T00:00:00.000Z')
  };
}

function successfulHandler(text) {
  if (text.includes('from flamquiz.session_devices')) return [{ session_status: 'active', device_status: 'active' }];
  if (text.includes('from flamquiz.profile_deletions')) return [];
  if (text.includes('from flamquiz.profiles')) return [{ profile_id: profileId, family_id: familyId, display_name: 'Alice', status: 'active' }];
  if (text.includes('from flamquiz.profile_aggregates')) return [{ revision: 0 }];
  if (text.includes('from flamquiz.family_aggregates')) return [{ revision: 2 }];
  if (text.includes('from flamquiz.ai_generations')) return [];
  if (text.includes('from flamquiz.profile_ai_usage')) return [];
  if (text.includes('from flamquiz.guest_ai_allocations')) return [];
  if (text.startsWith('select s.submission_id')) return [];
  if (text.startsWith('insert into flamquiz.profile_deletions')) return [deletionRow()];
  if (text.startsWith('delete from flamquiz.profiles')) return [{ profile_id: profileId }];
  if (text.startsWith('update flamquiz.family_aggregates')) return [{ revision: 3 }];
  return [];
}

function makeService(handler = successfulHandler, events = [], beforeStage = async () => {}) {
  return createProfileDeletionService({
    sql: fakeSql(handler, events),
    reauthParent: async () => true,
    beforeStage
  });
}

test('M184 L1 suppression uses the dependency order and increments family revision once', async () => {
  const events = [];
  const result = await makeService(successfulHandler, events).deleteProfile(principal, profileId, body);
  assert.equal(result.duplicate, false);
  assert.equal(result.familyRevision, 3);
  assert.equal(result.counts.profiles, 1);
  const deletes = events.filter(event => event.text.startsWith('delete from')).map(event => event.text.match(/^delete from ([^ ]+)/)[1]);
  assert.deepEqual(deletes, [
    'flamquiz.reward_events',
    'flamquiz.receipts',
    'flamquiz.conflicts',
    'flamquiz.profile_badges',
    'flamquiz.attempts',
    'flamquiz.operations',
    'flamquiz.ai_generations',
    'flamquiz.profile_ai_usage',
    'flamquiz.profile_pin_devices',
    'flamquiz.profile_pin_credentials',
    'flamquiz.profile_documents',
    'flamquiz.quiz_versions',
    'flamquiz.profile_aggregates',
    'flamquiz.guest_ai_allocations',
    'flamquiz.guest_profiles',
    'flamquiz.profiles'
  ]);
  assert.equal(events.filter(event => event.text.startsWith('update flamquiz.family_aggregates')).length, 1);
  assert.equal(events.at(-1).text, 'COMMIT');
});

test('M184 L1 same deletionId is idempotent without another deletion or revision', async () => {
  const hash = createHash('sha256').update(JSON.stringify({
    familyId,
    profileId,
    displayName: body.displayName,
    confirmation: body.confirmation,
    baseRevision: body.baseRevision
  })).digest('hex');
  const row = { ...deletionRow(hash), family_revision: 7 };
  const events = [];
  const handler = text => {
    if (text.includes('from flamquiz.profile_deletions') && text.includes('where deletion_id')) return [row];
    if (text.includes('from flamquiz.family_aggregates')) return [{ revision: 7 }];
    return successfulHandler(text);
  };
  const result = await makeService(handler, events).deleteProfile(principal, profileId, body);
  assert.equal(result.duplicate, true);
  assert.equal(result.familyRevision, 7);
  assert.equal(events.some(event => event.text.startsWith('delete from')), false);
  assert.equal(events.some(event => event.text.startsWith('update flamquiz.family_aggregates')), false);
});

test('M184 L1 invalid confirmation does not reauthenticate or open a transaction', async () => {
  let reauthCalls = 0;
  const events = [];
  const service = createProfileDeletionService({
    sql: fakeSql(successfulHandler, events),
    reauthParent: async () => { reauthCalls += 1; return true; }
  });
  await assert.rejects(service.deleteProfile(principal, profileId, { ...body, confirmation: 'NON' }), error => error.code === 'PROFILE_CONFIRMATION_REQUIRED');
  assert.equal(reauthCalls, 0);
  assert.equal(events.length, 0);
});

test('M184 L1 foreign, missing and stale targets are refused before deletion', async () => {
  const cases = [
    {
      code: 'PROFILE_FORBIDDEN',
      handler: text => text.includes('from flamquiz.profiles')
        ? [{ profile_id: profileId, family_id: '99999999-9999-4999-8999-999999999999', display_name: 'Alice', status: 'active' }]
        : successfulHandler(text),
      input: body
    },
    {
      code: 'PROFILE_NOT_FOUND',
      handler: text => text.includes('from flamquiz.profiles') ? [] : successfulHandler(text),
      input: body
    },
    {
      code: 'FAMILY_REVISION_CONFLICT',
      handler: successfulHandler,
      input: { ...body, baseRevision: 1 }
    }
  ];
  for (const item of cases) {
    const events = [];
    await assert.rejects(makeService(item.handler, events).deleteProfile(principal, profileId, item.input), error => error.code === item.code);
    assert.equal(events.some(event => event.text.startsWith('delete from')), false, item.code);
    assert.equal(events.at(-1).text, 'ROLLBACK', item.code);
  }
});

test('M184 L1 active generation and shared editorial content block deletion', async () => {
  const cases = [
    {
      code: 'PROFILE_OPERATION_IN_PROGRESS',
      handler: text => text.includes('from flamquiz.ai_generations') ? [{ generation_id: 'gen-active' }] : successfulHandler(text)
    },
    {
      code: 'PROFILE_SHARED_CONTENT_PRESENT',
      handler: text => text.startsWith('select s.submission_id') ? [{ id: deletionId }] : successfulHandler(text)
    }
  ];
  for (const item of cases) {
    const events = [];
    await assert.rejects(makeService(item.handler, events).deleteProfile(principal, profileId, body), error => error.code === item.code);
    assert.equal(events.some(event => event.text.startsWith('delete from')), false, item.code);
  }
});

test('M184 L1 injected server failure rolls back and returns a sanitized retryable error', async () => {
  const events = [];
  const service = makeService(successfulHandler, events, async stage => {
    if (stage === 'before_commit') throw new Error('sensitive-detail');
  });
  await assert.rejects(service.deleteProfile(principal, profileId, body), error => {
    assert.equal(error.code, 'PROFILE_DELETION_FAILED');
    assert.equal(error.status, 503);
    assert.equal(error.retryable, true);
    assert.equal(String(error.message).includes('sensitive-detail'), false);
    return true;
  });
  assert.equal(events.at(-1).text, 'ROLLBACK');
  assert.equal(events.some(event => event.text === 'COMMIT'), false);
});

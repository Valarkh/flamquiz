import test from 'node:test';
import assert from 'node:assert/strict';
import { createGuestErasureService, GuestErasureError } from '../src/guest-erasure.js';

const accountId = '11111111-1111-4111-8111-111111111111';
const familyId = '22222222-2222-4222-8222-222222222222';
const profileId = '33333333-3333-4333-8333-333333333333';

function fakeSql(handler, events = []) {
  const query = (strings, ...values) => {
    const text = strings.join(' ').replace(/\s+/g, ' ').trim();
    events.push({ text, values });
    return handler(text, values);
  };
  query.begin = async callback => {
    events.push({ text: 'BEGIN', values: [] });
    try {
      const value = await callback(query);
      events.push({ text: 'COMMIT', values: [] });
      return value;
    } catch (error) {
      events.push({ text: 'ROLLBACK', values: [] });
      throw error;
    }
  };
  return query;
}

function successfulHandler(text) {
  if (text.startsWith('select') && text.includes('from flamquiz.account_identities')) return [{ kind: 'guest', state: 'guest_active' }];
  if (text.startsWith('select') && text.includes('from auth.users')) return [{ id: accountId, is_anonymous: true }];
  if (text.startsWith('select') && text.includes('from flamquiz.parent_accounts')) return [];
  if (text.startsWith('select') && text.includes('from flamquiz.families')) return [{ family_id: familyId }];
  if (text.startsWith('select') && text.includes('from flamquiz.profiles')) return [{ profile_id: profileId }];
  if (text.startsWith('select') && text.includes('from flamquiz.guest_profiles')) {
    return text.includes('account_id <>') ? [] : [{ family_id: familyId, profile_id: profileId }];
  }
  if (text.startsWith('select') && text.includes('from flamquiz.conversion_intents')) return [];
  if (text.startsWith('select') && text.includes('from flamquiz.ai_generations')) return [];
  if (text.startsWith('select') && text.includes('from flamquiz.guest_ai_allocations')) return [];
  if (text.startsWith('delete from auth.users')) return [{ id: accountId }];
  return [];
}

test('P9-R5 L1 target validation happens before any database transaction', async () => {
  let calls = 0;
  const sql = fakeSql(() => { calls += 1; return []; });
  const service = createGuestErasureService({ sql });
  for (const value of [null, '', 42, 'not-a-uuid', `${accountId}${accountId}`]) {
    assert.deepEqual(await service.purgeGuestAccount(value), { ok: false, status: 'invalid_target', code: 'GUEST_IDENTITY_INVALID' });
  }
  assert.equal(calls, 0);
});

test('P9-R5 L1 successful purge uses the documented dependency order', async () => {
  const events = [];
  const service = createGuestErasureService({ sql: fakeSql(successfulHandler, events) });
  const result = await service.purgeGuestAccount(accountId);
  assert.equal(result.ok, true);
  assert.equal(result.status, 'purged');
  assert.equal(result.counts.auth_user, 1);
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
    'flamquiz.profiles',
    'flamquiz.conversion_intents',
    'flamquiz.family_aggregates',
    'flamquiz.families',
    'flamquiz.session_devices',
    'flamquiz.devices',
    'flamquiz.account_identities',
    'auth.users'
  ]);
  assert.equal(events.at(-1).text, 'COMMIT');
  assert.equal(events.some(event => event.text.includes("set_config('flamquiz.allow_purge', 'on', true)")), true);
});

test('P9-R5 L1 adult, converted, shared and active-operation targets are refused before deletion', async () => {
  const cases = [
    {
      name: 'adult',
      expected: ['adult_forbidden', 'ADULT_ERASURE_FORBIDDEN'],
      handler: text => text.startsWith('select') && text.includes('from flamquiz.account_identities') ? [{ kind: 'adult', state: 'adult_finalized' }] : successfulHandler(text)
    },
    {
      name: 'converted Auth user',
      expected: ['conversion_forbidden', 'CONVERTED_GUEST_ERASURE_FORBIDDEN'],
      handler: text => text.startsWith('select') && text.includes('from auth.users') ? [{ id: accountId, is_anonymous: false }] : successfulHandler(text)
    },
    {
      name: 'shared family',
      expected: ['ambiguous_scope', 'GUEST_SCOPE_AMBIGUOUS'],
      handler: text => text.startsWith('select') && text.includes('from flamquiz.profiles') ? [{ profile_id: profileId }, { profile_id: '44444444-4444-4444-8444-444444444444' }] : successfulHandler(text)
    },
    {
      name: 'active generation',
      expected: ['operation_in_progress', 'GUEST_OPERATION_IN_PROGRESS'],
      handler: text => text.startsWith('select') && text.includes('from flamquiz.ai_generations') ? [{ generation_id: 'generation' }] : successfulHandler(text)
    },
    {
      name: 'reserved units',
      expected: ['operation_in_progress', 'GUEST_OPERATION_IN_PROGRESS'],
      handler: text => text.startsWith('select') && text.includes('from flamquiz.guest_ai_allocations') ? [{ reserved_units: 1, transfer_reserved_units: 0 }] : successfulHandler(text)
    },
    {
      name: 'orphaned profile reservation',
      expected: ['operation_in_progress', 'GUEST_OPERATION_IN_PROGRESS'],
      handler: text => text.startsWith('select') && text.includes('from flamquiz.profile_ai_usage') ? [{ reserved_units: 1 }] : successfulHandler(text)
    },
    {
      name: 'new conversion intent',
      expected: ['conversion_forbidden', 'CONVERTED_GUEST_ERASURE_FORBIDDEN'],
      handler: text => text.startsWith('select') && text.includes('from flamquiz.conversion_intents') ? [{ state: 'conversion_intent_created' }] : successfulHandler(text)
    }
  ];
  for (const item of cases) {
    const events = [];
    const service = createGuestErasureService({ sql: fakeSql(item.handler, events) });
    const result = await service.purgeGuestAccount(accountId);
    assert.equal(result.ok, false, item.name);
    assert.equal(result.status, item.expected[0], item.name);
    assert.equal(result.code, item.expected[1], item.name);
    assert.equal(events.some(event => event.text.startsWith('delete from')), false, item.name);
    assert.equal(events.at(-1).text, 'COMMIT', item.name);
  }
});

test('P9-R5 L1 absence is stable and does not fabricate a purge receipt', async () => {
  const service = createGuestErasureService({
    sql: fakeSql(text => text.startsWith('select') && text.includes('from flamquiz.account_identities') ? [] : text.startsWith('select') && text.includes('from auth.users') ? [] : successfulHandler(text))
  });
  for (let index = 0; index < 2; index += 1) {
    assert.deepEqual(await service.purgeGuestAccount(accountId), { ok: false, status: 'already_absent', code: 'GUEST_IDENTITY_NOT_FOUND' });
  }
});

test('P9-R5 L1 injected failure after Auth deletion rolls back and sanitizes details', async () => {
  const events = [];
  const service = createGuestErasureService({
    sql: fakeSql(successfulHandler, events),
    beforeStage: async stage => {
      if (stage === 'before_commit') throw new Error('synthetic-secret-detail');
    }
  });
  await assert.rejects(service.purgeGuestAccount(accountId), error => {
    assert.ok(error instanceof GuestErasureError);
    assert.equal(error.code, 'PURGE_FAILED');
    assert.equal(error.cause, undefined);
    assert.equal(JSON.stringify(error).includes('synthetic-secret-detail'), false);
    assert.equal(String(error.message).includes('synthetic-secret-detail'), false);
    return true;
  });
  assert.equal(events.some(event => event.text.startsWith('delete from auth.users')), true);
  assert.equal(events.at(-1).text, 'ROLLBACK');
});

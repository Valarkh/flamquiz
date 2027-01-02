import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanupGuestBrowser, indexedDBNamesForGuest } from '../src/guest-erasure.js';

const target = {
  accountId: '11111111-1111-4111-8111-111111111111',
  familyId: '22222222-2222-4222-8222-222222222222',
  profileId: '33333333-3333-4333-8333-333333333333',
  deviceId: 'device-target',
  conversionIntentId: '44444444-4444-4444-8444-444444444444',
  indexedDBNames: [],
  cacheNames: ['flamquiz-target-cache'],
  serviceWorkerScopes: ['http://127.0.0.1:4173/target/']
};
const witness = {
  accountId: '55555555-5555-4555-8555-555555555555',
  familyId: '66666666-6666-4666-8666-666666666666',
  profileId: '77777777-7777-4777-8777-777777777777',
  deviceId: 'device-witness'
};
const supabaseUrl = 'http://127.0.0.1:54321';

class MemoryStorage {
  constructor(entries = {}) { this.values = new Map(Object.entries(entries)); }
  get length() { return this.values.size; }
  key(index) { return [...this.values.keys()][index] ?? null; }
  getItem(key) { return this.values.has(key) ? this.values.get(key) : null; }
  setItem(key, value) { this.values.set(key, String(value)); }
  removeItem(key) { this.values.delete(key); }
}

function token(subject, issuer = `${supabaseUrl}/auth/v1`) {
  const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
  return `${encode({ alg: 'none' })}.${encode({ sub: subject, iss: issuer })}.signature`;
}

function authValue(accountId, issuer) {
  return JSON.stringify({ currentSession: { access_token: token(accountId, issuer), user: { id: accountId } } });
}

function fakeIndexedDB(initialNames, { blocked = null } = {}) {
  const names = new Set(initialNames);
  return {
    names,
    deleteDatabase(name) {
      const request = {};
      queueMicrotask(() => {
        if (blocked === name) {
          request.onblocked?.();
          return;
        }
        names.delete(name);
        request.onsuccess?.();
      });
      return request;
    },
    async databases() { return [...names].map(name => ({ name })); }
  };
}

function fixture() {
  const targetDbNames = indexedDBNamesForGuest(target);
  const witnessDbNames = indexedDBNamesForGuest({ ...witness, indexedDBNames: [] });
  const localStorage = new MemoryStorage({
    'sb-127-auth-token': authValue(target.accountId),
    'sb-127-auth-token-user': 'target-user',
    'sb-127-auth-token-code-verifier': 'target-verifier',
    'sb-127-auth-token-flow-abc-code-verifier': 'target-flow',
    'sb-other-auth-token': authValue(witness.accountId, 'https://other.example.test/auth/v1'),
    'flamquiz.device-id.v1': target.deviceId,
    'flamquiz.guest-conversion-intent.v1': target.conversionIntentId,
    [`flamquiz.ai-pending.${target.profileId}`]: '{"pending":true}',
    [`flamquiz.revision-pending.${target.profileId}`]: '{"pending":true}',
    [`flamquiz.revision-resources.${target.profileId}`]: '{"entries":{}}',
    [`flamquiz.revision-resources.${witness.profileId}`]: '{"entries":{"witness":true}}',
    [`flamquiz.quiz-session.v1.${target.profileId}`]: '{"quiz":true}',
    [`flamquiz.certified-progression.${target.profileId}`]: '{"progression":true}',
    [`flamquiz.pin.v1.${target.profileId}`]: '{"pin":true}',
    [`flamquiz.native-quizzes.${target.profileId}`]: '{"quizzes":[{"id":"target-quiz"}]}',
    [`flamquiz.native-quizzes.${witness.profileId}`]: '{"quizzes":[{"id":"witness-quiz"}]}',
    [`flamquiz.native-catalogue.${target.profileId}.6e`]: '{"profileId":"target","level":"6e","lessons":[]}',
    [`flamquiz.native-catalogue.${target.profileId}.Seconde`]: '{"profileId":"target","level":"Seconde","lessons":[]}',
    [`flamquiz.native-catalogue.${witness.profileId}.6e`]: '{"profileId":"witness","level":"6e","lessons":[]}',
    [`flamquiz.family-snapshot.v1.${target.accountId}`]: JSON.stringify({ userId: target.accountId, familyId: target.familyId, profileId: target.profileId }),
    [`flamquiz.family-snapshot.v1.${witness.accountId}`]: JSON.stringify({ userId: witness.accountId }),
    [`flamquiz.quiz-session.v1.${witness.profileId}`]: '{"witness":true}',
    'unrelated-application-key': 'preserve'
  });
  const sessionStorage = new MemoryStorage({
    [`flamquiz.quiz-session.v1.${target.profileId}`]: 'target-session',
    [`flamquiz.quiz-session.v1.${witness.profileId}`]: 'witness-session'
  });
  const indexedDB = fakeIndexedDB([...targetDbNames, ...witnessDbNames, 'unrelated-db']);
  const cacheNames = new Set([...target.cacheNames, 'witness-cache']);
  const caches = { async delete(name) { return cacheNames.delete(name); }, cacheNames };
  const registrations = [
    { scope: target.serviceWorkerScopes[0], async unregister() { registrations.splice(registrations.indexOf(this), 1); return true; } },
    { scope: 'http://127.0.0.1:4173/witness/', async unregister() { throw new Error('witness must not be unregistered'); } }
  ];
  const serviceWorker = { async getRegistrations() { return [...registrations]; } };
  return { localStorage, sessionStorage, indexedDB, caches, serviceWorker, registrations, targetDbNames, witnessDbNames };
}

async function cleanup(ports, overrides = {}) {
  return cleanupGuestBrowser({
    scope: target,
    supabaseUrl,
    confirmServerErasure: async () => ({ ok: true, status: 'purged' }),
    localStorage: ports.localStorage,
    sessionStorage: ports.sessionStorage,
    indexedDB: ports.indexedDB,
    caches: ports.caches,
    serviceWorker: ports.serviceWorker,
    blockedTimeoutMs: 10,
    ...overrides
  });
}

test('P9-R5 L1 browser cleanup never starts without exact server confirmation', async () => {
  for (const confirmation of [null, { ok: false, status: 'already_absent' }, { ok: true, status: 'already_absent' }, { ok: true, status: 'unknown' }]) {
    const ports = fixture();
    const before = JSON.stringify([...ports.localStorage.values]);
    let indexedDBCalls = 0;
    const originalDelete = ports.indexedDB.deleteDatabase;
    ports.indexedDB.deleteDatabase = name => { indexedDBCalls += 1; return originalDelete(name); };
    const result = await cleanup(ports, { confirmServerErasure: async () => confirmation });
    assert.equal(result.status, 'server_not_confirmed');
    assert.equal(JSON.stringify([...ports.localStorage.values]), before);
    assert.equal(indexedDBCalls, 0);
    assert.deepEqual([...ports.indexedDB.names].sort(), [...ports.targetDbNames, ...ports.witnessDbNames, 'unrelated-db'].sort());
  }
  const ports = fixture();
  const result = await cleanup(ports, { confirmServerErasure: async () => { throw new Error('offline'); } });
  assert.equal(result.status, 'server_not_confirmed');
  assert.equal(ports.localStorage.getItem('sb-127-auth-token') !== null, true);
});

test('P9-R5 L1 confirmation receives the scope and unavailable storage APIs fail closed', async () => {
  const ports = fixture();
  let received = null;
  const result = await cleanup(ports, { confirmServerErasure: async scope => { received = scope; return { ok: true, status: 'purged' }; } });
  assert.equal(result.status, 'cleaned');
  assert.equal(received.accountId, target.accountId);
  assert.equal(received.profileId, target.profileId);

  const unavailable = await cleanupGuestBrowser({
    scope: target,
    supabaseUrl,
    confirmServerErasure: async () => ({ ok: true, status: 'purged' }),
    localStorage: null,
    sessionStorage: null,
    indexedDB: null,
    caches: null,
    serviceWorker: null
  });
  assert.equal(unavailable.status, 'local_incomplete');
  for (const area of ['authStorage', 'webStorage', 'indexedDB', 'caches', 'serviceWorkers']) {
    assert.equal(unavailable.failures.some(failure => failure.area === area && failure.reason === 'unavailable'), true, area);
  }
  await assert.rejects(cleanupGuestBrowser({ scope: { ...target, accountId: 'not-a-uuid' }, supabaseUrl, confirmServerErasure: async () => ({ ok: true, status: 'purged' }) }), TypeError);
});

test('P9-R5 L1 confirmed cleanup removes only the target guest and preserves witnesses', async () => {
  const ports = fixture();
  const result = await cleanup(ports);
  assert.equal(result.status, 'cleaned', JSON.stringify(result.failures));
  assert.deepEqual(result.failures, []);
  for (const key of [
    'sb-127-auth-token',
    'sb-127-auth-token-user',
    'sb-127-auth-token-code-verifier',
    'sb-127-auth-token-flow-abc-code-verifier',
    'flamquiz.device-id.v1',
    'flamquiz.guest-conversion-intent.v1',
    `flamquiz.family-snapshot.v1.${target.accountId}`,
    `flamquiz.ai-pending.${target.profileId}`,
    `flamquiz.revision-pending.${target.profileId}`,
    `flamquiz.revision-resources.${target.profileId}`,
    `flamquiz.quiz-session.v1.${target.profileId}`,
    `flamquiz.certified-progression.${target.profileId}`,
    `flamquiz.pin.v1.${target.profileId}`,
    `flamquiz.native-quizzes.${target.profileId}`,
    `flamquiz.native-catalogue.${target.profileId}.6e`,
    `flamquiz.native-catalogue.${target.profileId}.Seconde`
  ]) assert.equal(ports.localStorage.getItem(key), null, key);
  assert.equal(ports.localStorage.getItem('sb-other-auth-token') !== null, true);
  assert.equal(ports.localStorage.getItem(`flamquiz.family-snapshot.v1.${witness.accountId}`), JSON.stringify({ userId: witness.accountId }));
  assert.equal(ports.localStorage.getItem(`flamquiz.quiz-session.v1.${witness.profileId}`), '{"witness":true}');
  assert.equal(ports.localStorage.getItem(`flamquiz.revision-resources.${witness.profileId}`), '{"entries":{"witness":true}}');
  assert.equal(ports.localStorage.getItem(`flamquiz.native-quizzes.${witness.profileId}`), '{"quizzes":[{"id":"witness-quiz"}]}');
  assert.equal(ports.localStorage.getItem(`flamquiz.native-catalogue.${witness.profileId}.6e`), '{"profileId":"witness","level":"6e","lessons":[]}');
  assert.equal(ports.localStorage.getItem('unrelated-application-key'), 'preserve');
  assert.equal(ports.sessionStorage.getItem(`flamquiz.quiz-session.v1.${witness.profileId}`), 'witness-session');
  for (const name of ports.targetDbNames) assert.equal(ports.indexedDB.names.has(name), false, name);
  for (const name of ports.witnessDbNames) assert.equal(ports.indexedDB.names.has(name), true, name);
  assert.equal(ports.indexedDB.names.has('unrelated-db'), true);
  assert.equal(ports.caches.cacheNames.has('flamquiz-target-cache'), false);
  assert.equal(ports.caches.cacheNames.has('witness-cache'), true);
  assert.deepEqual(ports.registrations.map(registration => registration.scope), ['http://127.0.0.1:4173/witness/']);
});

test('P9-R5 L1 another Auth session is preserved without blocking target cleanup', async () => {
  const ports = fixture();
  ports.localStorage.setItem('sb-127-auth-token', authValue(witness.accountId));
  const result = await cleanup(ports);
  assert.equal(result.status, 'cleaned');
  assert.equal(ports.localStorage.getItem('sb-127-auth-token') !== null, true);
  assert.equal(ports.localStorage.getItem(`flamquiz.quiz-session.v1.${target.profileId}`), null);
});

test('P9-R5 L1 target token with mismatched issuer or user is preserved and reported', async () => {
  const wrongIssuer = fixture();
  wrongIssuer.localStorage.setItem('sb-127-auth-token', authValue(target.accountId, 'https://attacker.example.test/auth/v1'));
  const issuerResult = await cleanup(wrongIssuer);
  assert.equal(issuerResult.status, 'local_incomplete');
  assert.equal(issuerResult.failures.some(failure => failure.reason === 'auth_scope_mismatch'), true);
  assert.equal(wrongIssuer.localStorage.getItem('sb-127-auth-token') !== null, true);

  const wrongUser = fixture();
  const parsed = JSON.parse(wrongUser.localStorage.getItem('sb-127-auth-token'));
  parsed.currentSession.user.id = witness.accountId;
  wrongUser.localStorage.setItem('sb-127-auth-token', JSON.stringify(parsed));
  const userResult = await cleanup(wrongUser);
  assert.equal(userResult.status, 'local_incomplete');
  assert.equal(userResult.failures.some(failure => failure.reason === 'auth_scope_mismatch'), true);
});

test('P9-R5 L1 unreadable target Auth data and missing device scope fail closed', async () => {
  const malformed = fixture();
  malformed.localStorage.setItem('sb-127-auth-token', '{bad-json');
  const malformedResult = await cleanup(malformed);
  assert.equal(malformedResult.status, 'local_incomplete');
  assert.equal(malformed.localStorage.getItem('sb-127-auth-token'), '{bad-json');
  assert.equal(malformedResult.failures.some(failure => failure.reason === 'unreadable_session'), true);

  const unscoped = fixture();
  const result = await cleanup(unscoped, { scope: { ...target, deviceId: null } });
  assert.equal(result.status, 'local_incomplete');
  assert.equal(unscoped.localStorage.getItem('flamquiz.device-id.v1'), target.deviceId);
  assert.equal(result.failures.some(failure => failure.reason === 'device_scope_required'), true);
});

test('P9-R5 L1 blocked IndexedDB deletion reports local_incomplete after other cleanup', async () => {
  const ports = fixture();
  const blocked = ports.targetDbNames[0];
  ports.indexedDB = fakeIndexedDB([...ports.targetDbNames, ...ports.witnessDbNames], { blocked });
  const result = await cleanup(ports);
  assert.equal(result.status, 'local_incomplete');
  assert.equal(result.failures.some(failure => failure.area === 'indexedDB'), true);
  assert.equal(ports.localStorage.getItem('sb-127-auth-token'), null);
  assert.equal(ports.indexedDB.names.has(blocked), true);
});

test('P9-R5 L1 unknown scoped residues and failed allowlisted deletion prevent false success', async () => {
  const ports = fixture();
  ports.localStorage.setItem(`flamquiz.future-projection.${target.profileId}`, 'residual');
  ports.indexedDB.names.add(`flamquiz-future-${target.profileId}`);
  ports.caches.cacheNames.add(`flamquiz-future-${target.profileId}`);
  ports.caches.delete = async name => name === 'flamquiz-target-cache' ? false : true;
  const result = await cleanup(ports);
  assert.equal(result.status, 'local_incomplete');
  assert.equal(result.failures.some(failure => failure.reason === 'unrecognized_scoped_key'), true);
  assert.equal(result.failures.some(failure => failure.area === 'indexedDB' && failure.reason === 'unrecognized_scoped_database'), true);
  assert.equal(result.failures.some(failure => failure.area === 'caches'), true);
  assert.equal(ports.localStorage.getItem(`flamquiz.future-projection.${target.profileId}`), 'residual');
});

test('P9-R5 L1 historical IndexedDB names are exact and URI-encoded', () => {
  const scope = { ...target, deviceId: 'device / target', familyId: 'family/1', profileId: 'profile 1', indexedDBNames: ['explicit-historical-db'] };
  assert.deepEqual(indexedDBNamesForGuest(scope), [
    'flamquiz-m153-l2:device%20%2F%20target:family%2F1:profile%201',
    `flamquiz-sync-${encodeURIComponent(JSON.stringify([scope.familyId, scope.profileId]))}`,
    'explicit-historical-db'
  ]);
  assert.deepEqual(indexedDBNamesForGuest({ ...scope, deviceId: null, familyId: null, profileId: null }), ['explicit-historical-db']);
});

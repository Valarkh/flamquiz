import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PROFILE_DELETION_CONFIRMATION,
  PROFILE_DELETION_STORAGE_PREFIX,
  profileIndexedDBNames,
  profileStorageKeyMatchers,
  purgeLocalProfile,
  reconcileFamilyDeletions,
  readLocalProfileDeletion,
  writeLocalProfileDeletion,
  isProfileDeletedLocally,
  hasMalformedLocalProfileDeletions
} from '../src/profile-deletion.js';
import { parseRuntimeConfig } from '../src/config.js';
import { createFlamQuizRuntime } from '../src/runtime.js';
import { createClaudeCompatibility } from '../src/claude-compat.js';

const familyId = '22222222-2222-4222-8222-222222222222';
const profileId = '33333333-3333-4333-8333-333333333333';
const otherProfileId = '77777777-7777-4777-8777-777777777777';
const deviceId = '66666666-6666-4666-8666-666666666666';
const deletion = {
  deletionId: '44444444-4444-4444-8444-444444444444',
  familyId,
  profileId,
  familyRevision: 3,
  deletedAt: '2027-01-01T00:00:00.000Z'
};

class MemoryStorage {
  constructor(entries = {}) { this.map = new Map(Object.entries(entries)); }
  get length() { return this.map.size; }
  key(index) { return [...this.map.keys()][index] ?? null; }
  getItem(key) { return this.map.get(key) ?? null; }
  setItem(key, value) { this.map.set(key, String(value)); }
  removeItem(key) { this.map.delete(key); }
}

function fakeIndexedDB(names, blocked = new Set()) {
  const remaining = new Set(names);
  return {
    remaining,
    async databases() { return [...remaining].map(name => ({ name })); },
    deleteDatabase(name) {
      const request = {};
      queueMicrotask(() => {
        if (blocked.has(name)) {
          request.onblocked?.();
          return;
        }
        remaining.delete(name);
        request.onsuccess?.();
      });
      return request;
    }
  };
}

function storageFixture() {
  const matchers = profileStorageKeyMatchers(profileId);
  const entries = {
    'flamquiz.device-id.v1': deviceId,
    'sb-test-auth-token': 'session',
    [`flamquiz.native-quizzes.${otherProfileId}`]: '{"quizzes":[]}'
  };
  for (const key of matchers.exact) entries[key] = 'target';
  entries[`flamquiz.native-catalogue.${profileId}.6e`] = 'target';
  entries[`flamquiz.revision-resources.${profileId}`] = 'target';
  return new MemoryStorage(entries);
}

test('M184 L1 local purge removes only confirmed profile keys and databases', async () => {
  const localStorage = storageFixture();
  const sessionStorage = new MemoryStorage({ [`flamquiz.pin.v1.${profileId}`]: 'target' });
  const names = profileIndexedDBNames({ deviceId, familyId, profileId });
  const otherNames = profileIndexedDBNames({ deviceId, familyId, profileId: otherProfileId });
  const indexedDB = fakeIndexedDB([...names, ...otherNames, 'flamquiz-shared']);
  const result = await purgeLocalProfile({ deletion, deviceId, localStorage, sessionStorage, indexedDB, blockedTimeoutMs: 20 });
  assert.equal(result.status, 'cleaned', JSON.stringify(result.failures));
  assert.equal(result.removed.indexedDB, 2);
  assert.equal(localStorage.getItem('flamquiz.device-id.v1'), deviceId);
  assert.equal(localStorage.getItem('sb-test-auth-token'), 'session');
  assert.ok(localStorage.getItem(`flamquiz.native-quizzes.${otherProfileId}`));
  for (const key of profileStorageKeyMatchers(profileId).exact) assert.equal(localStorage.getItem(key), null, key);
  assert.equal(localStorage.getItem(`flamquiz.native-catalogue.${profileId}.6e`), null);
  assert.equal(sessionStorage.getItem(`flamquiz.pin.v1.${profileId}`), null);
  for (const name of names) assert.equal(indexedDB.remaining.has(name), false, name);
  for (const name of otherNames) assert.equal(indexedDB.remaining.has(name), true, name);
  assert.equal(indexedDB.remaining.has('flamquiz-shared'), true);
});

test('M184 L1 blocked or unrecognized scoped databases are reported, never silently ignored', async () => {
  const names = profileIndexedDBNames({ deviceId, familyId, profileId });
  const blocked = fakeIndexedDB(names, new Set([names[0]]));
  const blockedResult = await purgeLocalProfile({
    deletion,
    deviceId,
    localStorage: new MemoryStorage(),
    sessionStorage: new MemoryStorage(),
    indexedDB: blocked,
    blockedTimeoutMs: 20
  });
  assert.equal(blockedResult.status, 'local_incomplete');
  assert.ok(blockedResult.failures.some(failure => failure.reason === 'delete_failed_or_blocked'));

  const unknownName = `flamquiz-unknown-${familyId}-${profileId}`;
  const unknown = fakeIndexedDB([unknownName]);
  const unknownResult = await purgeLocalProfile({
    deletion,
    deviceId,
    localStorage: new MemoryStorage(),
    sessionStorage: new MemoryStorage(),
    indexedDB: unknown,
    blockedTimeoutMs: 20
  });
  assert.equal(unknownResult.status, 'local_incomplete');
  assert.ok(unknownResult.failures.some(failure => failure.reason === 'unrecognized_scoped_database'));
  assert.equal(unknown.remaining.has(unknownName), true);
});

test('M184 L1 reconciliation filters family scope and requires a server tombstone', async () => {
  const localStorage = storageFixture();
  const indexedDB = fakeIndexedDB(profileIndexedDBNames({ deviceId, familyId, profileId }));
  const callbacks = [];
  const runtime = {
    async getFamilyDeletions() {
      return { deletions: [deletion, { ...deletion, deletionId: '88888888-8888-4888-8888-888888888888', familyId: '99999999-9999-4999-8999-999999999999', profileId: otherProfileId }] };
    }
  };
  const result = await reconcileFamilyDeletions({
    runtime,
    familyId,
    deviceId,
    localStorage,
    sessionStorage: new MemoryStorage(),
    indexedDB,
    blockedTimeoutMs: 20,
    onProfileDeleted: value => callbacks.push(value.profileId)
  });
  assert.equal(result.status, 'cleaned');
  assert.deepEqual(callbacks, [profileId]);
  assert.equal(result.deletions.length, 1);
  await assert.rejects(purgeLocalProfile({
    deletion: { ...deletion, deletedAt: 'invalid' },
    deviceId,
    localStorage,
    sessionStorage: new MemoryStorage(),
    indexedDB,
    blockedTimeoutMs: 20
  }), /deletedAt/);
});

test('M184 L1 runtime sends idempotent deletion and reads family tombstones', async () => {
  const session = { access_token: 'jwt', user: { id: 'parent-id' } };
  const client = { auth: {
    getSession: async () => ({ data: { session }, error: null }),
    signOut: async () => ({ data: {}, error: null }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } })
  } };
  const requests = [];
  const runtime = createFlamQuizRuntime({
    config: parseRuntimeConfig({
      schemaVersion: 1,
      api: { baseUrl: 'http://127.0.0.1:43229' },
      supabase: { url: 'http://127.0.0.1:54321', anonKey: 'sb_publishable_test_key-123456789' },
      ai: { provider: 'unconfigured' }
    }),
    createSupabaseClient: () => client,
    deviceStorage: { get: async () => deviceId, set: async () => {} },
    fetchImpl: async (url, init) => {
      const path = new URL(url).pathname;
      requests.push({ path, method: init.method || 'GET', body: init.body, headers: init.headers });
      if (path === '/family/deletions') return new Response(JSON.stringify({ ok: true, deletions: [deletion] }), { status: 200 });
      return new Response(JSON.stringify({ ok: true, status: 'deleted', duplicate: false, deletion }), { status: 200 });
    }
  });
  const body = {
    deletionId: deletion.deletionId,
    displayName: 'Alice',
    confirmation: PROFILE_DELETION_CONFIRMATION,
    reauthPassword: 'parent-pass-123',
    baseRevision: 2
  };
  const result = await runtime.deleteProfile(profileId, body);
  assert.equal(result.status, 'deleted');
  const listed = await runtime.getFamilyDeletions();
  assert.deepEqual(listed.deletions, [deletion]);
  assert.equal(requests[0].path, `/profiles/${profileId}/delete`);
  assert.equal(requests[0].method, 'POST');
  assert.deepEqual(JSON.parse(requests[0].body), body);
  assert.equal(requests[0].headers.get('x-device-id'), deviceId);
  assert.equal(requests[1].path, '/family/deletions');
});

test('M184 L1 deleted profile during outbox restore triggers confirmed reconciliation callback', async () => {
  const callbacks = [];
  const compatibility = createClaudeCompatibility({
    runtime: {
      generateQuiz: async () => { throw new Error('not used'); },
      getSession: async () => ({ access_token: 'jwt' }),
      getDeviceId: async () => deviceId,
      getProfileSnapshot: async () => {
        const error = new Error('deleted');
        error.code = 'PROFILE_DELETED';
        throw error;
      }
    },
    familyId,
    profileId,
    onProfileDeleted: async value => { callbacks.push(value); }
  });
  await assert.rejects(compatibility.syncPendingCompletions(), error => error.code === 'PROFILE_DELETED');
  assert.deepEqual(callbacks, [profileId]);
  compatibility.dispose();
});

test('M190 L1 tombstone is durable before callback and repeated reconciliation preserves sibling, device and auth', async () => {
  const localStorage = storageFixture();
  const sessionStorage = new MemoryStorage();
  const indexedDB = fakeIndexedDB(profileIndexedDBNames({ deviceId, familyId, profileId }));
  const runtime = { async getFamilyDeletions() { return { deletions: [deletion] }; } };
  const callbacks = [];
  const reconcile = () => reconcileFamilyDeletions({
    runtime,
    familyId,
    deviceId,
    localStorage,
    sessionStorage,
    indexedDB,
    blockedTimeoutMs: 20,
    onProfileDeleted: value => {
      assert.equal(isProfileDeletedLocally(localStorage, familyId, value.profileId), true);
      assert.deepEqual(readLocalProfileDeletion(localStorage, familyId, value.profileId), { version: 1, ...deletion });
      callbacks.push(value.profileId);
    }
  });
  const first = await reconcile();
  assert.equal(first.status, 'cleaned', JSON.stringify(first.failures));
  const second = await reconcile();
  assert.equal(second.status, 'cleaned', JSON.stringify(second.failures));
  assert.deepEqual(callbacks, [profileId, profileId]);
  const key = PROFILE_DELETION_STORAGE_PREFIX + encodeURIComponent(familyId) + '.' + encodeURIComponent(profileId);
  assert.deepEqual(JSON.parse(localStorage.getItem(key)), { version: 1, ...deletion });
  assert.equal(localStorage.getItem('flamquiz.device-id.v1'), deviceId);
  assert.equal(localStorage.getItem('sb-test-auth-token'), 'session');
  assert.ok(localStorage.getItem(`flamquiz.native-quizzes.${otherProfileId}`));
});

test('M190 L1 malformed or conflicting tombstones fail closed and are never overwritten', async () => {
  const localStorage = new MemoryStorage();
  const key = PROFILE_DELETION_STORAGE_PREFIX + encodeURIComponent(familyId) + '.' + encodeURIComponent(profileId);
  localStorage.setItem(key, '{malformed');
  assert.equal(readLocalProfileDeletion(localStorage, familyId, profileId), null);
  assert.equal(isProfileDeletedLocally(localStorage, familyId, profileId), true);
  assert.equal(hasMalformedLocalProfileDeletions(localStorage, familyId), true);
  assert.equal(writeLocalProfileDeletion(localStorage, deletion), false);
  assert.equal(localStorage.getItem(key), '{malformed');

  const conflicting = { ...deletion, deletionId: '88888888-8888-4888-8888-888888888888' };
  localStorage.setItem(key, JSON.stringify({ version: 1, ...conflicting }));
  assert.equal(hasMalformedLocalProfileDeletions(localStorage, familyId), false);
  assert.equal(writeLocalProfileDeletion(localStorage, deletion), false);
  assert.deepEqual(JSON.parse(localStorage.getItem(key)), { version: 1, ...conflicting });
  assert.equal(isProfileDeletedLocally(localStorage, familyId, profileId), true);

  const result = await purgeLocalProfile({
    deletion,
    deviceId,
    localStorage,
    sessionStorage: new MemoryStorage(),
    indexedDB: fakeIndexedDB([]),
    blockedTimeoutMs: 20
  });
  assert.equal(result.status, 'local_incomplete');
  assert.ok(result.failures.some(failure => failure.area === 'deletionCache'));
  assert.deepEqual(JSON.parse(localStorage.getItem(key)), { version: 1, ...conflicting });
});

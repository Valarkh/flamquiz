import test from 'node:test';
import assert from 'node:assert/strict';
import adapters from '../sources/prototype-local/v6/browser-adapters.cjs';

const { createRuntime, createPersistentStore } = adapters;
const profile = { id: 'profile-a', pseudonym: 'Alice', displayName: 'Alice', avatar: '🦊', className: '6e', legacyProfileId: null };
const device = { deviceId: 'device-a', token: 'token-a', deviceKey: 'key-a', profileId: 'profile-a' };

function storage() {
  const values = new Map();
  return {
    getItem(key) {
      return values.has(key) ? values.get(key) : null;
    },
    setItem(key, value) {
      values.set(key, String(value));
    },
    removeItem(key) {
      values.delete(key);
    }
  };
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json' } });
}

function pullData(revision, title) {
  return {
    ok: true,
    revision,
    revisions: { profile: revision, stars: revision, 'quiz:q': revision },
    documents: [
      { id: 'q', title, questions: [] },
      { id: 'etoiles', total: 0, log: [], badges: [] }
    ],
    profile,
    stars: { id: 'etoiles', total: 0, log: [], badges: [] },
    results: [],
    conflicts: [],
    operations: []
  };
}

function runtime(fetchImpl, shared = storage()) {
  const instance = createRuntime({
    baseUrl: 'http://127.0.0.1',
    storage: shared,
    fetchImpl,
    device
  });
  instance.setPrincipal(profile);
  return instance;
}

function seedOutbox(shared, operations, documents = []) {
  shared.setItem('flamquiz.v2.outbox.profile-a', JSON.stringify(operations));
  shared.setItem('flamquiz.v3.documents.profile-a', JSON.stringify(documents));
}

test('mécanisme — cache vide reconstruit depuis le serveur simulé', async () => {
  const instance = runtime(async () => json(pullData(12, 'Serveur')));
  const documents = await instance.db.collection('data/users/profile-a').all();
  assert.equal(documents.find((document) => document.id === 'q').title, 'Serveur');
  assert.equal(instance.getSyncState().revisions.profile, 12);
  assert.equal(await instance.outboxSize(), 0);
});

test('reproduction — snapshots 12 puis 10 régressent révisions et cache', async () => {
  const responses = [pullData(12, 'Récent'), pullData(10, 'Ancien')];
  const instance = runtime(async () => json(responses.shift()));
  const collection = instance.db.collection('data/users/profile-a');
  await collection.all();
  await collection.all();
  assert.equal(instance.getSyncState().revisions.profile, 10);
  const local = await instance.exportLocal();
  assert.equal(local.documents.find((document) => document.id === 'q').title, 'Ancien');
});

test('reproduction — ancienne outbox envoyée avant la récupération serveur', async () => {
  const shared = storage();
  const pending = { key: 'old-op', document: { id: 'q-old', title: 'Ancien', questions: [] }, previousDocument: null, createdAt: '2026-01-01T00:00:00.000Z' };
  seedOutbox(shared, [pending]);
  const calls = [];
  let posted;
  const instance = runtime(async (url, options = {}) => {
    const path = new URL(String(url)).pathname;
    calls.push(`${options.method || 'GET'} ${path}`);
    if (path === '/api/v6/sync/operations') {
      posted = JSON.parse(options.body);
      return json({ ok: true, document: posted.document, revisions: { 'quiz:q-old': 1 } }, 201);
    }
    return json(pullData(12, 'Serveur'));
  }, shared);
  await instance.sync();
  assert.deepEqual(calls, ['POST /api/v6/sync/operations', 'GET /api/v6/sync/pull']);
  assert.equal(posted.baseRevision, 0);
});

test('reproduction — conflit définitif supprime la copie locale et restaure l’ancien document', async () => {
  const shared = storage();
  const before = { id: 'q', title: 'Avant', questions: [] };
  const pending = { key: 'conflict-op', document: { id: 'q', title: 'Après', questions: [] }, previousDocument: before, createdAt: '2026-01-01T00:00:00.000Z' };
  seedOutbox(shared, [pending], [before]);
  const instance = runtime(async () => json({ ok: false, code: 'sync_conflict', retryable: false, conflictId: 'conflict-1' }, 409), shared);
  await assert.rejects(instance.flushOutbox(), (error) => error.code === 'sync_conflict');
  assert.equal(await instance.outboxSize(), 0);
  const local = await instance.exportLocal();
  assert.equal(local.documents.find((document) => document.id === 'q').title, 'Avant');
});

test('reproduction — deux onglets localStorage perdent une opération concurrente', async () => {
  const shared = storage();
  const first = createPersistentStore({ legacyStorage: shared });
  const second = createPersistentStore({ legacyStorage: shared });
  await Promise.all([
    first.writeOperation('profile-a', { key: 'operation-a', document: { id: 'a' }, createdAt: '2026-01-01T00:00:00.000Z' }),
    second.writeOperation('profile-a', { key: 'operation-b', document: { id: 'b' }, createdAt: '2026-01-01T00:00:00.000Z' })
  ]);
  const remaining = await first.readOutbox('profile-a');
  assert.equal(remaining.length, 1);
});

test('mécanisme — ACK supprime seulement l’opération confirmée avant une erreur retryable', async () => {
  const shared = storage();
  const first = { key: 'operation-a', document: { id: 'a', questions: [] }, previousDocument: null, createdAt: '2026-01-01T00:00:00.000Z' };
  const second = { key: 'operation-b', document: { id: 'b', questions: [] }, previousDocument: null, createdAt: '2026-01-01T00:00:01.000Z' };
  seedOutbox(shared, [first, second]);
  const instance = runtime(async (url, options = {}) => {
    const body = JSON.parse(options.body);
    if (body.document.id === 'b') throw new TypeError('offline');
    return json({ ok: true, document: body.document, revisions: { 'quiz:a': 1 } }, 201);
  }, shared);
  await assert.rejects(instance.flushOutbox(), (error) => error.code === 'temporary_unavailable');
  const remaining = await instance.exportLocal();
  assert.deepEqual(remaining.outbox.map((operation) => operation.key), ['operation-b']);
});

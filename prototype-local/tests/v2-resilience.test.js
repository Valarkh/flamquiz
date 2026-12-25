import test from 'node:test';
import assert from 'node:assert/strict';
import {
  startV2,
  login,
  runtime,
  collection,
  api,
  apiLogin
} from './v2-helper.mjs';

const delay = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

async function waitFor(check, message, timeout = 10000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    const value = await check();
    if (value) return value;
    await delay(100);
  }
  throw new Error(`timeout: ${message}`);
}

async function expectCode(promise, codes) {
  const expected = Array.isArray(codes) ? codes : [codes];
  await assert.rejects(promise, (error) => expected.includes(error.code));
}

function generationBody() {
  return { images: ['fixture-1'], scenario: 'valid', level: '6e' };
}

function memoryStorage() {
  const values = new Map();
  return {
    values,
    getItem(key) {
      return values.has(key) ? values.get(key) : null;
    },
    setItem(key, value) {
      values.set(key, String(value));
    }
  };
}

test('V2 — intégrité SQL, collisions et idempotence', { timeout: 180000 }, async (t) => {
  const server = await startV2();
  try {
    const alice = await login(server.baseUrl, 'alice', 'alice-pin');
    const bob = await login(server.baseUrl, 'bob', 'bob-pin');
    const aliceCollection = await collection(alice);
    const bobCollection = await collection(bob);
    const aliceCookie = await apiLogin(server.baseUrl, 'alice', 'alice-pin');
    const bobCookie = await apiLogin(server.baseUrl, 'bob', 'bob-pin');
    const adminCookie = await apiLogin(server.baseUrl, 'admin', 'admin-pin');
    const historical = await aliceCollection.doc('q-historique-001').get();

    await t.test('contrainte SQL globale des quiz et propriété', async () => {
      const collision = { ...historical, id: 'q-collision-fictif', title: 'Collision Alice' };
      await aliceCollection.doc(collision.id).set(collision);
      await expectCode(bobCollection.doc(collision.id).set({ ...collision, title: 'Collision Bob' }), ['forbidden', 'duplicate_quiz']);
      assert.equal((await aliceCollection.doc(collision.id).get()).title, 'Collision Alice');
      await expectCode(bobCollection.doc(collision.id).get(), 'not_found');

      const raceId = 'q-race-fictif';
      const race = await Promise.allSettled([
        aliceCollection.doc(raceId).set({ ...historical, id: raceId, title: 'Course Alice' }),
        bobCollection.doc(raceId).set({ ...historical, id: raceId, title: 'Course Bob' })
      ]);
      assert.equal(race.filter((entry) => entry.status === 'fulfilled').length, 1);
      assert.equal(race.filter((entry) => entry.status === 'rejected').length, 1);
      const rejected = race.find((entry) => entry.status === 'rejected');
      assert.ok(['forbidden', 'duplicate_quiz'].includes(rejected.reason.code));
      const owners = (await aliceCollection.all()).concat(await bobCollection.all())
        .filter((document) => document.id === raceId);
      assert.equal(owners.length, 1);

      await expectCode(bobCollection.doc(historical.id).set({ ...historical, title: 'Modification interdite' }), 'forbidden');
      assert.equal((await aliceCollection.doc(historical.id).get()).title, historical.title);
      assert.equal((await aliceCollection.doc('etoiles').get()).name, 'Alice fictive');
      assert.equal((await bobCollection.doc('etoiles').get()).name, 'Bob fictif');
    });

    await t.test('génération idempotente et quota sous concurrence', async () => {
      const first = await api(server.baseUrl, '/api/generations', {
        cookie: aliceCookie, method: 'POST', body: generationBody(), key: 'v2-gen-1'
      });
      assert.equal(first.status, 201, JSON.stringify(first.data));
      const duplicate = await api(server.baseUrl, '/api/generations', {
        cookie: aliceCookie, method: 'POST', body: generationBody(), key: 'v2-gen-1'
      });
      assert.equal(duplicate.data.quiz.id, first.data.quiz.id);
      let quota = await api(server.baseUrl, '/api/quota', { cookie: aliceCookie });
      assert.equal(quota.data.quota.used, 1);
      assert.equal(quota.data.quota.reserved, 0);

      const concurrent = await Promise.all(Array.from({ length: 5 }, () => api(server.baseUrl, '/api/generations', {
        cookie: aliceCookie, method: 'POST', body: generationBody(), key: 'v2-gen-race'
      })));
      const quizzes = concurrent.map((result) => result.data.quiz).filter(Boolean);
      assert.ok(quizzes.length > 0);
      assert.equal(new Set(quizzes.map((quiz) => quiz.id)).size, 1);
      quota = await api(server.baseUrl, '/api/quota', { cookie: aliceCookie });
      assert.equal(quota.data.quota.used, 2);
      assert.equal(quota.data.quota.reserved, 0);
      assert.equal((await aliceCollection.all()).filter((document) => document.id === quizzes[0].id).length, 1);

      const crossCancel = await api(server.baseUrl, '/api/generations/cancel', {
        cookie: bobCookie, method: 'POST', body: { key: 'v2-gen-1' }
      });
      assert.equal(crossCancel.data.cancelled, false);
      assert.equal((await aliceCollection.doc(first.data.quiz.id).get()).id, first.data.quiz.id);
    });

    await t.test('opérations de documents idempotentes et export sans secrets', async () => {
      const document = { ...historical, id: 'q-document-operation', title: 'Document idempotent' };
      const first = await api(server.baseUrl, '/api/documents', {
        cookie: aliceCookie, method: 'POST', body: { document }, key: 'document-operation-1'
      });
      assert.equal(first.status, 201, JSON.stringify(first.data));
      const duplicate = await api(server.baseUrl, '/api/documents', {
        cookie: aliceCookie, method: 'POST', body: { document }, key: 'document-operation-1'
      });
      assert.equal(duplicate.status, 201);
      assert.equal(duplicate.data.document.id, document.id);
      const conflict = await api(server.baseUrl, '/api/documents', {
        cookie: aliceCookie, method: 'POST', body: { document: { ...document, title: 'Autre payload' } }, key: 'document-operation-1'
      });
      assert.equal(conflict.status, 409);
      assert.equal(conflict.data.code, 'idempotency_conflict');
      assert.equal((await aliceCollection.doc(document.id).get()).title, document.title);
      const exported = await api(server.baseUrl, '/api/export', { cookie: adminCookie });
      assert.equal(exported.data.data.documentOperations.filter((entry) => entry.documentId === document.id).length, 1);
      const serialized = JSON.stringify(exported.data.data);
      for (const forbidden of ['alice-pin', 'bob-pin', 'admin-pin', 'flamquiz_session']) {
        assert.ok(!serialized.includes(forbidden), forbidden);
      }
    });
  } finally {
    await server.cleanup();
  }
});

test('V2 — outbox locale, perte de réponse et reprise idempotente', { timeout: 180000 }, async () => {
  const server = await startV2();
  try {
    const storage = memoryStorage();
    const backend = await login(server.baseUrl, 'alice', 'alice-pin');
    const backendCollection = await collection(backend);
    const historical = await backendCollection.doc('q-historique-001').get();
    const adminCookie = await apiLogin(server.baseUrl, 'admin', 'admin-pin');
    let mode = 'offline';
    const flaky = runtime(server.baseUrl, {
      storage,
      fetchImpl: async (url, options) => {
        const target = String(url);
        if (options?.method === 'POST' && target.endsWith('/api/documents')) {
          if (mode === 'offline') {
            return new Response(JSON.stringify({ ok: false, code: 'temporary_unavailable', retryable: true }), {
              status: 503,
              headers: { 'content-type': 'application/json' }
            });
          }
          if (mode === 'lose-response') {
            const response = await fetch(url, options);
            mode = 'normal';
            return new Response(JSON.stringify({ ok: false, code: 'temporary_unavailable', retryable: true }), {
              status: 503,
              headers: { 'content-type': 'application/json' }
            });
          }
          return await fetch(url, options);
        }
        return await fetch(url, options);
      }
    });
    await flaky.login('alice', 'alice-pin');
    const flakyCollection = await collection(flaky);
    const firstDocument = { ...historical, id: 'q-outbox-offline', title: 'Outbox hors ligne' };
    await expectCode(flakyCollection.doc(firstDocument.id).set(firstDocument), 'temporary_unavailable');
    assert.equal(await flaky.outboxSize(), 1);
    assert.equal((await backendCollection.all()).some((document) => document.id === firstDocument.id), false);

    const reloaded = runtime(server.baseUrl, { storage });
    await reloaded.login('alice', 'alice-pin');
    await waitFor(async () => await reloaded.outboxSize() === 0, 'outbox hors ligne rejouée');
    assert.deepEqual(await backendCollection.doc(firstDocument.id).get(), firstDocument);

    mode = 'lose-response';
    const secondDocument = { ...historical, id: 'q-outbox-lost-response', title: 'Réponse perdue' };
    await expectCode(flakyCollection.doc(secondDocument.id).set(secondDocument), 'temporary_unavailable');
    assert.equal(await flaky.outboxSize(), 1);
    assert.deepEqual(await backendCollection.doc(secondDocument.id).get(), secondDocument);
    const recovered = runtime(server.baseUrl, { storage });
    await recovered.login('alice', 'alice-pin');
    await waitFor(async () => await recovered.outboxSize() === 0, 'réponse perdue rejouée');
    const exported = await api(server.baseUrl, '/api/export', { cookie: adminCookie });
    assert.equal(exported.data.data.documentOperations.filter((entry) => entry.documentId === secondDocument.id).length, 1);
    const serializedStorage = JSON.stringify([...storage.values.entries()]);
    assert.ok(!serializedStorage.includes('alice-pin'));
    assert.ok(!serializedStorage.includes('flamquiz_session'));
  } finally {
    await server.cleanup();
  }
});

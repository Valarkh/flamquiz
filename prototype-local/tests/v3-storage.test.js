import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import {
  startV3,
  login,
  runtime,
  collection,
  api,
  apiLogin
} from './v3-helper.mjs';

const { createPersistentStore } = createRequire(import.meta.url)('../v3/browser-adapters.cjs');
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

function memoryStorage() {
  const values = new Map();
  return {
    values,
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

test('V3 — outbox persistante, reprise idempotente et isolation locale', { timeout: 180000 }, async () => {
  const server = await startV3();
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
            await fetch(url, options);
            mode = 'normal';
            return new Response(JSON.stringify({ ok: false, code: 'temporary_unavailable', retryable: true }), {
              status: 503,
              headers: { 'content-type': 'application/json' }
            });
          }
        }
        return await fetch(url, options);
      }
    });
    await flaky.login('alice', 'alice-pin');
    const flakyCollection = await collection(flaky);
    const firstDocument = { ...historical, id: 'q-v3-offline', title: 'Quiz V3 hors ligne' };
    await assert.rejects(flakyCollection.doc(firstDocument.id).set(firstDocument), (error) => error.code === 'temporary_unavailable');
    assert.equal(await flaky.outboxSize(), 1);
    const exported = await flaky.exportLocal();
    assert.equal(exported.format, 'flamquiz-local-v3-browser');
    assert.equal(exported.outbox.length, 1);
    assert.ok(exported.documents.some((document) => document.id === firstDocument.id));
    assert.ok(!JSON.stringify(exported).includes('alice-pin'));
    assert.ok(!JSON.stringify(exported).includes('flamquiz_session'));

    const reloaded = runtime(server.baseUrl, { storage });
    await reloaded.login('alice', 'alice-pin');
    await waitFor(async () => await reloaded.outboxSize() === 0, 'outbox V3 rejouée');
    assert.deepEqual(await backendCollection.doc(firstDocument.id).get(), firstDocument);

    mode = 'lose-response';
    const secondDocument = { ...historical, id: 'q-v3-lost-response', title: 'Réponse V3 perdue' };
    await assert.rejects(flakyCollection.doc(secondDocument.id).set(secondDocument), (error) => error.code === 'temporary_unavailable');
    assert.equal(await flaky.outboxSize(), 1);
    assert.deepEqual(await backendCollection.doc(secondDocument.id).get(), secondDocument);
    const recovered = runtime(server.baseUrl, { storage });
    await recovered.login('alice', 'alice-pin');
    await waitFor(async () => await recovered.outboxSize() === 0, 'réponse V3 perdue rejouée');
    const exportedServer = await api(server.baseUrl, '/api/export', { cookie: adminCookie });
    assert.equal(exportedServer.data.data.documentOperations.filter((entry) => entry.documentId === secondDocument.id).length, 1);

    const bob = await login(server.baseUrl, 'bob', 'bob-pin', { storage: memoryStorage() });
    await assert.rejects(bob.restoreLocal(exported), (error) => error.code === 'invalid_restore');
    assert.equal((await backendCollection.doc(firstDocument.id).get()).title, firstDocument.title);
  } finally {
    await server.cleanup();
  }
});

test('V3 — initialisation lazy depuis les tables legacy', { timeout: 180000 }, async () => {
  const server = await startV3({ seed: 'v3/legacy-seed.sql' });
  try {
    const aliceCookie = await apiLogin(server.baseUrl, 'alice', 'alice-pin');
    const legacyResults = await api(server.baseUrl, '/api/results', { cookie: aliceCookie });
    assert.equal(legacyResults.status, 200, JSON.stringify(legacyResults.data));
    assert.equal(legacyResults.data.results.length, 1);
    const legacyWrite = await api(server.baseUrl, '/api/progress', {
      cookie: aliceCookie,
      method: 'PUT',
      body: { progress: { total: 99 } }
    });
    assert.equal(legacyWrite.status, 410);
    assert.equal(legacyWrite.data.code, 'legacy_write_disabled');
    const alice = await login(server.baseUrl, 'alice', 'alice-pin');
    const documents = await collection(alice);
    const stars = await documents.doc('etoiles').get();
    assert.equal(stars.total, 7);
    assert.equal(stars.log.length, 1);
    assert.deepEqual(stars.badges, ['Premier badge fictif']);
    const state = await api(server.baseUrl, '/api/v3/state', { cookie: aliceCookie });
    assert.equal(state.status, 200, JSON.stringify(state.data));
    assert.equal(state.data.state.progress.total, 7);
    assert.equal(state.data.state.results.length, 1);
    assert.equal(state.data.state.rewards[0].payload, 'Premier badge fictif');
  } finally {
    await server.cleanup();
  }
});

test('V3 — erreurs de quota et outbox corrompue', async () => {
  const quotaStorage = {
    getItem() {
      return null;
    },
    setItem() {
      throw Object.assign(new Error('quota'), { name: 'QuotaExceededError' });
    }
  };
  const quotaStore = createPersistentStore({ indexedDB: null, legacyStorage: quotaStorage });
  await assert.rejects(
    quotaStore.writeOperation('profile-alice', { key: 'doc-quota', document: { id: 'etoiles' } }),
    (error) => error.code === 'storage_quota_exceeded'
  );
  const corruptStore = createPersistentStore({
    indexedDB: null,
    legacyStorage: {
      getItem() {
        return 'not-json';
      },
      setItem() {}
    }
  });
  await assert.rejects(corruptStore.readOutbox('profile-alice'), (error) => error.code === 'outbox_corrupt');
});

test('V3 — une generation invalide un snapshot anterieur', { timeout: 180000 }, async () => {
  const server = await startV3();
  try {
    let delayNext = false;
    let markStarted;
    let releaseResponse;
    let startedPromise;
    let responseGate;
    const arm = () => {
      startedPromise = new Promise((resolve) => { markStarted = resolve; });
      responseGate = new Promise((resolve) => { releaseResponse = resolve; });
      delayNext = true;
    };
    const flaky = runtime(server.baseUrl, {
      storage: memoryStorage(),
      fetchImpl: async (url, options = {}) => {
        const response = await fetch(url, options);
        if (delayNext && new URL(url).pathname === '/api/documents' && (!options.method || options.method === 'GET')) {
          delayNext = false;
          markStarted();
          await responseGate;
        }
        return response;
      }
    });
    await flaky.login('alice', 'alice-pin');
    const documents = await collection(flaky);
    const initialStars = await documents.doc('etoiles').get();
    const snapshots = [];
    const unsubscribe = documents.onSnapshot((snap) => snapshots.push(snap.docs.map((entry) => entry.id)));
    await waitFor(() => snapshots.length > 0, 'snapshot initial V3');

    arm();
    const staleWrite = documents.doc('etoiles').set({ ...initialStars, total: initialStars.total + 1 });
    await startedPromise;
    const quiz = await flaky.sample.json('fixture fictive', {
      images: ['fixture-1'],
      scenario: 'valid',
      level: '6e',
      idempotencyKey: 'v3-snapshot-race'
    });
    releaseResponse();
    await staleWrite;
    unsubscribe();

    assert.ok(quiz.id);
    assert.ok(snapshots.at(-1).includes(quiz.id), JSON.stringify(snapshots));
    assert.equal(await flaky.outboxSize(), 0);
  } finally {
    await server.cleanup();
  }
});

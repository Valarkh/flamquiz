import test from 'node:test';
import assert from 'node:assert/strict';
import { startV2, restartV2, api, apiLogin } from './v2-helper.mjs';

const delay = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

async function waitFor(check, message, timeout = 12000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    const value = await check();
    if (value) return value;
    await delay(100);
  }
  throw new Error(`timeout: ${message}`);
}

function generationBody() {
  return { images: ['fixture-1'], scenario: 'valid', level: '6e' };
}

test('V2 — récupération après interruptions critiques', { timeout: 300000 }, async (t) => {
  let server = await startV2();
  try {
    const aliceCookie = await apiLogin(server.baseUrl, 'alice', 'alice-pin');
    const adminCookie = await apiLogin(server.baseUrl, 'admin', 'admin-pin');

    async function exported() {
      const response = await api(server.baseUrl, '/api/export', { cookie: adminCookie });
      assert.equal(response.status, 200, JSON.stringify(response.data));
      return response.data.data;
    }

    async function documents() {
      const response = await api(server.baseUrl, '/api/documents', { cookie: aliceCookie });
      assert.equal(response.status, 200, JSON.stringify(response.data));
      return response.data.documents;
    }

    async function quota() {
      const response = await api(server.baseUrl, '/api/quota', { cookie: aliceCookie });
      assert.equal(response.status, 200, JSON.stringify(response.data));
      return response.data.quota;
    }

    async function waitForOperation(key, predicate) {
      return await waitFor(async () => {
        const data = await exported();
        const operation = data.generationRequests.find((entry) => entry.key === key);
        return operation && predicate(operation) ? operation : null;
      }, `operation ${key}`);
    }

    async function startPaused(key, stage) {
      const pending = api(server.baseUrl, '/api/generations', {
        cookie: aliceCookie,
        method: 'POST',
        body: generationBody(),
        key,
        headers: { 'x-v2-pause': stage, 'x-v2-pause-ms': '2000' }
      });
      pending.catch(() => {});
      const operation = await waitForOperation(key, (entry) =>
        stage === 'completed' ? entry.status === 'completed' : entry.response?.stage === stage
      );
      return { pending, operation };
    }

    async function stopRestartRecover(pending) {
      await server.stop();
      await pending.catch(() => {});
      server = await restartV2(server);
      const response = await api(server.baseUrl, '/api/recovery/run', {
        cookie: adminCookie,
        method: 'POST',
        body: { olderThanMs: 0 }
      });
      assert.equal(response.status, 200, JSON.stringify(response.data));
      return response.data;
    }

    async function interrupt(stage, key) {
      const beforeDocuments = await documents();
      const beforeQuota = await quota();
      const { pending } = await startPaused(key, stage);
      const recovery = await stopRestartRecover(pending);
      return { beforeDocuments, beforeQuota, recovery };
    }

    await t.test('arrêt après réservation', async () => {
      const { beforeDocuments, beforeQuota, recovery } = await interrupt('reserved', 'v2-crash-reserved');
      assert.ok(recovery.failed >= 1);
      assert.equal((await quota()).used, beforeQuota.used);
      assert.equal((await quota()).reserved, 0);
      assert.equal((await documents()).length, beforeDocuments.length);
      const retry = await api(server.baseUrl, '/api/generations', {
        cookie: aliceCookie, method: 'POST', body: generationBody(), key: 'v2-crash-reserved'
      });
      assert.equal(retry.data.code, 'interrupted');
      assert.equal((await quota()).used, beforeQuota.used);
    });

    await t.test('arrêt pendant la génération', async () => {
      const { beforeDocuments, beforeQuota, recovery } = await interrupt('generating', 'v2-crash-generating');
      assert.ok(recovery.failed >= 1);
      assert.equal((await quota()).used, beforeQuota.used);
      assert.equal((await quota()).reserved, 0);
      assert.equal((await documents()).length, beforeDocuments.length);
    });

    await t.test('arrêt pendant la validation', async () => {
      const { beforeDocuments, beforeQuota, recovery } = await interrupt('validating', 'v2-crash-validating');
      assert.ok(recovery.failed >= 1);
      assert.equal((await quota()).used, beforeQuota.used);
      assert.equal((await quota()).reserved, 0);
      assert.equal((await documents()).length, beforeDocuments.length);
    });

    await t.test('arrêt avant la transaction de sauvegarde et reprise du draft', async () => {
      const { beforeDocuments, beforeQuota, recovery } = await interrupt('saving', 'v2-crash-saving');
      assert.ok(recovery.completed >= 1);
      assert.equal((await documents()).length, beforeDocuments.length + 1);
      assert.equal((await quota()).used, beforeQuota.used + 1);
      assert.equal((await quota()).reserved, 0);
      const operation = await waitForOperation('v2-crash-saving', (entry) => entry.status === 'completed');
      const retry = await api(server.baseUrl, '/api/generations', {
        cookie: aliceCookie, method: 'POST', body: generationBody(), key: 'v2-crash-saving'
      });
      assert.equal(retry.data.quiz.id, operation.quizId);
      assert.equal((await quota()).used, beforeQuota.used + 1);
    });

    await t.test('arrêt après consommation mais avant réponse', async () => {
      const { beforeQuota } = await interrupt('completed', 'v2-crash-completed');
      assert.equal((await quota()).used, beforeQuota.used + 1);
      assert.equal((await quota()).reserved, 0);
      const operation = await waitForOperation('v2-crash-completed', (entry) => entry.status === 'completed');
      const retry = await api(server.baseUrl, '/api/generations', {
        cookie: aliceCookie, method: 'POST', body: generationBody(), key: 'v2-crash-completed'
      });
      assert.equal(retry.data.quiz.id, operation.quizId);
      assert.equal((await quota()).used, beforeQuota.used + 1);
      assert.equal((await documents()).filter((document) => document.id === operation.quizId).length, 1);
    });

    await t.test('annulation simultanée avec la validation', async () => {
      const beforeDocuments = await documents();
      const beforeQuota = await quota();
      const key = 'v2-cancel-validation';
      const { pending } = await startPaused(key, 'validating');
      const cancellation = await api(server.baseUrl, '/api/generations/cancel', {
        cookie: aliceCookie, method: 'POST', body: { key }
      });
      assert.equal(cancellation.data.cancelled, true, JSON.stringify(cancellation.data));
      const response = await pending;
      assert.equal(response.data.code, 'cancelled', JSON.stringify(response.data));
      const recovery = await api(server.baseUrl, '/api/recovery/run', {
        cookie: adminCookie, method: 'POST', body: { olderThanMs: 0 }
      });
      assert.equal(recovery.status, 200);
      assert.equal((await quota()).used, beforeQuota.used);
      assert.equal((await quota()).reserved, 0);
      assert.equal((await documents()).length, beforeDocuments.length);
    });
  } finally {
    await server.cleanup();
  }
});

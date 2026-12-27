import test from 'node:test';
import assert from 'node:assert/strict';
import { startV2, api, apiLogin } from './v2-helper.mjs';

function withoutDate(data) {
  const copy = structuredClone(data);
  delete copy.exportedAt;
  return copy;
}

test('V2 — export et restauration avec opérations idempotentes', { timeout: 180000 }, async () => {
  const source = await startV2();
  let restored;
  try {
    const aliceCookie = await apiLogin(source.baseUrl, 'alice', 'alice-pin');
    const adminCookie = await apiLogin(source.baseUrl, 'admin', 'admin-pin');
    const generated = await api(source.baseUrl, '/api/generations', {
      cookie: aliceCookie,
      method: 'POST',
      body: { images: ['fixture-1'], scenario: 'valid', level: '6e' },
      key: 'v2-transfer-generation'
    });
    assert.equal(generated.status, 201, JSON.stringify(generated.data));
    const historical = await api(source.baseUrl, '/api/documents/q-historique-001', { cookie: aliceCookie });
    const document = { ...historical.data.document, id: 'q-transfer-document', title: 'Document transféré' };
    const saved = await api(source.baseUrl, '/api/documents', {
      cookie: aliceCookie,
      method: 'POST',
      body: { document },
      key: 'v2-transfer-document'
    });
    assert.equal(saved.status, 201, JSON.stringify(saved.data));
    const exported = await api(source.baseUrl, '/api/export', { cookie: adminCookie });
    assert.equal(exported.status, 200, JSON.stringify(exported.data));
    const sourceData = exported.data.data;
    assert.equal(sourceData.documentOperations.length, 1);
    await source.stop();

    restored = await startV2({ seed: 'fixtures/auth.sql' });
    const restoredAdmin = await apiLogin(restored.baseUrl, 'admin', 'admin-pin');
    const restore = await api(restored.baseUrl, '/api/restore', {
      cookie: restoredAdmin,
      method: 'POST',
      body: { data: sourceData }
    });
    assert.equal(restore.status, 200, JSON.stringify(restore.data));
    const restoredAlice = await apiLogin(restored.baseUrl, 'alice', 'alice-pin');
    const restoredQuiz = await api(restored.baseUrl, `/api/documents/${generated.data.quiz.id}`, { cookie: restoredAlice });
    assert.deepEqual(restoredQuiz.data.document, generated.data.quiz);
    const restoredDocument = await api(restored.baseUrl, '/api/documents/q-transfer-document', { cookie: restoredAlice });
    assert.deepEqual(restoredDocument.data.document, document);
    const duplicate = await api(restored.baseUrl, '/api/documents', {
      cookie: restoredAlice,
      method: 'POST',
      body: { document },
      key: 'v2-transfer-document'
    });
    assert.equal(duplicate.status, 201);
    const restoredExport = await api(restored.baseUrl, '/api/export', { cookie: restoredAdmin });
    assert.deepEqual(withoutDate(restoredExport.data.data), withoutDate(sourceData));
  } finally {
    await source.cleanup();
    await restored?.cleanup();
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { startV3, login, collection, api, apiLogin } from './v3-helper.mjs';

function withoutDate(data) {
  const copy = structuredClone(data);
  delete copy.exportedAt;
  return copy;
}

test('V3 — état structuré, projection etoiles et isolation', { timeout: 180000 }, async () => {
  const server = await startV3();
  try {
    const aliceCookie = await apiLogin(server.baseUrl, 'alice', 'alice-pin');
    const bobCookie = await apiLogin(server.baseUrl, 'bob', 'bob-pin');
    const alice = await login(server.baseUrl, 'alice', 'alice-pin');
    const bob = await login(server.baseUrl, 'bob', 'bob-pin');
    const aliceDocuments = await collection(alice);
    const bobDocuments = await collection(bob);
    const historical = await aliceDocuments.doc('q-historique-001').get();
    const initial = await aliceDocuments.doc('etoiles').get();
    assert.equal(initial.unknownFutureField, 'conserver');

    const changed = {
      ...initial,
      total: initial.total + 2,
      log: [...initial.log, { t: Date.now(), s: 2, ok: 2, n: 2, p: 'profile-alice', i: historical.id }],
      badges: [...initial.badges, 'v3-badge'],
      done: { ...initial.done, 'Leçon V3': 8 },
      unknownFutureField: 'conserver-v3'
    };
    const first = await api(server.baseUrl, '/api/documents', {
      cookie: aliceCookie,
      method: 'POST',
      body: { document: changed },
      key: 'v3-stars-operation'
    });
    assert.equal(first.status, 201, JSON.stringify(first.data));
    const duplicate = await api(server.baseUrl, '/api/documents', {
      cookie: aliceCookie,
      method: 'POST',
      body: { document: changed },
      key: 'v3-stars-operation'
    });
    assert.equal(duplicate.status, 201);
    assert.equal(duplicate.data.duplicate, true);
    const conflict = await api(server.baseUrl, '/api/documents', {
      cookie: aliceCookie,
      method: 'POST',
      body: { document: { ...changed, total: changed.total + 1 } },
      key: 'v3-stars-operation'
    });
    assert.equal(conflict.status, 409);
    assert.equal(conflict.data.code, 'idempotency_conflict');

    const saved = await aliceDocuments.doc('etoiles').get();
    assert.deepEqual(saved, changed);
    assert.deepEqual(await aliceDocuments.doc('q-historique-001').get(), historical);
    assert.equal((await bobDocuments.doc('etoiles').get()).total, 1);
    const state = await api(server.baseUrl, '/api/v3/state', { cookie: aliceCookie });
    assert.equal(state.status, 200, JSON.stringify(state.data));
    assert.equal(state.data.state.progress.total, changed.total);
    assert.equal(state.data.state.progress.unknownFutureField, 'conserver-v3');
    assert.equal(state.data.state.results.length, changed.log.length);
    assert.deepEqual(state.data.state.rewards.map((entry) => entry.payload), changed.badges);

    const structured = {
      ...state.data.state,
      progress: { ...state.data.state.progress, total: changed.total + 5 },
      results: [...state.data.state.results, { payload: { s: 1, ok: 1, p: 'profile-alice' } }]
    };
    const replaced = await api(server.baseUrl, '/api/v3/state', {
      cookie: aliceCookie,
      method: 'PUT',
      body: { state: structured },
      key: 'v3-structured-replacement'
    });
    assert.equal(replaced.status, 200, JSON.stringify(replaced.data));
    assert.equal(replaced.data.state.progress.total, changed.total + 5);
    assert.equal(replaced.data.state.results.length, changed.log.length + 1);
    assert.equal((await aliceDocuments.doc('etoiles').get()).log.length, changed.log.length + 1);

    const crossWrite = await api(server.baseUrl, '/api/documents', {
      cookie: bobCookie,
      method: 'POST',
      body: { document: historical },
      key: 'v3-cross-profile-write'
    });
    assert.equal(crossWrite.status, 403);
    assert.deepEqual(await aliceDocuments.doc('q-historique-001').get(), historical);
  } finally {
    await server.cleanup();
  }
});

test('V3 — export et restauration de l’état structuré', { timeout: 180000 }, async () => {
  const source = await startV3();
  let restored;
  try {
    const aliceCookie = await apiLogin(source.baseUrl, 'alice', 'alice-pin');
    const adminCookie = await apiLogin(source.baseUrl, 'admin', 'admin-pin');
    const initialResponse = await api(source.baseUrl, '/api/documents/etoiles', { cookie: aliceCookie });
    const initial = initialResponse.data.document;
    const changed = {
      ...initial,
      total: initial.total + 1,
      log: [...initial.log, { t: Date.now(), s: 1, ok: 1, n: 1, p: 'profile-alice' }],
      badges: [...initial.badges, 'export-v3-badge']
    };
    const saved = await api(source.baseUrl, '/api/documents', {
      cookie: aliceCookie,
      method: 'POST',
      body: { document: changed },
      key: 'v3-export-stars'
    });
    assert.equal(saved.status, 201, JSON.stringify(saved.data));
    const exported = await api(source.baseUrl, '/api/export', { cookie: adminCookie });
    assert.equal(exported.status, 200, JSON.stringify(exported.data));
    const sourceData = exported.data.data;
    assert.ok(sourceData.v3State.some((entry) => entry.profileId === 'profile-alice'));
    assert.ok(sourceData.v3Results.some((entry) => entry.profileId === 'profile-alice'));
    assert.ok(sourceData.v3Rewards.some((entry) => entry.payload === 'export-v3-badge'));
    const sourceStars = (await api(source.baseUrl, '/api/documents/etoiles', { cookie: aliceCookie })).data.document;
    await source.stop();

    restored = await startV3({ seed: 'fixtures/auth.sql' });
    const restoredAdmin = await apiLogin(restored.baseUrl, 'admin', 'admin-pin');
    const restore = await api(restored.baseUrl, '/api/restore', {
      cookie: restoredAdmin,
      method: 'POST',
      body: { data: sourceData }
    });
    assert.equal(restore.status, 200, JSON.stringify(restore.data));
    const restoredAliceCookie = await apiLogin(restored.baseUrl, 'alice', 'alice-pin');
    const restoredStars = (await api(restored.baseUrl, '/api/documents/etoiles', { cookie: restoredAliceCookie })).data.document;
    assert.deepEqual(restoredStars, sourceStars);
    const restoredState = await api(restored.baseUrl, '/api/v3/state', { cookie: restoredAliceCookie });
    assert.equal(restoredState.data.state.results.length, changed.log.length);
    const duplicate = await api(restored.baseUrl, '/api/documents', {
      cookie: restoredAliceCookie,
      method: 'POST',
      body: { document: changed },
      key: 'v3-export-stars'
    });
    assert.equal(duplicate.status, 201);
    assert.equal(duplicate.data.duplicate, true);
    const restoredExport = await api(restored.baseUrl, '/api/export', { cookie: restoredAdmin });
    assert.deepEqual(withoutDate(restoredExport.data.data), withoutDate(sourceData));
  } finally {
    await source.cleanup();
    await restored?.cleanup();
  }
});

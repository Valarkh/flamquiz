import test from 'node:test';
import assert from 'node:assert/strict';
import {
  startV6,
  restartV6,
  runtime,
  collection,
  memoryStorage,
  api,
  apiLogin,
  registerApiDevice,
  pullApiDevice,
  operationBody,
  sql
} from './v6-helper.mjs';

function controlledRuntime(server, storage, controls) {
  return runtime(server.baseUrl, {
    storage,
    fetchImpl: async (url, options = {}) => {
      if (!controls.online) throw new TypeError('offline');
      if (controls.loseNext && String(url).includes('/api/v6/sync/operations') && options.method === 'POST') {
        controls.loseNext = false;
        await fetch(url, options);
        return new Response(JSON.stringify({ ok: false, code: 'temporary_unavailable', retryable: true }), {
          status: 503,
          headers: { 'content-type': 'application/json' }
        });
      }
      return await fetch(url, options);
    }
  });
}

async function controlledPair(server) {
  const controlsA = { online: true, loseNext: false };
  const controlsB = { online: true, loseNext: false };
  const storageA = memoryStorage();
  const storageB = memoryStorage();
  const a = controlledRuntime(server, storageA, controlsA);
  const b = controlledRuntime(server, storageB, controlsB);
  await a.login('Alice', 'alice-pin');
  await b.login('Alice', 'alice-pin');
  await a.registerDevice('device-a-0001');
  await b.registerDevice('device-b-0001');
  return {
    a, b, controlsA, controlsB, storageA, storageB,
    docsA: await collection(a), docsB: await collection(b)
  };
}

test('V6 — hors-ligne, réponse perdue, double hors-ligne et reprise idempotente', { timeout: 300000 }, async () => {
  let server = await startV6();
  try {
    const { a, b, controlsA, controlsB, storageA, docsA, docsB } = await controlledPair(server);
    await docsA.all();
    await docsB.all();
    const historical = await docsA.doc('q-historique-001').get();
    const pendingQuiz = { ...historical, id: 'q-v6-offline', title: 'Quiz hors ligne', best: null };
    controlsA.online = false;
    await assert.rejects(docsA.doc(pendingQuiz.id).set(pendingQuiz), (error) => error.code === 'temporary_unavailable');
    assert.equal(await a.outboxSize(), 1);
    assert.equal((await docsA.doc(pendingQuiz.id).get()).title, pendingQuiz.title);
    assert.equal((await docsB.all()).some((document) => document.id === pendingQuiz.id), false);
    controlsA.online = true;
    await a.sync();
    assert.equal(await a.outboxSize(), 0);
    assert.deepEqual(await docsB.doc(pendingQuiz.id).get(), pendingQuiz);

    const lostQuiz = { ...historical, id: 'q-v6-lost-response', title: 'Réponse perdue', best: null };
    controlsA.loseNext = true;
    await assert.rejects(docsA.doc(lostQuiz.id).set(lostQuiz), (error) => error.code === 'temporary_unavailable');
    assert.equal(await a.outboxSize(), 1);
    assert.ok((await docsB.all()).some((document) => document.id === lostQuiz.id));
    await a.sync();
    assert.equal(await a.outboxSize(), 0);
    assert.equal((await docsB.all()).filter((document) => document.id === lostQuiz.id).length, 1);

    const offlineA = { ...historical, id: 'q-v6-offline-a', title: 'Double hors ligne A', best: null };
    const offlineB = { ...historical, id: 'q-v6-offline-b', title: 'Double hors ligne B', best: null };
    controlsA.online = false;
    controlsB.online = false;
    await assert.rejects(docsA.doc(offlineA.id).set(offlineA), (error) => error.code === 'temporary_unavailable');
    await assert.rejects(docsB.doc(offlineB.id).set(offlineB), (error) => error.code === 'temporary_unavailable');
    assert.equal(await a.outboxSize(), 1);
    assert.equal(await b.outboxSize(), 1);
    controlsA.online = true;
    controlsB.online = true;
    await Promise.all([a.sync(), b.sync()]);
    assert.equal(await a.outboxSize(), 0);
    assert.equal(await b.outboxSize(), 0);
    assert.ok((await docsA.all()).some((document) => document.id === offlineB.id));
    assert.ok((await docsB.all()).some((document) => document.id === offlineA.id));

    server = await restartV6(server);
    const restarted = controlledRuntime(server, storageA, controlsA);
    await restarted.login('Alice', 'alice-pin');
    const restartedDocuments = await collection(restarted);
    assert.deepEqual(await restartedDocuments.doc(pendingQuiz.id).get(), pendingQuiz);
    assert.deepEqual(await restartedDocuments.doc(lostQuiz.id).get(), lostQuiz);
  } finally {
    await server.cleanup();
  }
});

async function send(server, device, operation) {
  return await api(server.baseUrl, '/api/v6/sync/operations', {
    cookie: device.cookie,
    headers: device.headers,
    method: 'POST',
    body: operation
  });
}

test('V6 — révocation, expiration, falsification et isolation entre familles', { timeout: 300000 }, async () => {
  const server = await startV6();
  try {
    const aliceCookie = await apiLogin(server.baseUrl, 'Alice', 'alice-pin');
    const alice = await registerApiDevice(server.baseUrl, aliceCookie, 'device-a-0001');
    const secondCookie = await apiLogin(server.baseUrl, 'Alice', 'alice-pin');
    const second = await registerApiDevice(server.baseUrl, secondCookie, 'device-a-0002');
    const charlieCookie = await apiLogin(server.baseUrl, 'Charlie', 'charlie-pin');
    const charlie = await registerApiDevice(server.baseUrl, charlieCookie, 'device-c-0001');
    const alicePull = await pullApiDevice(server.baseUrl, alice);
    const historical = alicePull.data.documents.find((document) => document.id === 'q-historique-001');
    const aliceQuiz = { ...historical, id: 'q-v6-alice-private', title: 'Quiz Alice privé', best: null };
    const created = await send(server, alice, operationBody(alice, 'alice-private', 'quiz', aliceQuiz.id, aliceQuiz, null, 0));
    assert.equal(created.status, 201, JSON.stringify(created.data));
    const charliePull = await pullApiDevice(server.baseUrl, charlie);
    assert.equal(charliePull.data.documents.some((document) => document.id === aliceQuiz.id), false);

    const forged = await pullApiDevice(server.baseUrl, { ...charlie, headers: alice.headers });
    assert.equal(forged.status, 403);
    assert.equal(forged.data.code, 'device_forbidden');
    const wrongToken = await pullApiDevice(server.baseUrl, {
      ...alice,
      headers: { 'x-v6-device-id': alice.device.id, 'x-v6-device-token': 'invalid-token' }
    });
    assert.equal(wrongToken.status, 403);

    const charlieQuiz = { ...historical, id: 'q-v6-charlie-private', title: 'Quiz Charlie privé', best: null };
    assert.equal((await send(server, charlie, operationBody(charlie, 'charlie-private', 'quiz', charlieQuiz.id, charlieQuiz, null, 0))).status, 201);
    assert.equal((await pullApiDevice(server.baseUrl, alice)).data.documents.some((document) => document.id === charlieQuiz.id), false);

    const forgedProfile = await send(server, alice, operationBody(
      alice,
      'forged-profile',
      'profile',
      'profile-charlie',
      { ...charliePull.data.profile, avatar: '🐼' },
      charliePull.data.profile,
      charliePull.data.revisions.profile
    ));
    assert.equal(forgedProfile.status, 403);

    const replay = operationBody(second, 'revoked-operation', 'quiz', 'q-v6-revoked', { ...historical, id: 'q-v6-revoked', best: null }, null, 0);
    assert.equal((await send(server, second, replay)).status, 201);
    const revoked = await api(server.baseUrl, `/api/v6/devices/${second.device.id}/revoke`, {
      cookie: second.cookie, method: 'POST'
    });
    assert.equal(revoked.status, 200, JSON.stringify(revoked.data));
    const revokedPull = await pullApiDevice(server.baseUrl, second);
    assert.equal(revokedPull.status, 403);
    assert.equal(revokedPull.data.code, 'device_revoked');
    assert.equal((await send(server, second, replay)).status, 403);
    const afterRevocation = await pullApiDevice(server.baseUrl, alice);
    assert.equal(afterRevocation.status, 200);
    assert.equal(afterRevocation.data.documents.filter((document) => document.id === 'q-v6-revoked').length, 1);

    const token = alice.cookie.split('=')[1];
    await sql(server.state, `UPDATE sessions SET expires_at = '2000-01-01T00:00:00.000Z' WHERE token = '${token}'`);
    assert.equal((await pullApiDevice(server.baseUrl, alice)).status, 401);
    alice.cookie = await apiLogin(server.baseUrl, 'Alice', 'alice-pin');
    assert.equal((await pullApiDevice(server.baseUrl, alice)).status, 200);
    const revokedToken = alice.cookie.split('=')[1];
    await sql(server.state, `DELETE FROM sessions WHERE token = '${revokedToken}'`);
    assert.equal((await pullApiDevice(server.baseUrl, alice)).status, 401);
    alice.cookie = await apiLogin(server.baseUrl, 'Alice', 'alice-pin');
    assert.equal((await pullApiDevice(server.baseUrl, alice)).status, 200);

    const devices = await api(server.baseUrl, '/api/v6/devices', { cookie: alice.cookie });
    assert.equal(devices.status, 200);
    assert.ok(!JSON.stringify(devices.data).includes('token_hash'));
    assert.ok(!JSON.stringify(devices.data).includes(alice.token));
  } finally {
    await server.cleanup();
  }
});

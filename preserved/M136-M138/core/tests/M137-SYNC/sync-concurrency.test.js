const test = require('node:test');
const assert = require('node:assert/strict');
const {
  FakeBackend,
  doc,
  createDevice,
  records,
  latest,
  states,
  emit,
  settle,
  waitFor,
  tick,
  delayNextTransaction,
  lockManager
} = require('./harness');

test('diagnostic — A hors ligne puis B en ligne : la reconnexion de A écrase B sans conflit', async () => {
  const backend = new FakeBackend();
  const A = await createDevice(backend, 'A', { onLine: false });
  const B = await createDevice(backend, 'B');
  assert.equal(await A.h.fn.store(doc('shared', 'A')), false);
  assert.equal(latest(A, 'shared').status, 'pending');
  assert.equal(await B.h.fn.store(doc('shared', 'B')), true);
  assert.equal(backend.value('shared').version, 'B');
  emit(A);
  await settle(A.h);
  assert.equal(A.h.context.saved[0].version, 'A');
  assert.equal(A.h.fn.syncCounts().conflicts, 0);
  A.navigator.onLine = true;
  await A.h.fn.flushPendingStores();
  assert.equal(backend.value('shared').version, 'A');
  assert.equal(latest(A, 'shared').remoteConfirmed, true);
  assert.deepEqual(backend.forDocument('shared').map(call => call.value.version), ['B', 'A']);
});

test('diagnostic — deux appareils simultanés : le dernier set résolu gagne dans les deux ordres', async () => {
  for (const order of [['A', 'B'], ['B', 'A']]) {
    const backend = new FakeBackend();
    backend.handler = () => ({ apply: false, resolve: false });
    const A = await createDevice(backend, 'A');
    const B = await createDevice(backend, 'B');
    const promises = { A: A.h.fn.store(doc('shared', 'A')), B: B.h.fn.store(doc('shared', 'B')) };
    await waitFor(() => backend.calls.length === 2);
    const calls = { A: backend.calls.find(call => call.device === 'A'), B: backend.calls.find(call => call.device === 'B') };
    for (const name of order) {
      backend.succeed(calls[name]);
      assert.equal(await promises[name], true);
    }
    assert.equal(backend.value('shared').version, order[1]);
    assert.equal(latest(A, 'shared').remoteConfirmed, true);
    assert.equal(latest(B, 'shared').remoteConfirmed, true);
    assert.equal(records(A, 'shared').some(record => record.conflict), false);
    assert.equal(records(B, 'shared').some(record => record.conflict), false);
  }
});

test('diagnostic — snapshot distant pendant une écriture locale : le pending local masque puis écrase le distant', async () => {
  const backend = new FakeBackend();
  backend.documents.set('shared', doc('shared', 'remote'));
  const A = await createDevice(backend, 'A');
  const delay = delayNextTransaction(A);
  const saving = A.h.fn.store(doc('shared', 'local'));
  await waitFor(() => delay.transaction);
  assert.equal(states(A).get('shared').localPending, true);
  emit(A);
  await tick(2);
  assert.equal(A.h.context.saved[0].version, 'local');
  assert.equal(A.h.fn.syncCounts().conflicts, 0);
  delay.gate.resolve();
  assert.equal(await saving, true);
  await settle(A.h);
  delay.restore();
  assert.equal(backend.value('shared').version, 'local');
  assert.equal(records(A, 'shared').some(record => record.conflict), false);
});

test('diagnostic — ancien snapshot pendant une nouvelle opération syncing : la nouvelle opération survit', async () => {
  const backend = new FakeBackend();
  const A = await createDevice(backend, 'A');
  assert.equal(await A.h.fn.store(doc('shared', 'V1')), true);
  backend.handler = () => ({ apply: false, resolve: false });
  const saving = A.h.fn.store(doc('shared', 'V2'));
  await waitFor(() => backend.calls.length === 2 && latest(A, 'shared').status === 'syncing');
  emit(A);
  await tick(3);
  assert.equal(records(A, 'shared').length, 2);
  assert.equal(latest(A, 'shared').value.version, 'V2');
  assert.equal(latest(A, 'shared').conflict, null);
  backend.succeed(backend.calls[1]);
  assert.equal(await saving, true);
  emit(A);
  await settle(A.h);
  assert.equal(records(A, 'shared').length, 0);
  assert.equal(backend.value('shared').version, 'V2');
});

test('diagnostic — ancien snapshot après confirmation V2 : un faux conflit est créé', async () => {
  const backend = new FakeBackend();
  const A = await createDevice(backend, 'A');
  assert.equal(await A.h.fn.store(doc('shared', 'V1')), true);
  assert.equal(await A.h.fn.store(doc('shared', 'V2')), true);
  backend.documents.set('shared', doc('shared', 'V1'));
  emit(A);
  await settle(A.h);
  const current = latest(A, 'shared');
  assert.equal(current.value.version, 'V2');
  assert.equal(current.status, 'conflict');
  assert.equal(current.conflict.remote.version, 'V1');
  assert.equal(records(A, 'shared').length, 2);
});

test('diagnostic — échec réseau avant écriture : pending durable puis reprise', async () => {
  const backend = new FakeBackend();
  backend.handler = () => ({ apply: false, resolve: false });
  const A = await createDevice(backend, 'A');
  const saving = A.h.fn.store(doc('shared', 'local'));
  await waitFor(() => backend.calls.length === 1);
  backend.reject(backend.calls[0]);
  assert.equal(await saving, false);
  assert.equal(backend.value('shared'), undefined);
  assert.equal(latest(A, 'shared').status, 'pending');
  assert.equal(latest(A, 'shared').lastError, 'remote');
  backend.handler = null;
  await A.h.fn.flushPendingStores();
  assert.equal(backend.value('shared').version, 'local');
  assert.equal(latest(A, 'shared').remoteConfirmed, true);
  assert.equal(backend.calls.length, 2);
});

test('diagnostic — réponse perdue après écriture : le snapshot réconcilie sans second set', async () => {
  const backend = new FakeBackend();
  backend.handler = () => ({ apply: true, resolve: false });
  const A = await createDevice(backend, 'A');
  const saving = A.h.fn.store(doc('shared', 'local'));
  await waitFor(() => backend.calls.length === 1 && backend.calls[0].applied);
  backend.reject(backend.calls[0]);
  assert.equal(await saving, false);
  assert.equal(backend.value('shared').version, 'local');
  assert.equal(latest(A, 'shared').status, 'pending');
  emit(A);
  await settle(A.h);
  assert.equal(records(A, 'shared').length, 0);
  assert.equal(backend.calls.length, 1);
});

test('diagnostic — réponse perdue sans snapshot : la reprise émet un second set identique', async () => {
  const backend = new FakeBackend();
  backend.handler = () => ({ apply: true, resolve: false });
  const A = await createDevice(backend, 'A');
  const saving = A.h.fn.store(doc('shared', 'local'));
  await waitFor(() => backend.calls.length === 1 && backend.calls[0].applied);
  backend.reject(backend.calls[0]);
  assert.equal(await saving, false);
  backend.handler = null;
  await A.h.fn.flushPendingStores();
  assert.equal(backend.calls.length, 2);
  assert.deepEqual(backend.calls.map(call => call.value.version), ['local', 'local']);
  assert.equal(backend.value('shared').version, 'local');
  assert.equal(latest(A, 'shared').remoteConfirmed, true);
});

test('diagnostic — Web Locks partagé sérialise les sets mais n’empêche pas le dernier écraseur', async () => {
  const backend = new FakeBackend();
  backend.handler = () => ({ apply: false, resolve: false });
  const locks = lockManager();
  const A = await createDevice(backend, 'A', { locks });
  const B = await createDevice(backend, 'B', { locks });
  const promises = [A.h.fn.store(doc('shared', 'A')), B.h.fn.store(doc('shared', 'B'))];
  await waitFor(() => backend.calls.length === 1);
  backend.succeed(backend.calls[0]);
  await waitFor(() => backend.calls.length === 2);
  backend.succeed(backend.calls[1]);
  assert.deepEqual(await Promise.all(promises), [true, true]);
  assert.equal(locks.maximumActive, 1);
  assert.equal(backend.calls.length, 2);
  assert.equal(backend.value('shared').version, backend.calls[1].value.version);
});

test('diagnostic — set résolu sans écriture ni snapshot produit une confirmation locale prématurée', async () => {
  const backend = new FakeBackend();
  backend.handler = () => ({ apply: false, resolve: true });
  const A = await createDevice(backend, 'A');
  assert.equal(await A.h.fn.store(doc('shared', 'unwritten')), true);
  assert.equal(backend.value('shared'), undefined);
  assert.equal(latest(A, 'shared').status, 'confirmed');
  assert.equal(latest(A, 'shared').remoteConfirmed, true);
  assert.equal(records(A, 'shared').length, 1);
  assert.match(A.h.fn.storeStatusMessage('shared'), /Synchronisation confirmée/);
});

test('diagnostic — snapshots hors ordre : une ancienne progression écrase une progression plus récente', async () => {
  const backend = new FakeBackend();
  const A = await createDevice(backend, 'A');
  backend.documents.set('etoiles', { id: 'etoiles', total: 10, log: [{ t: 2 }] });
  emit(A);
  await settle(A.h);
  assert.equal(A.h.context.stars.total, 10);
  backend.documents.set('etoiles', { id: 'etoiles', total: 5, log: [{ t: 1 }] });
  emit(A);
  await settle(A.h);
  assert.equal(A.h.context.stars.total, 5);
  assert.deepEqual(Array.from(A.h.context.stars.log, record => record.t), [1]);
  assert.equal(A.h.fn.syncCounts().conflicts, 0);
});

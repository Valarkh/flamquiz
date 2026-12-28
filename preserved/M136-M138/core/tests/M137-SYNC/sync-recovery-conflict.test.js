const test = require('node:test');
const assert = require('node:assert/strict');
const { source } = require('../M111/harness');
const {
  FakeBackend,
  FakeIndexedDB,
  doc,
  scope,
  createDevice,
  ops,
  states,
  persistence,
  records,
  latest,
  rawOperations,
  emit,
  settle,
  waitFor,
  tick,
  delayNextTransaction
} = require('./harness');

test('diagnostic — rechargement : pending restauré et syncing redevient pending', async () => {
  const backend = new FakeBackend();
  const A = await createDevice(backend, 'A', { onLine: false });
  assert.equal(await A.h.fn.store(doc('shared', 'offline')), false);
  const B = await createDevice(backend, 'B', { fake: A.fake, scope: A.scope, onLine: false });
  assert.equal(latest(B, 'shared').status, 'pending');
  assert.equal(latest(B, 'shared').value.version, 'offline');
  assert.equal(rawOperations(B).length, 1);
  B.navigator.onLine = true;
  await B.h.fn.flushPendingStores();
  assert.equal(backend.value('shared').version, 'offline');
  assert.equal(latest(B, 'shared').remoteConfirmed, true);

  const interruptedBackend = new FakeBackend();
  interruptedBackend.handler = () => ({ apply: false, resolve: false });
  const C = await createDevice(interruptedBackend, 'C');
  const saving = C.h.fn.store(doc('shared', 'interrupted'));
  await waitFor(() => interruptedBackend.calls.length === 1 && latest(C, 'shared').status === 'syncing');
  const D = await createDevice(interruptedBackend, 'D', { fake: C.fake, scope: C.scope, onLine: false });
  assert.equal(latest(D, 'shared').status, 'pending');
  interruptedBackend.reject(interruptedBackend.calls[0]);
  assert.equal(await saving, false);
  D.navigator.onLine = true;
  interruptedBackend.handler = null;
  await D.h.fn.flushPendingStores();
  assert.equal(interruptedBackend.value('shared').version, 'interrupted');
  assert.equal(interruptedBackend.calls.length, 2);
});

test('diagnostic — échec de commit pendant une sauvegarde avec rechargement : aucune intention durable restaurée', async () => {
  const backend = new FakeBackend();
  const A = await createDevice(backend, 'A');
  const delay = delayNextTransaction(A);
  const saving = A.h.fn.store(doc('shared', 'non-committee'));
  await waitFor(() => delay.transaction);
  const reloading = createDevice(backend, 'reload', { fake: A.fake, scope: A.scope, onLine: false });
  await tick(2);
  A.fake.failCommit = true;
  delay.gate.resolve();
  assert.equal(await saving, false);
  const B = await reloading;
  delay.restore();
  assert.equal(rawOperations(B).length, 0);
  assert.equal(states(B).has('shared'), false);
  assert.equal(backend.value('shared'), undefined);
});

test('diagnostic — snapshot fromCache ne acquitte pas une opération pending', async () => {
  const backend = new FakeBackend();
  const A = await createDevice(backend, 'A', { onLine: false });
  const value = doc('shared', 'local');
  assert.equal(await A.h.fn.store(value), false);
  backend.documents.set('shared', value);
  emit(A, true);
  await settle(A.h);
  assert.equal(records(A, 'shared').length, 1);
  assert.equal(latest(A, 'shared').status, 'pending');
  assert.equal(backend.calls.length, 0);
});

async function conflictedDevice() {
  const backend = new FakeBackend();
  const A = await createDevice(backend, 'A');
  assert.equal(await A.h.fn.store(doc('shared', 'local')), true);
  backend.documents.set('shared', doc('shared', 'remote'));
  emit(A);
  await settle(A.h);
  assert.equal(latest(A, 'shared').status, 'conflict');
  return { backend, A };
}

test('diagnostic — conflit détecté : les deux versions survivent mais retry et syncCenter ne proposent aucune résolution', async () => {
  const { backend, A } = await conflictedDevice();
  const current = latest(A, 'shared');
  assert.equal(current.value.version, 'local');
  assert.equal(current.conflict.remote.version, 'remote');
  assert.equal(rawOperations(A)[0].conflict.remote.version, 'remote');
  const calls = backend.calls.length;
  assert.equal(await A.h.fn.retryStore('shared'), false);
  assert.equal(backend.calls.length, calls);
  assert.equal(latest(A, 'shared').value.version, 'local');
  assert.equal(latest(A, 'shared').conflict.remote.version, 'remote');
  const buttons = [];
  A.h.context.clear = () => {};
  A.h.context.app = { classList: { add() {} }, querySelector: () => null };
  A.h.context.el = (tag, text) => ({ text: String(text), setAttribute() {} });
  A.h.context.button = (text, onclick) => {
    const button = { text, onclick };
    buttons.push(button);
    return button;
  };
  A.h.context.profile = () => {};
  A.h.fn.syncCenter();
  assert.equal(buttons.some(button => button.text === 'Retour au profil'), true);
  assert.equal(buttons.some(button => /Réessayer|Choisir|Résoudre/.test(button.text)), false);
});

test('diagnostic — un acquittement ultérieur efface la version alternative en conflit sans résolution', async () => {
  const { backend, A } = await conflictedDevice();
  assert.equal(latest(A, 'shared').conflict.remote.version, 'remote');
  backend.documents.set('shared', doc('shared', 'local'));
  emit(A);
  await settle(A.h);
  assert.equal(records(A, 'shared').length, 0);
  assert.equal(rawOperations(A).length, 0);
  assert.equal(states(A).has('shared'), false);
  assert.equal(A.h.fn.syncCounts().conflicts, 0);
  assert.equal(backend.value('shared').version, 'local');
});

test('diagnostic — scopes IndexedDB séparés mais collection distante partagée entre profils', async () => {
  const backend = new FakeBackend();
  const fake = new FakeIndexedDB();
  const A = await createDevice(backend, 'A', { fake, scope: scope('user', 'p1') });
  const B = await createDevice(backend, 'B', { fake, scope: scope('user', 'p2') });
  assert.notEqual(A.h.fn.persistenceDatabaseName(A.scope), B.h.fn.persistenceDatabaseName(B.scope));
  assert.equal(await A.h.fn.store(doc('shared', 'profile-A')), true);
  assert.equal(await B.h.fn.store(doc('shared', 'profile-B')), true);
  assert.equal(backend.value('shared').version, 'profile-B');
  assert.equal(rawOperations(A)[0].value.version, 'profile-A');
  assert.equal(rawOperations(B)[0].value.version, 'profile-B');
  const before = JSON.stringify(rawOperations(A));
  assert.equal(await A.h.fn.configurePersistence(B.scope), false);
  assert.match(persistence(A).error, /ne peut pas changer/);
  assert.equal(persistence(A).scope, A.scope);
  assert.equal(JSON.stringify(rawOperations(A)), before);
  assert.match(source, /const PROFIL='p1'/);
  assert.match(source, /col=db\.collection\('data\/users\/'\+userId\)/);
});

test('diagnostic — opération répétée : déduplication pending/confirmed puis nouveau set après acquittement', async () => {
  const backend = new FakeBackend();
  backend.handler = () => ({ apply: true, resolve: false });
  const A = await createDevice(backend, 'A');
  const value = doc('shared', 'same');
  const first = A.h.fn.store(value);
  const repeated = A.h.fn.store(value);
  assert.strictEqual(first, repeated);
  await waitFor(() => backend.calls.length === 1);
  assert.equal(records(A, 'shared').length, 1);
  assert.equal(latest(A, 'shared').revision, 1);
  backend.succeed(backend.calls[0]);
  assert.equal(await first, true);
  assert.equal(await repeated, true);
  assert.equal(await A.h.fn.store(value), true);
  assert.equal(backend.calls.length, 1);
  emit(A);
  await settle(A.h);
  assert.equal(records(A, 'shared').length, 0);
  const afterAck = A.h.fn.store(value);
  await waitFor(() => backend.calls.length === 2);
  backend.succeed(backend.calls[1]);
  assert.equal(await afterAck, true);
  assert.equal(backend.calls.length, 2);
  assert.equal(rawOperations(A).length, 1);
  assert.equal(latest(A, 'shared').revision, 2);
  assert.equal(backend.value('shared').version, 'same');
  assert.equal(A.h.context.stars.total, 0);
  assert.match(source, /stars\.total\+=won/);
  assert.doesNotMatch(source, /idempoten/i);
});

test('statique — pagehide lance une écriture asynchrone sans attente explicite', () => {
  assert.match(source, /window\.addEventListener\('pagehide',\(\)=>\{preserveLocalOperations\(\)\}\);/);
  assert.doesNotMatch(source, /pagehide[^\n]*persistenceIdle/);
  assert.match(source, /document\.addEventListener\('visibilitychange',[\s\S]*?else preserveLocalOperations\(\);/);
});

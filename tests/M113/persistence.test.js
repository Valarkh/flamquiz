const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const crypto = require('node:crypto');
const {
  makeHarness,
  remoteColumn,
  localStores,
  localOperations,
  deferred,
  waitFor,
  settle,
  snapshot,
  clone,
  FakeIndexedDB
} = require('./harness');
const { source } = require('../M111/harness');

function canonical(value) {
  if (!value || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(canonical);
  return Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])]));
}

const scope = '["user-fixture","p1"]';
const databaseName = 'flamquiz-sync-' + encodeURIComponent(scope);
const value = (id, total) => ({ id, total, log: [] });

test('écriture locale transactionnelle, rechargement et fermeture/réouverture simulée', async () => {
  const remote = remoteColumn();
  const first = await makeHarness({ loaded: false, col: remote.col });
  assert.equal(await first.h.fn.store(value('etoiles', 7)), false);
  assert.equal(remote.state.attempts, 0);
  let records = first.fake.all(databaseName, 'operations');
  assert.equal(records.length, 1);
  assert.equal(records[0].value.total, 7);
  assert.equal(records[0].status, 'pending');
  assert.match(records[0].signature, /^[0-9a-f]{64}$/);
  assert.equal(records[0].key.includes(JSON.stringify(records[0].value)), false);
  assert.equal(localStores(first.h).get('etoiles').durable, true);
  assert.equal(localStores(first.h).get('etoiles').remoteConfirmed, false);

  const reopened = await makeHarness({ fake: first.fake, loaded: false, col: remote.col });
  assert.equal(reopened.ready, true);
  assert.equal(localStores(reopened.h).get('etoiles').value.total, 7);
  assert.equal(localOperations(reopened.h).size, 1);
  assert.equal(remote.state.attempts, 0);
});

test('échec distant : la modification durable et sa valeur sont conservées', async () => {
  const remote = remoteColumn({}, { set: async () => { throw new Error('serveur fixture indisponible'); } });
  const h = await makeHarness({ col: remote.col });
  assert.equal(await h.h.fn.store(value('etoiles', 9)), false);
  const records = h.fake.all(databaseName, 'operations');
  assert.equal(records.length, 1);
  assert.equal(records[0].value.total, 9);
  assert.equal(records[0].status, 'pending');
  assert.equal(records[0].lastError, 'remote');
  assert.equal(remote.state.attempts, 1);

  const reopened = await makeHarness({ fake: h.fake, col: remote.col });
  assert.equal(localStores(reopened.h).get('etoiles').value.total, 9);
  assert.equal(localOperations(reopened.h).size, 1);
});

test('retour de connexion : synchronisation puis purge seulement après snapshot serveur', async () => {
  const navigator = { onLine: false, locks: { request: (name, options, callback) => callback() } };
  const remote = remoteColumn();
  const h = await makeHarness({ navigator, col: remote.col });
  assert.equal(await h.h.fn.store(value('etoiles', 11)), false);
  assert.equal(localOperations(h.h).size, 1);
  navigator.onLine = true;
  assert.deepEqual(Array.from(await h.h.fn.flushPendingStores()), [true]);
  assert.equal(remote.remote.etoiles.total, 11);
  assert.equal(localOperations(h.h).size, 1);
  assert.equal([...localOperations(h.h).values()][0].remoteConfirmed, true);
  assert.equal(localStores(h.h).get('etoiles').remoteConfirmed, true);

  h.h.fn.readSnapshot(snapshot(remote.remote.etoiles));
  await settle(h.h);
  assert.equal(localOperations(h.h).size, 0);
  assert.equal(h.fake.all(databaseName, 'operations').length, 0);
});

test('interruption entre conservation locale et première tentative distante', async () => {
  const remote = remoteColumn();
  const first = await makeHarness({ loaded: false, col: remote.col });
  await first.h.fn.store(value('q-interrompu', 3));
  assert.equal(remote.state.attempts, 0);

  const reopened = await makeHarness({ fake: first.fake, col: remote.col });
  assert.equal(localStores(reopened.h).get('q-interrompu').value.total, 3);
  assert.deepEqual(Array.from(await reopened.h.fn.flushPendingStores()), [true]);
  assert.equal(remote.remote['q-interrompu'].total, 3);
  assert.equal(remote.state.attempts, 1);
});

test('reprise après interruption pendant la synchronisation avec statut syncing', async () => {
  const gate = deferred();
  const remote = {};
  let attempts = 0;
  const col = {
    doc: id => ({
      set: async data => {
        attempts++;
        if (attempts === 1) await gate.promise;
        remote[id] = clone(data);
      }
    })
  };
  const first = await makeHarness({ col });
  const writing = first.h.fn.store(value('etoiles', 15));
  await waitFor(() => attempts === 1 && first.fake.all(databaseName, 'operations')[0]?.status === 'syncing');

  const reopened = await makeHarness({ fake: first.fake });
  const restored = [...localOperations(reopened.h).values()][0];
  assert.equal(restored.status, 'pending');
  assert.equal(restored.value.total, 15);
  assert.deepEqual(Array.from(await reopened.h.fn.flushPendingStores()), [true]);
  gate.resolve();
  assert.equal(await writing, true);
  assert.equal(remote.etoiles.total, 15);
  reopened.h.fn.readSnapshot(snapshot(remote.etoiles));
  await settle(reopened.h);
  assert.equal(reopened.fake.all(databaseName, 'operations').length, 0);
});

test('doublons : même promesse, même opération et une seule écriture distante', async () => {
  const gate = deferred();
  let attempts = 0;
  const col = { doc: () => ({ set: async () => { attempts++; await gate.promise; } }) };
  const h = await makeHarness({ col });
  const first = h.h.fn.store(value('q-doublon', 1));
  const second = h.h.fn.store(value('q-doublon', 1));
  assert.strictEqual(first, second);
  await waitFor(() => attempts === 1);
  gate.resolve();
  assert.equal(await first, true);
  assert.equal(await second, true);
  assert.equal(attempts, 1);
  assert.equal(localOperations(h.h).size, 1);
});

test('deux modifications successives : seconde durable avant fin de la première et ordre distant final', async () => {
  const calls = [];
  const remote = {};
  const col = {
    doc: id => ({
      set: data => new Promise(resolve => {
        calls.push({ data: clone(data), resolve: () => { remote[id] = clone(data); resolve(); } });
      })
    })
  };
  const h = await makeHarness({ col });
  const first = h.h.fn.store(value('etoiles', 1));
  await waitFor(() => calls.length === 1);
  const second = h.h.fn.store(value('etoiles', 2));
  await waitFor(() => h.fake.all(databaseName, 'operations').length === 2, 'seconde opération non durable');
  assert.equal(calls.length, 1);
  assert.equal(localStores(h.h).get('etoiles').value.total, 2);

  const during = h.h.fn.readSnapshot(snapshot(value('etoiles', 0)));
  assert.equal(during[0].total, 2);
  calls[0].resolve();
  assert.equal(await first, true);
  await waitFor(() => calls.length === 2);
  calls[1].resolve();
  assert.equal(await second, true);
  assert.equal(h.fake.all(databaseName, 'operations').length, 2);
  assert.equal(remote.etoiles.total, 2);
  h.h.fn.readSnapshot(snapshot(remote.etoiles));
  await settle(h.h);
  assert.equal(h.fake.all(databaseName, 'operations').length, 0);
});

test('snapshot distant pendant une modification locale ne remplace pas la version pendante', async () => {
  const h = await makeHarness({ loaded: false });
  await h.h.fn.store(value('etoiles', 99));
  const view = h.h.fn.readSnapshot(snapshot(value('etoiles', 2)));
  assert.equal(view[0].total, 99);
  assert.equal(localOperations(h.h).size, 1);
  assert.equal(h.h.fn.syncCounts().conflicts, 0);
});

test('conflit : deux versions durables, aucune reprise automatique et résolution sur valeurs identiques', async () => {
  const remote = remoteColumn();
  const h = await makeHarness({ col: remote.col });
  assert.equal(await h.h.fn.store(value('etoiles', 99)), true);
  const view = h.h.fn.readSnapshot(snapshot(value('etoiles', 2)));
  assert.equal(view[0].total, 99);
  assert.equal(localStores(h.h).get('etoiles').localPending, true);
  assert.match(h.h.fn.storeStatusMessage('etoiles'), /Enregistrement du conflit/);
  await settle(h.h);
  let record = [...localOperations(h.h).values()][0];
  assert.equal(record.status, 'conflict');
  assert.equal(record.value.total, 99);
  assert.equal(record.conflict.remote.total, 2);
  const attempts = remote.state.attempts;
  assert.deepEqual(Array.from(await h.h.fn.flushPendingStores()), []);
  assert.equal(remote.state.attempts, attempts);

  const reopened = await makeHarness({ fake: h.fake, col: remote.col, remote: remote.remote });
  record = [...localOperations(reopened.h).values()][0];
  assert.equal(record.value.total, 99);
  assert.equal(record.conflict.remote.total, 2);
  reopened.h.fn.readSnapshot(snapshot(value('etoiles', 2)));
  await settle(reopened.h);
  assert.equal(localOperations(reopened.h).size, 1);
  reopened.h.fn.readSnapshot(snapshot(value('etoiles', 99)));
  await settle(reopened.h);
  assert.equal(localOperations(reopened.h).size, 0);
});

test('IndexedDB indisponible : erreur visible, aucun faux succès et aucun appel distant', async () => {
  const remote = remoteColumn();
  const h = await makeHarness({ indexedDB: undefined, col: remote.col });
  assert.equal(h.ready, false);
  const writing = h.h.fn.store(value('etoiles', 4));
  const watched = h.h.fn.watchStore(writing, '✅ Succès interdit');
  assert.equal(await watched, false);
  assert.equal(remote.state.attempts, 0);
  assert.equal(h.fake.all(databaseName, 'operations').length, 0);
  assert.match(h.h.fn.syncSummary(), /Problème de sauvegarde locale/);
  assert.equal(h.messages.includes('✅ Succès interdit'), false);
});

test('migration versionnée non destructive et conservation d’un enregistrement illisible', async () => {
  const fake = new FakeIndexedDB();
  const historical = value('etoiles', 7);
  const legacy = {
    key: 'legacy', schema: 0, documentId: 'etoiles', value: historical,
    signature: JSON.stringify(historical), revision: 4, status: 'syncing',
    remoteConfirmed: false, conflict: null
  };
  fake.seed(databaseName, {
    operations: [legacy, { key: 'illisible', schema: 0, value: null }],
    meta: [{ key: 'counter', value: 4 }]
  });
  const h = await makeHarness({ fake, loaded: false });
  assert.equal(h.ready, true);
  assert.equal(localStores(h.h).get('etoiles').value.total, 7);
  assert.equal(h.h.fn.syncCounts().localErrors >= 1, true);
  let records = h.fake.all(databaseName, 'operations');
  assert.equal(records.find(record => record.key === 'legacy').schema, 1);
  assert.equal(records.find(record => record.key === 'legacy').status, 'pending');
  assert.equal(records.find(record => record.key === 'illisible').value, null);

  await h.h.fn.store(value('q-nouveau', 1));
  records = h.fake.all(databaseName, 'operations');
  assert.equal(records.find(record => record.documentId === 'q-nouveau').revision, 5);
  assert.equal(records.some(record => record.key === 'illisible'), true);
});

test('rollback de transaction : ancienne file intacte et aucune écriture distante', async () => {
  const fake = new FakeIndexedDB();
  const old = value('etoiles', 1);
  fake.seed(databaseName, {
    operations: [{ key: 'old', schema: 1, documentId: 'etoiles', value: old, signature: JSON.stringify(old), revision: 1, status: 'pending', remoteConfirmed: false, conflict: null }],
    meta: [{ key: 'counter', value: 1 }]
  });
  const remote = remoteColumn();
  const h = await makeHarness({ fake, col: remote.col });
  fake.failNext('operations', 'put', 'interruption pendant enqueue');
  assert.equal(await h.h.fn.store(value('etoiles', 2)), false);
  const records = h.fake.all(databaseName, 'operations');
  assert.equal(records.length, 1);
  assert.equal(records[0].value.total, 1);
  assert.equal(remote.state.attempts, 0);
  assert.match(h.h.fn.syncSummary(), /Problème de sauvegarde locale/);
});

test('aucune purge sur cache ou avant confirmation, puis purge après snapshot serveur', async () => {
  let fail = true;
  const remote = remoteColumn({}, { set: async (id, data, attempts, target) => {
    if (fail) throw new Error('panne fixture');
    target[id] = clone(data);
  } });
  const h = await makeHarness({ col: remote.col });
  const document = value('etoiles', 8);
  assert.equal(await h.h.fn.store(document), false);
  h.h.fn.readSnapshot({ ...snapshot(document), metadata: { fromCache: true } });
  await settle(h.h);
  assert.equal(localOperations(h.h).size, 1);

  fail = false;
  assert.deepEqual(Array.from(await h.h.fn.flushPendingStores()), [true]);
  assert.equal(localOperations(h.h).size, 1);
  h.h.fn.readSnapshot({ ...snapshot(document), metadata: { fromCache: true } });
  await settle(h.h);
  assert.equal(localOperations(h.h).size, 1);
  h.h.fn.readSnapshot(snapshot(document));
  await settle(h.h);
  assert.equal(localOperations(h.h).size, 0);
});

test('isolation des scopes utilisateur/profil et refus de changement en cours de page', async () => {
  const fake = new FakeIndexedDB();
  const otherScope = '["autre-utilisateur","p2"]';
  const first = await makeHarness({ fake, scope, loaded: false });
  await first.h.fn.store(value('q-prive', 1));
  const second = await makeHarness({ fake, scope: otherScope, loaded: false });
  assert.equal(second.ready, true);
  assert.equal(localOperations(second.h).size, 0);
  assert.equal(second.h.fn.localSnapshot().docs.length, 0);
  assert.notEqual(first.h.fn.persistenceDatabaseName(scope), second.h.fn.persistenceDatabaseName(otherScope));
  assert.equal(await second.h.fn.configurePersistence(scope), false);
  assert.equal(vm.runInContext('persistence.scope', second.h.context), otherScope);
  assert.equal(fake.all(databaseName, 'operations').length, 1);
});

test('données sensibles et photos refusées avant persistance ou envoi', async () => {
  const remote = remoteColumn();
  const h = await makeHarness({ col: remote.col });
  assert.equal(await h.h.fn.store({ id: 'q-photo', title: 'Fixture', photo: { data: 'base64-fiction' } }), false);
  assert.equal(await h.h.fn.store({ id: 'q-secret', nested: { accessToken: 'fiction' } }), false);
  assert.equal(await h.h.fn.store({ id: 'q-image', data: 'data:image/png;base64,fiction' }), false);
  assert.equal(h.h.fn.storeSafetyError({ id: 'q-legitime', profile: 'p1' }), false);
  const circular = { id: 'q-circulaire' }; circular.self = circular;
  assert.equal(await h.h.fn.store(circular), false);
  assert.equal(remote.state.attempts, 0);
  assert.equal(h.fake.all(databaseName, 'operations').length, 0);
  assert.throws(() => h.h.fn.normalizeOperation({ schema: 1, value: { id: 'q', cookie: 'fiction' } }), /sensible/);
  assert.match(h.h.fn.syncSummary(), /Problème de sauvegarde locale|sensible/);
});

test('watchStore distingue confirmation distante et conservation locale en attente', async () => {
  const gate = deferred();
  const remote = remoteColumn({}, { set: async (id, data, attempts, target) => {
    await gate.promise;
    target[id] = clone(data);
  } });
  const h = await makeHarness({ col: remote.col });
  const writing = h.h.fn.store(value('etoiles', 5));
  const watched = h.h.fn.watchStore(writing, '✅ Synchronisé');
  assert.deepEqual(h.messages, []);
  gate.resolve();
  assert.equal(await watched, true);
  assert.deepEqual(h.messages, ['✅ Synchronisé']);
  assert.equal([...localOperations(h.h).values()][0].remoteConfirmed, true);
});

test('une ancienne révision n’est jamais resynchronisée après une révision plus récente', async () => {
  const fake = new FakeIndexedDB();
  const older = value('etoiles', 1), newer = value('etoiles', 2);
  fake.seed(databaseName, {
    operations: [
      { key: 'old', schema: 1, documentId: 'etoiles', value: older, signature: JSON.stringify(older), revision: 1, status: 'pending', remoteConfirmed: false, conflict: null },
      { key: 'new', schema: 1, documentId: 'etoiles', value: newer, signature: JSON.stringify(newer), revision: 2, status: 'pending', remoteConfirmed: false, conflict: null }
    ],
    meta: [{ key: 'counter', value: 2 }]
  });
  const remote = remoteColumn();
  const h = await makeHarness({ fake, col: remote.col });
  assert.deepEqual(Array.from(await h.h.fn.flushPendingStores()), [true]);
  assert.equal(remote.state.attempts, 1);
  assert.equal(remote.remote.etoiles.total, 2);
  assert.equal(localOperations(h.h).size, 2);
  const stale = h.h.fn.readSnapshot(snapshot(older));
  assert.equal(stale[0].total, 2);
  await settle(h.h);
  assert.equal(localOperations(h.h).size, 2);
  h.h.fn.readSnapshot(snapshot(newer));
  await settle(h.h);
  assert.equal(localOperations(h.h).size, 0);
});

test('Web Locks est demandé en mode exclusif pour le scope et le document', async () => {
  let invocation;
  const navigator = {
    onLine: true,
    locks: { request: (name, options, callback) => { invocation = { name, options }; return callback(); } }
  };
  const h = await makeHarness({ navigator });
  assert.equal(await h.h.fn.withDocumentLock('q-verrou', () => 'ok'), 'ok');
  assert.equal(invocation.options.mode, 'exclusive');
  assert.match(invocation.name, /q-verrou/);
});

test('SHA-256 local correspond à Node crypto et ne duplique pas le document dans les métadonnées', async () => {
  const h = await makeHarness({ loaded: false });
  const samples = [
    value('etoiles', 1),
    { id: 'q-unicode', title: 'Fractions é à ç — 4,5 × 10²', questions: [{ q: 'Égalité ?', choices: ['oui', 'non'], answer: 0 }] },
    { id: 'q-repetition', values: [4, 4, 4, 20] }
  ];
  assert.equal(h.h.fn.storeSignature({ id: 'q', total: 1, log: [] }), h.h.fn.storeSignature({ log: [], total: 1, id: 'q' }));
  assert.notEqual(h.h.fn.storeSignature({ id: 'q', values: [1, 2] }), h.h.fn.storeSignature({ id: 'q', values: [2, 1] }));
  for (const sample of samples) {
    const expected = crypto.createHash('sha256').update(JSON.stringify(canonical(sample)), 'utf8').digest('hex');
    assert.equal(h.h.fn.storeSignature(sample), expected);
  }
  const document = { id: 'q-privé', title: 'Devoir de Léa', level: '6e' };
  await h.h.fn.store(document);
  const record = h.fake.all(databaseName, 'operations')[0];
  assert.equal(record.signature.length, 64);
  assert.equal(record.key.includes('Léa'), false);
  assert.equal(JSON.stringify(record).split('Devoir de Léa').length - 1, 1);
});

test('applySnapshot restaure automatiquement progression et quiz après réouverture simulée', async () => {
  const first = await makeHarness({ loaded: false });
  await first.h.fn.store(value('etoiles', 12));
  await first.h.fn.store({ id: 'q-restore', title: 'Quiz fictif', questions: [] });
  const reopened = await makeHarness({ fake: first.fake, loaded: false });
  assert.equal(reopened.h.context.stars.total, 0);
  reopened.h.fn.applySnapshot(reopened.h.fn.localSnapshot());
  assert.equal(reopened.h.context.stars.total, 12);
  assert.equal(reopened.h.context.saved.some(document => document.id === 'q-restore'), true);
  assert.equal(reopened.h.context.loaded, false);
  assert.equal(reopened.defaultRemote.state.attempts, 0);
});

test('intégration des événements, restauration au démarrage et absence de journaux de données', () => {
  assert.match(source, /configurePersistence\(persistenceScopeId\(userId,PROFIL\)\)/);
  assert.match(source, /addEventListener\('online'/);
  assert.match(source, /addEventListener\('pageshow'/);
  assert.match(source, /addEventListener\('visibilitychange'/);
  assert.match(source, /addEventListener\('pagehide'/);
  assert.match(source, /indexedDB\.open/);
  const core = source.slice(source.indexOf('function persistenceScopeId'), source.indexOf('function pause()'));
  assert.doesNotMatch(core, /console\.(?:log|debug|info|warn|error)/);
  assert.doesNotMatch(source, /conservées dans cette page|conservé dans cette page/);
});

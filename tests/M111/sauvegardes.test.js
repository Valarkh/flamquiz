const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { source, loadFunctions, snapshot } = require('./harness');

const { functionNames, FakeIndexedDB, waitFor, settle } = require('../M113/harness');

async function harness(globals = {}) {
  const h = loadFunctions(functionNames, {
    declarations: ['const storeTails=', 'const persistence=', 'let saveWarningShown='],
    globals: {
      indexedDB: new FakeIndexedDB(),
      navigator: { onLine: true, locks: { request: (name, options, callback) => callback() } },
      col: null,
      loaded: true,
      stars: { id: 'etoiles', total: 0, log: [] },
      notify: () => {},
      ...globals
    }
  });
  await h.fn.configurePersistence('["m111","p1"]');
  return h;
}

function localStores(h) {
  return vm.runInContext('localStores', h.context);
}

test('store retourne false et conserve un état en échec quand set() est refusé', async () => {
  let attempts = 0;
  const h = await harness({
    col: { doc: () => ({ set: async () => { attempts++; throw new Error('refus fixture'); } }) }
  });
  const result = await h.fn.store({ id: 'q1', title: 'Fixture' });
  assert.equal(result, false);
  assert.equal(attempts, 1);
  assert.equal(h.fn.syncCounts().failed, 1);
  assert.equal(localStores(h).get('q1').value.title, 'Fixture');
});

test('store ne synchronise pas avant chargement et permet une reprise manuelle', async () => {
  let attempts = 0;
  const h = await harness({
    loaded: false,
    col: { doc: () => ({ set: async () => { attempts++; } }) }
  });
  assert.equal(await h.fn.store({ id: 'q1' }), false);
  assert.equal(attempts, 0);
  h.context.loaded = true;
  assert.equal(await h.fn.store({ id: 'q1' }), true);
  assert.equal(attempts, 1);
});

test('saveStars retourne une promesse booléenne et ne confirme pas les données non chargées', async () => {
  let attempts = 0;
  const h = await harness({
    loaded: false,
    stars: { id: 'etoiles', total: 7, log: [] },
    col: { doc: () => ({ set: async () => { attempts++; } }) }
  });
  const pending = h.fn.saveStars();
  assert.equal(typeof pending.then, 'function');
  assert.equal(await pending, false);
  assert.equal(attempts, 0);
  h.context.loaded = true;
  assert.equal(await h.fn.saveStars(), true);
  assert.equal(attempts, 1);
});

test('watchStore attend la confirmation avant le message de réussite', async () => {
  const messages = [];
  const h = await harness({ notify: lines => messages.push(...lines) });
  let confirm;
  const writing = new Promise(resolve => { confirm = resolve; });
  const watched = h.fn.watchStore(writing, '✅ Prénom enregistré');
  assert.deepEqual(messages, []);
  confirm(true);
  assert.equal(await watched, true);
  assert.deepEqual(messages, ['✅ Prénom enregistré']);
  assert.equal(await h.fn.watchStore(Promise.resolve(false), '✅ Message interdit'), false);
  assert.equal(messages.includes('✅ Message interdit'), false);
  assert.equal(messages.some(message => message.includes('Sauvegarde non confirmée')), true);
});

test('deux écritures différentes sur un document sont sérialisées dans leur ordre d’appel', async () => {
  const calls = [];
  const remote = {};
  const col = {
    doc: id => ({
      set: value => new Promise(resolve => {
        calls.push({
          value: JSON.parse(JSON.stringify(value)),
          resolve: () => {
            remote[id] = JSON.parse(JSON.stringify(value));
            resolve();
          }
        });
      })
    })
  };
  const h = await harness({ col });
  const first = h.fn.store({ id: 'etoiles', total: 1 });
  await waitFor(() => calls.length === 1);
  const second = h.fn.store({ id: 'etoiles', total: 2 });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(calls.length, 1);
  calls[0].resolve();
  assert.equal(await first, true);
  await waitFor(() => calls.length === 2);
  calls[1].resolve();
  assert.equal(await second, true);
  assert.equal(remote.etoiles.total, 2);
});

test('deux appels identiques en vol partagent la même écriture', async () => {
  const calls = [];
  const h = await harness({
    col: {
      doc: () => ({
        set: value => new Promise(resolve => {
          calls.push({ value, resolve });
        })
      })
    }
  });
  const first = h.fn.store({ id: 'q1', title: 'Identique' });
  const second = h.fn.store({ id: 'q1', title: 'Identique' });
  assert.equal(first, second);
  await waitFor(() => calls.length === 1);
  calls[0].resolve();
  assert.equal(await first, true);
  assert.equal(await second, true);
});

test('une reprise après échec réutilise le même identifiant de document', async () => {
  let attempts = 0;
  const remote = new Map();
  const h = await harness({
    col: {
      doc: id => ({
        set: async value => {
          attempts++;
          if (attempts === 1) throw new Error('réponse perdue simulée');
          remote.set(id, JSON.parse(JSON.stringify(value)));
        }
      })
    }
  });
  assert.equal(await h.fn.store({ id: 'q-stable', title: 'Fixture' }), false);
  assert.equal(await h.fn.store({ id: 'q-stable', title: 'Fixture' }), true);
  assert.equal(attempts, 2);
  assert.equal(remote.size, 1);
  assert.equal(remote.has('q-stable'), true);
});

test('un snapshot ne remplace pas une modification locale pendante puis signale le conflit sans l’écraser', async () => {
  let confirm;
  const h = await harness({
    col: { doc: () => ({ set: () => new Promise(resolve => { confirm = resolve; }) }) }
  });
  const writing = h.fn.store({ id: 'etoiles', total: 99, log: [{ t: 1 }] });
  await waitFor(() => typeof confirm === 'function');
  const pendingView = h.fn.readSnapshot(snapshot({ id: 'etoiles', total: 2, log: [] }));
  assert.equal(pendingView[0].total, 99);
  assert.equal(h.fn.syncCounts().conflicts, 0);
  confirm();
  assert.equal(await writing, true);
  const conflictedView = h.fn.readSnapshot(snapshot({ id: 'etoiles', total: 2, log: [] }));
  assert.equal(conflictedView[0].total, 99);
  assert.equal(h.fn.syncCounts().conflicts, 1);
  assert.equal(localStores(h).get('etoiles').conflict.remote.total, 2);
  assert.match(h.fn.syncSummary(), /conflit/);
  const reconciledView = h.fn.readSnapshot(snapshot({ id: 'etoiles', total: 99, log: [{ t: 1 }] }));
  await settle(h);
  assert.equal(reconciledView[0].total, 99);
  assert.equal(h.fn.syncCounts().conflicts, 0);
  assert.equal(localStores(h).has('etoiles'), false);
});

test('un quiz local non synchronisé reste présent quand le snapshot distant ne le contient pas', async () => {
  const h = await harness({ loaded: false });
  assert.equal(await h.fn.store({ id: 'q-local', questions: [] }), false);
  const documents = h.fn.readSnapshot(snapshot({ id: 'etoiles', total: 2, log: [] }));
  assert.equal(documents.some(document => document.id === 'q-local'), true);
  assert.equal(h.fn.syncCounts().failed, 1);
  assert.equal(h.fn.syncCounts().conflicts, 0);
});

test('les appelants critiques attendent ou observent le résultat des sauvegardes', () => {
  assert.match(source, /const save=button\('Enregistrer',\(\)=>\{stars\.name=name\.value\.trim\(\);watchStore\(saveStars\(\),'✅ Prénom synchronisé'\)\}/);
  assert.match(source, /const starsSaved=await saveStars\(\);/);
  assert.match(source, /quizSaved=await store\(quiz\)/);
  assert.match(source, /const sent=await store\(q\);/);
  assert.doesNotMatch(source, /let sent=false;try\{if\(col\)/);
});

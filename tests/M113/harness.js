const vm = require('node:vm');
const { loadFunctions, snapshot } = require('../M111/harness');
const { FakeIndexedDB, clone } = require('./fake-indexeddb');

const functionNames = [
  'copyStoreData',
  'storeSignature',
  'canonicalStoreValue',
  'storeSafetyError',
  'trackPersistence',
  'persistenceScopeId',
  'persistenceDatabaseName',
  'persistenceRequest',
  'persistenceDone',
  'openPersistence',
  'persistenceTransaction',
  'normalizeOperation',
  'localStateFromOperations',
  'rebuildLocalStores',
  'localStoreState',
  'restorePersistence',
  'configurePersistence',
  'enqueueLocalOperation',
  'updateLocalOperation',
  'markPersistenceError',
  'syncCounts',
  'storeStatusMessage',
  'syncSummary',
  'withDocumentLock',
  'syncLocalOperationLocked',
  'syncLocalOperation',
  'storeResult',
  'store',
  'saveStars',
  'watchStore',
  'flushPendingStores',
  'persistenceIdle',
  'acknowledgeSnapshot',
  'markConflict',
  'readSnapshot',
  'preserveLocalOperations',
  'localSnapshot',
  'applySnapshot'
];

function remoteColumn(remote = {}, overrides = {}) {
  const state = { attempts: 0 };
  const col = {
    doc: id => ({
      set: async value => {
        state.attempts++;
        if (overrides.set) return overrides.set(id, value, state.attempts, remote);
        remote[id] = clone(value);
      }
    })
  };
  return { col, state, remote };
}

async function makeHarness(options = {}) {
  const fake = options.fake || new FakeIndexedDB();
  const remote = options.remote || {};
  const defaultRemote = remoteColumn(remote, options.remoteOverrides);
  const scope = options.scope || '["user-fixture","p1"]';
  const indexedDB = Object.prototype.hasOwnProperty.call(options, 'indexedDB') ? options.indexedDB : fake;
  const col = Object.prototype.hasOwnProperty.call(options, 'col') ? options.col : defaultRemote.col;
  const navigator = options.navigator || {
    onLine: options.onLine !== false,
    locks: { request: (name, options, callback) => callback() }
  };
  const messages = [];
  const h = loadFunctions(functionNames, {
    declarations: ['const storeTails=', 'const persistence=', 'let saveWarningShown='],
    globals: {
      indexedDB,
      navigator,
      col,
      loaded: options.loaded !== false,
      stars: { id: 'etoiles', total: 0, log: [] },
      notify: lines => messages.push(...lines),
      saved: [],
      quizInvalides: 0,
      quizWarningShown: false,
      conflictWarningShown: false,
      app: { querySelector: () => null },
      home: () => {},
      trierQuizDocuments: documents => ({ saved: documents, invalidCount: 0 }),
      console
    }
  });
  const ready = await h.fn.configurePersistence(scope);
  return { h, fake, remote, defaultRemote, ready, scope, messages, navigator };
}

function localStores(h) {
  return vm.runInContext('localStores', h.context);
}

function localOperations(h) {
  return vm.runInContext('localOperations', h.context);
}

function deferred() {
  let resolve, reject;
  const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

async function waitFor(predicate, message = 'Condition non atteinte') {
  for (let index = 0; index < 80; index++) {
    if (predicate()) return;
    await new Promise(resolve => setImmediate(resolve));
  }
  throw new Error(message);
}

async function settle(h) {
  await h.fn.persistenceIdle();
  await new Promise(resolve => setImmediate(resolve));
  await h.fn.persistenceIdle();
}

module.exports = {
  functionNames,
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
};

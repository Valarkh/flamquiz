const vm = require('node:vm');
const { functionSource } = require('../M111/harness');
const {
  makeHarness,
  localStores,
  localOperations,
  settle,
  deferred,
  waitFor,
  clone,
  FakeIndexedDB
} = require('../M113/harness');

function doc(id, version, origin = 'fixture') {
  return { id, version, origin };
}

function scope(user = 'user-fixture', profile = 'p1') {
  return JSON.stringify([String(user), String(profile)]);
}

class FakeBackend {
  constructor() {
    this.documents = new Map();
    this.calls = [];
    this.handler = null;
  }

  column(device) {
    return {
      doc: id => ({
        set: value => this.set(device, id, value)
      })
    };
  }

  set(device, id, value) {
    const call = { device, id, value: clone(value), status: 'pending', applied: false, settled: false, deferred: deferred() };
    this.calls.push(call);
    const behavior = this.handler ? this.handler(call) : {};
    if (behavior.apply !== false) {
      this.documents.set(id, clone(value));
      call.applied = true;
    }
    if (behavior.error) {
      queueMicrotask(() => this.reject(call, behavior.error));
    } else if (behavior.resolve !== false) {
      queueMicrotask(() => this.resolve(call));
    }
    return call.deferred.promise;
  }

  resolve(call) {
    if (call.settled) return;
    call.settled = true;
    call.status = 'resolved';
    call.deferred.resolve();
  }

  reject(call, error = new Error('Réseau fictif interrompu')) {
    if (call.settled) return;
    call.settled = true;
    call.status = 'rejected';
    call.deferred.reject(error);
  }

  succeed(call, apply = true) {
    if (apply) {
      this.documents.set(call.id, clone(call.value));
      call.applied = true;
    }
    this.resolve(call);
  }

  forDocument(id) {
    return this.calls.filter(call => call.id === id);
  }

  value(id) {
    return clone(this.documents.get(id));
  }
}

async function createDevice(backend, name, options = {}) {
  const fake = options.fake || new FakeIndexedDB();
  const deviceScope = options.scope || scope(options.user || 'user-fixture', options.profile || 'p1');
  const navigator = {
    onLine: options.onLine !== false,
    locks: options.locks === undefined ? { request: (name, options, callback) => callback() } : options.locks
  };
  const col = backend.column(name);
  const base = await makeHarness({
    fake,
    col,
    navigator,
    loaded: true,
    scope: deviceScope
  });
  for (const name of ['retryStore', 'syncCenter']) {
    vm.runInContext(functionSource(name), base.h.context);
    base.h.fn[name] = vm.runInContext(name, base.h.context);
  }
  return { ...base, name, backend, fake, scope: deviceScope, navigator, col };
}

function ops(device) {
  return localOperations(device.h);
}

function states(device) {
  return localStores(device.h);
}

function persistence(device) {
  return vm.runInContext('persistence', device.h.context);
}

function records(device, id) {
  return [...ops(device).values()].filter(record => record.documentId === id).sort((a, b) => a.revision - b.revision);
}

function latest(device, id) {
  return records(device, id).at(-1);
}

function rawOperations(device) {
  const name = device.h.fn.persistenceDatabaseName(device.scope);
  return device.fake.all(name, 'operations');
}

function remoteSnapshot(backend, fromCache = false) {
  return {
    docs: [...backend.documents.values()].map(data => ({ data: () => clone(data) })),
    metadata: { fromCache }
  };
}

function emit(device, fromCache = false) {
  device.h.fn.applySnapshot(remoteSnapshot(device.backend, fromCache));
}

async function tick(turns = 8) {
  for (let index = 0; index < turns; index++) await new Promise(resolve => setImmediate(resolve));
}

function delayNextTransaction(device) {
  const database = persistence(device).db;
  const original = database.transaction.bind(database);
  const gate = deferred();
  let armed = true;
  let captured = null;
  database.transaction = (names, mode) => {
    const transaction = original(names, mode);
    if (armed) {
      armed = false;
      captured = transaction;
      const ready = transaction.ready;
      transaction.ready = Promise.all([ready, gate.promise]).then(() => {});
    }
    return transaction;
  };
  return {
    gate,
    get transaction() { return captured; },
    restore() { database.transaction = original; }
  };
}

function lockManager() {
  const tails = new Map();
  let active = 0;
  let maximumActive = 0;
  return {
    get maximumActive() { return maximumActive; },
    request(name, options, callback) {
      const previous = tails.get(name) || Promise.resolve();
      const result = previous.catch(() => {}).then(async () => {
        active++;
        maximumActive = Math.max(maximumActive, active);
        try { return await callback(); } finally { active--; }
      });
      tails.set(name, result.catch(() => {}));
      return result;
    }
  };
}

module.exports = {
  FakeBackend,
  FakeIndexedDB,
  clone,
  deferred,
  settle,
  waitFor,
  tick,
  doc,
  scope,
  createDevice,
  ops,
  states,
  persistence,
  records,
  latest,
  rawOperations,
  remoteSnapshot,
  emit,
  delayNextTransaction,
  lockManager
};

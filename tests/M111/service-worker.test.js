const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', '..', 'sw.js'), 'utf8');

function harness(overrides = {}) {
  const listeners = {};
  const self = {
    addEventListener: (type, handler) => { listeners[type] = handler; },
    skipWaiting: () => {},
    clients: { claim: async () => {} }
  };
  const caches = {
    open: async () => ({ add: async () => {}, put: async () => {} }),
    keys: async () => [],
    delete: async () => true,
    match: async () => undefined,
    ...overrides.caches
  };
  const context = vm.createContext({
    self,
    caches,
    fetch: overrides.fetch || (async () => { throw new Error('réseau fixture absent'); })
  });
  vm.runInContext(source, context);
  return { listeners, caches };
}

test('activation supprime uniquement les anciennes caches Flam’Quiz', async () => {
  const deleted = [];
  const waits = [];
  const h = harness({
    caches: {
      keys: async () => ['flamquiz-v0', 'flamquiz-v1', 'application-voisine'],
      delete: async key => { deleted.push(key); return true; }
    }
  });
  h.listeners.activate({ waitUntil: promise => waits.push(promise) });
  await Promise.all(waits);
  assert.deepEqual(deleted, ['flamquiz-v0']);
});

test('le renouvellement du cache est rattaché à waitUntil', async () => {
  const response = { clone: () => copy };
  const copy = { fixture: true };
  const puts = [];
  const waits = [];
  let responding;
  const h = harness({
    fetch: async () => response,
    caches: {
      open: async () => ({ put: async (...args) => { puts.push(args); } })
    }
  });
  const event = {
    request: { mode: 'navigate', url: 'https://fixture.invalid/' },
    waitUntil: promise => waits.push(promise),
    respondWith: promise => { responding = promise; }
  };
  h.listeners.fetch(event);
  assert.equal(await responding, response);
  assert.equal(waits.length, 1);
  await Promise.all(waits);
  assert.deepEqual(puts, [[event.request.url, copy]]);
});

test('le repli hors ligne et les requêtes non-navigation conservent leur comportement', async () => {
  const fallback = { fixture: 'fallback' };
  let responding;
  const h = harness({
    fetch: async () => { throw new Error('hors ligne fixture'); },
    caches: {
      match: async request => request === './FlamQuiz-vivante.html' ? fallback : undefined
    }
  });
  const event = {
    request: { mode: 'navigate', url: 'https://fixture.invalid/' },
    waitUntil: () => { throw new Error('waitUntil inattendu'); },
    respondWith: promise => { responding = promise; }
  };
  h.listeners.fetch(event);
  assert.equal(await responding, fallback);
  let called = false;
  h.listeners.fetch({ request: { mode: 'same-origin' }, respondWith: () => { called = true; } });
  assert.equal(called, false);
});

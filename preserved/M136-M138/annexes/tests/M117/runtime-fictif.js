(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory;
    return;
  }
  if (root.__M117_FICTIF_AUTORISE__ !== 'M117-LOCAL-ONLY') {
    throw new Error('M117: injection fictive non autorisée sur cette origine');
  }
  if (root.claude || root.__M117__) {
    throw new Error('M117: un runtime existe déjà, aucun remplacement effectué');
  }
  const runtime = factory(root);
  root.claude = runtime.claude;
  root.__M117__ = runtime.controller;
})(typeof window !== 'undefined' ? window : globalThis, function createRuntime(root) {
  'use strict';

  root = root || globalThis;
  const navigatorObject = root.navigator || {};
  const defer = typeof root.queueMicrotask === 'function' ? root.queueMicrotask.bind(root) : callback => Promise.resolve().then(callback);
  const userId = 'm117-user-fictif';
  const collectionPath = 'data/users/' + userId;
  const state = {
    online: true,
    remote: {},
    journal: [],
    listeners: new Set(),
    sequence: 0,
    nextDelay: 0,
    failure: null,
    gate: null,
    autoSnapshot: true,
    sampleDelay: 0
  };

  function clone(value) {
    return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
  }

  function assertSafe(value, key) {
    const normalized = String(key || '').replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
    if (/password|passwd|token|cookie|secret|authorization|credential/.test(normalized) || normalized === 'auth') {
      throw new Error('M117: donnée sensible refusée');
    }
    if (typeof value === 'string' && /^\s*data:image\//i.test(value)) {
      throw new Error('M117: image incorporée refusée');
    }
    if (!value || typeof value !== 'object') return;
    if (typeof root.File !== 'undefined' && value instanceof root.File) throw new Error('M117: fichier refusé');
    if (typeof root.Blob !== 'undefined' && value instanceof root.Blob) throw new Error('M117: blob refusé');
    if (typeof root.ArrayBuffer !== 'undefined' && (value instanceof root.ArrayBuffer || root.ArrayBuffer.isView(value))) {
      throw new Error('M117: contenu binaire refusé');
    }
    Object.entries(value).forEach(([childKey, child]) => assertSafe(child, childKey));
  }

  function makeQuiz(id) {
    const questions = Array.from({ length: 8 }, (_, index) => ({
      q: 'Question fictive M117 ' + (index + 1) + ' : combien font ' + (index + 1) + ' + 1 ?',
      choices: [String(index + 2), String(index + 3), String(index + 4)],
      answer: 0,
      why: 'Explication fictive : ' + (index + 1) + ' + 1 = ' + (index + 2) + '.',
      tip: 'Astuce fictive : compter une unité de plus.'
    }));
    return {
      ...(id ? { id } : {}),
      title: 'Quiz fictif M117 — fractions',
      subject: 'Maths',
      level: '6e',
      best: null,
      questions
    };
  }

  state.remote.etoiles = { id: 'etoiles', total: 0, day: '', week: '', month: '', log: [] };
  state.remote['q-m117-fictif'] = makeQuiz('q-m117-fictif');

  function record(action, details) {
    state.sequence += 1;
    state.journal.push({ seq: state.sequence, at: new Date().toISOString(), action, ...clone(details || {}) });
  }

  function snapshot() {
    return {
      docs: Object.entries(state.remote).map(([, value]) => ({ data: () => clone(value) })),
      metadata: { fromCache: false }
    };
  }

  function emit() {
    const current = snapshot();
    for (const listener of [...state.listeners]) {
      try {
        listener.next(current);
      } catch (error) {
        if (listener.error) listener.error(error);
      }
    }
  }

  function scheduleEmit() {
    if (state.autoSnapshot) defer(emit);
  }

  function checkAborted(signal) {
    if (signal && signal.aborted) {
      const error = new Error('M117: opération annulée');
      error.code = 'cancelled';
      throw error;
    }
  }

  async function waitForWrite() {
    if (!state.online) throw new Error('M117: distant fictif hors ligne');
    if (state.gate) {
      const current = state.gate;
      await current.promise;
      if (state.gate === current) state.gate = null;
    }
    if (!state.online) throw new Error('M117: distant fictif hors ligne');
    const delay = state.nextDelay;
    state.nextDelay = 0;
    if (delay > 0) await new Promise(resolve => setTimeout(resolve, delay));
    checkAborted(null);
    if (state.failure) {
      const message = state.failure;
      state.failure = null;
      throw new Error(message);
    }
    if (!state.online) throw new Error('M117: distant fictif hors ligne');
  }

  async function setDocument(id, value) {
    const documentId = String(id);
    if (!documentId) throw new Error('M117: identifiant de document absent');
    assertSafe(value, 'value');
    record('remote.set.start', { documentId, value: clone(value) });
    try {
      await waitForWrite();
      state.remote[documentId] = clone(value);
      record('remote.set.success', { documentId, value: clone(value) });
      scheduleEmit();
      return { id: documentId };
    } catch (error) {
      record('remote.set.error', { documentId, error: String(error && error.message || error) });
      throw error;
    }
  }

  function collection(path) {
    if (path !== collectionPath) throw new Error('M117: collection hors du compte fictif refusée');
    return {
      doc(id) {
        return { set: value => setDocument(id, value) };
      },
      onSnapshot(next, error) {
        const listener = { next, error };
        state.listeners.add(listener);
        defer(() => {
          if (!state.listeners.has(listener)) return;
          try {
            next(snapshot());
          } catch (caught) {
            if (error) error(caught);
          }
        });
        return () => state.listeners.delete(listener);
      }
    };
  }

  const sample = {
    async json(prompt, options) {
      const settings = options || {};
      checkAborted(settings.signal);
      const delay = state.sampleDelay;
      state.sampleDelay = 0;
      if (delay > 0) await new Promise(resolve => setTimeout(resolve, delay));
      checkAborted(settings.signal);
      if (!state.online) throw new Error('M117: génération fictive hors ligne');
      if (typeof settings.onText === 'function') settings.onText();
      record('sample.json', { fictif: true, questions: 8 });
      return makeQuiz();
    }
  };

  const db = { collection };
  const user = { id: async () => userId };
  const claude = {
    async use(name) {
      if (name === 'sample') return sample;
      if (name === 'db') return db;
      if (name === 'user') return user;
      return null;
    }
  };

  function setOnline(value) {
    state.online = Boolean(value);
    try {
      Object.defineProperty(navigatorObject, 'onLine', { configurable: true, get: () => state.online });
    } catch (error) {
      record('network.property_unavailable', { error: String(error && error.message || error) });
    }
    const type = state.online ? 'online' : 'offline';
    if (typeof root.dispatchEvent === 'function' && typeof root.Event === 'function') {
      root.dispatchEvent(new root.Event(type));
    }
    record('network.' + type, { fictif: true });
    return state.online;
  }

  function holdNextWrite() {
    if (state.gate) throw new Error('M117: une écriture est déjà suspendue');
    let release;
    const promise = new Promise(resolve => { release = resolve; });
    state.gate = { promise, release };
    record('remote.write.held', { fictif: true });
    return releaseWrite;
  }

  function releaseWrite() {
    if (!state.gate) return false;
    const current = state.gate;
    state.gate = null;
    current.release();
    record('remote.write.released', { fictif: true });
    return true;
  }

  function exportData() {
    return {
      format: 'flamquiz-m117-fictif',
      version: 1,
      exportedAt: new Date().toISOString(),
      user: { id: userId, profile: 'p1', fictif: true },
      collectionPath,
      online: state.online,
      remote: clone(state.remote),
      journal: clone(state.journal)
    };
  }

  const controller = {
    setOnline,
    holdNextWrite,
    releaseWrite,
    delayNextWrite(milliseconds) {
      const value = Number(milliseconds);
      if (!Number.isFinite(value) || value < 0) throw new Error('M117: délai invalide');
      state.nextDelay = value;
      return value;
    },
    failNextWrite(message) {
      state.failure = String(message || 'M117: panne distante fictive');
      return state.failure;
    },
    delayNextSample(milliseconds) {
      const value = Number(milliseconds);
      if (!Number.isFinite(value) || value < 0) throw new Error('M117: délai invalide');
      state.sampleDelay = value;
      return value;
    },
    setAutoSnapshot(value) {
      state.autoSnapshot = Boolean(value);
      return state.autoSnapshot;
    },
    seedRemote(id, value) {
      const documentId = String(id);
      assertSafe(value, 'value');
      state.remote[documentId] = clone(value);
      record('remote.seed', { documentId, value: clone(value) });
      scheduleEmit();
      return clone(state.remote[documentId]);
    },
    getJournal() {
      return clone(state.journal);
    },
    exportData,
    exportJSON() {
      return JSON.stringify(exportData(), null, 2);
    },
    download() {
      const content = JSON.stringify(exportData(), null, 2);
      if (!root.document || !root.Blob || !root.URL || !root.URL.createObjectURL) return content;
      const url = root.URL.createObjectURL(new root.Blob([content], { type: 'application/json' }));
      const link = root.document.createElement('a');
      link.href = url;
      link.download = 'm117-fictif-export.json';
      link.click();
      setTimeout(() => root.URL.revokeObjectURL(url), 0);
      return content;
    }
  };

  return { claude, controller };
});

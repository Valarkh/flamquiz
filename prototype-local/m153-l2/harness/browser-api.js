import { OfflineQuizCompletionCore } from '../../m153-quiz-completion/src/offline-core.js';
import { M153Error, clone } from '../../m153-quiz-completion/src/errors.js';
import { IndexedDBLocalStore, STORE_NAMES } from '../src/indexeddb-store.js';
import { defaultSessions, makeQuiz } from './fixtures.js';
import { createServerHarness, makeSnapshot } from './server-harness.js';

const globalState = globalThis.__M157__ ??= {
  locals: new Map(),
  servers: new Map(),
  raw: new Map()
};

function local(id) {
  const value = globalState.locals.get(id);
  if (!value) throw new M153Error('HARNESS_ERROR', `Unknown local ${id}`);
  return value;
}

function server(id) {
  const value = globalState.servers.get(id);
  if (!value) throw new M153Error('HARNESS_ERROR', `Unknown server ${id}`);
  return value;
}

function openRaw(id, version) {
  const name = local(id).store.databaseName;
  return new Promise((resolve, reject) => {
    const request = version === undefined ? indexedDB.open(name) : indexedDB.open(name, version);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new M153Error('STORAGE_BLOCKED', 'Raw IndexedDB open is blocked', { retryable: true }));
    request.onsuccess = () => resolve(request.result);
  });
}

async function rawInspect(id) {
  const database = await openRaw(id);
  try {
    const transaction = database.transaction(STORE_NAMES, 'readonly');
    const records = {};
    await Promise.all(STORE_NAMES.map((name) => new Promise((resolve, reject) => {
      const request = transaction.objectStore(name).getAll();
      request.onsuccess = () => {
        records[name] = clone(request.result);
        resolve();
      };
      request.onerror = () => reject(request.error);
    })));
    return records;
  } finally {
    database.close();
  }
}

async function rawWriteMeta(id, record) {
  const database = await openRaw(id);
  try {
    await new Promise((resolve, reject) => {
      const transaction = database.transaction('meta', 'readwrite');
      transaction.objectStore('meta').put(clone(record));
      transaction.oncomplete = resolve;
      transaction.onabort = () => reject(transaction.error);
      transaction.onerror = () => reject(transaction.error);
    });
    return true;
  } finally {
    database.close();
  }
}

async function dispatch(action, args = {}) {
  switch (action) {
    case 'capabilities':
      return {
        isSecureContext: globalThis.isSecureContext,
        indexedDBOpenType: typeof indexedDB.open,
        locksRequestType: typeof navigator.locks?.request,
        serviceWorkerType: typeof navigator.serviceWorker?.register,
        userAgent: navigator.userAgent
      };
    case 'createServer': {
      const harness = createServerHarness({
        quizzes: args.quizzes ?? [makeQuiz()],
        sessions: args.sessions ?? defaultSessions()
      });
      globalState.servers.set(args.id, harness);
      return true;
    }
    case 'createLocal': {
      const harness = server(args.serverId);
      const store = new IndexedDBLocalStore({ scope: args.scope, version: args.version ?? 1 });
      const core = new OfflineQuizCompletionCore({
        store,
        server: harness.gateway,
        hash: harness.hash,
        scope: args.scope
      });
      globalState.locals.set(args.id, { store, core, scope: clone(args.scope), serverId: args.serverId });
      return await store.info();
    }
    case 'complete':
      return await local(args.id).core.completeOffline(args.input);
    case 'synchronize':
      return await local(args.id).core.synchronize({ sessionToken: args.sessionToken });
    case 'inspectLocal':
      return await local(args.id).store.inspect(local(args.id).scope);
    case 'localInfo':
      return await local(args.id).store.info();
    case 'closeLocal': {
      const value = local(args.id);
      value.store.close();
      return await value.store.info();
    }
    case 'seedLocal':
      return await local(args.id).store.seed(local(args.id).scope, args.state);
    case 'seedSnapshot': {
      const value = local(args.id);
      const harness = server(value.serverId);
      const snapshot = await makeSnapshot(harness.hash, value.scope, args.revision, args.marker);
      const state = await value.store.inspect(value.scope);
      state.cache = snapshot;
      await value.store.seed(value.scope, state);
      return snapshot;
    }
    case 'setFaults': {
      const store = local(args.id).store;
      if (args.failPoints) store.failPoints = new Set(args.failPoints);
      if (Object.hasOwn(args, 'abortAfterWrites')) store.abortAfterWrites = args.abortAfterWrites;
      if (Object.hasOwn(args, 'requestErrorName')) store.requestErrorName = args.requestErrorName;
      return { abortAfterWrites: store.abortAfterWrites, requestErrorName: store.requestErrorName, failPoints: Array.from(store.failPoints) };
    }
    case 'markConflict':
      return await local(args.id).store.transaction(local(args.id).scope, (tx) => {
        const operation = tx.state.outbox.find((entry) => entry.operationId === args.operationId);
        if (!operation) throw new M153Error('HARNESS_ERROR', 'Operation not found');
        operation.status = args.status;
        operation.conflictCode = args.code;
        tx.state.conflicts.push({ operationId: args.operationId, attemptId: operation.attemptId, code: args.code, revision: 0 });
        return true;
      });
    case 'inspectServer':
      return await server(args.id).store.inspect(args.scope);
    case 'serverApply':
      return await server(args.id).service.apply(args.input);
    case 'applyReceipt':
      return await local(args.id).core.applyReceipt(args.receipt, {
        duplicateAttempt: args.duplicateAttempt ?? false,
        snapshot: args.snapshot
      });
    case 'setGatewayMode':
      server(args.id).gateway.setMode(args.mode);
      return true;
    case 'gatewayCalls':
      return clone(server(args.id).calls);
    case 'rawInspect':
      return await rawInspect(args.id);
    case 'rawWriteMeta':
      return await rawWriteMeta(args.id, args.record);
    case 'rawOpen': {
      const database = await openRaw(args.id, args.version);
      globalState.raw.set(args.key, database);
      return { version: database.version, name: database.name };
    }
    case 'rawClose': {
      const database = globalState.raw.get(args.key);
      if (database) database.close();
      globalState.raw.delete(args.key);
      return true;
    }
    case 'rawUpgrade': {
      const database = await openRaw(args.id, args.version);
      const version = database.version;
      database.close();
      return version;
    }
    default:
      throw new M153Error('HARNESS_ERROR', `Unknown action ${action}`);
  }
}

export async function invoke(action, args = {}) {
  try {
    return { ok: true, value: await dispatch(action, args) };
  } catch (error) {
    return {
      ok: false,
      error: {
        name: error?.name ?? 'Error',
        code: error?.code ?? 'HARNESS_ERROR',
        message: error?.message ?? String(error),
        retryable: error?.retryable ?? false,
        details: error?.details
      }
    };
  }
}

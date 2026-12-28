import { M153Error, clone, fail, requireCondition } from '../../m153-quiz-completion/src/errors.js';

export const STORE_NAMES = Object.freeze([
  'meta',
  'outbox',
  'receipts',
  'cacheSnapshot',
  'conflicts',
  'quarantine'
]);

export const SCHEMA_VERSION = 1;

function scopeError(condition, message) {
  requireCondition(condition, 'STORAGE_CORRUPT', message);
}

function validateScope(scope) {
  requireCondition(scope && typeof scope === 'object', 'INVALID_OPERATION', 'Local scope is required');
  for (const key of ['installationId', 'familyId', 'profileId']) {
    requireCondition(typeof scope[key] === 'string' && scope[key].length > 0, 'INVALID_OPERATION', `${key} is invalid`);
  }
}

export function databaseNameForScope(scope) {
  validateScope(scope);
  return `flamquiz-m153-l2:${encodeURIComponent(scope.installationId)}:${encodeURIComponent(scope.familyId)}:${encodeURIComponent(scope.profileId)}`;
}

function mappedError(error, fallbackCode = 'STORAGE_TRANSACTION_FAILED') {
  if (error instanceof M153Error) return error;
  if (error?.name === 'QuotaExceededError') {
    return new M153Error('STORAGE_QUOTA_EXCEEDED', 'IndexedDB quota exceeded', { retryable: true });
  }
  if (error?.name === 'ConstraintError') {
    return new M153Error('STORAGE_CONSTRAINT', 'IndexedDB uniqueness constraint failed');
  }
  if (error?.name === 'InvalidStateError') {
    return new M153Error('STORAGE_INVALID_STATE', 'IndexedDB connection is in an invalid state', { retryable: true });
  }
  return new M153Error(fallbackCode, error?.message || 'IndexedDB operation failed', {
    retryable: false,
    details: { name: error?.name || 'Error' }
  });
}

function validateState(state, scope) {
  scopeError(state && typeof state === 'object', 'Local state is invalid');
  scopeError(Number.isSafeInteger(state.nextSequence) && state.nextSequence >= 1, 'nextSequence is invalid');
  scopeError(Array.isArray(state.outbox), 'outbox is invalid');
  scopeError(Array.isArray(state.conflicts), 'conflicts is invalid');
  scopeError(Array.isArray(state.quarantine), 'quarantine is invalid');
  scopeError(state.receipts && typeof state.receipts === 'object' && !Array.isArray(state.receipts), 'receipts is invalid');
  scopeError(state.cache === null || (typeof state.cache === 'object' && Number.isSafeInteger(state.cache.revision) && state.cache.revision >= 0), 'cache snapshot is invalid');
  const sequences = new Set();
  const operationIds = new Set();
  const attemptIds = new Set();
  for (const operation of state.outbox) {
    scopeError(operation && typeof operation === 'object', 'Outbox entry is invalid');
    scopeError(Number.isSafeInteger(operation.sequence) && operation.sequence > 0, 'Outbox sequence is invalid');
    scopeError(typeof operation.operationId === 'string' && operation.operationId.length > 0, 'Outbox operationId is invalid');
    scopeError(typeof operation.attemptId === 'string' && operation.attemptId.length > 0, 'Outbox attemptId is invalid');
    scopeError(!sequences.has(operation.sequence), 'Outbox sequence is duplicated');
    scopeError(!operationIds.has(operation.operationId), 'Outbox operationId is duplicated');
    scopeError(!attemptIds.has(operation.attemptId), 'Outbox attemptId is duplicated');
    sequences.add(operation.sequence);
    operationIds.add(operation.operationId);
    attemptIds.add(operation.attemptId);
  }
  for (const [operationId, receipt] of Object.entries(state.receipts)) {
    scopeError(operationId.length > 0 && receipt && typeof receipt === 'object', 'Receipt entry is invalid');
    scopeError(receipt.operationId === operationId, 'Receipt key does not match operationId');
  }
}

function stateFromRecords(records, scope) {
  const metaRecords = records.meta;
  scopeError(metaRecords.length === 1, 'Meta record is missing or duplicated');
  const meta = metaRecords[0];
  scopeError(meta.key === 'state' && meta.schema === SCHEMA_VERSION, 'Meta schema is unsupported');
  scopeError(meta.scope?.installationId === scope.installationId && meta.scope?.familyId === scope.familyId && meta.scope?.profileId === scope.profileId, 'Meta scope does not match');
  scopeError(records.cacheSnapshot.length <= 1, 'Cache snapshot is duplicated');
  scopeError(records.conflicts.length <= 1 && (records.conflicts.length === 0 || Array.isArray(records.conflicts[0].items)), 'Conflicts record is invalid');
  scopeError(records.quarantine.length <= 1 && (records.quarantine.length === 0 || Array.isArray(records.quarantine[0].items)), 'Quarantine record is invalid');
  const receipts = {};
  for (const receipt of records.receipts) {
    scopeError(receipt && typeof receipt.operationId === 'string' && !Object.hasOwn(receipts, receipt.operationId), 'Receipt operationId is invalid or duplicated');
    receipts[receipt.operationId] = clone(receipt);
  }
  const state = {
    outbox: clone(records.outbox),
    receipts,
    cache: records.cacheSnapshot.length === 1 ? clone(records.cacheSnapshot[0].snapshot) : null,
    conflicts: records.conflicts.length === 1 ? clone(records.conflicts[0].items) : [],
    quarantine: records.quarantine.length === 1 ? clone(records.quarantine[0].items) : [],
    nextSequence: meta.nextSequence
  };
  validateState(state, scope);
  return state;
}

function recordsFromState(state, scope) {
  validateState(state, scope);
  return {
    meta: [{ key: 'state', schema: SCHEMA_VERSION, scope: clone(scope), nextSequence: state.nextSequence }],
    outbox: clone(state.outbox),
    receipts: clone(Object.values(state.receipts)),
    cacheSnapshot: state.cache === null ? [] : [{ key: 'current', snapshot: clone(state.cache) }],
    conflicts: [{ key: 'items', items: clone(state.conflicts) }],
    quarantine: [{ key: 'items', items: clone(state.quarantine) }]
  };
}

export class IndexedDBLocalStore {
  constructor({ scope, version = 1, failPoints = new Set() } = {}) {
    validateScope(scope);
    requireCondition(Number.isSafeInteger(version) && version >= 1, 'INVALID_OPERATION', 'IndexedDB version is invalid');
    this.atomic = true;
    this.scope = clone(scope);
    this.version = version;
    this.databaseName = databaseNameForScope(scope);
    this.failPoints = failPoints;
    this.abortAfterWrites = false;
    this.requestErrorName = null;
    this.lastTransaction = null;
    this.closedReason = null;
    this.db = null;
    this.openPromise = null;
  }

  _assertScope(scope) {
    validateScope(scope);
    requireCondition(scope.installationId === this.scope.installationId && scope.familyId === this.scope.familyId && scope.profileId === this.scope.profileId, 'LOCAL_ID_CONFLICT', 'Store scope mismatch');
  }

  async _getDatabase() {
    requireCondition(!this.closedReason, this.closedReason === 'versionchange' ? 'STORAGE_VERSION_CHANGE' : 'STORAGE_CLOSED', 'IndexedDB connection is closed');
    if (this.db) return this.db;
    if (this.openPromise) return await this.openPromise;
    const promise = new Promise((resolve, reject) => {
      let blocked = false;
      let request;
      try {
        request = indexedDB.open(this.databaseName, this.version);
      } catch (error) {
        reject(mappedError(error, 'STORAGE_OPEN_FAILED'));
        return;
      }
      request.onupgradeneeded = (event) => {
        try {
          const database = request.result;
          if (event.oldVersion === 0) {
            const meta = database.createObjectStore('meta', { keyPath: 'key' });
            const outbox = database.createObjectStore('outbox', { keyPath: 'sequence' });
            outbox.createIndex('operationId', 'operationId', { unique: true });
            outbox.createIndex('attemptId', 'attemptId', { unique: true });
            const receipts = database.createObjectStore('receipts', { keyPath: 'operationId' });
            receipts.createIndex('attemptId', 'attemptId', { unique: false });
            database.createObjectStore('cacheSnapshot', { keyPath: 'key' });
            database.createObjectStore('conflicts', { keyPath: 'key' });
            database.createObjectStore('quarantine', { keyPath: 'key' });
            meta.put({ key: 'state', schema: SCHEMA_VERSION, scope: clone(this.scope), nextSequence: 1 });
          } else {
            for (const name of STORE_NAMES) {
              requireCondition(database.objectStoreNames.contains(name), 'STORAGE_CORRUPT', `Object store ${name} is missing`);
            }
          }
        } catch (error) {
          failure = mappedError(error, 'STORAGE_UPGRADE_FAILED');
          try { request.transaction.abort(); } catch {}
        }
      };
      let failure = null;
      request.onblocked = () => {
        blocked = true;
        reject(new M153Error('STORAGE_BLOCKED', 'IndexedDB open is blocked by another connection', { retryable: true }));
      };
      request.onerror = () => {
        reject(failure ?? mappedError(request.error, 'STORAGE_OPEN_FAILED'));
      };
      request.onsuccess = () => {
        const database = request.result;
        if (blocked || failure) {
          database.close();
          reject(failure ?? new M153Error('STORAGE_BLOCKED', 'IndexedDB open was blocked', { retryable: true }));
          return;
        }
        database.onversionchange = () => {
          this.closedReason = 'versionchange';
          database.close();
          if (this.db === database) this.db = null;
        };
        database.onclose = () => {
          if (!this.closedReason) this.closedReason = 'closed';
          if (this.db === database) this.db = null;
        };
        this.db = database;
        this.closedReason = null;
        resolve(database);
      };
    });
    this.openPromise = promise;
    try {
      return await promise;
    } finally {
      if (this.openPromise === promise) this.openPromise = null;
    }
  }

  async transaction(scope, callback) {
    return await this._execute(scope, 'readwrite', callback);
  }

  async read(scope, callback) {
    return await this._execute(scope, 'readonly', callback);
  }

  async inspect(scope = this.scope) {
    return await this.read(scope, (tx) => clone(tx.state));
  }

  async seed(scope, state) {
    return await this.transaction(scope, (tx) => {
      tx.state = clone(state);
      return true;
    });
  }

  async info() {
    if (!this.db && this.closedReason) {
      return { databaseName: this.databaseName, version: this.version, storeNames: [], closedReason: this.closedReason, lastTransaction: clone(this.lastTransaction) };
    }
    const database = await this._getDatabase();
    return {
      databaseName: this.databaseName,
      version: database.version,
      storeNames: Array.from(database.objectStoreNames),
      closedReason: this.closedReason,
      lastTransaction: clone(this.lastTransaction)
    };
  }

  close() {
    if (!this.closedReason) this.closedReason = 'closed';
    if (this.db) {
      this.db.close();
      this.db = null;
    }
  }

  async _execute(scope, mode, callback) {
    this._assertScope(scope);
    requireCondition(typeof callback === 'function', 'INVALID_OPERATION', 'Transaction callback is required');
    const database = await this._getDatabase();
    this.lastTransaction = { mode, storeNames: [...STORE_NAMES] };
    return await new Promise((resolve, reject) => {
      let transaction;
      try {
        transaction = database.transaction(STORE_NAMES, mode);
      } catch (error) {
        reject(mappedError(error));
        return;
      }
      let failure = null;
      let result;
      const abort = () => {
        try {
          transaction.abort();
        } catch {}
      };
      transaction.oncomplete = () => {
        if (failure) reject(failure);
        else resolve(result);
      };
      transaction.onabort = () => {
        reject(failure ?? new M153Error('STORAGE_TRANSACTION_ABORTED', 'IndexedDB transaction was aborted', { retryable: true }));
      };
      transaction.onerror = (event) => {
        if (!failure) failure = mappedError(event.target?.error ?? transaction.error);
      };
      const records = {};
      let remainingReads = STORE_NAMES.length;
      for (const name of STORE_NAMES) {
        const request = transaction.objectStore(name).getAll();
        request.onsuccess = () => {
          records[name] = request.result;
          remainingReads -= 1;
          if (remainingReads === 0 && !failure) proceed();
        };
        request.onerror = () => {
          if (!failure) failure = mappedError(request.error);
        };
      }
      const proceed = () => {
        try {
          const state = stateFromRecords(records, scope);
          const facade = {
            state,
            failPoint: (name) => {
              if (this.failPoints.has(name)) fail('INJECTED_FAILURE', `Injected failure at ${name}`, { retryable: true });
            }
          };
          result = callback(facade);
          requireCondition(!result || typeof result.then !== 'function', 'ASYNC_TRANSACTION_CALLBACK_FORBIDDEN', 'Async callback inside IndexedDB transaction is forbidden');
          if (mode === 'readonly') return;
          if (this.failPoints.has('before-commit')) fail('INJECTED_FAILURE', 'Injected failure at before-commit', { retryable: true });
          const writes = recordsFromState(facade.state, scope);
          clearThenWrite(writes);
        } catch (error) {
          failure = mappedError(error);
          abort();
        }
      };
      const clearThenWrite = (writes) => {
        let remainingClears = STORE_NAMES.length;
        for (const name of STORE_NAMES) {
          const request = transaction.objectStore(name).clear();
          request.onsuccess = () => {
            remainingClears -= 1;
            if (remainingClears === 0 && !failure) putRecords(writes);
          };
          request.onerror = () => {
            if (!failure) failure = mappedError(request.error);
          };
        }
      };
      const putRecords = (writes) => {
        const entries = STORE_NAMES.flatMap((name) => writes[name].map((value) => ({ name, value })));
        let remainingWrites = entries.length;
        for (const entry of entries) {
          const request = transaction.objectStore(entry.name).put(clone(entry.value));
          request.onsuccess = () => {
            remainingWrites -= 1;
            if (remainingWrites !== 1 || failure) return;
            if (this.requestErrorName) {
              failure = mappedError(new DOMException('Injected storage failure', this.requestErrorName));
              abort();
            } else if (this.abortAfterWrites) {
              failure = new M153Error('INJECTED_FAILURE', 'Injected abort after IndexedDB writes', { retryable: true });
              abort();
            }
          };
          request.onerror = () => {
            if (!failure) failure = mappedError(request.error);
          };
        }
      };
    });
  }
}

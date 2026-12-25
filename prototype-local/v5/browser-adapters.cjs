(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.FlamQuizLocal = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  const MARKER = '__flamquizLocalServerQuiz';
  const DB_NAME = 'flamquiz-local-v3';
  const DB_VERSION = 1;
  const OUTBOX_STORE = 'outbox';
  const DOCUMENTS_STORE = 'documents';
  const EXPORT_FORMAT = 'flamquiz-local-v3-browser';
  const EXPORT_VERSION = 1;

  class LocalError extends Error {
    constructor(code, status = 400, retryable = false) {
      super(code);
      this.name = 'LocalError';
      this.code = code;
      this.status = status;
      this.retryable = retryable;
    }
  }

  function key(prefix) {
    const value = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    return `${prefix}${value}`;
  }

  function loopback(baseUrl) {
    if (!baseUrl) return;
    const hostname = new URL(baseUrl).hostname;
    if (!['127.0.0.1', 'localhost', '::1'].includes(hostname)) {
      throw new LocalError('local_only', 403);
    }
  }

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function storageError(error, code = 'storage_unavailable') {
    if (error instanceof LocalError) return error;
    if (error?.name === 'QuotaExceededError' || error?.name === 'NS_ERROR_DOM_QUOTA_REACHED') {
      return new LocalError('storage_quota_exceeded', 507, true);
    }
    return new LocalError(code, 503, true);
  }

  function requestResult(request) {
    return new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  function transactionDone(transaction) {
    return new Promise((resolve, reject) => {
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error || new Error('transaction_aborted'));
    });
  }

  function operationId(profileId, operationKey) {
    return `${profileId}::${operationKey}`;
  }

  function documentId(profileId, id) {
    return `${profileId}::${id}`;
  }

  function validOperation(value) {
    return value && typeof value.key === 'string' && value.key.length > 0 &&
      value.document && typeof value.document === 'object' && typeof value.document.id === 'string';
  }

  function validDocument(value) {
    return value && typeof value.id === 'string' && value.id.length > 0;
  }

  function memoryStorage() {
    const values = new Map();
    return {
      getItem(key) {
        return values.has(key) ? values.get(key) : null;
      },
      setItem(key, value) {
        values.set(key, String(value));
      },
      removeItem(key) {
        values.delete(key);
      }
    };
  }

  function parseArray(raw, code) {
    if (raw === null || raw === undefined) return [];
    try {
      const value = JSON.parse(raw);
      if (!Array.isArray(value)) throw new Error('invalid');
      return value;
    } catch {
      throw new LocalError(code, 500);
    }
  }

  function createPersistentStore({ indexedDB, legacyStorage } = {}) {
    const idb = indexedDB || null;
    const legacy = legacyStorage || null;
    const memory = memoryStorage();
    const mode = idb ? 'indexeddb' : legacy ? 'localstorage' : 'memory';
    let databasePromise = null;

    function openDatabase() {
      if (!idb) return Promise.reject(new LocalError('indexeddb_unavailable', 503, true));
      if (databasePromise) return databasePromise;
      databasePromise = new Promise((resolve, reject) => {
        let request;
        try {
          request = idb.open(DB_NAME, DB_VERSION);
        } catch (error) {
          reject(storageError(error));
          return;
        }
        request.onupgradeneeded = () => {
          const database = request.result;
          if (!database.objectStoreNames.contains(OUTBOX_STORE)) {
            const outbox = database.createObjectStore(OUTBOX_STORE, { keyPath: 'id' });
            outbox.createIndex('profileId', 'profileId', { unique: false });
          }
          if (!database.objectStoreNames.contains(DOCUMENTS_STORE)) {
            const documents = database.createObjectStore(DOCUMENTS_STORE, { keyPath: 'id' });
            documents.createIndex('profileId', 'profileId', { unique: false });
          }
        };
        request.onsuccess = () => {
          const database = request.result;
          database.onversionchange = () => database.close();
          resolve(database);
        };
        request.onerror = () => reject(storageError(request.error));
        request.onblocked = () => reject(new LocalError('storage_blocked', 503, true));
      }).catch((error) => {
        databasePromise = null;
        throw storageError(error);
      });
      return databasePromise;
    }

    async function idbRead(storeName, profileId) {
      const database = await openDatabase();
      try {
        const transaction = database.transaction(storeName, 'readonly');
        const records = await requestResult(transaction.objectStore(storeName).getAll());
        return records.filter((record) => record.profileId === profileId);
      } catch (error) {
        throw storageError(error);
      }
    }

    async function idbPut(storeName, record) {
      const database = await openDatabase();
      try {
        const transaction = database.transaction(storeName, 'readwrite');
        const done = transactionDone(transaction);
        transaction.objectStore(storeName).put(record);
        await done;
      } catch (error) {
        throw storageError(error);
      }
    }

    async function idbDelete(storeName, id) {
      const database = await openDatabase();
      try {
        const transaction = database.transaction(storeName, 'readwrite');
        const done = transactionDone(transaction);
        transaction.objectStore(storeName).delete(id);
        await done;
      } catch (error) {
        throw storageError(error);
      }
    }

    async function idbRestore(profileId, outbox, documents) {
      const database = await openDatabase();
      try {
        const transaction = database.transaction([OUTBOX_STORE, DOCUMENTS_STORE], 'readwrite');
        const done = transactionDone(transaction);
        for (const storeName of [OUTBOX_STORE, DOCUMENTS_STORE]) {
          const store = transaction.objectStore(storeName);
          const keys = await requestResult(store.getAllKeys());
          for (const id of keys) {
            if (String(id).startsWith(`${profileId}::`)) store.delete(id);
          }
        }
        for (const operation of outbox) {
          transaction.objectStore(OUTBOX_STORE).put({
            id: operationId(profileId, operation.key),
            profileId,
            key: operation.key,
            document: clone(operation.document),
            previousDocument: operation.previousDocument ? clone(operation.previousDocument) : null,
            createdAt: operation.createdAt || new Date().toISOString()
          });
        }
        for (const document of documents) {
          transaction.objectStore(DOCUMENTS_STORE).put({
            id: documentId(profileId, document.id),
            profileId,
            document: clone(document),
            updatedAt: new Date().toISOString()
          });
        }
        await done;
      } catch (error) {
        throw storageError(error);
      }
    }

    function legacyKey(profileId) {
      return `flamquiz.v2.outbox.${profileId}`;
    }

    function documentsKey(profileId) {
      return `flamquiz.v3.documents.${profileId}`;
    }

    function legacyRead(keyName, code) {
      try {
        const target = legacy || memory;
        return target.getItem(keyName);
      } catch {
        throw new LocalError(code, 500);
      }
    }

    function legacyWrite(keyName, value, code = 'outbox_unavailable') {
      try {
        const target = legacy || memory;
        target.setItem(keyName, JSON.stringify(value));
      } catch (error) {
        throw storageError(error, code);
      }
    }

    async function readOutbox(profileId) {
      if (mode === 'indexeddb') {
        const records = await idbRead(OUTBOX_STORE, profileId);
        if (records.some((record) => !validOperation(record))) throw new LocalError('outbox_corrupt', 500);
        return records.map((record) => ({
          key: record.key,
          document: clone(record.document),
          previousDocument: record.previousDocument ? clone(record.previousDocument) : null,
          createdAt: record.createdAt
        })).sort((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')) || a.key.localeCompare(b.key));
      }
      const values = parseArray(legacyRead(legacyKey(profileId), 'outbox_corrupt'), 'outbox_corrupt');
      if (values.some((value) => !validOperation(value))) throw new LocalError('outbox_corrupt', 500);
      return values.map((value) => ({ ...value, document: clone(value.document) }));
    }

    async function writeOperation(profileId, operation) {
      if (!validOperation(operation)) throw new LocalError('invalid_document');
      if (mode === 'indexeddb') {
        await idbPut(OUTBOX_STORE, {
          id: operationId(profileId, operation.key),
          profileId,
          key: operation.key,
          document: clone(operation.document),
          previousDocument: operation.previousDocument ? clone(operation.previousDocument) : null,
          createdAt: operation.createdAt || new Date().toISOString()
        });
        return;
      }
      const values = await readOutbox(profileId);
      const index = values.findIndex((value) => value.key === operation.key);
      const normalized = { ...operation, document: clone(operation.document) };
      if (index < 0) values.push(normalized);
      else values[index] = normalized;
      legacyWrite(legacyKey(profileId), values);
    }

    async function removeOperation(profileId, operationKey) {
      if (mode === 'indexeddb') {
        await idbDelete(OUTBOX_STORE, operationId(profileId, operationKey));
        return;
      }
      const values = (await readOutbox(profileId)).filter((value) => value.key !== operationKey);
      legacyWrite(legacyKey(profileId), values);
    }

    async function putDocument(profileId, document) {
      if (!validDocument(document)) throw new LocalError('invalid_document');
      if (mode === 'indexeddb') {
        await idbPut(DOCUMENTS_STORE, {
          id: documentId(profileId, document.id),
          profileId,
          document: clone(document),
          updatedAt: new Date().toISOString()
        });
        return;
      }
      const values = await listDocuments(profileId);
      const index = values.findIndex((value) => value.id === document.id);
      if (index < 0) values.push(clone(document));
      else values[index] = clone(document);
      legacyWrite(documentsKey(profileId), values, 'storage_unavailable');
    }

    async function readDocument(profileId, id) {
      if (mode === 'indexeddb') {
        const database = await openDatabase();
        try {
          const transaction = database.transaction(DOCUMENTS_STORE, 'readonly');
          const record = await requestResult(transaction.objectStore(DOCUMENTS_STORE).get(documentId(profileId, id)));
          return record ? clone(record.document) : null;
        } catch (error) {
          throw storageError(error);
        }
      }
      return (await listDocuments(profileId)).find((value) => value.id === id) || null;
    }

    async function removeDocument(profileId, id) {
      if (mode === 'indexeddb') {
        await idbDelete(DOCUMENTS_STORE, documentId(profileId, id));
        return;
      }
      const values = (await listDocuments(profileId)).filter((value) => value.id !== id);
      legacyWrite(documentsKey(profileId), values, 'storage_unavailable');
    }

    async function listDocuments(profileId) {
      if (mode === 'indexeddb') {
        const records = await idbRead(DOCUMENTS_STORE, profileId);
        if (records.some((record) => !validDocument(record.document))) throw new LocalError('storage_corrupt', 500);
        return records.map((record) => clone(record.document)).sort((a, b) => a.id.localeCompare(b.id));
      }
      const values = parseArray(legacyRead(documentsKey(profileId), 'storage_corrupt'), 'storage_corrupt');
      if (values.some((value) => !validDocument(value))) throw new LocalError('storage_corrupt', 500);
      return values.map((value) => clone(value));
    }

    async function exportProfile(profileId) {
      const [outbox, documents] = await Promise.all([readOutbox(profileId), listDocuments(profileId)]);
      return {
        format: EXPORT_FORMAT,
        version: EXPORT_VERSION,
        profileId,
        outbox: clone(outbox),
        documents: clone(documents)
      };
    }

    async function restoreProfile(profileId, data) {
      if (!data || data.format !== EXPORT_FORMAT || data.version !== EXPORT_VERSION || data.profileId !== profileId) {
        throw new LocalError('invalid_restore', 422);
      }
      if (!Array.isArray(data.outbox) || !Array.isArray(data.documents) ||
        data.outbox.some((value) => !validOperation(value)) || data.documents.some((value) => !validDocument(value))) {
        throw new LocalError('invalid_restore', 422);
      }
      if (new Set(data.outbox.map((value) => value.key)).size !== data.outbox.length ||
        new Set(data.documents.map((value) => value.id)).size !== data.documents.length) {
        throw new LocalError('invalid_restore', 422);
      }
      if (mode === 'indexeddb') {
        await idbRestore(profileId, data.outbox, data.documents);
        return;
      }
      legacyWrite(legacyKey(profileId), data.outbox);
      legacyWrite(documentsKey(profileId), data.documents, 'storage_unavailable');
    }

    return {
      mode,
      persistent: mode !== 'memory',
      readOutbox,
      writeOperation,
      removeOperation,
      putDocument,
      readDocument,
      removeDocument,
      listDocuments,
      exportProfile,
      restoreProfile,
      legacyKey
    };
  }

  function createRuntime({ baseUrl = '', fetchImpl, scenario = 'valid', storage, indexedDB } = {}) {
    loopback(baseUrl);
    const fetcher = fetchImpl || globalThis.fetch.bind(globalThis);
    const browser = typeof window !== 'undefined' && typeof document !== 'undefined';
    const legacyStorage = storage || (typeof globalThis.localStorage !== 'undefined' ? globalThis.localStorage : null);
    const idb = indexedDB === undefined ? (typeof globalThis.indexedDB !== 'undefined' ? globalThis.indexedDB : null) : indexedDB;
    const store = createPersistentStore({ indexedDB: idb, legacyStorage });
    let cookie = '';
    let principal = null;
    let flushing = null;
    let sessionPromise = null;
    const prepared = new Map();

    function outboxKey(profileId) {
      return `flamquiz.v2.outbox.${profileId}`;
    }

    async function prepareProfile(profileId) {
      if (!prepared.has(profileId)) {
        const promise = (async () => {
          if (store.mode !== 'indexeddb' || !legacyStorage) return;
          let raw;
          try {
            raw = legacyStorage.getItem(outboxKey(profileId));
          } catch {
            throw new LocalError('outbox_unavailable', 500);
          }
          if (raw === null || raw === undefined) return;
          const legacyOperations = parseArray(raw, 'outbox_corrupt');
          if (legacyOperations.some((value) => !validOperation(value))) throw new LocalError('outbox_corrupt', 500);
          const current = await store.readOutbox(profileId);
          const currentByKey = new Map(current.map((value) => [value.key, value]));
          for (const operation of legacyOperations) {
            const existing = currentByKey.get(operation.key);
            if (existing && JSON.stringify(existing.document) !== JSON.stringify(operation.document)) {
              throw new LocalError('idempotency_conflict', 409);
            }
            if (!existing) {
              await store.writeOperation(profileId, operation);
              currentByKey.set(operation.key, operation);
            }
          }
          for (const operation of legacyOperations) {
            const saved = currentByKey.get(operation.key);
            if (!saved || JSON.stringify(saved.document) !== JSON.stringify(operation.document)) {
              throw new LocalError('outbox_unavailable', 503, true);
            }
          }
          try {
            legacyStorage.removeItem?.(outboxKey(profileId));
          } catch {
            throw new LocalError('outbox_unavailable', 500);
          }
        })().catch((error) => {
          prepared.delete(profileId);
          throw error;
        });
        prepared.set(profileId, promise);
      }
      return await prepared.get(profileId);
    }

    async function request(path, { method = 'GET', body, idempotencyKey, signal } = {}) {
      const headers = {};
      if (body !== undefined) headers['content-type'] = 'application/json';
      if (idempotencyKey) headers['idempotency-key'] = idempotencyKey;
      if (cookie && !browser) headers.cookie = cookie;
      let response;
      try {
        response = await fetcher(`${baseUrl}${path}`, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
          signal,
          credentials: 'same-origin'
        });
      } catch (error) {
        if (signal?.aborted || error?.name === 'AbortError') {
          throw new LocalError('cancelled', 409);
        }
        throw new LocalError('temporary_unavailable', 503, true);
      }
      const setCookie = response.headers.get('set-cookie');
      if (setCookie) cookie = setCookie.split(';')[0];
      let data;
      try {
        data = await response.json();
      } catch {
        throw new LocalError('invalid_json', 502, true);
      }
      if (!response.ok || data.ok === false) {
        throw new LocalError(data.code || 'request_failed', response.status, Boolean(data.retryable));
      }
      return data;
    }

    function definitiveOperationError(error) {
      return ['forbidden', 'not_found', 'duplicate_quiz', 'invalid_document'].includes(error.code);
    }

    async function flushBackground() {
      try {
        await flushOutbox();
      } catch (error) {
        if (!error.retryable && !definitiveOperationError(error)) throw error;
      }
    }

    async function flushOutbox() {
      if (!principal) return;
      const profileId = principal.profile.id;
      await prepareProfile(profileId);
      if (flushing) return await flushing;
      flushing = (async () => {
        while (true) {
          const queue = await store.readOutbox(profileId);
          if (queue.length === 0) return;
          const operation = queue[0];
          try {
            await request('/api/documents', {
              method: 'POST',
              body: { document: operation.document },
              idempotencyKey: operation.key
            });
          } catch (error) {
            if (definitiveOperationError(error)) {
              await store.removeOperation(profileId, operation.key);
              const remaining = await store.readOutbox(profileId);
              if (!remaining.some((entry) => entry.document.id === operation.document.id)) {
                if (operation.previousDocument) await store.putDocument(profileId, operation.previousDocument);
                else await store.removeDocument(profileId, operation.document.id);
              }
            }
            throw error;
          }
          await store.removeOperation(profileId, operation.key);
          await store.putDocument(profileId, operation.document);
        }
      })().finally(() => {
        flushing = null;
      });
      return await flushing;
    }

    async function session() {
      if (principal) return principal;
      if (!sessionPromise) {
        sessionPromise = (async () => {
          const data = await request('/api/v4/session');
          const nextPrincipal = { profile: data.profile, legacyProfileId: data.legacyProfileId || null };
          principal = nextPrincipal;
          try {
            await prepareProfile(nextPrincipal.profile.id);
            await flushBackground();
          } catch (error) {
            if (principal === nextPrincipal) principal = null;
            throw error;
          }
          return nextPrincipal;
        })().finally(() => {
          sessionPromise = null;
        });
      }
      return await sessionPromise;
    }

    async function login(pseudonym, secret) {
      await request('/api/v4/login', { method: 'POST', body: { pseudonym, secret } });
      principal = null;
      sessionPromise = null;
      return await session();
    }

    async function createProfile({ pseudonym, secret, avatar, className } = {}) {
      const body = { pseudonym, avatar, className };
      if (secret !== undefined) body.secret = secret;
      const data = await request('/api/v4/profiles', { method: 'POST', body });
      return data;
    }

    async function switchProfile(pseudonym, secret) {
      const data = await request('/api/v4/switch', { method: 'POST', body: { pseudonym, secret } });
      principal = null;
      sessionPromise = null;
      await session();
      return data;
    }

    async function logout() {
      const data = await request('/api/v4/logout', { method: 'POST' });
      principal = null;
      sessionPromise = null;
      cookie = '';
      return data;
    }

    async function changeSecret(currentSecret, newSecret) {
      const data = await request('/api/v4/secret/change', {
        method: 'POST',
        body: { currentSecret, newSecret }
      });
      principal = null;
      sessionPromise = null;
      cookie = '';
      return data;
    }

    async function updateProfile({ avatar, className, class: legacyClass } = {}) {
      const data = await request('/api/v4/profiles/me', {
        method: 'PATCH',
        body: { avatar, className: className ?? legacyClass }
      });
      if (principal && data.profile) principal.profile = data.profile;
      return data;
    }

    async function exportProfile() {
      return await request('/api/v4/export');
    }

    async function restoreProfile(envelope) {
      return await request('/api/v4/restore', { method: 'POST', body: { data: envelope } });
    }

    const user = {
      async id() {
        return (await session()).profile.id;
      },
      async principal() {
        return await session();
      }
    };

    function checkPath(path, profileId) {
      if (path !== `data/users/${profileId}`) {
        throw new LocalError('forbidden', 403);
      }
    }

    async function pendingDocuments(profileId, documents) {
      const byId = new Map(documents.map((document) => [document.id, clone(document)]));
      const pending = await store.readOutbox(profileId);
      for (const operation of pending) byId.set(operation.document.id, clone(operation.document));
      return [...byId.values()];
    }

    function collection(path) {
      const listeners = new Set();
      let notificationVersion = 0;

      async function check() {
        const current = await session();
        checkPath(path, current.profile.id);
      }

      async function documents() {
        await check();
        const profileId = principal.profile.id;
        await flushBackground();
        try {
          const data = await request('/api/documents');
          const remote = data.documents.map((document) => clone(document));
          const merged = await pendingDocuments(profileId, remote);
          for (const document of merged) await store.putDocument(profileId, document);
          return { ...data, documents: merged, metadata: { fromCache: false } };
        } catch (error) {
          if (!error.retryable) throw error;
          const cached = await store.listDocuments(profileId);
          const merged = await pendingDocuments(profileId, cached);
          if (merged.length === 0) throw error;
          return { ok: true, documents: merged, metadata: { fromCache: true } };
        }
      }

      function snapshot(data) {
        const documents = data.documents.map((document) => clone(document));
        const profile = principal?.profile;
        if (profile) {
          const defaults = {
            id: 'etoiles',
            total: 0,
            log: [],
            badges: [],
            name: profile.pseudonym || profile.displayName,
            avatar: profile.avatar || '🙂',
            level: profile.className || '6e'
          };
          const index = documents.findIndex((document) => document.id === 'etoiles');
          if (index < 0) documents.push(defaults);
          else documents[index] = { ...defaults, ...documents[index] };
        }
        return {
          docs: documents.map((document) => ({
            id: document.id,
            data: () => ({ ...document })
          })),
          metadata: data.metadata || { fromCache: false }
        };
      }

      async function notify() {
        const version = ++notificationVersion;
        let data;
        try {
          data = await documents();
        } catch (error) {
          if (version !== notificationVersion) return;
          throw error;
        }
        if (version !== notificationVersion) return;
        const value = snapshot(data);
        for (const listener of listeners) {
          try {
            listener(value);
          } catch {}
        }
      }

      return {
        async all() {
          return (await documents()).documents;
        },
        doc(id) {
          return {
            async set(document) {
              await check();
              if (!document || typeof document !== 'object' || typeof document.id !== 'string') {
                throw new LocalError('invalid_document');
              }
              const profileId = principal.profile.id;
              const previousDocument = await store.readDocument(profileId, document.id);
              const operation = {
                key: key('doc-'),
                document: clone(document),
                previousDocument,
                createdAt: new Date().toISOString()
              };
              await store.writeOperation(profileId, operation);
              await store.putDocument(profileId, document);
              await flushOutbox();
              await notify().catch((error) => {
                if (!error.retryable) throw error;
              });
              return { ok: true, document };
            },
            async get() {
              await check();
              const profileId = principal.profile.id;
              await flushBackground();
              const pendingBefore = await store.readOutbox(profileId);
              const pendingBeforeDocument = pendingBefore.find((operation) => operation.document.id === id);
              if (pendingBeforeDocument) return clone(pendingBeforeDocument.document);
              try {
                const data = await request(`/api/documents/${encodeURIComponent(id)}`);
                const document = data.document;
                await store.putDocument(profileId, document);
                const pending = await store.readOutbox(profileId);
                const pendingDocument = pending.find((operation) => operation.document.id === id);
                return pendingDocument ? clone(pendingDocument.document) : clone(document);
              } catch (error) {
                if (!error.retryable) throw error;
                const pending = await store.readOutbox(profileId);
                const pendingDocument = pending.find((operation) => operation.document.id === id);
                const cached = pendingDocument ? pendingDocument.document : await store.readDocument(profileId, id);
                if (!cached) throw error;
                return clone(cached);
              }
            }
          };
        },
        onSnapshot(listener, errorListener) {
          listeners.add(listener);
          notify().catch((error) => errorListener?.(error));
          return () => listeners.delete(listener);
        }
      };
    }

    const db = { collection };
    const sample = {
      async json(prompt, options = {}) {
        const sourceImages = options.images ?? prompt?.images ?? [];
        if (!Array.isArray(sourceImages) || sourceImages.length < 1 || sourceImages.length > 3) {
          throw new LocalError('invalid_images');
        }
        const images = sourceImages.map((image, index) =>
          typeof image === 'string' && /^fixture-[a-z0-9-]+$/.test(image) ? image : `fixture-${index + 1}`
        );
        const body = prompt && typeof prompt === 'object' ? prompt : {};
        const idempotencyKey = options.idempotencyKey || key('legacy-');
        const cancel = async () => {
          if (!options.signal?.aborted) return;
          try {
            await request('/api/generations/cancel', {
              method: 'POST',
              body: { key: idempotencyKey }
            });
          } catch {}
        };
        let data;
        try {
          data = await request('/api/generations', {
            method: 'POST',
            body: {
              images,
              scenario: body.scenario || scenario,
              level: options.level || body.level || 'debutant'
            },
            idempotencyKey,
            signal: options.signal
          });
        } catch (error) {
          await cancel();
          throw error;
        }
        if (options.signal?.aborted) {
          await cancel();
          throw new LocalError('cancelled', 409);
        }
        const quiz = data.quiz;
        if (principal) await store.putDocument(principal.profile.id, quiz);
        Object.defineProperty(quiz, MARKER, { value: true, enumerable: false });
        options.onText?.(JSON.stringify(quiz));
        return quiz;
      }
    };

    if (browser) {
      window.addEventListener('online', () => flushBackground().catch(() => {}));
    }

    return {
      sample,
      db,
      user,
      login,
      session,
      createProfile,
      switchProfile,
      logout,
      changeSecret,
      updateProfile,
      exportProfile,
      restoreProfile,
      flushOutbox,
      async outboxSize() {
        if (!principal) return 0;
        await prepareProfile(principal.profile.id);
        return (await store.readOutbox(principal.profile.id)).length;
      },
      async exportLocal() {
        if (!principal) throw new LocalError('unauthorized', 401);
        await prepareProfile(principal.profile.id);
        return await store.exportProfile(principal.profile.id);
      },
      async restoreLocal(data) {
        if (!principal) throw new LocalError('unauthorized', 401);
        const profileId = principal.profile.id;
        await prepareProfile(profileId);
        await store.restoreProfile(profileId, data);
        await flushBackground();
        return { restored: true, profileId };
      },
      storageMode() {
        return store.mode;
      },
      isPersistent() {
        return store.persistent;
      },
      async requestPersistence() {
        if (!browser || !globalThis.navigator?.storage?.persist) return false;
        try {
          return await globalThis.navigator.storage.persist();
        } catch {
          throw new LocalError('storage_unavailable', 503, true);
        }
      },
      async storageEstimate() {
        if (!browser || !globalThis.navigator?.storage?.estimate) return null;
        try {
          return await globalThis.navigator.storage.estimate();
        } catch {
          throw new LocalError('storage_unavailable', 503, true);
        }
      },
      setScenario(value) {
        scenario = value;
      }
    };
  }

  function createParentClient({ baseUrl = '', fetchImpl = globalThis.fetch } = {}) {
    loopback(baseUrl);
    const browser = typeof window !== 'undefined';
    let cookie = '';

    async function request(path, { method = 'GET', body, key, headers: extraHeaders = {} } = {}) {
      const headers = { ...extraHeaders };
      if (body !== undefined) headers['content-type'] = 'application/json';
      if (key) headers['idempotency-key'] = key;
      if (cookie && !browser) headers.cookie = cookie;
      let response;
      try {
        response = await fetchImpl(`${baseUrl}${path}`, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
          credentials: 'same-origin'
        });
      } catch {
        throw new LocalError('temporary_unavailable', 503, true);
      }
      const setCookie = response.headers.get('set-cookie');
      if (setCookie) {
        const pair = setCookie.split(';')[0];
        cookie = pair.endsWith('=') ? '' : pair;
      }
      let data;
      try {
        data = await response.json();
      } catch {
        throw new LocalError('invalid_json', 502, true);
      }
      if (!response.ok || data.ok === false) {
        throw new LocalError(data.code || 'request_failed', response.status, Boolean(data.retryable));
      }
      return data;
    }

    return {
      request,
      async login(login, password) {
        return await request('/api/v5/adults/login', {
          method: 'POST', body: { login, password }
        });
      },
      async session() {
        return await request('/api/v5/adults/session');
      },
      async logout() {
        const result = await request('/api/v5/adults/logout', { method: 'POST' });
        cookie = '';
        return result;
      },
      async changePassword(currentPassword, newPassword) {
        const result = await request('/api/v5/adults/password', {
          method: 'POST', body: { currentPassword, newPassword }
        });
        cookie = '';
        return result;
      }
    };
  }

  return { createRuntime, createPersistentStore, createParentClient, LocalError, MARKER };
});

(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.FlamQuizLocal = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  const MARKER = '__flamquizLocalServerQuiz';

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

  function createRuntime({ baseUrl = '', fetchImpl, scenario = 'valid', storage } = {}) {
    loopback(baseUrl);
    const fetcher = fetchImpl || globalThis.fetch.bind(globalThis);
    const browser = typeof window !== 'undefined' && typeof document !== 'undefined';
    const memoryStorage = new Map();
    const local = storage || (typeof globalThis.localStorage !== 'undefined' ? globalThis.localStorage : null);
    let cookie = '';
    let principal = null;
    let flushing = null;

    function outboxKey(profileId) {
      return `flamquiz.v2.outbox.${profileId}`;
    }

    function readOutbox(profileId) {
      let raw;
      try {
        raw = local ? local.getItem(outboxKey(profileId)) : memoryStorage.get(outboxKey(profileId));
      } catch {
        throw new LocalError('outbox_unavailable', 500);
      }
      if (raw === null || raw === undefined) return [];
      try {
        const value = JSON.parse(raw);
        if (!Array.isArray(value)) throw new Error('invalid');
        return value;
      } catch {
        throw new LocalError('outbox_corrupt', 500);
      }
    }

    function writeOutbox(profileId, operations) {
      const raw = JSON.stringify(operations);
      try {
        if (local) local.setItem(outboxKey(profileId), raw);
        else memoryStorage.set(outboxKey(profileId), raw);
      } catch {
        throw new LocalError('outbox_unavailable', 500);
      }
    }

    async function flushOutbox() {
      if (!principal) return;
      if (flushing) return await flushing;
      const profileId = principal.profile.id;
      flushing = (async () => {
        while (true) {
          const queue = readOutbox(profileId);
          if (queue.length === 0) return;
          const operation = queue[0];
          await request('/api/documents', {
            method: 'POST',
            body: { document: operation.document },
            idempotencyKey: operation.key
          });
          const current = readOutbox(profileId);
          writeOutbox(profileId, current.filter((entry) => entry.key !== operation.key));
        }
      })().finally(() => {
        flushing = null;
      });
      return await flushing;
    }

    function enqueue(document) {
      if (!principal || !document || typeof document !== 'object') {
        throw new LocalError('invalid_document');
      }
      const profileId = principal.profile.id;
      const queue = readOutbox(profileId);
      queue.push({
        key: key('doc-'),
        document: JSON.parse(JSON.stringify(document)),
        createdAt: new Date().toISOString()
      });
      writeOutbox(profileId, queue);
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

    async function session() {
      if (!principal) {
        const data = await request('/api/session');
        principal = { profile: data.profile, legacyProfileId: data.legacyProfileId || null };
        await flushOutbox().catch(() => {});
      }
      return principal;
    }

    async function login(login, pin) {
      await request('/api/local/login', { method: 'POST', body: { login, pin } });
      principal = null;
      return await session();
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

    function collection(path) {
      const listeners = new Set();

      async function check() {
        const current = await session();
        checkPath(path, current.profile.id);
      }

      async function documents() {
        await check();
        await flushOutbox().catch(() => {});
        return await request('/api/documents');
      }

      function snapshot(data) {
        return {
          docs: data.documents.map((document) => ({
            id: document.id,
            data: () => ({ ...document })
          })),
          metadata: data.metadata || { fromCache: false }
        };
      }

      async function notify() {
        const data = await documents();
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
              enqueue(document);
              await flushOutbox();
              await notify().catch(() => {});
              return { ok: true, document };
            },
            async get() {
              await check();
              const data = await request(`/api/documents/${encodeURIComponent(id)}`);
              return data.document;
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
        Object.defineProperty(quiz, MARKER, { value: true, enumerable: false });
        options.onText?.(JSON.stringify(quiz));
        return quiz;
      }
    };

    if (browser) {
      window.addEventListener('online', () => flushOutbox().catch(() => {}));
    }

    return {
      sample,
      db,
      user,
      login,
      session,
      flushOutbox,
      async outboxSize() {
        return principal ? readOutbox(principal.profile.id).length : 0;
      },
      setScenario(value) {
        scenario = value;
      }
    };
  }

  return { createRuntime, LocalError, MARKER };
});

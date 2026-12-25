import { PrototypeError } from './errors.js';
import { first, isRecord, timestamp } from './d1.js';
import { generate } from './simulator.js';
import { parseDocument, validateImages } from './validation.js';
import { SESSION_COOKIE } from './constants.js';

function promptObject(prompt) {
  if (isRecord(prompt)) {
    return prompt;
  }
  if (typeof prompt === 'string') {
    try {
      const value = JSON.parse(prompt);
      if (isRecord(value)) {
        return value;
      }
    } catch {
      throw new PrototypeError('invalid_request');
    }
  }
  throw new PrototypeError('invalid_request');
}

export function createSampleAdapter({ simulator = generate, timeoutMs = 100 } = {}) {
  return {
    async json(prompt, options = {}) {
      const body = promptObject(prompt);
      const images = validateImages(options.images ?? body.images);
      const scenario = body.scenario ?? 'valid';
      const controller = new AbortController();
      const externalSignal = options.signal;
      const abort = () => controller.abort(externalSignal?.reason);
      if (externalSignal?.aborted) {
        abort();
      } else {
        externalSignal?.addEventListener('abort', abort, { once: true });
      }
      let timedOut = false;
      const limit = scenario === 'timeout' ? 5 : timeoutMs;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, limit);
      try {
        const raw = await simulator({ scenario, signal: controller.signal, images });
        const text = typeof raw === 'string' ? raw : JSON.stringify(raw);
        options.onText?.(text);
        if (typeof raw !== 'string') {
          return raw;
        }
        try {
          return JSON.parse(raw);
        } catch {
          throw new PrototypeError('invalid_json');
        }
      } catch (error) {
        if (timedOut) {
          throw new PrototypeError('timeout', 504, true);
        }
        if (externalSignal?.aborted || error?.code === 'cancelled') {
          throw new PrototypeError('cancelled', 409);
        }
        if (error instanceof PrototypeError) {
          throw error;
        }
        throw new PrototypeError('temporary_unavailable', 503, true);
      } finally {
        clearTimeout(timer);
        externalSignal?.removeEventListener('abort', abort);
      }
    }
  };
}

export function createUserAdapter(db, token) {
  async function principal() {
    if (!token) {
      throw new PrototypeError('unauthorized', 401);
    }
    const row = await first(
      db,
      `SELECT p.id AS profile_id, p.display_name AS display_name, p.is_admin AS is_admin
       FROM sessions s JOIN profiles p ON p.id = s.profile_id
       WHERE s.token = ? AND s.expires_at > ?`,
      [token, timestamp()]
    );
    if (!row) {
      throw new PrototypeError('unauthorized', 401);
    }
    return {
      profileId: row.profile_id,
      displayName: row.display_name,
      isAdmin: Boolean(row.is_admin)
    };
  }
  return {
    principal,
    async id() {
      return (await principal()).profileId;
    }
  };
}

export function tokenFromRequest(request) {
  const cookie = request.headers.get('cookie') ?? '';
  for (const part of cookie.split(';')) {
    const [name, ...value] = part.trim().split('=');
    if (name === SESSION_COOKIE) {
      return value.join('=');
    }
  }
  return null;
}

export function createDbAdapter({ repository, profileId }) {
  const expectedPath = `data/users/${profileId}`;
  const listeners = new Set();

  async function snapshot() {
    const documents = await repository.listDocuments(profileId);
    return {
      docs: documents.map((document) => ({
        id: document.id,
        data: () => document
      })),
      metadata: { fromCache: false }
    };
  }

  async function notify() {
    if (listeners.size === 0) {
      return;
    }
    const value = await snapshot();
    for (const listener of listeners) {
      try {
        listener(value);
      } catch {}
    }
  }

  return {
    collection(path) {
      if (path !== expectedPath) {
        throw new PrototypeError('forbidden', 403);
      }
      return {
        doc(id) {
          return {
            async set(raw) {
              const document = parseDocument(raw);
              if (document.id !== id) {
                throw new PrototypeError('invalid_document');
              }
              await repository.saveDocument(profileId, document);
              await notify();
              return { ok: true };
            },
            async get() {
              return await repository.getDocument(profileId, id);
            }
          };
        },
        async all() {
          return await repository.listDocuments(profileId);
        },
        onSnapshot(listener) {
          listeners.add(listener);
          queueMicrotask(() => notify().catch(() => {}));
          return () => listeners.delete(listener);
        }
      };
    }
  };
}

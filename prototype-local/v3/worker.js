import legacyWorker from '../v2/worker.js';
import { createRepository } from './repository.js';
import { createUserAdapter, tokenFromRequest } from '../src/adapters.js';
import { PrototypeError, errorBody, errorStatus } from '../src/errors.js';
import { parseDocument } from '../src/validation.js';

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
  });
}

function requireLocal(request, env) {
  if (env.FLAMQUIZ_LOCAL_ONLY !== 'true') throw new PrototypeError('local_only', 403);
  const hostname = new URL(request.url).hostname;
  if (!['127.0.0.1', 'localhost', '::1'].includes(hostname)) {
    throw new PrototypeError('local_only', 403);
  }
}

async function bodyOf(request) {
  try {
    return await request.json();
  } catch {
    throw new PrototypeError('invalid_request');
  }
}

function operationKey(request) {
  const key = request.headers.get('idempotency-key');
  if (typeof key !== 'string' || key.length === 0 || key.length > 120) {
    throw new PrototypeError('invalid_idempotency_key');
  }
  return key;
}

async function documents(request, principal, repository) {
  const url = new URL(request.url);
  const path = url.pathname;
  if (path === '/api/documents' && request.method === 'GET') {
    return json({
      ok: true,
      documents: await repository.listDocuments(principal.profileId),
      metadata: { fromCache: false }
    });
  }
  if (path === '/api/documents' && request.method === 'POST') {
    const body = await bodyOf(request);
    const result = await repository.saveDocumentOperation(
      principal.profileId,
      body?.document,
      operationKey(request)
    );
    return json({ ok: true, document: result.document, duplicate: Boolean(result.duplicate) }, 201);
  }
  const match = path.match(/^\/api\/documents\/([^/]+)$/);
  if (match && request.method === 'GET') {
    const document = await repository.getDocument(principal.profileId, decodeURIComponent(match[1]));
    if (!document) throw new PrototypeError('not_found', 404);
    return json({ ok: true, document });
  }
  if (match && request.method === 'PUT') {
    const body = await bodyOf(request);
    const document = parseDocument(body?.document);
    if (document.id !== decodeURIComponent(match[1])) throw new PrototypeError('invalid_document');
    await repository.saveDocumentOperation(principal.profileId, document, operationKey(request));
    return json({ ok: true, document });
  }
  throw new PrototypeError('not_found', 404);
}

async function legacyApi(request, principal, repository) {
  if (request.method !== 'GET') throw new PrototypeError('legacy_write_disabled', 410);
  const state = await repository.getStructuredState(principal.profileId);
  const path = new URL(request.url).pathname;
  if (path === '/api/results') {
    return json({
      ok: true,
      results: state.results.map((entry) => ({
        id: `v3-result-${entry.position}`,
        quizId: entry.quizId,
        payload: entry.payload,
        createdAt: state.updatedAt
      }))
    });
  }
  const progress = { ...state.progress };
  if (state.hasLog) progress.log = state.results.map((entry) => entry.payload);
  if (state.hasBadges) progress.badges = state.rewards.map((entry) => entry.payload);
  const rewards = Object.fromEntries(state.rewards.map((entry) => [String(entry.position), entry.payload]));
  return json({ ok: true, progress, rewards });
}

async function structuredState(request, principal, repository) {
  if (request.method === 'GET') {
    return json({ ok: true, state: await repository.getStructuredState(principal.profileId) });
  }
  if (request.method === 'PUT') {
    const body = await bodyOf(request);
    const state = await repository.replaceStructuredState(
      principal.profileId,
      body?.state ?? body,
      operationKey(request)
    );
    return json({ ok: true, state });
  }
  throw new PrototypeError('not_found', 404);
}

export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    const own = path === '/api/documents' || path.startsWith('/api/documents/') ||
      path === '/api/v3/state' || path === '/api/results' || path === '/api/progress';
    if (!own) return await legacyWorker.fetch(request, env);
    try {
      requireLocal(request, env);
      const user = createUserAdapter(env.DB, tokenFromRequest(request));
      const principal = await user.principal();
      const repository = createRepository(env.DB);
      if (path === '/api/v3/state') return await structuredState(request, principal, repository);
      if (path === '/api/results' || path === '/api/progress') return await legacyApi(request, principal, repository);
      return await documents(request, principal, repository);
    } catch (error) {
      return json(errorBody(error), errorStatus(error));
    }
  }
};

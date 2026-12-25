import legacyWorker from '../v1/worker.js';
import { createDbAdapter } from '../src/adapters.js';
import { createUserAdapter, tokenFromRequest } from '../src/adapters.js';
import { PrototypeError, errorBody, errorStatus } from '../src/errors.js';
import { exportData, restoreData } from '../src/transfer.js';
import { parseDocument, parseHistoricalQuiz } from '../src/validation.js';
import { generateQuizV2 } from './generation.js';
import { createRepository } from './repository.js';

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

async function documents(request, env, principal, repository) {
  const url = new URL(request.url);
  const path = url.pathname;
  if (path === '/api/documents' && request.method === 'GET') {
    return json({ ok: true, documents: await repository.listDocuments(principal.profileId), metadata: { fromCache: false } });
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

async function quizzes(request, principal, repository) {
  const url = new URL(request.url);
  const path = url.pathname;
  const collection = createDbAdapter({ repository, profileId: principal.profileId })
    .collection(`data/users/${principal.profileId}`);
  if (path === '/api/quizzes' && request.method === 'GET') {
    const documents = await collection.all();
    return json({ ok: true, quizzes: documents.filter((document) => Array.isArray(document.questions)) });
  }
  if (path === '/api/quizzes' && request.method === 'POST') {
    const body = await bodyOf(request);
    const quiz = parseHistoricalQuiz(body?.quiz);
    await collection.doc(quiz.id).set(quiz);
    return json({ ok: true, quiz }, 201);
  }
  const match = path.match(/^\/api\/quizzes\/([^/]+)$/);
  if (match && request.method === 'GET') {
    const quiz = await collection.doc(decodeURIComponent(match[1])).get();
    if (!quiz || !Array.isArray(quiz.questions)) throw new PrototypeError('not_found', 404);
    return json({ ok: true, quiz });
  }
  if (match && request.method === 'PUT') {
    const body = await bodyOf(request);
    const quiz = parseHistoricalQuiz(body?.quiz, decodeURIComponent(match[1]));
    await collection.doc(quiz.id).set(quiz);
    return json({ ok: true, quiz });
  }
  throw new PrototypeError('not_found', 404);
}

async function cancel(request, env, principal, repository) {
  const body = await bodyOf(request);
  const key = body?.key;
  if (typeof key !== 'string' || key.length === 0 || key.length > 120) {
    throw new PrototypeError('invalid_idempotency_key');
  }
  const result = await repository.cancelGeneration(principal.profileId, key);
  return json({ ok: true, ...result });
}

async function recovery(request, env, principal, repository) {
  if (!principal.isAdmin) throw new PrototypeError('forbidden', 403);
  const body = await bodyOf(request).catch(() => ({}));
  const olderThanMs = body?.olderThanMs ?? 0;
  if (!Number.isFinite(olderThanMs) || olderThanMs < 0) {
    throw new PrototypeError('invalid_recovery_window');
  }
  const result = await repository.recoverInterruptedOperations(null, { olderThanMs });
  return json({ ok: true, ...result });
}

export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    const own = path.startsWith('/api/documents') ||
      path.startsWith('/api/quizzes') ||
      path === '/api/generations' ||
      path === '/api/generations/cancel' ||
      path === '/api/recovery/run' ||
      path === '/api/quota' ||
      path === '/api/export' ||
      path === '/api/restore';
    if (!own) return await legacyWorker.fetch(request, env);
    try {
      requireLocal(request, env);
      const user = createUserAdapter(env.DB, tokenFromRequest(request));
      const principal = await user.principal();
      const repository = createRepository(env.DB);
      if (path.startsWith('/api/documents')) return await documents(request, env, principal, repository);
      if (path.startsWith('/api/quizzes')) return await quizzes(request, principal, repository);
      if (path === '/api/generations' && request.method === 'POST') {
        return await generateQuizV2(request, env, principal);
      }
      if (path === '/api/generations/cancel' && request.method === 'POST') {
        return await cancel(request, env, principal, repository);
      }
      if (path === '/api/recovery/run' && request.method === 'POST') {
        return await recovery(request, env, principal, repository);
      }
      if (path === '/api/quota' && request.method === 'GET') {
        return json({ ok: true, quota: await repository.getQuota(principal.profileId) });
      }
      if (path === '/api/export' && request.method === 'GET') {
        if (!principal.isAdmin) throw new PrototypeError('forbidden', 403);
        return json({ ok: true, data: await exportData(env.DB) });
      }
      if (path === '/api/restore' && request.method === 'POST') {
        if (!principal.isAdmin) throw new PrototypeError('forbidden', 403);
        const body = await bodyOf(request);
        const restored = await restoreData(env.DB, body?.data ?? body);
        return json({ ok: true, restored });
      }
      throw new PrototypeError('not_found', 404);
    } catch (error) {
      return json(errorBody(error), errorStatus(error));
    }
  }
};

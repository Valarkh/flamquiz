import legacyWorker from '../src/index.js';
import { createRepository } from '../src/repository.js';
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
  if (env.FLAMQUIZ_LOCAL_ONLY !== 'true') {
    throw new PrototypeError('local_only', 403);
  }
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

async function documents(request, env, principal) {
  const repository = createRepository(env.DB);
  const url = new URL(request.url);
  const path = url.pathname;
  if (path === '/api/documents' && request.method === 'GET') {
    return json({ ok: true, documents: await repository.listDocuments(principal.profileId), metadata: { fromCache: false } });
  }
  if (path === '/api/documents' && request.method === 'POST') {
    const body = await bodyOf(request);
    const document = await repository.saveDocument(principal.profileId, body?.document);
    return json({ ok: true, document }, 201);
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
    if (document.id !== decodeURIComponent(match[1])) {
      throw new PrototypeError('invalid_document');
    }
    await repository.saveDocument(principal.profileId, document);
    return json({ ok: true, document });
  }
  throw new PrototypeError('not_found', 404);
}

async function cancelGeneration(request, env, principal) {
  const body = await bodyOf(request);
  const key = body?.key;
  if (typeof key !== 'string' || key.length === 0 || key.length > 120) {
    throw new PrototypeError('invalid_idempotency_key');
  }
  const repository = createRepository(env.DB);
  const generation = await repository.getGenerationRequest(principal.profileId, key);
  if (!generation) return json({ ok: true, cancelled: false });
  const now = new Date().toISOString();
  if (generation.status === 'reserved') {
    await env.DB.batch([
      env.DB.prepare(
        `UPDATE generation_requests SET status = 'failed', response = ?, updated_at = ?
         WHERE profile_id = ? AND idempotency_key = ? AND status = 'reserved'`
      ).bind(JSON.stringify({ ok: false, code: 'cancelled', retryable: false }), now, principal.profileId, key),
      env.DB.prepare(
        `UPDATE quotas SET reserved = reserved - 1, updated_at = ?
         WHERE profile_id = ? AND period = 'prototype' AND reserved > 0`
      ).bind(now, principal.profileId),
      env.DB.prepare(
        `UPDATE quota_reservations SET status = 'released'
         WHERE profile_id = ? AND period = 'prototype' AND status = 'reserved' AND created_at = ?`
      ).bind(principal.profileId, generation.createdAt)
    ]);
    return json({ ok: true, cancelled: true });
  }
  if (generation.status === 'completed' && generation.quizId) {
    const quiz = await repository.getDocument(principal.profileId, generation.quizId);
    if (!quiz) return json({ ok: true, cancelled: false });
    if (!generation.response?.quiz || JSON.stringify(generation.response.quiz) !== JSON.stringify(quiz)) {
      return json({ ok: true, cancelled: false, conflict: true });
    }
    await env.DB.batch([
      env.DB.prepare(
        'DELETE FROM quizzes WHERE id = ? AND profile_id = ?'
      ).bind(generation.quizId, principal.profileId),
      env.DB.prepare(
        `UPDATE quotas SET used = used - 1, updated_at = ?
         WHERE profile_id = ? AND period = 'prototype' AND used > 0`
      ).bind(now, principal.profileId),
      env.DB.prepare(
        `UPDATE quota_reservations SET status = 'released'
         WHERE profile_id = ? AND period = 'prototype' AND status = 'consumed' AND created_at = ?`
      ).bind(principal.profileId, generation.createdAt),
      env.DB.prepare(
        `DELETE FROM generation_requests
         WHERE profile_id = ? AND idempotency_key = ? AND status = 'completed'`
      ).bind(principal.profileId, key)
    ]);
    return json({ ok: true, cancelled: true, quizId: generation.quizId });
  }
  return json({ ok: true, cancelled: false });
}

export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    const cancelling = path === '/api/generations/cancel' && request.method === 'POST';
    if (path === '/api/session' || path.startsWith('/api/documents') || cancelling) {
      try {
        requireLocal(request, env);
        const user = createUserAdapter(env.DB, tokenFromRequest(request));
        const principal = await user.principal();
        if (cancelling) return await cancelGeneration(request, env, principal);
        if (path === '/api/session' && request.method === 'GET') {
          return json({
            ok: true,
            profile: {
              id: principal.profileId,
              displayName: principal.displayName,
              isAdmin: principal.isAdmin
            },
            legacyProfileId: env.FLAMQUIZ_LEGACY_PROFILE || null
          });
        }
        return await documents(request, env, principal);
      } catch (error) {
        return json(errorBody(error), errorStatus(error));
      }
    }
    return await legacyWorker.fetch(request, env);
  }
};

import { PrototypeError, errorBody, errorStatus } from './errors.js';
import { createRepository } from './repository.js';
import { createDbAdapter, createSampleAdapter, createUserAdapter, tokenFromRequest } from './adapters.js';
import { exportData, restoreData } from './transfer.js';
import { isRecord, newId } from './d1.js';
import { parseHistoricalQuiz, validateGenerationInput, validateQuizPayload } from './validation.js';
import { SESSION_COOKIE, SESSION_DURATION_MS } from './constants.js';

function json(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      ...headers
    }
  });
}

function ok(data, status = 200) {
  return json({ ok: true, ...data }, status);
}

async function bodyOf(request) {
  try {
    return await request.json();
  } catch {
    throw new PrototypeError('invalid_request');
  }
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

async function hashPin(login, pin) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${login}:${pin}`));
  return Array.from(new Uint8Array(digest)).map((value) => value.toString(16).padStart(2, '0')).join('');
}

function responseStatus(response) {
  if (response?.code === 'quota_exceeded') return 429;
  if (response?.code === 'timeout') return 504;
  if (response?.code === 'temporary_unavailable') return 503;
  if (response?.code === 'cancelled' || response?.code === 'generation_in_progress') return 409;
  return 422;
}

function quizCollection(repository, profileId) {
  return createDbAdapter({ repository, profileId }).collection(`data/users/${profileId}`);
}

async function generateQuiz(request, env, repository, principal) {
  const input = validateGenerationInput(await bodyOf(request));
  const key = request.headers.get('idempotency-key');
  const sample = createSampleAdapter();
  const beginning = await repository.beginGeneration(principal.profileId, key);

  if (beginning.status === 'completed') {
    return json(beginning.request.response);
  }
  if (beginning.status === 'failed') {
    return json(beginning.request.response, responseStatus(beginning.request.response));
  }
  if (beginning.status === 'reserved') {
    return json({ ok: false, code: 'generation_in_progress', retryable: true }, 409);
  }
  if (beginning.status === 'quota_exceeded') {
    await repository.recordEvent(principal.profileId, 'quota_exceeded', { code: 'quota_exceeded' });
    return json({ ok: false, code: 'quota_exceeded', retryable: false }, 429);
  }

  let quiz;
  try {
    const raw = await sample.json(
      { scenario: input.scenario, level: input.level },
      { images: input.images, signal: request.signal }
    );
    const validated = validateQuizPayload(raw);
    quiz = {
      ...validated,
      id: env.FLAMQUIZ_LEGACY_IDS === 'true' ? `q${Date.now()}-${crypto.randomUUID()}` : newId('q-'),
      best: null,
      level: input.level
    };
  } catch (error) {
    const response = errorBody(error);
    try {
      await repository.failGeneration({
        profileId: principal.profileId,
        key,
        reservationId: beginning.reservationId,
        response,
        code: response.code
      });
    } catch {}
    return json(response, errorStatus(error));
  }

  const response = { ok: true, quiz };
  try {
    await repository.completeGeneration({
      profileId: principal.profileId,
      key,
      reservationId: beginning.reservationId,
      quiz,
      response
    });
  } catch (error) {
    const failure = errorBody(error);
    try {
      await repository.failGeneration({
        profileId: principal.profileId,
        key,
        reservationId: beginning.reservationId,
        response: failure,
        code: failure.code
      });
    } catch {}
    return json(failure, errorStatus(error));
  }
  return json(response, 201);
}

async function route(request, env, repository, principal) {
  const url = new URL(request.url);
  const path = url.pathname;
  const collection = quizCollection(repository, principal.profileId);

  if (path === '/api/quizzes' && request.method === 'GET') {
    const documents = await collection.all();
    return ok({ quizzes: documents.filter((document) => Array.isArray(document.questions)) });
  }
  if (path === '/api/quizzes' && request.method === 'POST') {
    const body = await bodyOf(request);
    const quiz = parseHistoricalQuiz(body?.quiz);
    await collection.doc(quiz.id).set(quiz);
    return ok({ quiz }, 201);
  }
  const quizMatch = path.match(/^\/api\/quizzes\/([^/]+)$/);
  if (quizMatch && request.method === 'GET') {
    const quiz = await collection.doc(decodeURIComponent(quizMatch[1])).get();
    if (!quiz || !Array.isArray(quiz.questions)) {
      throw new PrototypeError('not_found', 404);
    }
    return ok({ quiz });
  }
  if (quizMatch && request.method === 'PUT') {
    const body = await bodyOf(request);
    const quiz = parseHistoricalQuiz(body?.quiz, decodeURIComponent(quizMatch[1]));
    await collection.doc(quiz.id).set(quiz);
    return ok({ quiz });
  }
  if (path === '/api/generations' && request.method === 'POST') {
    return await generateQuiz(request, env, repository, principal);
  }
  if (path === '/api/results' && request.method === 'GET') {
    return ok({ results: await repository.listResults(principal.profileId) });
  }
  if (path === '/api/results' && request.method === 'POST') {
    const body = await bodyOf(request);
    const key = request.headers.get('idempotency-key');
    if (typeof key !== 'string' || key.length === 0 || key.length > 120) {
      throw new PrototypeError('invalid_idempotency_key');
    }
    if (!isRecord(body) || (body.result !== undefined && !isRecord(body.result))) {
      throw new PrototypeError('invalid_result');
    }
    const result = { ...(body.result ?? {}), p: principal.profileId };
    const saved = await repository.saveResult(principal.profileId, {
      id: newId('r-'),
      quizId: body.quizId ?? null,
      payload: result,
      idempotencyKey: key
    });
    return ok({ result: saved });
  }
  if (path === '/api/progress' && request.method === 'GET') {
    return ok({
      progress: await repository.getProgress(principal.profileId),
      rewards: await repository.listRewards(principal.profileId)
    });
  }
  if (path === '/api/progress' && request.method === 'PUT') {
    const body = await bodyOf(request);
    if (!isRecord(body) || !isRecord(body.progress)) {
      throw new PrototypeError('invalid_progress');
    }
    await repository.saveProgress(principal.profileId, body.progress);
    if (body.rewards !== undefined) {
      if (!isRecord(body.rewards)) {
        throw new PrototypeError('invalid_reward');
      }
      for (const [key, value] of Object.entries(body.rewards)) {
        await repository.saveReward(principal.profileId, key, value);
      }
    }
    return ok({
      progress: await repository.getProgress(principal.profileId),
      rewards: await repository.listRewards(principal.profileId)
    });
  }
  if (path === '/api/quota' && request.method === 'GET') {
    return ok({ quota: await repository.getQuota(principal.profileId) });
  }
  if (path === '/api/export' && request.method === 'GET') {
    if (!principal.isAdmin) {
      throw new PrototypeError('forbidden', 403);
    }
    return ok({ data: await exportData(env.DB) });
  }
  if (path === '/api/restore' && request.method === 'POST') {
    if (!principal.isAdmin) {
      throw new PrototypeError('forbidden', 403);
    }
    const body = await bodyOf(request);
    const restored = await restoreData(env.DB, body?.data ?? body);
    return ok({ restored });
  }
  throw new PrototypeError('not_found', 404);
}

export default {
  async fetch(request, env) {
    const repository = createRepository(env.DB);
    let principal = null;
    try {
      requireLocal(request, env);
      const url = new URL(request.url);
      if (url.pathname === '/api/health' && request.method === 'GET') {
        return ok({ environment: env.FLAMQUIZ_ENV, simulator: 'local-no-network' });
      }
      if (url.pathname === '/api/local/login' && request.method === 'POST') {
        const body = await bodyOf(request);
        if (!isRecord(body) || typeof body.login !== 'string' || typeof body.pin !== 'string') {
          throw new PrototypeError('invalid_credentials', 401);
        }
        const profile = await repository.getProfileByLogin(body.login);
        const pinHash = await hashPin(body.login, body.pin);
        if (!profile || profile.pin_hash !== pinHash) {
          if (profile) {
            await repository.recordEvent(profile.id, 'login_failed', { code: 'invalid_credentials' });
          }
          throw new PrototypeError('invalid_credentials', 401);
        }
        const token = newId('session-');
        const expiresAt = new Date(Date.now() + SESSION_DURATION_MS).toISOString();
        await repository.createSession(profile.id, token, expiresAt);
        const cookie = `${SESSION_COOKIE}=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${SESSION_DURATION_MS / 1000}`;
        return json(
          {
            ok: true,
            profile: {
              id: profile.id,
              displayName: profile.display_name,
              isAdmin: Boolean(profile.is_admin)
            }
          },
          200,
          { 'set-cookie': cookie }
        );
      }
      const user = createUserAdapter(env.DB, tokenFromRequest(request));
      principal = await user.principal();
      return await route(request, env, repository, principal);
    } catch (error) {
      if (principal) {
        await repository.recordEvent(principal.profileId, 'request_failed', { code: errorBody(error).code });
      }
      return json(errorBody(error), errorStatus(error));
    }
  }
};

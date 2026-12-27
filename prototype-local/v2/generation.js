import { createSampleAdapter } from '../src/adapters.js';
import { PrototypeError, errorBody, errorStatus } from '../src/errors.js';
import { newId } from '../src/d1.js';
import { validateGenerationInput, validateQuizPayload } from '../src/validation.js';
import { createRepository } from './repository.js';

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
  });
}

async function bodyOf(request) {
  try {
    return await request.json();
  } catch {
    throw new PrototypeError('invalid_request');
  }
}

function responseStatus(response) {
  if (response?.code === 'quota_exceeded') return 429;
  if (response?.code === 'timeout') return 504;
  if (response?.code === 'temporary_unavailable' || response?.code === 'interrupted') return 503;
  if (['cancelled', 'generation_in_progress', 'duplicate_quiz', 'idempotency_conflict'].includes(response?.code)) return 409;
  return 422;
}

function mappedError(error) {
  if (error instanceof PrototypeError) return error;
  const message = String(error?.message ?? '');
  if (message.includes('quizzes') && message.includes('UNIQUE constraint failed')) {
    return new PrototypeError('duplicate_quiz', 409);
  }
  return error;
}

async function operationResponse(request) {
  if (!request) return json({ ok: false, code: 'internal_error', retryable: true }, 500);
  if (request.status === 'completed') return json(request.response);
  if (request.status === 'failed') return json(request.response, responseStatus(request.response));
  return json({ ok: false, code: 'generation_in_progress', retryable: true }, 409);
}

async function pause(request, env, stage) {
  if (env.FLAMQUIZ_TEST_PAUSE !== 'true' || request.headers.get('x-v2-pause') !== stage) return;
  const configured = Number(request.headers.get('x-v2-pause-ms') ?? 300);
  const milliseconds = Number.isFinite(configured) && configured >= 0 ? configured : 300;
  await new Promise((resolve) => setTimeout(resolve, milliseconds));
}

export async function generateQuizV2(request, env, principal) {
  const input = validateGenerationInput(await bodyOf(request));
  const key = request.headers.get('idempotency-key');
  const repository = createRepository(env.DB);
  const stale = Number(env.FLAMQUIZ_RECOVERY_STALE_MS ?? 30000);
  await repository.recoverInterruptedOperations(principal.profileId, { olderThanMs: Number.isFinite(stale) ? stale : 30000 });
  const beginning = await repository.beginGeneration(principal.profileId, key);
  if (beginning.status === 'completed' || beginning.status === 'failed' || beginning.status === 'reserved') {
    return await operationResponse(beginning.request);
  }
  if (beginning.status === 'quota_exceeded') {
    await repository.recordEvent(principal.profileId, 'quota_exceeded', { code: 'quota_exceeded' });
    return json({ ok: false, code: 'quota_exceeded', retryable: false }, 429);
  }
  const reservationId = beginning.reservationId;
  const sample = createSampleAdapter();
  try {
    await pause(request, env, 'reserved');
    let stage = await repository.setStage(principal.profileId, key, reservationId, 'generating');
    if (!stage.changed) return await operationResponse(stage.request);
    await pause(request, env, 'generating');
    const raw = await sample.json(
      { scenario: input.scenario, level: input.level },
      { images: input.images, signal: request.signal }
    );
    stage = await repository.setStage(principal.profileId, key, reservationId, 'validating');
    if (!stage.changed) return await operationResponse(stage.request);
    await pause(request, env, 'validating');
    const validated = validateQuizPayload(raw);
    const quiz = {
      ...validated,
      id: env.FLAMQUIZ_LEGACY_IDS === 'true' ? `q${Date.now()}-${crypto.randomUUID()}` : newId('q-'),
      best: null,
      level: input.level
    };
    stage = await repository.setStage(principal.profileId, key, reservationId, 'saving', {
      draft: quiz,
      quizId: quiz.id
    });
    if (!stage.changed) return await operationResponse(stage.request);
    await pause(request, env, 'saving');
    const response = { ok: true, quiz };
    const completed = await repository.completeGeneration({
      profileId: principal.profileId,
      key,
      reservationId,
      quiz,
      response
    });
    if (completed.status === 'completed') {
      await pause(request, env, 'completed');
      return json(response, 201);
    }
    return await operationResponse(completed.request);
  } catch (error) {
    const failure = mappedError(error);
    const body = errorBody(failure);
    try {
      await repository.failGeneration({
        profileId: principal.profileId,
        key,
        reservationId,
        response: body,
        code: body.code
      });
    } catch {}
    return json(body, errorStatus(failure));
  }
}

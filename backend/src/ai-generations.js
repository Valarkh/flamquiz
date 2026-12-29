// M168 — Registre durable des générations IA : idempotence par (famille, profil, generationId),
// machine à états canonique unique, réservation/débit de quota atomiques, récupération après
// perte de réponse et réconciliation au redémarrage. Aucun retry automatique fournisseur.
//
// Confidentialité : ce module ne persiste NI prompt, NI images, NI data URLs, NI réponse brute
// fournisseur. Uniquement : identifiants, empreinte SHA-256 versionnée, états, horodatages,
// référence du quiz publié, compteurs techniques (tokens) et débit de quota. L'empreinte n'est
// jamais exposée dans les réponses API ni dans les logs.
import { createHash, randomUUID } from 'node:crypto';
import { canonicalize } from '../../prototype-local/m153-quiz-completion/src/canonical.js';
import { assert, HttpError } from './http.js';
import { lockAccount, lockActiveSession } from './auth.js';
import {
  debitGuestReservation,
  guestCreditView,
  lockGuestAllocation,
  releaseGuestReservation,
  reserveGuestAllocation
} from './guest-quota.js';
import { publishQuizVersion } from './quizzes.js';
import { revisionFromDatabase } from './db.js';
import { parseImages, assertProviderConfigured } from './ai.js';

export const GENERATION_ID_PATTERN = /^[A-Za-z0-9._:-]{1,128}$/;
const HASH_VERSION = 1;
const MAX_DISPLAY_DOCUMENT_BYTES = 48 * 1024;
const ACTIVE_STATUSES = ['accepted', 'running'];
const RECONCIABLE_STATUSES = ['accepted', 'running', 'outcome_unknown'];
const DEFAULT_LEASE_MS = 30000;
const DEFAULT_HEARTBEAT_MS = 5000;

export function prepareGenerationRequest(body, providerConfig = {}) {
  const prompt = body?.prompt;
  assert(typeof prompt === 'string' && prompt.trim().length > 0 && prompt.length <= 12000,
    400, 'AI_PROMPT_INVALID', 'quiz prompt is invalid');
  const images = parseImages(body?.images);
  assertProviderConfigured(providerConfig);
  return { prompt, images };
}

export function generationDecisionContent(body, images) {
  assert(typeof body?.generationId === 'string' && GENERATION_ID_PATTERN.test(body.generationId),
    400, 'AI_GENERATION_ID_INVALID', 'generation id is invalid');
  return {
    generationId: body.generationId,
    prompt: String(body.prompt),
    images: images.map(image => ({
      mediaType: image.mediaType,
      bytes: image.bytes,
      sha256: image.sha256
    })),
    level: typeof body.level === 'string' ? body.level : null,
    chapterId: typeof body.chapterId === 'string' ? body.chapterId : null
  };
}

export function generationReadDecisionContent(generationId) {
  const id = String(generationId);
  assert(GENERATION_ID_PATTERN.test(id), 400, 'AI_GENERATION_ID_INVALID', 'generation id is invalid');
  return { method: 'GET', generationId: id };
}

export function hashGenerationRequest({ prompt, images, level }) {
  // Empreinte versionnée : prompt utile + niveau autoritaire serveur + octets d'image
  // (SHA-256 par image, dans l'ordre de la requête). Les octets eux-mêmes ne sont pas stockés.
  const payload = {
    hashVersion: HASH_VERSION,
    prompt: String(prompt),
    level: typeof level === 'string' ? level : null,
    images: images.map(image => ({ mediaType: image.mediaType, bytes: image.bytes, sha256: image.sha256 }))
  };
  return createHash('sha256').update(canonicalize(payload), 'utf8').digest('hex');
}

function canonical(value) {
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(canonical);
  const output = {};
  for (const key of Object.keys(value).sort()) output[key] = canonical(value[key]);
  return output;
}

function publicView(row) {
  return {
    generationId: row.generation_id,
    status: row.status,
    retryable: row.retryable === true,
    retryAfterSeconds: row.retry_after_seconds === null ? null : Number(row.retry_after_seconds),
    quizId: row.quiz_id ?? null,
    quizVersion: row.quiz_version ?? null,
    documentRevision: row.document_revision === null ? null : revisionFromDatabase(row.document_revision),
    providerCode: row.provider_code ?? null,
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : new Date(row.created_at).toISOString(),
    finishedAt: row.finished_at ? (row.finished_at instanceof Date ? row.finished_at.toISOString() : new Date(row.finished_at).toISOString()) : null
  };
}

// Statut HTTP reconstruit pour la restitution d'un échec déjà enregistré (même generationId).
function statusForCode(code) {
  if (code === 'AI_PROVIDER_RATE_LIMITED' || code === 'AI_QUOTA_EXCEEDED') return 429;
  if (code === 'AI_PROVIDER_TIMEOUT') return 504;
  if (code === 'AI_PROVIDER_NOT_CONFIGURED') return 503;
  if (code === 'AI_SOURCE_UNUSABLE') return 422;
  if (code === 'AI_GENERATION_OUTCOME_UNKNOWN') return 409;
  return 502;
}

// Miroir de `preparer()` côté jeu historique : les choix sont mélangés sauf si le texte
// renvoie à une position (« réponse A », « ci-dessus »). La permutation conserve la
// correspondance choiceIds <-> correctChoiceId publiée dans quiz_versions : le quiz reste
// jouable et scorable à l'identique après récupération serveur.
const POSITION_REFERENCE = /(r[ée]ponse|proposition|choix) ([A-D]|[1-4])(?![\wÀ-ÿ'’])|(premi[èe]re|deuxi[èe]me|troisi[èe]me|derni[èe]re) (r[ée]ponse|proposition)|ci-dess(us|ous)/i;

export function shuffleDisplayQuestions(questions, random) {
  return questions.map((question, index) => {
    const questionId = 'q' + (index + 1);
    const choiceIds = question.choices.map((_choice, choiceIndex) => questionId + '-c' + (choiceIndex + 1));
    const fixed = POSITION_REFERENCE.test([question.why, question.tip, ...question.choices].join(' '));
    const order = [...question.choices.keys()];
    if (!fixed) {
      for (let left = order.length - 1; left > 0; left--) {
        const right = Math.floor(random() * (left + 1));
        [order[left], order[right]] = [order[right], order[left]];
      }
    }
    return {
      q: question.q,
      choices: order.map(i => question.choices[i]),
      choiceIds: order.map(i => choiceIds[i]),
      answer: order.indexOf(question.answer),
      why: question.why,
      tip: question.tip
    };
  });
}

export function createAiGenerationService({
  sql,
  generateQuiz,
  providerConfig = {},
  quotaLimit = null,
  quotaPeriod = 'all',
  maxConcurrent = 1,
  random = Math.random,
  ownerId = randomUUID(),
  leaseMs = DEFAULT_LEASE_MS,
  heartbeatMs = DEFAULT_HEARTBEAT_MS
}) {
  const limit = Number.isSafeInteger(quotaLimit) && quotaLimit > 0 ? quotaLimit : null;
  const concurrentMax = Number.isSafeInteger(maxConcurrent) && maxConcurrent > 0 ? maxConcurrent : 1;
  const periodKey = typeof quotaPeriod === 'string' && quotaPeriod ? quotaPeriod.slice(0, 64) : 'all';
  assert(Number.isSafeInteger(leaseMs) && leaseMs > 0, 500, 'AI_GENERATION_LEASE_INVALID', 'generation lease must be positive');
  assert(Number.isSafeInteger(heartbeatMs) && heartbeatMs > 0 && heartbeatMs < leaseMs, 500, 'AI_GENERATION_LEASE_INVALID', 'generation heartbeat must be shorter than its lease');
  assert(typeof ownerId === 'string' && ownerId.length > 0 && ownerId.length <= 128, 500, 'AI_GENERATION_LEASE_INVALID', 'generation owner id is invalid');

  async function lockProfile(tx, principal) {
    await lockAccount(tx, principal.accountId);
    await lockActiveSession(tx, principal);
    const aggregates = await tx`
      select profile_id from flamquiz.profile_aggregates
      where family_id = ${principal.familyId} and profile_id = ${principal.profileId}
      for update
    `;
    assert(aggregates[0], 404, 'PROFILE_NOT_FOUND', 'profile aggregate not found');
    const profiles = await tx`
      select level from flamquiz.profiles
      where family_id = ${principal.familyId} and profile_id = ${principal.profileId}
    `;
    assert(profiles[0], 404, 'PROFILE_NOT_FOUND', 'profile not found');
    return typeof profiles[0].level === 'string' && profiles[0].level ? profiles[0].level : '6e';
  }

  async function lockCleanupProfile(tx, principal) {
    await lockAccount(tx, principal.accountId);
    const aggregates = await tx`
      select profile_id from flamquiz.profile_aggregates
      where family_id = ${principal.familyId} and profile_id = ${principal.profileId}
      for update
    `;
    assert(aggregates[0], 404, 'PROFILE_NOT_FOUND', 'profile aggregate not found');
  }

  async function lockUsage(tx, principal) {
    await tx`
      insert into flamquiz.profile_ai_usage(family_id, profile_id, period_key)
      values (${principal.familyId}, ${principal.profileId}, ${periodKey})
      on conflict do nothing
    `;
    const rows = await tx`
      select debited_units, reserved_units from flamquiz.profile_ai_usage
      where family_id = ${principal.familyId} and profile_id = ${principal.profileId} and period_key = ${periodKey}
      for update
    `;
    return rows[0];
  }

  async function releaseReservation(tx, principal, generation) {
    if (generation.quota_released === true || generation.quota_debited === true) return false;
    const allocation = await lockGuestAllocation(tx, principal);
    await lockUsage(tx, principal);
    const marked = await tx`
      update flamquiz.ai_generations set quota_released = true
      where family_id = ${principal.familyId} and profile_id = ${principal.profileId}
        and generation_id = ${generation.generation_id}
        and quota_released = false and quota_debited = false
      returning generation_id
    `;
    if (!marked[0]) return false;
    if (allocation) await releaseGuestReservation(tx, allocation);
    await tx`
      update flamquiz.profile_ai_usage set reserved_units = greatest(reserved_units - 1, 0), updated_at = now()
      where family_id = ${principal.familyId} and profile_id = ${principal.profileId} and period_key = ${periodKey}
    `;
    return true;
  }

  async function reserve(tx, principal, generationId) {
    const active = await tx`
      select count(*)::int as n from flamquiz.ai_generations
      where family_id = ${principal.familyId} and profile_id = ${principal.profileId}
        and status in ('accepted', 'running', 'outcome_unknown')
    `;
    assert(Number(active[0].n) < concurrentMax, 409, 'AI_GENERATION_IN_PROGRESS',
      'another generation is already running for this profile',
      { retryable: true, details: { generationId } });
    const allocation = await lockGuestAllocation(tx, principal);
    const usage = await lockUsage(tx, principal);
    if (allocation) {
      await reserveGuestAllocation(tx, allocation, generationId);
    } else if (limit !== null) {
      assert(Number(usage.debited_units) + Number(usage.reserved_units) < limit, 429, 'AI_QUOTA_EXCEEDED',
        'AI generation quota reached for this profile',
        { retryable: false, details: { generationId } });
    }
    await tx`
      update flamquiz.profile_ai_usage set reserved_units = reserved_units + 1, updated_at = now()
      where family_id = ${principal.familyId} and profile_id = ${principal.profileId} and period_key = ${periodKey}
    `;
  }

  // Étape 1 — enregistrement atomique de l'intention (ou restitution de l'existant).
  async function beginGeneration(principal, { generationId, prompt, images, levelHint }, { runTransaction = null } = {}) {
    const run = runTransaction || (business => sql.begin(business));
    return await run(async tx => {
      const level = await lockProfile(tx, principal);
      if (levelHint !== undefined && levelHint !== null) {
        assert(levelHint === level, 409, 'AI_LEVEL_CONFLICT', 'client level does not match the authoritative profile level', {
          retryable: false, details: { generationId: generationId || null }
        });
      }
      const requestHash = hashGenerationRequest({ prompt, images, level });
      const id = generationId === undefined || generationId === null ? 'gen-' + randomUUID() : String(generationId);
      assert(GENERATION_ID_PATTERN.test(id), 400, 'AI_GENERATION_ID_INVALID', 'generation id is invalid');
      const existing = await tx`
        select * from flamquiz.ai_generations
        where family_id = ${principal.familyId} and profile_id = ${principal.profileId} and generation_id = ${id}
        for update
      `;
      if (existing[0]) {
        const row = existing[0];
        assert(row.request_hash === requestHash, 409, 'AI_GENERATION_KEY_CONFLICT',
          'generation id was already used with different content',
          { retryable: false, details: { generationId: id } });
        if (row.status === 'failed_retryable') {
          // Reprise EXPLICITE autorisée : la tentative précédente est définitivement inactive
          // (échec certain, rien publié). Nouvelle réservation atomique puis running.
          await reserve(tx, principal, id);
          const ownerToken = randomUUID();
          const updated = await tx`
            update flamquiz.ai_generations set status = 'running', started_at = now(), finished_at = null,
              provider_code = null, retryable = false, retry_after_seconds = null,
              owner_id = ${ownerId}, owner_token = ${ownerToken},
              lease_expires_at = clock_timestamp() + ${leaseMs} * interval '1 millisecond', quota_released = false
            where family_id = ${principal.familyId} and profile_id = ${principal.profileId}
              and generation_id = ${id} and status = 'failed_retryable' and quota_debited = false
            returning *
          `;
          assert(updated[0], 409, 'AI_GENERATION_STATE_CONFLICT', 'generation is not resumable', {
            retryable: false, details: { generationId: id }
          });
          return { created: true, resumed: true, generation: updated[0], requestHash, level, generationId: id, ownerToken };
        }
        return { created: false, resumed: false, generation: row, requestHash, level, generationId: id, ownerToken: null };
      }
      await reserve(tx, principal, id);
      const quizId = 'ai-' + randomUUID();
      const ownerToken = randomUUID();
      const inserted = await tx`
        insert into flamquiz.ai_generations(
          family_id, profile_id, generation_id, request_hash, hash_version, status, quiz_id, image_count,
          owner_id, owner_token, lease_expires_at, quota_released
        ) values (
          ${principal.familyId}, ${principal.profileId}, ${id}, ${requestHash}, ${HASH_VERSION},
          'accepted', ${quizId}, ${images.length}, ${ownerId}, ${ownerToken},
          clock_timestamp() + ${leaseMs} * interval '1 millisecond', false
        )
        returning *
      `;
      return { created: true, resumed: false, generation: inserted[0], requestHash, level, generationId: id, ownerToken };
    });
  }

  async function markRunning(principal, generationId, requestHash, ownerToken, { runTransaction = null } = {}) {
    const run = runTransaction || (business => sql.begin(business));
    return await run(async tx => {
      const row = await lockGeneration(tx, principal, generationId);
      assert(row && row.request_hash === requestHash && row.status === 'accepted',
        409, 'AI_GENERATION_STATE_CONFLICT', 'generation is no longer in a startable state', {
          retryable: false, details: { generationId }
        });
      assertOwnedLease(row, ownerToken, generationId);
      const updated = await tx`
        update flamquiz.ai_generations set status = 'running', started_at = now(),
          lease_expires_at = clock_timestamp() + ${leaseMs} * interval '1 millisecond'
        where family_id = ${principal.familyId} and profile_id = ${principal.profileId}
          and generation_id = ${generationId} and request_hash = ${requestHash} and status = 'accepted'
          and owner_id = ${ownerId} and owner_token = ${ownerToken} and lease_expires_at > clock_timestamp()
        returning *
      `;
      assert(updated[0], 409, 'AI_GENERATION_STATE_CONFLICT', 'generation is no longer in a startable state', {
        retryable: false, details: { generationId }
      });
      return updated[0];
    });
  }

  function startHeartbeat(principal, generationId, ownerToken) {
    let stopped = false;
    let inFlight = Promise.resolve();
    const timer = setInterval(() => {
      if (stopped) return;
      inFlight = inFlight.then(() => sql.begin(async tx => {
        const row = await lockGeneration(tx, principal, generationId);
        if (!row || !ACTIVE_STATUSES.includes(row.status) || row.owner_id !== ownerId ||
          row.owner_token !== ownerToken || row.lease_active !== true) return;
        await tx`
          update flamquiz.ai_generations
          set lease_expires_at = clock_timestamp() + ${leaseMs} * interval '1 millisecond'
          where family_id = ${principal.familyId} and profile_id = ${principal.profileId}
            and generation_id = ${generationId} and status in ('accepted', 'running')
            and owner_id = ${ownerId} and owner_token = ${ownerToken} and lease_expires_at > clock_timestamp()
        `;
      })).catch(() => {});
    }, heartbeatMs);
    timer.unref();
    return async () => {
      stopped = true;
      clearInterval(timer);
      await inFlight;
    };
  }

  async function lockGeneration(tx, principal, generationId) {
    const rows = await tx`
      select * from flamquiz.ai_generations
      where family_id = ${principal.familyId} and profile_id = ${principal.profileId} and generation_id = ${generationId}
      for update
    `;
    if (!rows[0]) return null;
    const activity = await tx`
      select (lease_expires_at is not null and lease_expires_at > clock_timestamp()) as lease_active
      from flamquiz.ai_generations
      where family_id = ${principal.familyId} and profile_id = ${principal.profileId} and generation_id = ${generationId}
    `;
    return { ...rows[0], lease_active: activity[0].lease_active };
  }

  function assertOwnedLease(row, ownerToken, generationId) {
    assert(row && row.owner_id === ownerId && row.owner_token === ownerToken && row.lease_active === true,
      409, 'AI_GENERATION_STATE_CONFLICT', 'generation lease is no longer owned by this process', {
        retryable: false, details: { generationId }
      });
  }

  // Étape 3 — finalisation atomique : publication immuable + document affichable + registre
  // completed + débit du quota, dans UNE transaction. Publication et completed ne peuvent
  // donc jamais exister l'un sans l'autre (plus de fenêtre de crash intermédiaire).
  async function completeGeneration(principal, { generationId, requestHash, generated, chapterId, level, ownerToken }, { runTransaction = null } = {}) {
    const run = runTransaction || (business => sql.begin(business));
    return await run(async tx => {
      const currentLevel = await lockProfile(tx, principal);
      assert(currentLevel === level, 409, 'AI_LEVEL_CONFLICT', 'profile level changed during generation', {
        retryable: false, details: { generationId }
      });
      const row = await lockGeneration(tx, principal, generationId);
      assert(row && row.request_hash === requestHash, 409, 'AI_GENERATION_STATE_CONFLICT', 'generation not found for completion', {
        retryable: false, details: { generationId }
      });
      if (row.status === 'completed') {
        return { duplicate: true, generation: row };
      }
      assert(ACTIVE_STATUSES.includes(row.status), 409, 'AI_GENERATION_STATE_CONFLICT',
        'generation is not in a completable state', { retryable: false, details: { generationId } });
      assertOwnedLease(row, ownerToken, generationId);
      assert(row.quota_released !== true && row.quota_debited !== true, 409, 'AI_GENERATION_STATE_CONFLICT',
        'generation reservation is already settled', { retryable: false, details: { generationId } });
      const allocation = await lockGuestAllocation(tx, principal);
      await lockUsage(tx, principal);
      const quizId = row.quiz_id;
      const questions = generated.questions.map((question, index) => {
        const questionId = 'q' + (index + 1);
        return {
          id: questionId,
          choices: question.choices.map((_choice, choiceIndex) => ({ id: questionId + '-c' + (choiceIndex + 1) })),
          correctChoiceId: questionId + '-c' + (question.answer + 1)
        };
      });
      const published = await publishQuizVersion(tx, principal, {
        quizId, chapterId, title: generated.title, subject: generated.subject,
        quizType: 'photo', bonus: false, questions
      }, { tx });
      const displayQuestions = shuffleDisplayQuestions(generated.questions, random);
      // M168 — `chapitre` reprend la valeur de chapterId : le pont et le jeu dérivent les
      // métadonnées de republication depuis `chapitre` (pas depuis `chapterId`). Sans ce champ,
      // la mise à jour du document après une completion (best) dériverait un chapterId différent
      // et créerait une version parasite. Avec lui, la republication est un duplicate idempotent.
      const documentPayload = canonical({
        id: quizId,
        quizId,
        quizVersion: published.quizVersion,
        title: generated.title,
        subject: generated.subject,
        level,
        chapterId,
        chapitre: chapterId,
        quizType: 'photo',
        questions: displayQuestions,
        best: null,
        createdAt: new Date().toISOString()
      });
      const documentJson = JSON.stringify(documentPayload);
      assert(!/data:image\//i.test(documentJson), 502, 'AI_QUIZ_INVALID', 'generated quiz contains forbidden image data');
      assert(Buffer.byteLength(documentJson, 'utf8') <= MAX_DISPLAY_DOCUMENT_BYTES, 502, 'AI_QUIZ_INVALID', 'generated quiz exceeds the display document size limit');
      const documentHash = createHash('sha256').update(documentJson).digest('hex');
      await tx`
        insert into flamquiz.profile_documents(family_id, profile_id, document_id, revision, payload, payload_hash)
        values (${principal.familyId}, ${principal.profileId}, ${quizId}, 1, ${documentPayload}, ${documentHash})
      `;
      if (allocation) await debitGuestReservation(tx, allocation);
      await tx`
        update flamquiz.profile_ai_usage
        set reserved_units = greatest(reserved_units - 1, 0), debited_units = debited_units + 1, updated_at = now()
        where family_id = ${principal.familyId} and profile_id = ${principal.profileId} and period_key = ${periodKey}
      `;
      const updated = await tx`
        update flamquiz.ai_generations set
          status = 'completed', quiz_version = ${published.quizVersion},
          document_id = ${quizId}, document_revision = 1, quota_debited = true, quota_released = false,
          input_tokens = ${generated.usage?.inputTokens ?? null},
          output_tokens = ${generated.usage?.outputTokens ?? null},
          retryable = false, retry_after_seconds = null, finished_at = now(),
          owner_id = null, owner_token = null, lease_expires_at = null
        where family_id = ${principal.familyId} and profile_id = ${principal.profileId} and generation_id = ${generationId}
          and owner_id = ${ownerId} and owner_token = ${ownerToken} and status in ('accepted', 'running')
          and lease_expires_at > clock_timestamp()
        returning *
      `;
      assert(updated[0], 409, 'AI_GENERATION_STATE_CONFLICT', 'generation ownership changed during completion', {
        retryable: false, details: { generationId }
      });
      return {
        duplicate: false,
        generation: updated[0],
        quiz: {
          id: quizId, quizId, quizVersion: published.quizVersion,
          title: generated.title, subject: generated.subject, level, chapterId,
          chapitre: chapterId,
          questions: displayQuestions
        },
        documentRevision: 1
      };
    });
  }

  // Maintenance technique possédée : aucun quiz publié, aucun débit, libération idempotente.
  async function markUnusableSource(principal, { generationId, requestHash, ownerToken }) {
    return await sql.begin(async tx => {
      await lockCleanupProfile(tx, principal);
      const row = await lockGeneration(tx, principal, generationId);
      assert(row && row.request_hash === requestHash && ACTIVE_STATUSES.includes(row.status), 409, 'AI_GENERATION_STATE_CONFLICT',
        'generation is not in a usable state', { retryable: false, details: { generationId } });
      assertOwnedLease(row, ownerToken, generationId);
      await releaseReservation(tx, principal, row);
      const updated = await tx`
        update flamquiz.ai_generations set status = 'unusable_source', provider_code = 'AI_SOURCE_UNUSABLE',
          retryable = false, finished_at = now(), owner_id = null, owner_token = null, lease_expires_at = null
        where family_id = ${principal.familyId} and profile_id = ${principal.profileId} and generation_id = ${generationId}
          and owner_id = ${ownerId} and owner_token = ${ownerToken} and status in ('accepted', 'running')
          and lease_expires_at > clock_timestamp()
        returning *
      `;
      assert(updated[0], 409, 'AI_GENERATION_STATE_CONFLICT', 'generation ownership changed during cleanup', {
        retryable: false, details: { generationId }
      });
      return updated[0];
    });
  }

  // Classification certaine/incertaine (M168) :
  // - annulation client pendant l'appel fournisseur : résultat incertain -> outcome_unknown,
  //   réservation conservée tant que la réconciliation n'a pas conclu ;
  // - timeout / 429 / 5xx / réseau : échec certain de publication (rien n'a été publié,
  //   la publication est atomique avec completed) -> failed_retryable, slot libéré ;
  // - réponse invalide ou quiz invalide : échec définitif pour cette intention -> failed_final.
  async function failGeneration(principal, { generationId, requestHash, error, ownerToken }) {
    const code = error instanceof HttpError ? error.code : 'AI_PROVIDER_UNAVAILABLE';
    const uncertain = code === 'AI_REQUEST_ABORTED';
    const retryable = !uncertain && (error instanceof HttpError ? error.retryable === true : true);
    const status = uncertain ? 'outcome_unknown' : retryable ? 'failed_retryable' : 'failed_final';
    const retryAfter = error instanceof HttpError && Number.isSafeInteger(error.details?.retryAfterSeconds)
      ? error.details.retryAfterSeconds : null;
    return await sql.begin(async tx => {
      await lockCleanupProfile(tx, principal);
      const row = await lockGeneration(tx, principal, generationId);
      if (!row || row.request_hash !== requestHash) return null;
      if (!ACTIVE_STATUSES.includes(row.status)) return row;
      if (row.owner_id !== ownerId || row.owner_token !== ownerToken) return null;
      if (row.lease_active !== true) return null;
      if (!uncertain) await releaseReservation(tx, principal, row);
      const updated = await tx`
        update flamquiz.ai_generations set status = ${status}, provider_code = ${code},
          retryable = ${retryable}, retry_after_seconds = ${retryAfter}, finished_at = now(),
          owner_id = ${uncertain ? ownerId : null},
          owner_token = ${uncertain ? row.owner_token : null},
          lease_expires_at = ${uncertain ? row.lease_expires_at : null}
        where family_id = ${principal.familyId} and profile_id = ${principal.profileId} and generation_id = ${generationId}
          and owner_id = ${ownerId} and owner_token = ${ownerToken} and status in ('accepted', 'running')
          and lease_expires_at > clock_timestamp()
        returning *
      `;
      assert(updated[0], 409, 'AI_GENERATION_STATE_CONFLICT', 'generation ownership changed during cleanup', {
        retryable: false, details: { generationId }
      });
      return updated[0];
    });
  }

  // Lecture scopée famille/profil : jamais de résultat récupérable par un autre profil.
  async function getGeneration(principal, generationId, { tx: outerTx = null } = {}) {
    assert(GENERATION_ID_PATTERN.test(String(generationId)), 400, 'AI_GENERATION_ID_INVALID', 'generation id is invalid');
    const db = outerTx || sql;
    const rows = await db`
      select * from flamquiz.ai_generations
      where family_id = ${principal.familyId} and profile_id = ${principal.profileId} and generation_id = ${String(generationId)}
    `;
    assert(rows[0], 404, 'AI_GENERATION_NOT_FOUND', 'generation not found');
    const row = rows[0];
    const view = publicView(row);
    if (row.status !== 'completed') return { generation: view, quiz: null };
    const documents = await db`
      select payload from flamquiz.profile_documents
      where family_id = ${principal.familyId} and profile_id = ${principal.profileId} and document_id = ${row.document_id}
    `;
    assert(documents[0], 409, 'AI_GENERATION_RESULT_UNAVAILABLE', 'published quiz document is unavailable', {
      retryable: false, details: { generationId: row.generation_id }
    });
    return { generation: view, quiz: documents[0].payload };
  }

  async function getQuota(principal, { tx: outerTx = null } = {}) {
    const read = async tx => {
      await lockAccount(tx, principal.accountId);
      await lockActiveSession(tx, principal);
      const allocation = await lockGuestAllocation(tx, principal);
      const active = await tx`
        select count(*)::int as n from flamquiz.ai_generations
        where family_id = ${principal.familyId} and profile_id = ${principal.profileId}
          and status in ('accepted', 'running', 'outcome_unknown')
      `;
      const generationInProgress = Number(active[0].n) > 0;
      if (allocation) return guestCreditView(allocation, generationInProgress);
      const rows = await tx`
        select debited_units, reserved_units from flamquiz.profile_ai_usage
        where family_id = ${principal.familyId} and profile_id = ${principal.profileId} and period_key = ${periodKey}
        for update
      `;
      const debitedUnits = Number(rows[0]?.debited_units || 0);
      const reservedUnits = Number(rows[0]?.reserved_units || 0);
      return {
        kind: 'profile_period',
        periodKey,
        grantedUnits: limit,
        debitedUnits,
        reservedUnits,
        availableUnits: limit === null ? null : Math.max(limit - debitedUnits - reservedUnits, 0),
        generationInProgress,
        transfer: null
      };
    };
    return outerTx ? await read(outerTx) : await sql.begin(read);
  }

  // Seule l'expiration contrôlée du lease (ou une ligne legacy sans lease) permet la
  // réconciliation. Un heartbeat actif diffère le nettoyage, y compris pour outcome_unknown.
  // Aucun appel fournisseur n'est relancé ici : toute reprise reste explicite et idempotente.
  async function reconcileOrphanedGenerations() {
    return await sql.begin(async tx => {
      const candidates = await tx`
        select family_id, profile_id, generation_id from flamquiz.ai_generations
        where status in ('accepted', 'running', 'outcome_unknown')
        order by family_id, profile_id, generation_id
      `;
      let reconciled = 0;
      let deferred = 0;
      for (const candidate of candidates) {
        const owners = await tx`select owner_account_id from flamquiz.families where family_id = ${candidate.family_id}`;
        if (!owners[0]) continue;
        const principal = {
          accountId: owners[0].owner_account_id,
          familyId: candidate.family_id,
          profileId: candidate.profile_id
        };
        await lockAccount(tx, principal.accountId);
        const row = await lockGeneration(tx, principal, candidate.generation_id);
        if (!row || !RECONCIABLE_STATUSES.includes(row.status)) continue;
        if (row.lease_active === true) {
          deferred += 1;
          continue;
        }
        assert(row.quota_debited !== true, 409, 'AI_GENERATION_STATE_CONFLICT',
          'a debited generation cannot be reconciled as orphaned', {
            retryable: false, details: { generationId: candidate.generation_id }
          });
        await releaseReservation(tx, principal, row);
        const updated = await tx`
          update flamquiz.ai_generations set status = 'failed_retryable', retryable = true,
            provider_code = coalesce(provider_code, 'AI_RECONCILED_RESTART'), finished_at = now(),
            owner_id = null, owner_token = null, lease_expires_at = null
          where family_id = ${candidate.family_id} and profile_id = ${candidate.profile_id}
            and generation_id = ${candidate.generation_id} and status in ('accepted', 'running', 'outcome_unknown')
            and (lease_expires_at is null or lease_expires_at <= clock_timestamp())
          returning generation_id
        `;
        if (updated[0]) reconciled += 1;
      }
      return { reconciled, deferred };
    });
  }

  // Orchestration complète d'une génération (POST /profiles/:id/ai/quiz).
  async function generate(principal, body, { signal, preparation = null, levelHint, runTransaction = null } = {}) {
    const { prompt, images } = preparation || prepareGenerationRequest(body, providerConfig);
    const run = runTransaction || (business => sql.begin(business));
    const begun = await beginGeneration(principal, {
      generationId: body.generationId, prompt, images, levelHint
    }, { runTransaction: run });
    const generationId = begun.generationId;
    const row = begun.generation;
    const completedResult = () => run(async tx => {
      const result = await getGeneration(principal, generationId, { tx });
      const quota = await getQuota(principal, { tx });
      return { status: 200, body: { ok: true, quiz: result.quiz, generation: result.generation, duplicate: true, quota } };
    });
    if (!begun.created) {
      // Même clé + même empreinte : restitution sans nouvel appel fournisseur.
      if (row.status === 'completed') return await completedResult();
      if (row.status === 'unusable_source') {
        return {
          status: 422,
          body: { ok: false, code: 'AI_SOURCE_UNUSABLE', message: 'lesson source is not usable', retryable: false, generation: publicView(row) }
        };
      }
      if (row.status === 'failed_final' || row.status === 'failed_retryable') {
        const code = row.provider_code || 'AI_PROVIDER_UNAVAILABLE';
        return {
          status: statusForCode(code),
          body: {
            ok: false, code, message: 'previous generation attempt failed', retryable: row.retryable === true,
            ...(row.retry_after_seconds === null ? {} : { details: { retryAfterSeconds: Number(row.retry_after_seconds) } }),
            generation: publicView(row)
          }
        };
      }
      if (row.status === 'outcome_unknown') {
        return {
          status: 409,
          body: {
            ok: false, code: 'AI_GENERATION_OUTCOME_UNKNOWN',
            message: 'previous generation outcome is unknown until reconciliation', retryable: false,
            generation: publicView(row)
          }
        };
      }
      return {
        status: 409,
        body: {
          ok: false, code: 'AI_GENERATION_IN_PROGRESS', message: 'generation is already running',
          retryable: true, generation: publicView(row)
        }
      };
    }
    let stopHeartbeat = null;
    try {
      stopHeartbeat = startHeartbeat(principal, generationId, begun.ownerToken);
      if (!begun.resumed) await markRunning(principal, generationId, begun.requestHash, begun.ownerToken, { runTransaction: run });
      const generated = await generateQuiz({ prompt, parsedImages: images, signal });
      if (!Array.isArray(generated.questions) || generated.questions.length === 0) {
        const unusable = await markUnusableSource(principal, {
          generationId, requestHash: begun.requestHash, ownerToken: begun.ownerToken
        });
        return {
          status: 422,
          body: { ok: false, code: 'AI_SOURCE_UNUSABLE', message: 'lesson source is not usable', retryable: false, generation: publicView(unusable) }
        };
      }
      const chapterId = String(body.chapterId || generated.title || 'sans-chapitre')
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
        .replace(/[^a-z0-9._:-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 128) || 'sans-chapitre';
      const completed = await completeGeneration(principal, {
        generationId, requestHash: begun.requestHash, generated, chapterId, level: begun.level,
        ownerToken: begun.ownerToken
      }, { runTransaction: run });
      if (completed.duplicate) return await completedResult();
      return {
        status: 200,
        body: {
          ok: true, quiz: completed.quiz, generation: publicView(completed.generation),
          documentRevision: completed.documentRevision, quota: await run(tx => getQuota(principal, { tx }))
        }
      };
    } catch (error) {
      // L'annulation client ne doit pas empêcher une finalisation déjà engagée : seule
      // l'étape fournisseur reçoit le signal. Toute erreur ici est classée et persistée.
      const failed = await failGeneration(principal, {
        generationId, requestHash: begun.requestHash, error, ownerToken: begun.ownerToken
      });
      if (error instanceof HttpError) {
        throw new HttpError(error.status, error.code, error.message, {
          retryable: error.retryable,
          details: { ...(error.details || {}), generationId, generationStatus: failed ? failed.status : 'unknown' }
        });
      }
      throw error;
    } finally {
      if (stopHeartbeat) await stopHeartbeat();
    }
  }

  return { generate, getGeneration, getQuota, reconcileOrphanedGenerations, beginGeneration };
}

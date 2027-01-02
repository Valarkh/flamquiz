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
  readGuestAllocation,
  releaseGuestReservation,
  reserveGuestAllocation
} from './guest-quota.js';
import { publishQuizVersion } from './quizzes.js';
import { getCatalogueOfficialQuizForCompletion } from './catalogue-authorizations.js';
import { revisionFromDatabase, withTransaction } from './db.js';
import { parseImages, assertProviderConfigured } from './ai.js';
import { isValidQuizForStart } from '../../runtime/src/session-protocol.js';
import {
  CONTENT_PRODUCTION_VERSION,
  classificationCounts,
  mediaDigestForQuestion
} from '../../runtime/src/content-classification.js';

export const GENERATION_ID_PATTERN = /^[A-Za-z0-9._:-]{1,128}$/;
const HASH_VERSION = 1;
const MAX_DISPLAY_DOCUMENT_BYTES = 48 * 1024;
const ACTIVE_STATUSES = ['accepted', 'running'];

export function hashGenerationRequest({ prompt, images, level, revisionOf = null, expectedQuestionCount = null }) {
  // Empreinte versionnée : prompt utile + niveau autoritaire serveur + octets d'image
  // (SHA-256 par image, dans l'ordre de la requête). Les octets eux-mêmes ne sont pas stockés.
  const payload = {
    hashVersion: HASH_VERSION,
    prompt: String(prompt),
    level: typeof level === 'string' ? level : null,
    images: images.map(image => ({ mediaType: image.mediaType, bytes: image.bytes, sha256: image.sha256 })),
    ...(revisionOf ? { revisionOf: { quizId: revisionOf.quizId, quizVersion: revisionOf.quizVersion } } : {}),
    ...(expectedQuestionCount === null ? {} : { expectedQuestionCount })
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

// `best` is mutable learning progress; all other generated document fields are anchored.
function generationContent(payload) {
  const { best: _best, ...content } = payload;
  return content;
}

function isoValue(value) {
  if (!value) return null;
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function durationMilliseconds(row) {
  if (!row.started_at || !row.finished_at) return null;
  const started = new Date(row.started_at).getTime();
  const finished = new Date(row.finished_at).getTime();
  return Number.isFinite(started) && Number.isFinite(finished) && finished >= started ? finished - started : null;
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
    createdAt: isoValue(row.created_at),
    startedAt: isoValue(row.started_at),
    finishedAt: isoValue(row.finished_at),
    durationMs: durationMilliseconds(row),
    attemptCount: row.attempt_count === null || row.attempt_count === undefined ? null : Number(row.attempt_count),
    providerCallAttempts: row.provider_call_count === null || row.provider_call_count === undefined ? null : Number(row.provider_call_count),
    inputTokens: row.input_tokens === null || row.input_tokens === undefined ? null : Number(row.input_tokens),
    outputTokens: row.output_tokens === null || row.output_tokens === undefined ? null : Number(row.output_tokens),
    generatedBytes: row.generated_bytes === null || row.generated_bytes === undefined ? null : Number(row.generated_bytes),
    questionCount: row.question_count === null || row.question_count === undefined ? null : Number(row.question_count),
    classificationCounts: row.metrics_version === 1 ? row.classification_counts : null,
    cost: null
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
    const fixed = POSITION_REFERENCE.test([question.why, question.tip, ...question.choices].join(' '))
      || question.feedbackByChoice !== undefined || question.transferCheck !== undefined;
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
      tip: question.tip,
      ...(question.contentClassification !== undefined ? { contentClassification: question.contentClassification } : {}),
      ...(question.questionId !== undefined ? { questionId: question.questionId } : {}),
      ...(question.questionVersion !== undefined ? { questionVersion: question.questionVersion } : {}),
      ...(question.mediaRequired !== undefined ? { mediaRequired: question.mediaRequired } : {}),
      ...(question.media !== undefined ? { media: question.media } : {}),
      ...(question.feedbackByChoice !== undefined ? { feedbackByChoice: question.feedbackByChoice } : {}),
      ...(question.transferCheck !== undefined ? { transferCheck: question.transferCheck } : {}),
      ...(question.sourceRefs !== undefined ? { sourceRefs: question.sourceRefs } : {}),
      ...(question.provenance !== undefined ? { provenance: question.provenance } : {}),
      ...(question.interaction !== undefined ? { interaction: question.interaction } : {})
    };
  });
}

async function readRevisionSource(sql, principal, revisionOf) {
  assert(revisionOf && typeof revisionOf === 'object' && !Array.isArray(revisionOf)
    && GENERATION_ID_PATTERN.test(String(revisionOf.quizId || ''))
    && GENERATION_ID_PATTERN.test(String(revisionOf.quizVersion || '')),
  400, 'AI_REVISION_SOURCE_INVALID', 'revision source identity is invalid');
  if (revisionOf.quizId.startsWith('catalogue-')) {
    let official;
    try {
      official = await getCatalogueOfficialQuizForCompletion(
        sql, principal, revisionOf.quizId, revisionOf.quizVersion
      );
    } catch (error) {
      if (error?.code === 'QUIZ_NOT_FOUND') {
        throw new HttpError(404, 'AI_REVISION_SOURCE_NOT_FOUND', 'authorized official revision source not found');
      }
      throw error;
    }
    const payload = official.payload;
    return {
      quizId: revisionOf.quizId,
      quizVersion: revisionOf.quizVersion,
      sourceScope: 'official',
      title: payload.title,
      chapterId: payload.chapterId || payload.chapitre || payload.title,
      lessonId: payload.lessonId || null,
      subject: payload.subject || 'Autres',
      questions: payload.questions
    };
  }
  const rows = await sql`
    select payload, payload_hash from flamquiz.profile_documents
    where family_id = ${principal.familyId} and profile_id = ${principal.profileId}
      and document_id = ${revisionOf.quizId} and payload->>'quizVersion' = ${revisionOf.quizVersion}
    order by revision desc limit 1
  `;
  const row = rows[0];
  assert(row, 404, 'AI_REVISION_SOURCE_NOT_FOUND', 'revision source version not found');
  const payload = row.payload;
  const json = JSON.stringify(canonical(payload));
  assert(createHash('sha256').update(json).digest('hex') === row.payload_hash
    && payload && typeof payload === 'object' && !Array.isArray(payload)
    && (payload.quizId || payload.id) === revisionOf.quizId
    && payload.quizVersion === revisionOf.quizVersion && isValidQuizForStart(payload),
  409, 'AI_REVISION_SOURCE_INVALID', 'revision source document is not intact');
  return {
    quizId: revisionOf.quizId,
    quizVersion: revisionOf.quizVersion,
    sourceScope: 'personal',
    title: payload.title,
    chapterId: payload.chapterId || payload.chapitre || payload.title,
    lessonId: payload.lessonId || null,
    subject: payload.subject || 'Autres',
    questions: payload.questions
  };
}

function normalizedRevisionQuestion(value) {
  return String(value || '').normalize('NFC').toLocaleLowerCase('fr-FR').replace(/\s+/g, ' ').trim();
}

export function assertIndependentRevisionQuestions(sourceQuestions, generatedQuestions) {
  const source = new Set((sourceQuestions || []).map(question => normalizedRevisionQuestion(question.q)));
  assert(Array.isArray(generatedQuestions) && generatedQuestions.every(question =>
    question && !source.has(normalizedRevisionQuestion(question.q))),
  502, 'AI_QUIZ_INVALID', 'revision questions must be independent from the source lesson');
}

function revisionPrompt(source, prompt) {
  const lesson = JSON.stringify({
    title: source.title,
    subject: source.subject,
    questions: source.questions.map(question => ({
      q: question.q,
      choices: question.choices,
      answer: question.answer,
      why: question.why
    }))
  });
  const combined = `Réutilise cette leçon pour créer des questions SIMPLE indépendantes, sans recopier ses énoncés. Leçon source : ${lesson}\nConsigne additionnelle : ${prompt}`;
  assert(combined.length <= 12000, 400, 'AI_PROMPT_INVALID', 'revision prompt is too long');
  return combined;
}

export function createAiGenerationService({ sql, generateQuiz, providerConfig = {}, quotaLimit = null, quotaPeriod = 'all', maxConcurrent = 1, random = Math.random }) {
  const limit = Number.isSafeInteger(quotaLimit) && quotaLimit > 0 ? quotaLimit : null;
  const concurrentMax = Number.isSafeInteger(maxConcurrent) && maxConcurrent > 0 ? maxConcurrent : 1;
  const periodKey = typeof quotaPeriod === 'string' && quotaPeriod ? quotaPeriod.slice(0, 64) : 'all';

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

  async function releaseReservation(tx, principal) {
    const allocation = await lockGuestAllocation(tx, principal);
    await lockUsage(tx, principal);
    if (allocation) await releaseGuestReservation(tx, allocation);
    await tx`
      update flamquiz.profile_ai_usage set reserved_units = greatest(reserved_units - 1, 0), updated_at = now()
      where family_id = ${principal.familyId} and profile_id = ${principal.profileId} and period_key = ${periodKey}
    `;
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
  async function beginGeneration(principal, { generationId, prompt, images, revisionOf = null, expectedQuestionCount = null }) {
    assert(expectedQuestionCount === null || expectedQuestionCount === 8, 400, 'AI_QUESTION_COUNT_INVALID', 'expectedQuestionCount must be 8 when provided');
    return await sql.begin(async tx => {
      const level = await lockProfile(tx, principal);
      const requestHash = hashGenerationRequest({ prompt, images, level, revisionOf, expectedQuestionCount });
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
          const revision = revisionOf ? await readRevisionSource(tx, principal, revisionOf) : null;
          await reserve(tx, principal, id);
          const updated = await tx`
            update flamquiz.ai_generations set status = 'running', started_at = now(), finished_at = null,
              provider_code = null, retryable = false, retry_after_seconds = null,
              metrics_version = case when metrics_version = 1 then 1 else null end,
              attempt_count = case when metrics_version = 1 then coalesce(attempt_count, 0) + 1 else null end,
              provider_call_count = case when metrics_version = 1 then coalesce(provider_call_count, 0) + 1 else null end
            where family_id = ${principal.familyId} and profile_id = ${principal.profileId} and generation_id = ${id}
            returning *
          `;
          return { created: true, resumed: true, generation: updated[0], requestHash, level, generationId: id, revision };
        }
        return { created: false, resumed: false, generation: row, requestHash, level, generationId: id };
      }
      const revision = revisionOf ? await readRevisionSource(tx, principal, revisionOf) : null;
      await reserve(tx, principal, id);
      const quizId = 'ai-' + randomUUID();
      const inserted = await tx`
        insert into flamquiz.ai_generations(
          family_id, profile_id, generation_id, request_hash, hash_version, status, quiz_id, image_count,
          metrics_version, attempt_count, provider_call_count
        ) values (
          ${principal.familyId}, ${principal.profileId}, ${id}, ${requestHash}, ${HASH_VERSION},
          'accepted', ${quizId}, ${images.length}, 1, 0, 0
        )
        returning *
      `;
      return { created: true, resumed: false, generation: inserted[0], requestHash, level, generationId: id, revision };
    });
  }

  async function markRunning(principal, generationId, requestHash) {
    const updated = await sql`
      update flamquiz.ai_generations set status = 'running', started_at = now(),
        metrics_version = case when metrics_version = 1 then 1 else null end,
        attempt_count = case when metrics_version = 1 then coalesce(attempt_count, 0) + 1 else null end,
        provider_call_count = case when metrics_version = 1 then coalesce(provider_call_count, 0) + 1 else null end
      where family_id = ${principal.familyId} and profile_id = ${principal.profileId}
        and generation_id = ${generationId} and request_hash = ${requestHash} and status = 'accepted'
      returning *
    `;
    assert(updated[0], 409, 'AI_GENERATION_STATE_CONFLICT', 'generation is no longer in a startable state', {
      retryable: false, details: { generationId }
    });
    return updated[0];
  }

  // Étape 3 — finalisation atomique : publication immuable + document affichable + registre
  // completed + débit du quota, dans UNE transaction. Publication et completed ne peuvent
  // donc jamais exister l'un sans l'autre (plus de fenêtre de crash intermédiaire).
  async function completeGeneration(principal, { generationId, requestHash, generated, chapterId, level, quizType = 'photo', lessonId = null, revisionOf = null }) {
    return await sql.begin(async tx => {
      await lockProfile(tx, principal);
      const rows = await tx`
        select * from flamquiz.ai_generations
        where family_id = ${principal.familyId} and profile_id = ${principal.profileId} and generation_id = ${generationId}
        for update
      `;
      const row = rows[0];
      assert(row && row.request_hash === requestHash, 409, 'AI_GENERATION_STATE_CONFLICT', 'generation not found for completion', {
        retryable: false, details: { generationId }
      });
      if (row.status === 'completed') {
        return { duplicate: true, generation: row };
      }
      assert(ACTIVE_STATUSES.includes(row.status), 409, 'AI_GENERATION_STATE_CONFLICT',
        'generation is not in a completable state', { retryable: false, details: { generationId } });
      const allocation = await lockGuestAllocation(tx, principal);
      await lockUsage(tx, principal);
      const quizId = row.quiz_id;
      const questions = generated.questions.map((question, index) => {
        const questionId = 'q' + (index + 1);
        const mediaDigest = mediaDigestForQuestion(question);
        return {
          id: questionId,
          choices: question.choices.map((_choice, choiceIndex) => ({ id: questionId + '-c' + (choiceIndex + 1) })),
          correctChoiceId: questionId + '-c' + (question.answer + 1),
          ...(question.contentClassification !== undefined ? { contentClassification: question.contentClassification } : {}),
          ...(question.interaction !== undefined ? { interaction: question.interaction } : {}),
          ...(mediaDigest !== undefined ? { mediaDigest } : {})
        };
      });
      const published = await publishQuizVersion(tx, principal, {
        quizId, chapterId, title: generated.title, subject: generated.subject,
        quizType, lessonId, bonus: false, questions
      }, { tx });
      const displayQuestions = shuffleDisplayQuestions(generated.questions, random);
      const pedagogical = displayQuestions.some(question => [
        'questionId', 'questionVersion', 'mediaRequired', 'media', 'feedbackByChoice',
        'transferCheck', 'sourceRefs', 'provenance'
      ].some(field => question[field] !== undefined));
      // M168 — `chapitre` reprend la valeur de chapterId : le pont et le jeu dérivent les
      // métadonnées de republication depuis `chapitre` (pas depuis `chapterId`). Sans ce champ,
      // la mise à jour du document après une completion (best) dériverait un chapterId différent
      // et créerait une version parasite. Avec lui, la republication est un duplicate idempotent.
      const documentPayload = canonical({
        id: quizId,
        quizId,
        quizVersion: published.quizVersion,
        generationId,
        title: generated.title,
        subject: generated.subject,
        level,
        chapterId,
        chapitre: chapterId,
        ...(lessonId ? { lessonId } : {}),
        quizType,
        ...(quizType === 'revision' ? { rev: true } : {}),
        ...(revisionOf ? { revisionOf } : {}),
        contentProductionVersion: CONTENT_PRODUCTION_VERSION,
        ...(pedagogical ? { pedagogicalContractVersion: 1 } : {}),
        questions: displayQuestions,
        best: null,
        createdAt: new Date().toISOString()
      });
      const documentJson = JSON.stringify(documentPayload);
      assert(isValidQuizForStart(documentPayload), 502, 'AI_QUIZ_INVALID', 'generated quiz does not satisfy the production contract');
      assert(!/data:image\//i.test(documentJson), 502, 'AI_QUIZ_INVALID', 'generated quiz contains forbidden image data');
      const generatedBytes = Buffer.byteLength(documentJson, 'utf8');
      assert(generatedBytes <= MAX_DISPLAY_DOCUMENT_BYTES, 502, 'AI_QUIZ_INVALID', 'generated quiz exceeds the display document size limit');
      const documentHash = createHash('sha256').update(documentJson).digest('hex');
      const documentContentJson = JSON.stringify(generationContent(documentPayload));
      const documentContentHash = createHash('sha256').update(documentContentJson).digest('hex');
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
          document_id = ${quizId}, document_revision = 1, document_content_hash = ${documentContentHash},
          quota_debited = true,
          input_tokens = ${generated.usage?.inputTokens ?? null},
          output_tokens = ${generated.usage?.outputTokens ?? null},
          generated_bytes = ${generatedBytes}, question_count = ${displayQuestions.length},
          classification_counts = ${tx.json(classificationCounts(displayQuestions))},
          retryable = false, retry_after_seconds = null, finished_at = now()
        where family_id = ${principal.familyId} and profile_id = ${principal.profileId} and generation_id = ${generationId}
        returning *
      `;
      return {
        duplicate: false,
        generation: updated[0],
        // Même document complet pour la réponse initiale et la récupération : les champs
        // immuables (quizType, createdAt, generationId, etc.) ne sont jamais perdus au store.
        quiz: documentPayload,
        documentRevision: 1
      };
    });
  }

  // Source illisible : issue pédagogique définitive, aucun débit de quota, slot libéré.
  async function markUnusableSource(principal, { generationId, requestHash }) {
    return await sql.begin(async tx => {
      await lockProfile(tx, principal);
      const rows = await tx`
        select * from flamquiz.ai_generations
        where family_id = ${principal.familyId} and profile_id = ${principal.profileId} and generation_id = ${generationId}
        for update
      `;
      const row = rows[0];
      assert(row && row.request_hash === requestHash && ACTIVE_STATUSES.includes(row.status), 409, 'AI_GENERATION_STATE_CONFLICT',
        'generation is not in a usable state', { retryable: false, details: { generationId } });
      await releaseReservation(tx, principal);
      const updated = await tx`
        update flamquiz.ai_generations set status = 'unusable_source', provider_code = 'AI_SOURCE_UNUSABLE',
          retryable = false, finished_at = now()
        where family_id = ${principal.familyId} and profile_id = ${principal.profileId} and generation_id = ${generationId}
        returning *
      `;
      return updated[0];
    });
  }

  // Classification certaine/incertaine (M168) :
  // - annulation client pendant l'appel fournisseur : résultat incertain -> outcome_unknown,
  //   réservation conservée tant que la réconciliation n'a pas conclu ;
  // - timeout / 429 / 5xx / réseau : échec certain de publication (rien n'a été publié,
  //   la publication est atomique avec completed) -> failed_retryable, slot libéré ;
  // - réponse invalide ou quiz invalide : échec définitif pour cette intention -> failed_final.
  async function failGeneration(principal, { generationId, requestHash, error }) {
    const code = error instanceof HttpError ? error.code : 'AI_PROVIDER_UNAVAILABLE';
    const uncertain = code === 'AI_REQUEST_ABORTED';
    const retryable = !uncertain && (error instanceof HttpError ? error.retryable === true : true);
    const status = uncertain ? 'outcome_unknown' : retryable ? 'failed_retryable' : 'failed_final';
    const retryAfter = error instanceof HttpError && Number.isSafeInteger(error.details?.retryAfterSeconds)
      ? error.details.retryAfterSeconds : null;
    return await sql.begin(async tx => {
      await lockProfile(tx, principal);
      const rows = await tx`
        select * from flamquiz.ai_generations
        where family_id = ${principal.familyId} and profile_id = ${principal.profileId} and generation_id = ${generationId}
        for update
      `;
      const row = rows[0];
      if (!row || row.request_hash !== requestHash) return null;
      if (!ACTIVE_STATUSES.includes(row.status)) return row;
      if (!uncertain) await releaseReservation(tx, principal);
      const updated = await tx`
        update flamquiz.ai_generations set status = ${status}, provider_code = ${code},
          retryable = ${retryable}, retry_after_seconds = ${retryAfter}, finished_at = now()
        where family_id = ${principal.familyId} and profile_id = ${principal.profileId} and generation_id = ${generationId}
        returning *
      `;
      return updated[0];
    });
  }

  // Lecture scopée famille/profil : jamais de résultat récupérable par un autre profil.
  async function getGeneration(principal, generationId) {
    assert(GENERATION_ID_PATTERN.test(String(generationId)), 400, 'AI_GENERATION_ID_INVALID', 'generation id is invalid');
    const rows = await sql`
      select * from flamquiz.ai_generations
      where family_id = ${principal.familyId} and profile_id = ${principal.profileId} and generation_id = ${String(generationId)}
    `;
    assert(rows[0], 404, 'AI_GENERATION_NOT_FOUND', 'generation not found');
    const row = rows[0];
    const view = publicView(row);
    if (row.status !== 'completed') return { generation: view, quiz: null };
    const documents = await sql`
      select revision, payload, payload_hash from flamquiz.profile_documents
      where family_id = ${principal.familyId} and profile_id = ${principal.profileId} and document_id = ${row.document_id}
    `;
    const document = documents[0];
    const validRevision = document && row.document_revision !== null
      && revisionFromDatabase(document.revision) >= revisionFromDatabase(row.document_revision);
    const validPayload = document?.payload && typeof document.payload === 'object'
      && !Array.isArray(document.payload)
      && document.payload.id === row.quiz_id
      && document.payload.quizId === row.quiz_id
      && document.payload.quizVersion === row.quiz_version
      && document.payload.generationId === row.generation_id
      && (document.payload.best === undefined || document.payload.best === null
        || (typeof document.payload.best === 'number' && Number.isFinite(document.payload.best) && document.payload.best >= 0));
    const canonicalJson = validPayload ? JSON.stringify(canonical(document.payload)) : '';
    const validHash = validPayload && typeof document.payload_hash === 'string'
      && /^[a-f0-9]{64}$/.test(document.payload_hash)
      && createHash('sha256').update(canonicalJson).digest('hex') === document.payload_hash;
    const contentJson = validPayload ? JSON.stringify(canonical(generationContent(document.payload))) : '';
    const validContentHash = validPayload && typeof row.document_content_hash === 'string'
      && /^[a-f0-9]{64}$/.test(row.document_content_hash)
      && createHash('sha256').update(contentJson).digest('hex') === row.document_content_hash;
    assert(validRevision && validPayload && validHash && validContentHash, 409, 'AI_GENERATION_RESULT_UNAVAILABLE',
      'published quiz document no longer matches its completed generation', {
        retryable: false, details: { generationId: row.generation_id }
      });
    return { generation: view, quiz: document.payload };
  }

  export function aggregateTokenUsage(rows, completedCount) {
  const valid = value => value !== null && value !== undefined
    && Number.isSafeInteger(Number(value)) && Number(value) >= 0;
  const inputRows = rows.filter(row => valid(row.input_tokens));
  const outputRows = rows.filter(row => valid(row.output_tokens));
  const pairedRows = rows.filter(row => valid(row.input_tokens) && valid(row.output_tokens));
  const sum = (items, key) => items.reduce((total, row) => total + Number(row[key]), 0);
  const observedInputTokens = inputRows.length ? sum(inputRows, 'input_tokens') : null;
  const observedOutputTokens = outputRows.length ? sum(outputRows, 'output_tokens') : null;
  const observedTotalTokens = pairedRows.length
    ? pairedRows.reduce((total, row) => total + Number(row.input_tokens) + Number(row.output_tokens), 0)
    : null;
  const coverageCount = pairedRows.length;
  const coverageRate = completedCount ? coverageCount / completedCount : 0;
  const complete = completedCount > 0 && coverageCount === completedCount;
  return {
    measuredGenerationCount: coverageCount,
    coverageRate,
    observedInputTokens,
    observedOutputTokens,
    observedTotalTokens,
    inputTokens: complete ? observedInputTokens : null,
    outputTokens: complete ? observedOutputTokens : null,
    totalTokens: complete ? observedTotalTokens : null,
    averageTotalTokensPerGeneration: coverageCount ? observedTotalTokens / coverageCount : null
  };
}

async function getMetrics(principal) {
    const rows = await sql`
      select status, provider_code, attempt_count, provider_call_count, generated_bytes,
        question_count, classification_counts, input_tokens, output_tokens, started_at, finished_at
      from flamquiz.ai_generations
      where family_id = ${principal.familyId} and profile_id = ${principal.profileId}
        and metrics_version = 1
      order by created_at, generation_id
    `;
    const completed = rows.filter(row => row.status === 'completed');
    const rejected = rows.filter(row => row.status === 'failed_final' || row.status === 'unusable_source');
    const durations = completed.map(durationMilliseconds).filter(value => value !== null);
    const questionCount = completed.reduce((sum, row) => sum + Number(row.question_count || 0), 0);
    const tokenUsage = aggregateTokenUsage(completed, completed.length);
    const durationTotal = durations.reduce((sum, value) => sum + value, 0);
    const counts = classificationCounts([]);
    for (const row of completed) {
      for (const level of Object.keys(counts)) {
        counts[level] += Number(row.classification_counts?.[level] || 0);
      }
    }
    const reasons = {};
    for (const row of rejected) {
      const code = row.provider_code || 'AI_GENERATION_REJECTED';
      reasons[code] = (reasons[code] || 0) + 1;
    }
    const regenerated = rows.filter(row => Number(row.attempt_count || 0) > 1).length;
    return {
      metricsVersion: 1,
      generationCount: rows.length,
      completedCount: completed.length,
      attemptCount: rows.reduce((sum, row) => sum + Number(row.attempt_count || 0), 0),
      providerCallAttempts: rows.reduce((sum, row) => sum + Number(row.provider_call_count || 0), 0),
      regeneratedGenerationCount: regenerated,
      regenerationRate: rows.length ? regenerated / rows.length : 0,
      averageDurationMsPerLesson: durations.length ? durationTotal / durations.length : null,
      averageDurationMsPerQuestion: questionCount && durations.length === completed.length ? durationTotal / questionCount : null,
      generatedBytes: completed.reduce((sum, row) => sum + Number(row.generated_bytes || 0), 0),
      questionCount,
      tokenUsage,
      classificationCounts: counts,
      classificationProportions: Object.fromEntries(Object.entries(counts).map(([level, count]) =>
        [level, questionCount ? count / questionCount : 0]
      )),
      rejectedCount: rejected.length,
      rejectionRate: rows.length ? rejected.length / rows.length : 0,
      rejectionReasons: reasons,
      cost: {
        status: 'not_measured',
        amount: null,
        currency: null,
        reason: 'provider pricing and billing data are not configured'
      },
      measurement: {
        scope: 'authenticated family and profile only',
        providerCalls: 'attempted calls; an interrupted call can remain outcome_unknown',
        perQuestion: 'derived average from single-pass duration and published question count, not individual timings',
        externalBenchmark: false
      }
    };
  }

  async function getQuota(principal) {
    return await withTransaction(sql, async tx => {
      const sessions = await tx`
        select sd.status as session_status, d.status as device_status
        from flamquiz.session_devices sd
        join flamquiz.devices d on d.device_id = sd.device_id
        where sd.session_id = ${principal.sessionId}
          and sd.account_id = ${principal.accountId}
          and sd.device_id = ${principal.deviceId}
      `;
      assert(sessions[0], 401, 'SESSION_INVALID', 'session device is not enrolled');
      assert(sessions[0].session_status === 'active' && sessions[0].device_status === 'active', 401, 'DEVICE_REVOKED', 'session or device is revoked');
      const allocation = await readGuestAllocation(tx, principal);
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
    }, { readOnly: true, repeatableRead: true });
  }

  // Réconciliation au démarrage : aucun worker ne survit à un redémarrage. Les opérations
  // accepted/running orphelines passent outcome_unknown (jamais de relance aveugle), puis
  // sont réconciliées en failed_retryable : la publication étant atomique avec completed,
  // l'absence de completed prouve qu'aucun quiz n'a été publié ; la reprise explicite sur la
  // même clé est donc sûre côté publication. Le coût fournisseur éventuel relèverait du
  // budget interne fournisseur, non implémenté tant que son plafond n'est pas arbitré.
  async function reconcileOrphanedGenerations() {
    return await sql.begin(async tx => {
      const orphaned = await tx`
        select family_id, profile_id, generation_id from flamquiz.ai_generations
        where status in ('accepted', 'running', 'outcome_unknown')
      `;
      let reconciled = 0;
      for (const candidate of orphaned) {
        const owners = await tx`select owner_account_id from flamquiz.families where family_id = ${candidate.family_id}`;
        if (!owners[0]) continue;
        await lockAccount(tx, owners[0].owner_account_id);
        const current = await tx`
          select status from flamquiz.ai_generations
          where family_id = ${candidate.family_id} and profile_id = ${candidate.profile_id} and generation_id = ${candidate.generation_id}
          for update
        `;
        if (!current[0] || !['accepted', 'running', 'outcome_unknown'].includes(current[0].status)) continue;
        const allocation = await lockGuestAllocation(tx, {
          accountId: owners[0].owner_account_id,
          familyId: candidate.family_id,
          profileId: candidate.profile_id
        });
        if (allocation) await releaseGuestReservation(tx, allocation);
        await tx`
          update flamquiz.profile_ai_usage set reserved_units = greatest(reserved_units - 1, 0), updated_at = now()
          where family_id = ${candidate.family_id} and profile_id = ${candidate.profile_id} and period_key = ${periodKey}
        `;
        await tx`
          update flamquiz.ai_generations set status = 'failed_retryable', retryable = true,
            provider_code = coalesce(provider_code, 'AI_RECONCILED_RESTART'), finished_at = now()
          where family_id = ${candidate.family_id} and profile_id = ${candidate.profile_id} and generation_id = ${candidate.generation_id}
        `;
        reconciled += 1;
      }
      return { reconciled };
    });
  }

  // Orchestration complète d'une génération (POST /profiles/:id/ai/quiz).
  async function generate(principal, body, { signal } = {}) {
    const prompt = body.prompt;
    assert(typeof prompt === 'string' && prompt.trim().length > 0 && prompt.length <= 12000,
      400, 'AI_PROMPT_INVALID', 'quiz prompt is invalid');
    // Validation complète AVANT toute écriture au registre : une requête invalide n'est pas
    // une génération et ne laisse aucune trace.
    const revisionOf = body.revisionOf === undefined || body.revisionOf === null ? null : body.revisionOf;
    const expectedQuestionCount = body.expectedQuestionCount === undefined ? null : body.expectedQuestionCount;
    assert(expectedQuestionCount === null || expectedQuestionCount === 8, 400, 'AI_QUESTION_COUNT_INVALID', 'expectedQuestionCount must be 8 when provided');
    if (revisionOf) assert(body.images === undefined, 400, 'AI_REVISION_SOURCE_INVALID', 'revision reuse does not accept new images');
    const images = revisionOf ? [] : parseImages(body.images);
    assertProviderConfigured(providerConfig);
    const begun = await beginGeneration(principal, {
      generationId: body.generationId, prompt, images, revisionOf, expectedQuestionCount
    });
    const generationId = begun.generationId;
    const row = begun.generation;
    const revision = begun.revision || null;
    const providerPrompt = revision ? revisionPrompt(revision, prompt) : prompt;
    if (!begun.created) {
      // Même clé + même empreinte : restitution sans nouvel appel fournisseur.
      if (row.status === 'completed') {
        const result = await getGeneration(principal, generationId);
        return { status: 200, body: { ok: true, quiz: result.quiz, generation: result.generation, documentRevision: result.generation.documentRevision, duplicate: true, quota: await getQuota(principal) } };
      }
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
    try {
      if (!begun.resumed) await markRunning(principal, generationId, begun.requestHash);
      const generated = await generateQuiz({ prompt: providerPrompt, parsedImages: images, expectedQuestionCount, signal });
      if (!Array.isArray(generated.questions) || generated.questions.length === 0) {
        const unusable = await markUnusableSource(principal, { generationId, requestHash: begun.requestHash });
        return {
          status: 422,
          body: { ok: false, code: 'AI_SOURCE_UNUSABLE', message: 'lesson source is not usable', retryable: false, generation: publicView(unusable) }
        };
      }
      if (revision) {
        assert(generated.questions.every(question => question.contentClassification?.level === 'SIMPLE'
          && question.media === undefined && question.interaction === undefined),
        502, 'AI_QUIZ_INVALID', 'revision generation must contain independent SIMPLE questions only');
        assertIndependentRevisionQuestions(revision.questions, generated.questions);
      }
      const chapterSource = revision ? revision.chapterId : String(body.chapterId || generated.title || 'sans-chapitre');
      const chapterId = String(chapterSource)
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
        .replace(/[^a-z0-9._:-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 128) || 'sans-chapitre';
      const completed = await completeGeneration(principal, {
        generationId, requestHash: begun.requestHash, generated, chapterId, level: begun.level,
        quizType: revision ? 'revision' : 'photo', lessonId: revision?.lessonId || null,
        revisionOf: revision ? {
          quizId: revision.quizId,
          quizVersion: revision.quizVersion,
          sourceScope: revision.sourceScope
        } : null
      });
      if (completed.duplicate) {
        const result = await getGeneration(principal, generationId);
        return { status: 200, body: { ok: true, quiz: result.quiz, generation: result.generation, documentRevision: result.generation.documentRevision, duplicate: true, quota: await getQuota(principal) } };
      }
      return {
        status: 200,
        body: {
          ok: true, quiz: completed.quiz, generation: publicView(completed.generation),
          documentRevision: completed.documentRevision, quota: await getQuota(principal)
        }
      };
    } catch (error) {
      // L'annulation client ne doit pas empêcher une finalisation déjà engagée : seule
      // l'étape fournisseur reçoit le signal. Toute erreur ici est classée et persistée.
      const failed = await failGeneration(principal, { generationId, requestHash: begun.requestHash, error });
      if (error instanceof HttpError) {
        throw new HttpError(error.status, error.code, error.message, {
          retryable: error.retryable,
          details: { ...(error.details || {}), generationId, generationStatus: failed ? failed.status : 'unknown' }
        });
      }
      throw error;
    }
  }

  return { generate, getGeneration, getQuota, getMetrics, reconcileOrphanedGenerations, beginGeneration };
}

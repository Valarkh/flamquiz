import { canonicalize } from '../../prototype-local/m153-quiz-completion/src/canonical.js';
import { isValidQuizForStart } from '../../runtime/src/session-protocol.js';
import { mediaDigestForQuestion } from '../../runtime/src/content-classification.js';
import {
  REVISION_RESOURCE_CONTRACT_VERSION,
  isOfficialRevisionSource,
  isValidRevisionResourceRequest
} from '../../runtime/src/revision-contract.js';
import { assert, HttpError } from './http.js';
import { getCatalogueOfficialQuizForCompletion } from './catalogue-authorizations.js';
import { publishQuizVersion } from './quizzes.js';
import { digestRevisionValue, revisionResolutionHashes } from './revision-offline.js';

const MAX_DOCUMENT_BYTES = 48 * 1024;
const SUBJECTS = new Set(['Maths', 'Français', 'Histoire', 'Géographie', 'Sciences', 'Anglais', 'Autres']);

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function canonical(value) {
  return JSON.parse(canonicalize(value));
}

function slugIdentifier(value) {
  const slug = String(value || 'revision')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9._:-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 128);
  return slug || 'revision';
}

function unavailable(request, reason) {
  return {
    contractVersion: REVISION_RESOURCE_CONTRACT_VERSION,
    status: 'unavailable',
    reason,
    source: {
      quizId: request.source.quizId,
      quizVersion: request.source.quizVersion,
      questionId: request.questionId,
      questionVersion: request.questionVersion
    }
  };
}

async function readOfficial(tx, principal, identity, kind) {
  try {
    const record = await getCatalogueOfficialQuizForCompletion(tx, principal, identity.quizId, identity.quizVersion);
    return { payload: record.payload, payloadSha256: digestRevisionValue(record.payload), scope: 'official' };
  } catch (error) {
    if (error?.code === 'QUIZ_NOT_FOUND' || error?.code === 'CATALOGUE_AUTHORIZATION_INACTIVE') {
      throw new HttpError(403, kind === 'source' ? 'REVISION_SOURCE_NOT_AUTHORIZED' : 'REVISION_RESOURCE_NOT_AUTHORIZED',
        kind === 'source' ? 'official revision source is not currently authorized' : 'official corrective resource is not currently authorized');
    }
    throw error;
  }
}

async function readPersonal(tx, principal, identity, kind) {
  const rows = await tx`
    select payload, payload_hash from flamquiz.profile_documents
    where family_id = ${principal.familyId} and profile_id = ${principal.profileId}
      and document_id = ${identity.quizId} and payload->>'quizVersion' = ${identity.quizVersion}
    order by revision desc limit 1
  `;
  const row = rows[0];
  if (!row) {
    if (kind === 'source') {
      throw new HttpError(404, 'REVISION_SOURCE_NOT_FOUND', 'personal revision source was not found in this profile');
    }
    return null;
  }
  const payload = row.payload;
  const payloadSha256 = digestRevisionValue(payload);
  assert(payloadSha256 === row.payload_hash && payload && typeof payload === 'object' && !Array.isArray(payload)
    && payload.quizId === identity.quizId && payload.quizVersion === identity.quizVersion
    && (payload.profileId === undefined || payload.profileId === principal.profileId)
    && isValidQuizForStart(payload),
  409, kind === 'source' ? 'REVISION_SOURCE_INTEGRITY_INVALID' : 'REVISION_RESOURCE_INTEGRITY_INVALID',
  'personal revision content is not intact');
  const technicalRows = await tx`
    select quiz_type, questions from flamquiz.quiz_versions
    where family_id = ${principal.familyId} and profile_id = ${principal.profileId}
      and quiz_id = ${identity.quizId} and quiz_version = ${identity.quizVersion}
  `;
  const technical = technicalRows[0];
  assert(technical && (payload.quizType || 'photo') === technical.quiz_type
    && Array.isArray(technical.questions) && technical.questions.length === payload.questions.length,
  409, kind === 'source' ? 'REVISION_SOURCE_INTEGRITY_INVALID' : 'REVISION_RESOURCE_INTEGRITY_INVALID',
  'personal display content and immutable technical version differ');
  technical.questions.forEach((question, index) => {
    const display = payload.questions[index];
    const choiceIds = technical.questions[index].choices.map(choice => choice.id);
    assert(display.choiceIds && canonicalize(display.choiceIds) === canonicalize(choiceIds)
      && question.correctChoiceId === display.choiceIds[display.answer],
    409, kind === 'source' ? 'REVISION_SOURCE_INTEGRITY_INVALID' : 'REVISION_RESOURCE_INTEGRITY_INVALID',
    'personal question choices differ from the immutable version');
  });
  return { payload, payloadSha256, scope: 'personal' };
}

async function readQuiz(tx, principal, identity, scope, kind) {
  const official = identity.quizId.startsWith('catalogue-');
  assert(official === (scope === 'official'), 400, 'REVISION_RESOURCE_SCOPE_INVALID', 'resource scope and quiz identity differ');
  return official
    ? await readOfficial(tx, principal, identity, kind)
    : await readPersonal(tx, principal, identity, kind);
}

function selectedResourceQuestions(resource, questionIds) {
  if (resource.payload.pedagogicalContractVersion !== 1) return null;
  const questions = questionIds.map(questionId => resource.payload.questions.find(question => question.questionId === questionId));
  if (questions.some(question => !question || !question.questionVersion)) return null;
  return questions;
}

function immutableDocumentContent(payload) {
  const { best: _best, createdAt: _createdAt, documentRevision: _documentRevision, generationStatus: _generationStatus, ...content } = payload;
  return content;
}

async function materializeRevision(tx, principal, {
  source,
  sourceQuestion,
  link,
  resource,
  resourceQuestions,
  profileLevel,
  now
}) {
  const displayQuestions = resourceQuestions.map((question, index) => ({
    ...clone(question),
    choiceIds: question.choices.map((_choice, choiceIndex) => `q${index + 1}-c${choiceIndex + 1}`)
  }));
  const technicalQuestions = displayQuestions.map((question, index) => {
    const id = `q${index + 1}`;
    const mediaDigest = mediaDigestForQuestion(question);
    return {
      id,
      points: 1,
      choices: question.choiceIds.map(choiceId => ({ id: choiceId })),
      correctChoiceId: question.choiceIds[question.answer],
      ...(question.contentClassification !== undefined ? { contentClassification: clone(question.contentClassification) } : {}),
      ...(question.interaction !== undefined ? { interaction: clone(question.interaction) } : {}),
      ...(mediaDigest !== undefined ? { mediaDigest: clone(mediaDigest) } : {})
    };
  });
  const chapterId = slugIdentifier(source.payload.chapterId || source.payload.chapitre);
  const subject = SUBJECTS.has(source.payload.subject) ? source.payload.subject : 'Autres';
  const title = `Révision — ${source.payload.title}`.slice(0, 120);
  const identityHash = digestRevisionValue({
    familyId: principal.familyId,
    profileId: principal.profileId,
    source: {
      quizId: source.payload.quizId,
      quizVersion: source.payload.quizVersion,
      questionId: sourceQuestion.questionId,
      questionVersion: sourceQuestion.questionVersion
    },
    link,
    resource: {
      quizId: resource.payload.quizId,
      quizVersion: resource.payload.quizVersion,
      payloadSha256: resource.payloadSha256,
      questionIds: link.resource.questionIds
    }
  });
  const quizId = `revision-m180-${identityHash.slice(0, 48)}`;
  const published = await publishQuizVersion(tx, principal, {
    quizId,
    chapterId,
    title,
    subject,
    quizType: 'revision',
    lessonId: null,
    bonus: false,
    questions: technicalQuestions
  }, { tx });
  const candidate = {
    id: quizId,
    quizId,
    quizVersion: published.quizVersion,
    profileId: principal.profileId,
    title,
    subject,
    level: profileLevel,
    chapterId,
    chapitre: chapterId,
    lessonId: null,
    quizType: 'revision',
    rev: true,
    revisionOf: {
      quizId: source.payload.quizId,
      quizVersion: source.payload.quizVersion,
      sourceScope: source.scope
    },
    revisionResourceContractVersion: REVISION_RESOURCE_CONTRACT_VERSION,
    revisionResource: clone(link),
    pedagogicalContractVersion: 1,
    ...(resource.payload.contentProductionVersion !== undefined
      ? { contentProductionVersion: resource.payload.contentProductionVersion } : {}),
    questions: displayQuestions,
    best: null,
    createdAt: now.toISOString()
  };
  const rows = await tx`
    select revision, payload, payload_hash from flamquiz.profile_documents
    where family_id = ${principal.familyId} and profile_id = ${principal.profileId} and document_id = ${quizId}
    for update
  `;
  if (rows[0]) {
    const existing = rows[0].payload;
    assert(digestRevisionValue(existing) === rows[0].payload_hash
      && existing.quizVersion === candidate.quizVersion && isValidQuizForStart(existing)
      && canonicalize(immutableDocumentContent(existing)) === canonicalize(immutableDocumentContent(candidate)),
    409, 'REVISION_MATERIALIZATION_CONFLICT', 'existing private revision differs from the resolved resource');
    return { payload: existing, duplicate: true };
  }
  const payload = canonical(candidate);
  const json = JSON.stringify(payload);
  assert(Buffer.byteLength(json, 'utf8') <= MAX_DOCUMENT_BYTES && isValidQuizForStart(payload),
    502, 'REVISION_RESOURCE_INVALID', 'resolved revision does not satisfy the display contract');
  await tx`
    insert into flamquiz.profile_documents(family_id, profile_id, document_id, revision, payload, payload_hash)
    values (${principal.familyId}, ${principal.profileId}, ${quizId}, 1, ${payload}, ${digestRevisionValue(payload)})
  `;
  return { payload, duplicate: false };
}

export function createRevisionResourceService({ sql, signer = null, now = () => new Date() }) {
  async function resolve(principal, request) {
    assert(isValidRevisionResourceRequest(request), 400, 'REVISION_REQUEST_INVALID', 'invalid revision resource request');
    return await sql.begin(async tx => {
      const profileRows = await tx`
        select level from flamquiz.profiles
        where family_id = ${principal.familyId} and profile_id = ${principal.profileId} and status = 'active'
      `;
      assert(profileRows[0], 404, 'PROFILE_NOT_FOUND', 'profile not found');
      const sourceIdentity = { quizId: request.source.quizId, quizVersion: request.source.quizVersion };
      const source = sourceIdentity.quizId.startsWith('catalogue-')
        ? await readOfficial(tx, principal, sourceIdentity, 'source')
        : await readPersonal(tx, principal, sourceIdentity, 'source');
      assert(source.payload.quizType !== 'revision' && source.payload.rev !== true,
        422, 'REVISION_SOURCE_INVALID', 'a revision cannot be revised as a new source activity');
      const sourceQuestion = source.payload.questions.find(question =>
        question.questionId === request.questionId && question.questionVersion === request.questionVersion);
      assert(sourceQuestion, 409, 'REVISION_SOURCE_QUESTION_NOT_FOUND', 'source question version was not found');
      const link = Array.isArray(source.payload.revisionLinks)
        ? source.payload.revisionLinks.find(candidate => candidate.sourceQuestionId === request.questionId
          && candidate.sourceQuestionVersion === request.questionVersion)
        : null;
      if (!link) return { resolution: unavailable(request, 'no_linked_resource'), duplicate: false };
      if (isOfficialRevisionSource(source.payload)) {
        assert(link.resource.scope === 'official', 403, 'REVISION_RESOURCE_SCOPE_FORBIDDEN',
          'official sources can only reference official resources');
      }
      const resource = await readQuiz(tx, principal, link.resource, link.resource.scope, 'resource');
      if (!resource) return { resolution: unavailable(request, 'resource_not_found'), duplicate: false };
      const resourceQuestions = selectedResourceQuestions(resource, link.resource.questionIds);
      if (!resourceQuestions) return { resolution: unavailable(request, 'resource_questions_not_found'), duplicate: false };
      const current = now();
      assert(current instanceof Date && Number.isFinite(current.getTime()), 500, 'REVISION_TIME_INVALID', 'invalid resolution time');
      const materialized = await materializeRevision(tx, principal, {
        source,
        sourceQuestion,
        link,
        resource,
        resourceQuestions,
        profileLevel: profileRows[0].level,
        now: current
      });
      const sourceRefs = [...new Set(resourceQuestions.flatMap(question => question.sourceRefs || []))];
      const resolution = {
        contractVersion: REVISION_RESOURCE_CONTRACT_VERSION,
        status: 'available',
        source: {
          quizId: source.payload.quizId,
          quizVersion: source.payload.quizVersion,
          sourceScope: source.scope,
          questionId: sourceQuestion.questionId,
          questionVersion: sourceQuestion.questionVersion,
          payloadSha256: source.payloadSha256,
          payload: clone(source.payload)
        },
        link: {
          notionId: link.notionId,
          competencyId: link.competencyId,
          explanation: link.explanation
        },
        resource: {
          scope: resource.scope,
          quizId: resource.payload.quizId,
          quizVersion: resource.payload.quizVersion,
          payloadSha256: resource.payloadSha256,
          questionIds: [...link.resource.questionIds],
          title: resource.payload.title,
          questions: clone(resourceQuestions),
          sourceRefs,
          provenance: resourceQuestions.map(question => ({
            questionId: question.questionId,
            questionVersion: question.questionVersion,
            provenance: question.provenance
          }))
        },
        revisionQuiz: clone(materialized.payload),
        offlineAuthorization: null
      };
      if (signer) {
        const hashes = revisionResolutionHashes(resolution);
        assert(hashes.source === resolution.source.payloadSha256,
          500, 'REVISION_SOURCE_HASH_MISMATCH', 'source hash changed during resolution');
        resolution.offlineAuthorization = signer.issue({ profileId: principal.profileId, resolution, hashes });
      }
      return { resolution, duplicate: materialized.duplicate };
    });
  }
  return Object.freeze({ resolve });
}

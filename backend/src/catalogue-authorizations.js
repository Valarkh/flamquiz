import { createHash, randomUUID } from 'node:crypto';
import { canonicalize } from '../../prototype-local/m153-quiz-completion/src/canonical.js';
import { isValidQuizForStart } from '../../runtime/src/session-protocol.js';
import { mediaDigestForQuestion } from '../../runtime/src/content-classification.js';
import { EDITORIAL_SUBMITTABLE_STATUSES, editorialPayloadAdditionErrors } from '../../runtime/src/editorial-import.js';
import { LESSON_CATALOGUE_BY_ID } from './lesson-catalogue.js';
import { assert } from './http.js';
import { assertCatalogueRegistrar, recordCatalogueAudit } from './catalogue-registrars.js';

const IDENTIFIER = /^[A-Za-z0-9._:-]{1,128}$/;
const RIGHTS_BASIS = new Set(['original', 'commissioned', 'licensed', 'public-domain']);
const PRIVATE_PAYLOAD_FIELDS = [
  'familyId', 'profileId', 'registrarId', 'contributionId', 'contributorAccountId',
  'sourceQuizId', 'sourceQuizVersion', 'editorialKey'
];

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function digest(value) {
  return createHash('sha256').update(canonicalize(value), 'utf8').digest('hex');
}

function validIdentifier(value) {
  return typeof value === 'string' && IDENTIFIER.test(value);
}

function validText(value, maximum = 128) {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= maximum;
}

function dateValue(value) {
  if (value === null || value === undefined) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isFinite(date.getTime()) ? date : null;
}

function slugIdentifier(value) {
  const slug = String(value || 'sans-chapitre')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9._:-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 128);
  return slug || 'sans-chapitre';
}

function headerKey(row) {
  return JSON.stringify([row.quiz_id, row.quiz_version]);
}

function technicalQuestion(question, index, choiceIds, { points = false } = {}) {
  const mediaDigest = mediaDigestForQuestion(question);
  return {
    id: `q${index + 1}`,
    ...(points ? { points: 1 } : {}),
    choices: choiceIds.map(choiceId => ({ id: choiceId })),
    correctChoiceId: choiceIds[question.answer],
    ...(question.contentClassification !== undefined ? { contentClassification: clone(question.contentClassification) } : {}),
    ...(question.interaction !== undefined ? { interaction: clone(question.interaction) } : {}),
    ...(mediaDigest !== undefined ? { mediaDigest: clone(mediaDigest) } : {})
  };
}

function normalizeDisplayPayload(principal, technical, payload, { official = false } = {}) {
  assert(isRecord(technical) && isRecord(payload), 400, 'CATALOGUE_AUTHORIZATION_INVALID', 'invalid catalogue authorization payload');
  const editorialErrors = editorialPayloadAdditionErrors(payload);
  assert(editorialErrors.length === 0, 400, 'CATALOGUE_EDITORIAL_IMPORT_INVALID',
    editorialErrors[0] ? `${editorialErrors[0].code} at ${editorialErrors[0].field}` : 'invalid editorial additions');
  if (official) {
    assert(payload.contentScope === 'official' && PRIVATE_PAYLOAD_FIELDS.every(key => payload[key] === undefined),
      403, 'CATALOGUE_PRIVATE_SCOPE_FORBIDDEN', 'official catalogue payload must not contain private scope or contributor fields');
  } else {
    assert(technical.family_id === principal.familyId && technical.profile_id === principal.profileId,
      403, 'CATALOGUE_AUTHORIZATION_SCOPE_INVALID', 'catalogue authorization scope mismatch');
    assert(payload.contentScope === undefined, 403, 'CATALOGUE_PRIVATE_SCOPE_FORBIDDEN', 'client cannot declare official catalogue scope');
  }
  const lesson = LESSON_CATALOGUE_BY_ID.get(technical.lesson_id);
  assert(lesson && technical.quiz_type === 'training', 422, 'CATALOGUE_SOURCE_NOT_ELIGIBLE', 'only canonical training versions are eligible');
  assert(validIdentifier(payload.quizId) && payload.id === payload.quizId && technical.quiz_id === payload.quizId
    && payload.quizVersion === technical.quiz_version, 400, 'CATALOGUE_IDENTITY_INVALID', 'catalogue quiz identity mismatch');
  assert(payload.lessonId === lesson.lessonId && technical.lesson_id === lesson.lessonId,
    400, 'CATALOGUE_LESSON_INVALID', 'catalogue lesson identity mismatch');
  assert(validText(payload.title, 200) && payload.title === technical.title,
    400, 'CATALOGUE_TITLE_INVALID', 'catalogue title mismatch');
  if (!official) {
    assert(payload.profileId === undefined || payload.profileId === principal.profileId,
      403, 'CATALOGUE_PROFILE_INVALID', 'catalogue profile mismatch');
  }
  assert(payload.generationId === undefined && (payload.quizType === undefined || payload.quizType === 'training')
    && (payload.train === undefined || payload.train === true) && payload.rev !== true && payload.bonus !== true,
  422, 'CATALOGUE_SOURCE_NOT_ELIGIBLE', 'AI and non-training quizzes are not eligible for this catalogue contract');
  assert(technical.subject === lesson.subjectId && technical.level === lesson.level
    && technical.chapter_id === slugIdentifier(lesson.chapterId),
  400, 'CATALOGUE_METADATA_CONFLICT', 'technical metadata conflicts with the canonical lesson');
  for (const key of ['subject', 'subjectId', 'matiere']) {
    if (payload[key] !== undefined) assert(payload[key] === lesson.subjectId, 400, 'CATALOGUE_METADATA_CONFLICT', `quiz ${key} conflicts with the canonical lesson`);
  }
  for (const key of ['level', 'levelId']) {
    if (payload[key] !== undefined) assert(payload[key] === lesson.level, 400, 'CATALOGUE_METADATA_CONFLICT', `quiz ${key} conflicts with the canonical lesson`);
  }
  for (const key of ['chapter', 'chapterId', 'chapitre']) {
    if (payload[key] !== undefined) {
      assert(payload[key] === lesson.chapterId || slugIdentifier(payload[key]) === slugIdentifier(lesson.chapterId),
        400, 'CATALOGUE_METADATA_CONFLICT', `quiz ${key} conflicts with the canonical lesson`);
    }
  }
  assert(Array.isArray(payload.questions) && payload.questions.length > 0 && payload.questions.length <= 50,
    400, 'CATALOGUE_QUESTIONS_INVALID', 'catalogue quiz must contain between 1 and 50 questions');
  const questions = payload.questions.map((question, index) => {
    assert(isRecord(question) && Array.isArray(question.choices), 400, 'CATALOGUE_QUESTIONS_INVALID', 'invalid catalogue question');
    const choiceIds = question.choiceIds === undefined
      ? question.choices.map((_choice, choiceIndex) => `q${index + 1}-c${choiceIndex + 1}`)
      : question.choiceIds;
    assert(question.hasTransferCheck === undefined && question.transferCheckId === undefined,
      400, 'CATALOGUE_QUESTIONS_INVALID', 'child-only transfer markers are forbidden in an authored question');
    return {
      q: question.q,
      choices: clone(question.choices),
      answer: question.answer,
      why: question.why,
      ...(question.tip !== undefined ? { tip: question.tip } : {}),
      ...(question.questionId !== undefined ? { questionId: question.questionId } : {}),
      ...(question.questionVersion !== undefined ? { questionVersion: question.questionVersion } : {}),
      ...(question.notionId !== undefined ? { notionId: question.notionId } : {}),
      ...(question.competencyId !== undefined ? { competencyId: question.competencyId } : {}),
      ...(question.answerType !== undefined ? { answerType: question.answerType } : {}),
      ...(question.difficulty !== undefined ? { difficulty: question.difficulty } : {}),
      ...(question.prerequisiteIds !== undefined ? { prerequisiteIds: clone(question.prerequisiteIds) } : {}),
      ...(question.editorialStatus !== undefined ? { editorialStatus: question.editorialStatus } : {}),
      ...(question.audience !== undefined ? { audience: question.audience } : {}),
      ...(question.sourceIds !== undefined ? { sourceIds: clone(question.sourceIds) } : {}),
      ...(question.mediaRequired !== undefined ? { mediaRequired: question.mediaRequired } : {}),
      ...(question.media !== undefined ? { media: clone(question.media) } : {}),
      ...(question.feedbackByChoice !== undefined ? { feedbackByChoice: clone(question.feedbackByChoice) } : {}),
      ...(question.transferCheck !== undefined ? { transferCheck: clone(question.transferCheck) } : {}),
      ...(question.sourceRefs !== undefined ? { sourceRefs: clone(question.sourceRefs) } : {}),
      ...(question.provenance !== undefined ? { provenance: question.provenance } : {}),
      ...(question.contentClassification !== undefined ? { contentClassification: clone(question.contentClassification) } : {}),
      ...(question.interaction !== undefined ? { interaction: clone(question.interaction) } : {}),
      choiceIds: Array.isArray(choiceIds) ? clone(choiceIds) : choiceIds
    };
  });
  const normalized = {
    id: payload.quizId,
    quizId: payload.quizId,
    quizVersion: payload.quizVersion,
    title: payload.title,
    subject: lesson.subjectId,
    subjectId: lesson.subjectId,
    level: lesson.level,
    levelId: lesson.level,
    chapterId: lesson.chapterId,
    chapitre: lesson.chapterId,
    lessonId: lesson.lessonId,
    quizType: 'training',
    train: true,
    ...(payload.pedagogicalContractVersion !== undefined
      ? { pedagogicalContractVersion: payload.pedagogicalContractVersion }
      : {}),
    ...(payload.contentProductionVersion !== undefined
      ? { contentProductionVersion: payload.contentProductionVersion }
      : {}),
    ...(payload.editorialImportContractVersion !== undefined
      ? { editorialImportContractVersion: payload.editorialImportContractVersion }
      : {}),
    ...(payload.editorialContent !== undefined ? { editorialContent: clone(payload.editorialContent) } : {}),
    ...(payload.revisionResourceContractVersion !== undefined
      ? { revisionResourceContractVersion: payload.revisionResourceContractVersion }
      : {}),
    ...(payload.revisionLinks !== undefined ? { revisionLinks: clone(payload.revisionLinks) } : {}),
    ...(payload.revisionResource !== undefined ? { revisionResource: clone(payload.revisionResource) } : {}),
    ...(official ? { contentScope: 'official' } : {}),
    questions,
    best: null
  };
  const normalizedEditorialErrors = editorialPayloadAdditionErrors(normalized);
  assert(normalizedEditorialErrors.length === 0, 400, 'CATALOGUE_EDITORIAL_IMPORT_INVALID',
    normalizedEditorialErrors[0] ? `${normalizedEditorialErrors[0].code} at ${normalizedEditorialErrors[0].field}` : 'editorial additions were not preserved');
  assert(isValidQuizForStart(normalized), 400, 'CATALOGUE_QUESTIONS_INVALID', 'catalogue quiz is not valid for start');
  assert(Array.isArray(technical.questions) && technical.questions.length === questions.length,
    400, 'CATALOGUE_VERSION_CONTENT_MISMATCH', 'catalogue payload and technical version have different question counts');
  questions.forEach((question, index) => {
    const technicalQuestion = technical.questions[index];
    assert(isRecord(technicalQuestion) && technicalQuestion.id === `q${index + 1}`,
      400, 'CATALOGUE_VERSION_CONTENT_MISMATCH', 'catalogue question identifier mismatch');
    assert(Array.isArray(technicalQuestion.choices)
      && canonicalize(technicalQuestion.choices.map(choice => choice?.id)) === canonicalize(question.choiceIds)
      && technicalQuestion.correctChoiceId === question.choiceIds[question.answer],
    400, 'CATALOGUE_VERSION_CONTENT_MISMATCH', 'catalogue choices or answer differ from the immutable version');
    const legacyEnrichment = normalized.contentProductionVersion === undefined
      && question.contentClassification === undefined && question.interaction === undefined
      && technicalQuestion.contentClassification === undefined && technicalQuestion.interaction === undefined
      && technicalQuestion.mediaDigest === undefined;
    assert(legacyEnrichment || (canonicalize(technicalQuestion.contentClassification ?? null) === canonicalize(question.contentClassification ?? null)
      && canonicalize(technicalQuestion.interaction ?? null) === canonicalize(question.interaction ?? null)
      && canonicalize(technicalQuestion.mediaDigest ?? null) === canonicalize(mediaDigestForQuestion(question) ?? null)),
    400, 'CATALOGUE_VERSION_CONTENT_MISMATCH', 'catalogue classification or enrichment differs from the immutable version');
  });
  return normalized;
}

function pedagogicalQuestionHash(lessonId, editorialKey, sourceQuestionId, question) {
  const { choiceIds: _choiceIds, ...content } = question;
  return digest({ lessonId, editorialKey, sourceQuestionId, question: content });
}

function sourceUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password ? url : null;
  } catch {
    return null;
  }
}

export function validateCatalogueEvidence(method, validatorId, evidence, { approvedAt = new Date(), now = new Date() } = {}) {
  const approvedDate = dateValue(approvedAt);
  const currentDate = dateValue(now);
  assert((method === 'human' || method === 'automated') && validIdentifier(validatorId)
    && approvedDate && currentDate && approvedDate <= currentDate && isRecord(evidence),
  400, 'CATALOGUE_EVIDENCE_INVALID', 'invalid validation method, validator or approval date');
  assert(evidence.answerCorroborated === true && evidence.explanationCorroborated === true
    && evidence.contextChecked === true && evidence.contradictionsChecked === true
    && Array.isArray(evidence.sources) && evidence.sources.length <= 8,
  400, 'CATALOGUE_EVIDENCE_INVALID', 'answer, explanation, context and contradiction checks are required');
  for (const source of evidence.sources) {
    const url = isRecord(source) ? sourceUrl(source.url) : null;
    const consultedAt = isRecord(source) ? dateValue(source.consultedAt) : null;
    assert(url && validText(source.title, 256) && validText(source.publisher, 128)
      && consultedAt && consultedAt <= approvedDate,
    400, 'CATALOGUE_EVIDENCE_INVALID', 'every source needs an HTTPS reference, publisher and consultation date');
  }
  if (method === 'human') {
    assert(validText(evidence.reviewNote, 2000), 400, 'CATALOGUE_EVIDENCE_INVALID', 'human review note is required');
    if (evidence.contradictions === 'present') {
      assert(validText(evidence.contradictionResolution, 2000), 400, 'CATALOGUE_EVIDENCE_INVALID', 'contradiction resolution is required');
    }
    return true;
  }
  assert(evidence.factClass === 'simple' && evidence.sensitivity === 'none'
    && evidence.complexity === 'simple' && evidence.ambiguity === 'none' && evidence.contradictions === 'none',
  422, 'CATALOGUE_HUMAN_VALIDATION_REQUIRED', 'automated validation is restricted to simple unambiguous facts');
  const independent = evidence.sources.filter(source => source.independent === true && source.role === 'domain'
    && validIdentifier(source.independenceGroup) && !/wikipedia/i.test(source.publisher)
    && source.conclusion === 'concordant' && source.supportsAnswer === true && source.supportsExplanation === true);
  assert(independent.length >= 2
    && new Set(independent.map(source => source.independenceGroup)).size >= 2
    && new Set(independent.map(source => sourceUrl(source.url).origin)).size >= 2,
  422, 'CATALOGUE_INSUFFICIENT_INDEPENDENT_SOURCES', 'two concordant independent domain sources are required');
  return true;
}

function prepareValidation(input, sourceQuestionId, questionHash, now, registrarId) {
  assert(isRecord(input) && validIdentifier(sourceQuestionId) && /^[a-f0-9]{64}$/.test(questionHash),
    400, 'CATALOGUE_VALIDATION_INVALID', 'invalid question validation');
  const currentDate = dateValue(now);
  assert(currentDate, 400, 'CATALOGUE_VALIDATION_INVALID', 'invalid validation time');
  if (input.status === 'pending') {
    return {
      status: 'pending', sourceQuestionId, questionHash, method: null, validatorId: null,
      evidence: {}, approvedAt: null, expiresAt: null, revokedAt: null,
      reason: input.reason === undefined ? null : String(input.reason).slice(0, 2000)
    };
  }
  assert(input.validatorId === registrarId, 403, 'CATALOGUE_VALIDATOR_IDENTITY_INVALID', 'validator must be the authenticated registrar');
  if (input.status === 'revoked') {
    const revokedAt = dateValue(input.revokedAt || currentDate);
    assert(revokedAt && revokedAt <= currentDate, 400, 'CATALOGUE_VALIDATION_INVALID', 'invalid question revocation');
    return {
      status: 'revoked', sourceQuestionId, questionHash, method: input.method || null,
      validatorId: input.validatorId, evidence: isRecord(input.evidence) ? clone(input.evidence) : {},
      approvedAt: null, expiresAt: null, revokedAt,
      reason: input.reason === undefined ? null : String(input.reason).slice(0, 2000)
    };
  }
  assert(input.status === 'approved', 400, 'CATALOGUE_VALIDATION_INVALID', 'invalid question validation status');
  const approvedAt = dateValue(input.approvedAt || currentDate);
  const expiresAt = input.expiresAt === undefined || input.expiresAt === null ? null : dateValue(input.expiresAt);
  assert(approvedAt && (expiresAt === null || expiresAt > approvedAt),
    400, 'CATALOGUE_VALIDATION_INVALID', 'invalid approval or expiry date');
  validateCatalogueEvidence(input.method, input.validatorId, input.evidence, { approvedAt, now: currentDate });
  return {
    status: 'approved', sourceQuestionId, questionHash, method: input.method,
    validatorId: input.validatorId, evidence: clone(input.evidence), approvedAt,
    expiresAt, revokedAt: null, reason: null
  };
}

async function insertValidation(tx, quizId, quizVersion, questionId, validation) {
  const rows = await tx`
    insert into flamquiz.catalogue_question_validations(
      quiz_id, quiz_version, question_id, source_question_id,
      question_hash, status, validation_method, validator_id, evidence,
      approved_at, expires_at, revoked_at, reason
    ) values (
      ${quizId}, ${quizVersion}, ${questionId},
      ${validation.sourceQuestionId}, ${validation.questionHash}, ${validation.status},
      ${validation.method}, ${validation.validatorId}, ${tx.json(validation.evidence)},
      ${validation.approvedAt}, ${validation.expiresAt}, ${validation.revokedAt}, ${validation.reason}
    ) returning validation_id
  `;
  return rows[0].validation_id;
}

function technicalFromAuthorization(authorization) {
  return {
    quiz_id: authorization.quiz_id,
    quiz_version: authorization.quiz_version,
    title: authorization.title,
    subject: authorization.subject,
    level: authorization.level,
    quiz_type: authorization.quiz_type,
    chapter_id: authorization.chapter_id,
    lesson_id: authorization.lesson_id,
    questions: authorization.technical_questions,
    reward: authorization.reward
  };
}

function displayContent(payload) {
  const { id: _id, quizId: _quizId, quizVersion: _quizVersion, best: _best, ...content } = payload;
  return content;
}

function versionInput(authorization, contentHash) {
  return {
    title: authorization.title,
    subject: authorization.subject,
    level: authorization.level,
    quizType: 'training',
    chapterId: authorization.chapter_id,
    lessonId: authorization.lesson_id,
    questions: authorization.technical_questions,
    reward: authorization.reward,
    contentHash
  };
}

function officialQuizId(lessonId, editorialKey) {
  return 'catalogue-' + digest({ lessonId, editorialKey }).slice(0, 64);
}

function assertOfficialIntegrity(authorization) {
  const payload = normalizeDisplayPayload(null, technicalFromAuthorization(authorization), authorization.payload, { official: true });
  const contentHash = digest(displayContent(payload));
  assert(contentHash === authorization.content_hash
    && officialQuizId(payload.lessonId, authorization.editorial_key) === authorization.quiz_id
    && 'v-' + digest(versionInput(authorization, contentHash)) === authorization.quiz_version,
  409, 'CATALOGUE_CANONICAL_IDENTITY_INVALID', 'canonical catalogue identity mismatch');
  assert(digest(payload) === authorization.payload_hash && canonicalize(payload) === canonicalize(authorization.payload),
    409, 'CATALOGUE_AUTHORIZATION_INTEGRITY_INVALID', 'catalogue authorization payload integrity mismatch');
  return payload;
}

function validateContribution(input) {
  assert(isRecord(input) && input.rightsConfirmed === true && RIGHTS_BASIS.has(input.rightsBasis)
    && validText(input.rightsNote, 2000),
  400, 'CATALOGUE_CONTRIBUTION_RIGHTS_INVALID', 'contributor rights attestation is required');
}

export function hashCatalogueSubmissionQuestion(lessonId, editorialKey, sourceQuestionId, question) {
  assert(validIdentifier(lessonId) && validIdentifier(editorialKey) && validIdentifier(sourceQuestionId) && isRecord(question),
    400, 'CATALOGUE_QUESTION_INVALID', 'invalid catalogue question identity');
  return pedagogicalQuestionHash(lessonId, editorialKey, sourceQuestionId, question);
}

export function normalizeCatalogueSubmissionSource(input) {
  assert(isRecord(input) && isRecord(input.payload) && validIdentifier(input.editorialKey)
    && validText(input.payload.title, 200), 400, 'CATALOGUE_SUBMISSION_INVALID', 'invalid catalogue submission');
  const lesson = LESSON_CATALOGUE_BY_ID.get(input.lessonId);
  assert(lesson, 404, 'CATALOGUE_LESSON_NOT_FOUND', 'canonical lesson not found');
  const editorialErrors = editorialPayloadAdditionErrors(input.payload);
  assert(editorialErrors.length === 0, 400, 'CATALOGUE_EDITORIAL_IMPORT_INVALID',
    editorialErrors[0] ? `${editorialErrors[0].code} at ${editorialErrors[0].field}` : 'invalid editorial additions');
  if (input.payload.editorialContent !== undefined) {
    assert(EDITORIAL_SUBMITTABLE_STATUSES.includes(input.payload.editorialContent.status)
      && input.payload.editorialContent.editorialKey === input.editorialKey,
    400, 'CATALOGUE_EDITORIAL_IMPORT_INVALID', 'editorial status or editorialKey is not submittable');
  }
  assert(input.payload.lessonId === undefined || input.payload.lessonId === lesson.lessonId,
    400, 'CATALOGUE_LESSON_INVALID', 'catalogue lesson identity mismatch');
  const privateFields = ['familyId', 'profileId', 'contentScope', 'generationId', 'registrarId', 'contributionId',
    'contributorAccountId', 'sourceQuizId', 'sourceQuizVersion', 'editorialKey'];
  assert(privateFields.every(key => input.payload[key] === undefined), 403, 'CATALOGUE_PRIVATE_SCOPE_FORBIDDEN', 'private or official fields are forbidden in a submission');
  assert(Array.isArray(input.payload.questions) && input.payload.questions.length > 0 && input.payload.questions.length <= 50,
    400, 'CATALOGUE_QUESTIONS_INVALID', 'catalogue quiz must contain between 1 and 50 questions');
  const technicalQuestions = input.payload.questions.map((question, index) => {
    assert(isRecord(question) && Array.isArray(question.choices), 400, 'CATALOGUE_QUESTIONS_INVALID', 'invalid catalogue question');
    const choiceIds = question.choiceIds === undefined
      ? question.choices.map((_choice, choiceIndex) => `q${index + 1}-c${choiceIndex + 1}`)
      : question.choiceIds;
    assert(Array.isArray(choiceIds), 400, 'CATALOGUE_QUESTIONS_INVALID', 'invalid catalogue choice identifiers');
    return technicalQuestion(question, index, choiceIds, { points: true });
  });
  const sourceQuizId = `submission-${randomUUID()}`;
  const reward = { bonus: true, thresholds: [] };
  const revisionContract = {
    ...(input.payload.revisionResourceContractVersion !== undefined
      ? { revisionResourceContractVersion: input.payload.revisionResourceContractVersion } : {}),
    ...(input.payload.revisionLinks !== undefined ? { revisionLinks: input.payload.revisionLinks } : {}),
    ...(input.payload.revisionResource !== undefined ? { revisionResource: input.payload.revisionResource } : {})
  };
  const hasRevisionContract = Object.keys(revisionContract).length > 0;
  const editorialContract = {
    ...(input.payload.editorialImportContractVersion !== undefined
      ? { editorialImportContractVersion: input.payload.editorialImportContractVersion } : {}),
    ...(input.payload.editorialContent !== undefined ? { editorialContent: input.payload.editorialContent } : {})
  };
  const hasEditorialContract = Object.keys(editorialContract).length > 0;
  const displayHash = digest({
    title: input.payload.title,
    questions: input.payload.questions,
    ...(hasRevisionContract ? { revisionContract } : {}),
    ...(hasEditorialContract ? { editorialContract } : {})
  });
  const sourceQuizVersion = 'v-' + digest({
    title: input.payload.title,
    subject: lesson.subjectId,
    level: lesson.level,
    quizType: 'training',
    chapterId: slugIdentifier(lesson.chapterId),
    lessonId: lesson.lessonId,
    questions: technicalQuestions,
    reward,
    ...(hasRevisionContract ? { revisionContract } : {}),
    ...(hasEditorialContract ? { editorialContract } : {}),
    displayHash
  });
  const source = {
    family_id: 'curator', profile_id: 'curator',
    quiz_id: sourceQuizId, quiz_version: sourceQuizVersion,
    title: input.payload.title, subject: lesson.subjectId, level: lesson.level,
    quiz_type: 'training', chapter_id: slugIdentifier(lesson.chapterId), lesson_id: lesson.lessonId,
    questions: technicalQuestions, reward
  };
  const sourcePayload = normalizeDisplayPayload({ familyId: 'curator', profileId: 'curator' }, source, {
    ...input.payload,
    id: sourceQuizId,
    quizId: sourceQuizId,
    quizVersion: sourceQuizVersion,
    lessonId: lesson.lessonId,
    title: input.payload.title
  });
  return { source, sourcePayload, sourcePayloadHash: digest(sourcePayload) };
}

async function requireValidationPermission(tx, principal, registrarId, validation, granted) {
  if (validation.status === 'approved') {
    const permission = validation.method === 'human' ? 'validate_human' : 'validate_automated';
    if (!granted.has(permission)) {
      await assertCatalogueRegistrar(tx, principal, registrarId, permission);
      granted.add(permission);
    }
  } else if (validation.status === 'revoked' && !granted.has('revoke')) {
    await assertCatalogueRegistrar(tx, principal, registrarId, 'revoke');
    granted.add('revoke');
  }
}

function prepareSubmissionValidations(submission, sourcePayload, now) {
  const reviews = new Map((submission.reviews || []).map(review => [review.source_question_id, review]));
  return sourcePayload.questions.map((question, index) => {
    const sourceQuestionId = `q${index + 1}`;
    const questionHash = pedagogicalQuestionHash(sourcePayload.lessonId, submission.editorial_key, sourceQuestionId, question);
    const review = reviews.get(sourceQuestionId);
    assert(review && review.question_hash === questionHash, 409, 'CATALOGUE_QUESTION_INTEGRITY_INVALID', 'submission question hash mismatch');
    if (currentlyApproved(review, questionHash, now)) {
      assert(review.validator_account_id !== submission.contributor_account_id, 403, 'CATALOGUE_CONFLICT_OF_INTEREST', 'contributor cannot validate their own submission');
      return {
        status: 'approved', sourceQuestionId, questionHash,
        method: review.validation_method, validatorId: review.validator_id,
        evidence: clone(review.evidence), approvedAt: dateValue(review.approved_at),
        expiresAt: dateValue(review.expires_at), revokedAt: null, reason: null
      };
    }
    if (review.status === 'revoked') {
      return {
        status: 'revoked', sourceQuestionId, questionHash,
        method: review.validation_method, validatorId: review.validator_id,
        evidence: isRecord(review.evidence) ? clone(review.evidence) : {},
        approvedAt: null, expiresAt: null, revokedAt: dateValue(review.revoked_at),
        reason: review.reason || review.pedagogical_note
      };
    }
    return {
      status: 'pending', sourceQuestionId, questionHash, method: null, validatorId: null,
      evidence: {}, approvedAt: null, expiresAt: null, revokedAt: null,
      reason: review.reason || review.pedagogical_note || 'Question non validée'
    };
  });
}

export async function registerCatalogueQuizAuthorization(sql, principal, input, {
  now = new Date(), tx: outerTx = null, submission = null, permission = 'contribute', preparedReviews = false,
  auditEventType = 'catalogue.authorization.registered',
  duplicateAuditEventType = 'catalogue.registration.duplicate', submissionId = null
} = {}) {
  assert(isRecord(input) && isRecord(input.payload) && validIdentifier(input.registrarId)
    && validIdentifier(input.editorialKey), 400, 'CATALOGUE_REGISTRAR_INVALID', 'registrar, editorial key and payload are required');
  validateContribution(input.contribution);
  if (input.payload.editorialContent !== undefined) {
    assert(EDITORIAL_SUBMITTABLE_STATUSES.includes(input.payload.editorialContent.status)
      && input.payload.editorialContent.editorialKey === input.editorialKey,
    400, 'CATALOGUE_EDITORIAL_IMPORT_INVALID', 'editorial status or editorialKey is not submittable');
  }
  const publish = async tx => {
    const granted = new Set();
    await assertCatalogueRegistrar(tx, principal, input.registrarId, permission);
    if (!preparedReviews) granted.add(permission);
    let source;
    let sourcePayload;
    let preparedValidations;
    if (submission) {
      source = submission.source_technical;
      sourcePayload = normalizeDisplayPayload({ familyId: 'curator', profileId: 'curator' }, source, submission.source_payload);
      assert(digest(sourcePayload) === submission.source_payload_hash, 409, 'CATALOGUE_SUBMISSION_INTEGRITY_INVALID', 'submission payload hash mismatch');
      preparedValidations = prepareSubmissionValidations(submission, sourcePayload, now);
    } else {
      const sourceRows = await tx`
        select * from flamquiz.quiz_versions
        where family_id = ${principal.familyId} and profile_id = ${principal.profileId}
          and quiz_id = ${input.payload?.quizId} and quiz_version = ${input.payload?.quizVersion}
        for update
      `;
      source = sourceRows[0];
      assert(source, 404, 'CATALOGUE_SOURCE_VERSION_NOT_FOUND', 'source immutable quiz version not found');
      sourcePayload = normalizeDisplayPayload(principal, source, input.payload);
      assert(Array.isArray(input.validations) && input.validations.length === sourcePayload.questions.length,
        400, 'CATALOGUE_VALIDATION_INVALID', 'exactly one initial validation per source question is required');
      preparedValidations = input.validations.map((validation, index) => {
        const sourceQuestionId = `q${index + 1}`;
        const questionHash = pedagogicalQuestionHash(
          sourcePayload.lessonId, input.editorialKey, sourceQuestionId, sourcePayload.questions[index]
        );
        return prepareValidation(validation, sourceQuestionId, questionHash, now, input.registrarId);
      });
      for (const validation of preparedValidations) {
        await requireValidationPermission(tx, principal, input.registrarId, validation, granted);
      }
    }
    const prepared = preparedValidations;
    const approvedIndexes = prepared.flatMap((validation, index) => validation.status === 'approved' ? [index] : []);
    assert(approvedIndexes.length > 0, 422, 'CATALOGUE_NO_APPROVED_QUESTION', 'at least one approved question is required');
    const quizId = officialQuizId(source.lesson_id, input.editorialKey);
    const questionMap = approvedIndexes.map((sourceIndex, index) => ({
      questionId: `q${index + 1}`,
      sourceQuestionId: `q${sourceIndex + 1}`,
      questionHash: prepared[sourceIndex].questionHash
    }));
    const questions = approvedIndexes.map((sourceIndex, index) => {
      const question = clone(sourcePayload.questions[sourceIndex]);
      question.choiceIds = question.choices.map((_choice, choiceIndex) => `q${index + 1}-c${choiceIndex + 1}`);
      return question;
    });
    const technicalQuestions = questions.map((question, index) =>
      technicalQuestion(question, index, question.choiceIds, { points: true })
    );
    const reward = { bonus: true, thresholds: [] };
    const contentHash = digest(displayContent({
      ...sourcePayload,
      id: quizId,
      quizId,
      quizVersion: 'pending',
      contentScope: 'official',
      questions,
      best: null
    }));
    const authorizationIdentity = {
      quiz_id: quizId,
      quiz_version: 'pending',
      title: source.title,
      subject: source.subject,
      level: source.level,
      quiz_type: 'training',
      chapter_id: source.chapter_id,
      lesson_id: source.lesson_id,
      technical_questions: technicalQuestions,
      reward
    };
    const quizVersion = 'v-' + digest(versionInput(authorizationIdentity, contentHash));
    const technical = { ...technicalFromAuthorization(authorizationIdentity), quiz_version: quizVersion, questions: technicalQuestions };
    const payload = normalizeDisplayPayload(principal, technical, {
      ...sourcePayload,
      id: quizId,
      quizId,
      quizVersion,
      contentScope: 'official',
      questions
    }, { official: true });
    const payloadHash = digest(payload);
    assert(digest(displayContent(payload)) === contentHash, 409, 'CATALOGUE_CANONICAL_IDENTITY_INVALID', 'canonical content hash mismatch');
    await tx`select pg_advisory_xact_lock(hashtext(${quizId}))`;
    const contributionRows = await tx`
      insert into flamquiz.catalogue_contributions(
        registrar_id, contributor_account_id, source_quiz_id, source_quiz_version,
        source_payload_hash, rights_basis, rights_note, rights_confirmed
      ) values (
        ${input.contribution.registrarId || input.registrarId}, ${input.contribution.accountId || principal.accountId},
        ${source.quiz_id}, ${source.quiz_version},
        ${input.contribution.sourcePayloadHash || digest(sourcePayload)},
        ${input.contribution.rightsBasis}, ${input.contribution.rightsNote.trim()}, true
      ) returning contribution_id
    `;
    const contributionId = contributionRows[0].contribution_id;
    const existing = await tx`
      select * from flamquiz.catalogue_quiz_authorizations
      where quiz_id = ${quizId} and quiz_version = ${quizVersion} for update
    `;
    if (existing[0]) {
      const existingPayload = assertOfficialIntegrity(existing[0]);
      assert(existing[0].payload_hash === payloadHash && canonicalize(existingPayload) === canonicalize(payload),
        409, 'CATALOGUE_AUTHORIZATION_CONFLICT', 'catalogue authorization already exists with different content');
      await recordCatalogueAudit(tx, principal, {
        eventType: duplicateAuditEventType,
        registrarId: input.registrarId,
        quizId,
        quizVersion,
        contributionId,
        submissionId,
        detail: { editorialKey: input.editorialKey }
      });
      return { duplicate: true, quiz: existingPayload, payloadHash, contributionId };
    }
    const priorVersions = await tx`
      select distinct chapter_id from flamquiz.catalogue_quiz_authorizations where quiz_id = ${quizId}
    `;
    assert(priorVersions.every(row => row.chapter_id === source.chapter_id), 409, 'QUIZ_CHAPTER_IMMUTABLE', 'official quiz chapter is immutable');
    await tx`
      insert into flamquiz.catalogue_quiz_authorizations(
        quiz_id, quiz_version, contribution_id, editorial_key,
        lesson_id, payload, payload_hash, content_hash, question_map, registrar_id,
        title, subject, level, quiz_type, chapter_id, technical_questions, reward
      ) values (
        ${quizId}, ${quizVersion}, ${contributionId}, ${input.editorialKey},
        ${source.lesson_id}, ${tx.json(payload)}, ${payloadHash}, ${contentHash}, ${tx.json(questionMap)}, ${input.registrarId},
        ${source.title}, ${source.subject}, ${source.level}, 'training', ${source.chapter_id},
        ${tx.json(technicalQuestions)}, ${tx.json(reward)}
      )
    `;
    for (let index = 0; index < prepared.length; index += 1) {
      const approvedIndex = approvedIndexes.indexOf(index);
      const questionId = approvedIndex === -1 ? null : questionMap[approvedIndex].questionId;
      await insertValidation(tx, quizId, quizVersion, questionId, prepared[index]);
    }
    await recordCatalogueAudit(tx, principal, {
      eventType: auditEventType,
      registrarId: input.registrarId,
      quizId,
      quizVersion,
      contributionId,
      submissionId,
      detail: { editorialKey: input.editorialKey, approvedQuestions: approvedIndexes.length, sourceQuestions: prepared.length }
    });
    return { duplicate: false, quiz: payload, payloadHash, contributionId };
  };
  return outerTx ? publish(outerTx) : sql.begin(publish);
}

export async function appendCatalogueQuestionValidation(sql, principal, input, { now = new Date(), tx: outerTx = null } = {}) {
  assert(isRecord(input) && validIdentifier(input.registrarId) && validIdentifier(input.quizId)
    && validIdentifier(input.quizVersion) && validIdentifier(input.questionId) && validIdentifier(input.sourceQuestionId)
    && input.status !== 'pending',
  400, 'CATALOGUE_VALIDATION_INVALID', 'invalid question validation identity');
  const append = async tx => {
    const granted = new Set();
    if (input.status === 'revoked') {
      await assertCatalogueRegistrar(tx, principal, input.registrarId, 'revoke');
      granted.add('revoke');
    }
    const rows = await tx`
      select * from flamquiz.catalogue_quiz_authorizations
      where quiz_id = ${input.quizId} and quiz_version = ${input.quizVersion} for update
    `;
    const authorization = rows[0];
    assert(authorization && authorization.status === 'active', 409, 'CATALOGUE_AUTHORIZATION_INACTIVE', 'active catalogue authorization not found');
    const payload = assertOfficialIntegrity(authorization);
    const mapping = Array.isArray(authorization.question_map)
      ? authorization.question_map.find(item => item?.questionId === input.questionId && item?.sourceQuestionId === input.sourceQuestionId)
      : null;
    assert(mapping, 404, 'CATALOGUE_QUESTION_NOT_IN_VARIANT', 'question is not included in this authorised variant');
    const questionIndex = Number(mapping.questionId.slice(1)) - 1;
    const question = payload.questions[questionIndex];
    assert(question && mapping.questionId === `q${questionIndex + 1}`, 400, 'CATALOGUE_QUESTION_MAP_INVALID', 'invalid question map');
    const questionHash = pedagogicalQuestionHash(payload.lessonId, authorization.editorial_key, mapping.sourceQuestionId, question);
    assert(questionHash === mapping.questionHash, 409, 'CATALOGUE_QUESTION_INTEGRITY_INVALID', 'question hash mismatch');
    const validation = prepareValidation(input, mapping.sourceQuestionId, questionHash, now, input.registrarId);
    await requireValidationPermission(tx, principal, input.registrarId, validation, granted);
    const validationId = await insertValidation(tx, input.quizId, input.quizVersion, input.questionId, validation);
    await recordCatalogueAudit(tx, principal, {
      eventType: `catalogue.validation.${validation.status}`,
      registrarId: input.registrarId,
      quizId: input.quizId,
      quizVersion: input.quizVersion,
      validationId,
      detail: { questionId: input.questionId, sourceQuestionId: input.sourceQuestionId, method: validation.method }
    });
    return { validation, validationId };
  };
  return outerTx ? append(outerTx) : sql.begin(append);
}

export async function revokeCatalogueQuizAuthorization(sql, principal, input, { now = new Date(), tx: outerTx = null } = {}) {
  assert(isRecord(input) && validIdentifier(input.registrarId) && validIdentifier(input.quizId) && validIdentifier(input.quizVersion),
    400, 'CATALOGUE_REVOCATION_INVALID', 'invalid catalogue revocation identity');
  const revokedAt = dateValue(input.revokedAt || now);
  const currentDate = dateValue(now);
  assert(revokedAt && currentDate && revokedAt <= currentDate && input.revokedBy === input.registrarId,
    400, 'CATALOGUE_REVOCATION_INVALID', 'invalid catalogue revocation');
  const revoke = async tx => {
    await assertCatalogueRegistrar(tx, principal, input.registrarId, 'revoke');
    const rows = await tx`
      update flamquiz.catalogue_quiz_authorizations
      set status = 'revoked', revoked_at = ${revokedAt}, revoked_by = ${input.registrarId},
        revocation_reason = ${input.reason === undefined ? null : String(input.reason).slice(0, 2000)}
      where quiz_id = ${input.quizId} and quiz_version = ${input.quizVersion} and status = 'active'
      returning quiz_id, quiz_version, status, revoked_at
    `;
    assert(rows[0], 409, 'CATALOGUE_AUTHORIZATION_INACTIVE', 'active catalogue authorization not found');
    await recordCatalogueAudit(tx, principal, {
      eventType: 'catalogue.authorization.revoked',
      registrarId: input.registrarId,
      quizId: input.quizId,
      quizVersion: input.quizVersion,
      detail: { reason: input.reason === undefined ? null : String(input.reason).slice(0, 2000) }
    });
    return rows[0];
  };
  return outerTx ? revoke(outerTx) : sql.begin(revoke);
}

function currentlyApproved(validation, questionHash, now) {
  if (!validation || validation.status !== 'approved' || validation.question_hash !== questionHash || validation.revoked_at
    || validation.registrar_status !== 'active' || validation.permission_status !== 'active') return false;
  const approvedAt = dateValue(validation.approved_at);
  const expiresAt = dateValue(validation.expires_at);
  if (!approvedAt || approvedAt > now || (expiresAt && expiresAt <= now)) return false;
  try {
    return validateCatalogueEvidence(validation.validation_method, validation.validator_id, validation.evidence, { approvedAt, now });
  } catch {
    return false;
  }
}

async function listAuthorizedRecords(sql, level, { now = new Date(), quizId = null, quizVersion = null, lock = false } = {}) {
  const currentDate = dateValue(now);
  assert(currentDate && validText(level, 40), 400, 'CATALOGUE_LEVEL_INVALID', 'invalid catalogue level or read time');
  const quizFilter = quizId === null ? sql`` : sql`and a.quiz_id = ${quizId}`;
  const versionFilter = quizVersion === null ? sql`` : sql`and a.quiz_version = ${quizVersion}`;
  const lockFragment = lock ? sql`for update` : sql``;
  const authorizations = await sql`
    select a.* from flamquiz.catalogue_quiz_authorizations a
    where a.status = 'active' and a.level = ${level}
    ${quizFilter} ${versionFilter}
    order by a.quiz_id, a.quiz_version
    ${lockFragment}
  `;
  if (!authorizations.length) return [];
  const validations = await sql`
    select v.*, r.status as registrar_status, p.status as permission_status
    from flamquiz.catalogue_question_validations v
    join flamquiz.catalogue_quiz_authorizations a
      on a.quiz_id = v.quiz_id and a.quiz_version = v.quiz_version
    left join flamquiz.catalogue_registrars r on r.registrar_id = v.validator_id
    left join flamquiz.catalogue_registrar_permissions p
      on p.registrar_id = v.validator_id
      and p.permission = case
        when v.validation_method = 'human' then 'validate_human'
        when v.validation_method = 'automated' then 'validate_automated'
        else ''
      end
    where a.status = 'active' and a.level = ${level}
    ${quizFilter} ${versionFilter}
    order by v.validation_id
  `;
  const latest = new Map();
  for (const validation of validations) {
    latest.set(`${headerKey(validation)}|${validation.question_id || ''}|${validation.source_question_id}`, validation);
  }
  const records = [];
  for (const authorization of authorizations) {
    try {
      const payload = assertOfficialIntegrity(authorization);
      assert(Array.isArray(authorization.question_map) && authorization.question_map.length === payload.questions.length,
        409, 'CATALOGUE_QUESTION_MAP_INVALID', 'invalid question map');
      let valid = true;
      for (let index = 0; index < payload.questions.length; index += 1) {
        const mapping = authorization.question_map[index];
        const question = payload.questions[index];
        assert(mapping?.questionId === `q${index + 1}` && validIdentifier(mapping?.sourceQuestionId),
          409, 'CATALOGUE_QUESTION_MAP_INVALID', 'invalid question map entry');
        const questionHash = pedagogicalQuestionHash(payload.lessonId, authorization.editorial_key, mapping.sourceQuestionId, question);
        assert(questionHash === mapping.questionHash, 409, 'CATALOGUE_QUESTION_INTEGRITY_INVALID', 'question hash mismatch');
        const validation = latest.get(`${headerKey(authorization)}|${mapping.questionId}|${mapping.sourceQuestionId}`);
        if (!currentlyApproved(validation, questionHash, currentDate)) {
          valid = false;
          break;
        }
      }
      if (valid) records.push({ authorization, payload });
    } catch {
      continue;
    }
  }
  return records;
}

export async function listCatalogueAuthorizedQuizzes(sql, principal, level, options = {}) {
  assert(validIdentifier(principal?.profileId), 403, 'CATALOGUE_PROFILE_INVALID', 'authenticated profile required');
  const records = await listAuthorizedRecords(sql, level, options);
  return records.map(record => record.payload);
}

export async function getCatalogueOfficialQuizForCompletion(sql, principal, quizId, quizVersion, { now = new Date() } = {}) {
  assert(validIdentifier(quizId) && validIdentifier(quizVersion) && quizId.startsWith('catalogue-'),
    400, 'CATALOGUE_IDENTITY_INVALID', 'invalid official catalogue quiz identity');
  const profileRows = await sql`
    select level from flamquiz.profiles
    where family_id = ${principal.familyId} and profile_id = ${principal.profileId} and status = 'active'
  `;
  assert(profileRows[0], 404, 'PROFILE_NOT_FOUND', 'profile not found');
  const records = await listAuthorizedRecords(sql, profileRows[0].level, { now, quizId, quizVersion, lock: true });
  assert(records.length === 1, 404, 'QUIZ_NOT_FOUND', 'authorized immutable official quiz version not found');
  return records[0];
}

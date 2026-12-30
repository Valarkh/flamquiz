import { createHash } from 'node:crypto';
import { canonicalize } from '../../prototype-local/m153-quiz-completion/src/canonical.js';
import { isValidQuizForStart } from '../../runtime/src/session-protocol.js';
import { LESSON_CATALOGUE_BY_ID } from './lesson-catalogue.js';
import { publishQuizVersion } from './quizzes.js';
import { assert } from './http.js';

const IDENTIFIER = /^[A-Za-z0-9._:-]{1,128}$/;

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
  return JSON.stringify([row.family_id, row.profile_id, row.quiz_id, row.quiz_version]);
}

function normalizeDisplayPayload(principal, technical, payload) {
  assert(isRecord(technical) && isRecord(payload), 400, 'CATALOGUE_AUTHORIZATION_INVALID', 'invalid catalogue authorization payload');
  assert(technical.family_id === principal.familyId && technical.profile_id === principal.profileId,
    403, 'CATALOGUE_AUTHORIZATION_SCOPE_INVALID', 'catalogue authorization scope mismatch');
  const lesson = LESSON_CATALOGUE_BY_ID.get(technical.lesson_id);
  assert(lesson && technical.quiz_type === 'training', 422, 'CATALOGUE_SOURCE_NOT_ELIGIBLE', 'only canonical training versions are eligible');
  assert(validIdentifier(payload.quizId) && payload.id === payload.quizId && technical.quiz_id === payload.quizId
    && payload.quizVersion === technical.quiz_version, 400, 'CATALOGUE_IDENTITY_INVALID', 'catalogue quiz identity mismatch');
  assert(payload.lessonId === lesson.lessonId && technical.lesson_id === lesson.lessonId,
    400, 'CATALOGUE_LESSON_INVALID', 'catalogue lesson identity mismatch');
  assert(validText(payload.title, 200) && payload.title === technical.title,
    400, 'CATALOGUE_TITLE_INVALID', 'catalogue title mismatch');
  assert(payload.profileId === undefined || payload.profileId === principal.profileId,
    403, 'CATALOGUE_PROFILE_INVALID', 'catalogue profile mismatch');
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
    return {
      q: question.q,
      choices: clone(question.choices),
      answer: question.answer,
      why: question.why,
      ...(question.tip !== undefined ? { tip: question.tip } : {}),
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
    questions,
    best: null
  };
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
  });
  return normalized;
}

function pedagogicalQuestionHash(lessonId, sourceQuestionId, question) {
  const { choiceIds: _choiceIds, ...content } = question;
  return digest({ lessonId, sourceQuestionId, question: content });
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

function prepareValidation(input, sourceQuestionId, questionHash, now) {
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
  if (input.status === 'revoked') {
    const revokedAt = dateValue(input.revokedAt || currentDate);
    assert(revokedAt && revokedAt <= currentDate && validIdentifier(input.validatorId),
      400, 'CATALOGUE_VALIDATION_INVALID', 'invalid question revocation');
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

async function insertValidation(tx, principal, quizId, quizVersion, questionId, validation) {
  await tx`
    insert into flamquiz.catalogue_question_validations(
      family_id, profile_id, quiz_id, quiz_version, question_id, source_question_id,
      question_hash, status, validation_method, validator_id, evidence,
      approved_at, expires_at, revoked_at, reason
    ) values (
      ${principal.familyId}, ${principal.profileId}, ${quizId}, ${quizVersion}, ${questionId},
      ${validation.sourceQuestionId}, ${validation.questionHash}, ${validation.status},
      ${validation.method}, ${validation.validatorId}, ${tx.json(validation.evidence)},
      ${validation.approvedAt}, ${validation.expiresAt}, ${validation.revokedAt}, ${validation.reason}
    )
  `;
}

export async function registerCatalogueQuizAuthorization(sql, principal, input, { now = new Date() } = {}) {
  assert(isRecord(input) && isRecord(input.payload) && validIdentifier(input.registrarId),
    400, 'CATALOGUE_REGISTRAR_INVALID', 'registrar identity and payload are required');
  return await sql.begin(async tx => {
    const sourceRows = await tx`
      select * from flamquiz.quiz_versions
      where family_id = ${principal.familyId} and profile_id = ${principal.profileId}
        and quiz_id = ${input.payload?.quizId} and quiz_version = ${input.payload?.quizVersion}
      for update
    `;
    const source = sourceRows[0];
    assert(source, 404, 'CATALOGUE_SOURCE_VERSION_NOT_FOUND', 'source immutable quiz version not found');
    const sourcePayload = normalizeDisplayPayload(principal, source, input.payload);
    assert(Array.isArray(input.validations) && input.validations.length === sourcePayload.questions.length,
      400, 'CATALOGUE_VALIDATION_INVALID', 'exactly one initial validation per source question is required');
    const prepared = input.validations.map((validation, index) => {
      const sourceQuestionId = `q${index + 1}`;
      const questionHash = pedagogicalQuestionHash(sourcePayload.lessonId, sourceQuestionId, sourcePayload.questions[index]);
      return prepareValidation(validation, sourceQuestionId, questionHash, now);
    });
    const approvedIndexes = prepared.flatMap((validation, index) => validation.status === 'approved' ? [index] : []);
    assert(approvedIndexes.length > 0, 422, 'CATALOGUE_NO_APPROVED_QUESTION', 'at least one approved question is required');
    const quizId = 'catalogue-' + digest({
      sourceQuizId: source.quiz_id,
      sourceQuizVersion: source.quiz_version,
      lessonId: source.lesson_id,
      approvedSourceQuestionIds: approvedIndexes.map(index => `q${index + 1}`)
    }).slice(0, 64);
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
    const technicalQuestions = questions.map((question, index) => ({
      id: `q${index + 1}`,
      points: 1,
      choices: question.choiceIds.map(choiceId => ({ id: choiceId })),
      correctChoiceId: question.choiceIds[question.answer]
    }));
    const published = await publishQuizVersion(tx, principal, {
      quizId,
      chapterId: source.chapter_id,
      title: source.title,
      subject: source.subject,
      level: source.level,
      lessonId: source.lesson_id,
      quizType: 'training',
      bonus: source.reward?.bonus === true,
      questions: technicalQuestions
    }, { levelOverride: source.level, tx });
    const derivativeRows = await tx`
      select * from flamquiz.quiz_versions
      where family_id = ${principal.familyId} and profile_id = ${principal.profileId}
        and quiz_id = ${quizId} and quiz_version = ${published.quizVersion}
    `;
    const payload = normalizeDisplayPayload(principal, derivativeRows[0], {
      ...sourcePayload,
      id: quizId,
      quizId,
      quizVersion: published.quizVersion,
      questions
    });
    const payloadHash = digest(payload);
    const existing = await tx`
      select payload_hash from flamquiz.catalogue_quiz_authorizations
      where family_id = ${principal.familyId} and profile_id = ${principal.profileId}
        and quiz_id = ${quizId} and quiz_version = ${published.quizVersion}
      for update
    `;
    if (existing[0]) {
      assert(existing[0].payload_hash === payloadHash, 409, 'CATALOGUE_AUTHORIZATION_CONFLICT', 'catalogue authorization already exists with different content');
      return { duplicate: true, quiz: payload, payloadHash };
    }
    await tx`
      insert into flamquiz.catalogue_quiz_authorizations(
        family_id, profile_id, quiz_id, quiz_version, source_quiz_id, source_quiz_version,
        lesson_id, payload, payload_hash, question_map, registrar_id
      ) values (
        ${principal.familyId}, ${principal.profileId}, ${quizId}, ${published.quizVersion},
        ${source.quiz_id}, ${source.quiz_version}, ${source.lesson_id},
        ${tx.json(payload)}, ${payloadHash}, ${tx.json(questionMap)}, ${input.registrarId}
      )
    `;
    for (let index = 0; index < prepared.length; index += 1) {
      const approvedIndex = approvedIndexes.indexOf(index);
      const questionId = approvedIndex === -1 ? null : questionMap[approvedIndex].questionId;
      await insertValidation(tx, principal, quizId, published.quizVersion, questionId, prepared[index]);
    }
    return { duplicate: false, quiz: payload, payloadHash };
  });
}

export async function appendCatalogueQuestionValidation(sql, principal, input, { now = new Date() } = {}) {
  assert(isRecord(input) && validIdentifier(input.quizId) && validIdentifier(input.quizVersion)
    && validIdentifier(input.questionId) && validIdentifier(input.sourceQuestionId),
  400, 'CATALOGUE_VALIDATION_INVALID', 'invalid question validation identity');
  return await sql.begin(async tx => {
    const rows = await tx`
      select a.*, to_jsonb(q) as technical
      from flamquiz.catalogue_quiz_authorizations a
      join flamquiz.quiz_versions q
        on q.family_id = a.family_id and q.profile_id = a.profile_id
        and q.quiz_id = a.quiz_id and q.quiz_version = a.quiz_version
      where a.family_id = ${principal.familyId} and a.profile_id = ${principal.profileId}
        and a.quiz_id = ${input.quizId} and a.quiz_version = ${input.quizVersion}
      for update of a, q
    `;
    const authorization = rows[0];
    assert(authorization && authorization.status === 'active', 409, 'CATALOGUE_AUTHORIZATION_INACTIVE', 'active catalogue authorization not found');
    const payload = normalizeDisplayPayload(principal, authorization.technical, authorization.payload);
    assert(digest(payload) === authorization.payload_hash && canonicalize(payload) === canonicalize(authorization.payload),
      409, 'CATALOGUE_AUTHORIZATION_INTEGRITY_INVALID', 'catalogue authorization payload integrity mismatch');
    const mapping = Array.isArray(authorization.question_map)
      ? authorization.question_map.find(item => item?.questionId === input.questionId && item?.sourceQuestionId === input.sourceQuestionId)
      : null;
    assert(mapping, 404, 'CATALOGUE_QUESTION_NOT_IN_VARIANT', 'question is not included in this authorised variant');
    const questionIndex = Number(mapping.questionId.slice(1)) - 1;
    const question = payload.questions[questionIndex];
    assert(question && mapping.questionId === `q${questionIndex + 1}`, 400, 'CATALOGUE_QUESTION_MAP_INVALID', 'invalid question map');
    const questionHash = pedagogicalQuestionHash(payload.lessonId, mapping.sourceQuestionId, question);
    assert(questionHash === mapping.questionHash, 409, 'CATALOGUE_QUESTION_INTEGRITY_INVALID', 'question hash mismatch');
    const validation = prepareValidation(input, mapping.sourceQuestionId, questionHash, now);
    await insertValidation(tx, principal, input.quizId, input.quizVersion, input.questionId, validation);
    return { validation };
  });
}

export async function revokeCatalogueQuizAuthorization(sql, principal, input, { now = new Date() } = {}) {
  assert(isRecord(input) && validIdentifier(input.quizId) && validIdentifier(input.quizVersion),
    400, 'CATALOGUE_REVOCATION_INVALID', 'invalid catalogue revocation identity');
  const revokedAt = dateValue(input.revokedAt || now);
  const currentDate = dateValue(now);
  assert(revokedAt && currentDate && revokedAt <= currentDate && validIdentifier(input.revokedBy),
    400, 'CATALOGUE_REVOCATION_INVALID', 'invalid catalogue revocation');
  const rows = await sql`
    update flamquiz.catalogue_quiz_authorizations
    set status = 'revoked', revoked_at = ${revokedAt}, revoked_by = ${input.revokedBy},
      revocation_reason = ${input.reason === undefined ? null : String(input.reason).slice(0, 2000)}
    where family_id = ${principal.familyId} and profile_id = ${principal.profileId}
      and quiz_id = ${input.quizId} and quiz_version = ${input.quizVersion} and status = 'active'
    returning quiz_id, quiz_version, status, revoked_at
  `;
  assert(rows[0], 409, 'CATALOGUE_AUTHORIZATION_INACTIVE', 'active catalogue authorization not found');
  return rows[0];
}

function currentlyApproved(validation, questionHash, now) {
  if (!validation || validation.status !== 'approved' || validation.question_hash !== questionHash || validation.revoked_at) return false;
  const approvedAt = dateValue(validation.approved_at);
  const expiresAt = dateValue(validation.expires_at);
  if (!approvedAt || approvedAt > now || (expiresAt && expiresAt <= now)) return false;
  try {
    return validateCatalogueEvidence(validation.validation_method, validation.validator_id, validation.evidence, { approvedAt, now });
  } catch {
    return false;
  }
}

export async function listCatalogueAuthorizedQuizzes(sql, principal, level, { now = new Date() } = {}) {
  const currentDate = dateValue(now);
  assert(currentDate && validText(level, 40), 400, 'CATALOGUE_LEVEL_INVALID', 'invalid catalogue level or read time');
  const authorizations = await sql`
    select a.*, to_jsonb(q) as technical
    from flamquiz.catalogue_quiz_authorizations a
    join flamquiz.quiz_versions q
      on q.family_id = a.family_id and q.profile_id = a.profile_id
      and q.quiz_id = a.quiz_id and q.quiz_version = a.quiz_version
    where a.family_id = ${principal.familyId} and a.profile_id = ${principal.profileId}
      and a.status = 'active' and q.level = ${level}
    order by a.quiz_id, a.quiz_version
  `;
  if (!authorizations.length) return [];
  const validations = await sql`
    select v.*
    from flamquiz.catalogue_question_validations v
    join flamquiz.catalogue_quiz_authorizations a
      on a.family_id = v.family_id and a.profile_id = v.profile_id
      and a.quiz_id = v.quiz_id and a.quiz_version = v.quiz_version
    where v.family_id = ${principal.familyId} and v.profile_id = ${principal.profileId}
      and a.status = 'active'
    order by v.validation_id
  `;
  const latest = new Map();
  for (const validation of validations) {
    latest.set(`${headerKey(validation)}|${validation.question_id || ''}|${validation.source_question_id}`, validation);
  }
  const quizzes = [];
  for (const authorization of authorizations) {
    try {
      const payload = normalizeDisplayPayload(principal, authorization.technical, authorization.payload);
      assert(digest(payload) === authorization.payload_hash && canonicalize(payload) === canonicalize(authorization.payload),
        409, 'CATALOGUE_AUTHORIZATION_INTEGRITY_INVALID', 'catalogue authorization payload integrity mismatch');
      assert(Array.isArray(authorization.question_map) && authorization.question_map.length === payload.questions.length,
        409, 'CATALOGUE_QUESTION_MAP_INVALID', 'invalid question map');
      let valid = true;
      for (let index = 0; index < payload.questions.length; index += 1) {
        const mapping = authorization.question_map[index];
        const question = payload.questions[index];
        assert(mapping?.questionId === `q${index + 1}` && validIdentifier(mapping?.sourceQuestionId),
          409, 'CATALOGUE_QUESTION_MAP_INVALID', 'invalid question map entry');
        const questionHash = pedagogicalQuestionHash(payload.lessonId, mapping.sourceQuestionId, question);
        assert(questionHash === mapping.questionHash, 409, 'CATALOGUE_QUESTION_INTEGRITY_INVALID', 'question hash mismatch');
        const validation = latest.get(`${headerKey(authorization)}|${mapping.questionId}|${mapping.sourceQuestionId}`);
        if (!currentlyApproved(validation, questionHash, currentDate)) {
          valid = false;
          break;
        }
      }
      if (valid) quizzes.push(payload);
    } catch {
      continue;
    }
  }
  return quizzes;
}

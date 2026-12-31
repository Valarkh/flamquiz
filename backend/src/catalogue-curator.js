import { randomUUID } from 'node:crypto';
import { LESSON_CATALOGUE } from './lesson-catalogue.js';
import { assert } from './http.js';
import {
  normalizeCatalogueSubmissionSource,
  hashCatalogueSubmissionQuestion,
  validateCatalogueEvidence,
  registerCatalogueQuizAuthorization,
  appendCatalogueQuestionValidation,
  revokeCatalogueQuizAuthorization
} from './catalogue-authorizations.js';
import {
  getCatalogueAccountAccess,
  assertCatalogueAccountPermission,
  recordCatalogueAudit,
  registerCatalogueRegistrar,
  setCatalogueRegistrarPermission,
  setCatalogueRegistrarStatus,
  listCatalogueRegistrars
} from './catalogue-registrars.js';

const IDENTIFIER = /^[A-Za-z0-9._:-]{1,128}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const RIGHTS_BASIS = new Set(['original', 'commissioned', 'licensed', 'public-domain']);
const PERMISSIONS = new Set(['contribute', 'validate_human', 'validate_automated', 'revoke', 'administer']);
const STATUSES = new Set(['pending', 'in_review', 'ready', 'published', 'rejected', 'revoked']);
const ELEVATED = new Set(['validate_human', 'validate_automated', 'revoke', 'administer']);

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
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

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

async function actorFor(tx, principal, permission) {
  const actor = await assertCatalogueAccountPermission(tx, principal, permission);
  return actor.registrar_id;
}

async function readAccess(tx, principal) {
  const access = await getCatalogueAccountAccess(tx, principal);
  assert(access.access, 403, 'CATALOGUE_REGISTRAR_FORBIDDEN', 'active registrar account required');
  return access.registrar;
}

function canReadAll(registrar) {
  return registrar.permissions.some(permission => ELEVATED.has(permission));
}

async function readSubmissionRow(tx, submissionId) {
  const rows = await tx`
    select s.*, r.display_name as registrar_display_name
    from flamquiz.catalogue_submissions s
    join flamquiz.catalogue_registrars r on r.registrar_id = s.registrar_id
    where s.submission_id = ${submissionId}
  `;
  return rows[0] || null;
}

async function readReviews(tx, submissionId) {
  return await tx`
    select v.*, r.display_name as validator_display_name, r.account_id as validator_account_id,
      r.status as registrar_status, p.status as permission_status
    from flamquiz.catalogue_submission_reviews v
    left join flamquiz.catalogue_registrars r on r.registrar_id = v.validator_id
    left join flamquiz.catalogue_registrar_permissions p
      on p.registrar_id = v.validator_id
      and p.permission = case
        when v.validation_method = 'human' then 'validate_human'
        when v.validation_method = 'automated' then 'validate_automated'
        else ''
      end
    where v.submission_id = ${submissionId}
    order by v.review_id
  `;
}

function sanitizeReview(review) {
  return {
    reviewId: review.review_id,
    sourceQuestionId: review.source_question_id,
    questionHash: review.question_hash,
    status: review.status,
    method: review.validation_method,
    validator: review.validator_id ? {
      registrarId: review.validator_id,
      displayName: review.validator_display_name || null
    } : null,
    evidence: clone(review.evidence || {}),
    pedagogicalNote: review.pedagogical_note,
    approvedAt: review.approved_at,
    expiresAt: review.expires_at,
    revokedAt: review.revoked_at,
    reason: review.reason,
    createdAt: review.created_at
  };
}

function sanitizeSubmission(submission, reviews = null) {
  const payload = submission.source_payload || {};
  const result = {
    submissionId: submission.submission_id,
    lessonId: submission.lesson_id,
    editorialKey: submission.editorial_key,
    title: payload.title || null,
    status: submission.status,
    registrar: {
      registrarId: submission.registrar_id,
      displayName: submission.registrar_display_name || null
    },
    rightsBasis: submission.rights_basis,
    rightsNote: submission.rights_note,
    pedagogicalNote: submission.pedagogical_note,
    sourcePayloadHash: submission.source_payload_hash,
    questionCount: Array.isArray(payload.questions) ? payload.questions.length : 0,
    reviewNote: submission.review_note,
    publishedQuizId: submission.published_quiz_id,
    publishedQuizVersion: submission.published_quiz_version,
    createdAt: submission.created_at,
    updatedAt: submission.updated_at
  };
  if (reviews) {
    result.payload = {
      title: payload.title,
      subject: payload.subject,
      subjectId: payload.subjectId,
      level: payload.level,
      levelId: payload.levelId,
      chapterId: payload.chapterId,
      chapitre: payload.chapitre,
      lessonId: payload.lessonId,
      quizType: payload.quizType,
      train: payload.train,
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
      questions: clone(payload.questions || [])
    };
    result.reviews = reviews.map(sanitizeReview);
  }
  return result;
}

async function readDetail(tx, principal, submissionId) {
  const submission = await readSubmissionRow(tx, submissionId);
  assert(submission, 404, 'CATALOGUE_SUBMISSION_NOT_FOUND', 'contribution not found');
  const registrar = await readAccess(tx, principal);
  if (!canReadAll(registrar)) {
    assert(registrar.permissions.includes('contribute'), 403, 'CATALOGUE_REGISTRAR_FORBIDDEN', 'contribute permission required to read own contributions');
    assert(submission.contributor_account_id === principal.accountId, 403, 'CATALOGUE_SUBMISSION_FORBIDDEN', 'contribution belongs to another contributor');
  }
  const reviews = await readReviews(tx, submissionId);
  return sanitizeSubmission(submission, reviews);
}

async function listSubmissions(tx, principal, query) {
  const registrar = await readAccess(tx, principal);
  assert(canReadAll(registrar) || registrar.permissions.includes('contribute'), 403, 'CATALOGUE_REGISTRAR_FORBIDDEN', 'contribute or elevated permission required');
  const status = query.get('status') || null;
  const lessonId = query.get('lessonId') || null;
  const from = dateValue(query.get('from'));
  const to = dateValue(query.get('to'));
  assert(!status || STATUSES.has(status), 400, 'CATALOGUE_FILTER_INVALID', 'invalid contribution status filter');
  assert(!lessonId || validIdentifier(lessonId), 400, 'CATALOGUE_FILTER_INVALID', 'invalid lesson filter');
  assert(!query.get('from') || from, 400, 'CATALOGUE_FILTER_INVALID', 'invalid from date');
  assert(!query.get('to') || to, 400, 'CATALOGUE_FILTER_INVALID', 'invalid to date');
  const requestedLimit = Number(query.get('limit') || 50);
  assert(Number.isSafeInteger(requestedLimit) && requestedLimit >= 1 && requestedLimit <= 100,
    400, 'CATALOGUE_FILTER_INVALID', 'invalid result limit');
  const statusFragment = status ? tx`and s.status = ${status}` : tx``;
  const lessonFragment = lessonId ? tx`and s.lesson_id = ${lessonId}` : tx``;
  const fromFragment = from ? tx`and s.created_at >= ${from}` : tx``;
  const toFragment = to ? tx`and s.created_at <= ${to}` : tx``;
  const ownerFragment = canReadAll(registrar) ? tx`` : tx`and s.contributor_account_id = ${principal.accountId}`;
  const rows = await tx`
    select s.*, r.display_name as registrar_display_name
    from flamquiz.catalogue_submissions s
    join flamquiz.catalogue_registrars r on r.registrar_id = s.registrar_id
    where true
    ${statusFragment} ${lessonFragment} ${fromFragment} ${toFragment} ${ownerFragment}
    order by s.created_at desc, s.submission_id
    limit ${requestedLimit}
  `;
  return rows.map(row => sanitizeSubmission(row));
}

async function submitContribution(tx, principal, input) {
  const registrarId = await actorFor(tx, principal, 'contribute');
  assert(isRecord(input) && validIdentifier(input.lessonId) && validIdentifier(input.editorialKey)
    && validText(input.pedagogicalNote, 4000) && isRecord(input.rights),
  400, 'CATALOGUE_SUBMISSION_INVALID', 'invalid contribution submission');
  assert(RIGHTS_BASIS.has(input.rights.basis) && input.rights.confirmed === true
    && validText(input.rights.note, 2000), 400, 'CATALOGUE_CONTRIBUTION_RIGHTS_INVALID', 'contributor rights attestation is required');
  const normalized = normalizeCatalogueSubmissionSource({
    lessonId: input.lessonId,
    editorialKey: input.editorialKey,
    payload: input.payload
  });
  const rows = await tx`
    insert into flamquiz.catalogue_submissions(
      contributor_account_id, registrar_id, lesson_id, editorial_key,
      source_quiz_id, source_quiz_version, source_payload, source_technical, source_payload_hash,
      rights_basis, rights_note, rights_confirmed, pedagogical_note
    ) values (
      ${principal.accountId}, ${registrarId}, ${input.lessonId}, ${input.editorialKey},
      ${normalized.source.quiz_id}, ${normalized.source.quiz_version},
      ${tx.json(normalized.sourcePayload)}, ${tx.json(normalized.source)}, ${normalized.sourcePayloadHash},
      ${input.rights.basis}, ${input.rights.note.trim()}, true, ${input.pedagogicalNote.trim()}
    ) returning submission_id
  `;
  const submissionId = rows[0].submission_id;
  for (let index = 0; index < normalized.sourcePayload.questions.length; index += 1) {
    const sourceQuestionId = `q${index + 1}`;
    await tx`
      insert into flamquiz.catalogue_submission_reviews(
        submission_id, source_question_id, question_hash, status, pedagogical_note
      ) values (
        ${submissionId}, ${sourceQuestionId},
        ${hashCatalogueSubmissionQuestion(input.lessonId, input.editorialKey, sourceQuestionId, normalized.sourcePayload.questions[index])},
        'pending', ${input.pedagogicalNote.trim()}
      )
    `;
  }
  await recordCatalogueAudit(tx, principal, {
    eventType: 'catalogue.submission.submitted',
    registrarId,
    submissionId,
    detail: { lessonId: input.lessonId, editorialKey: input.editorialKey, questionCount: normalized.sourcePayload.questions.length }
  });
  return readDetail(tx, principal, submissionId);
}

async function reviewQuestion(tx, principal, submissionId, input, now) {
  assert(isRecord(input) && validIdentifier(input.sourceQuestionId)
    && ['approved', 'rejected', 'revoked'].includes(input.decision) && validText(input.pedagogicalNote, 4000),
  400, 'CATALOGUE_REVIEW_INVALID', 'invalid question review');
  let permission = 'validate_human';
  if (input.decision === 'approved' && input.method === 'automated') permission = 'validate_automated';
  if (input.decision === 'revoked') permission = 'revoke';
  const registrarId = await actorFor(tx, principal, permission);
  const currentDate = dateValue(now);
  assert(currentDate, 400, 'CATALOGUE_REVIEW_INVALID', 'invalid review time');
  const submissionRows = await tx`
    select * from flamquiz.catalogue_submissions where submission_id = ${submissionId} for update
  `;
  const submission = submissionRows[0];
  assert(submission, 404, 'CATALOGUE_SUBMISSION_NOT_FOUND', 'contribution not found');
  assert(submission.contributor_account_id !== principal.accountId, 403, 'CATALOGUE_CONFLICT_OF_INTEREST', 'contributor cannot review their own submission');
  assert(submission.status !== 'revoked', 409, 'CATALOGUE_SUBMISSION_INACTIVE', 'revoked contribution cannot be reviewed');
  assert(submission.status !== 'published' || input.decision === 'revoked', 409, 'CATALOGUE_SUBMISSION_ALREADY_PUBLISHED', 'published content requires a new submission for editorial changes');
  const questionIndex = Number(input.sourceQuestionId.slice(1)) - 1;
  const question = submission.source_payload.questions?.[questionIndex];
  assert(question && input.sourceQuestionId === `q${questionIndex + 1}`, 404, 'CATALOGUE_QUESTION_NOT_FOUND', 'question not found');
  const questionHash = hashCatalogueSubmissionQuestion(submission.lesson_id, submission.editorial_key, input.sourceQuestionId, question);
  const previousRows = await tx`
    select * from flamquiz.catalogue_submission_reviews
    where submission_id = ${submissionId} and source_question_id = ${input.sourceQuestionId}
    order by review_id desc limit 1
  `;
  const previous = previousRows[0];
  assert(previous && previous.question_hash === questionHash, 409, 'CATALOGUE_QUESTION_INTEGRITY_INVALID', 'question hash mismatch or stale review');
  let status = input.decision;
  let method = null;
  let evidence = {};
  let approvedAt = null;
  let expiresAt = null;
  let revokedAt = null;
  let reason = null;
  if (input.decision === 'approved') {
    assert(input.method === 'human' || input.method === 'automated', 400, 'CATALOGUE_REVIEW_INVALID', 'invalid validation method');
    method = input.method;
    evidence = isRecord(input.evidence) ? clone(input.evidence) : {};
    approvedAt = currentDate;
    expiresAt = input.expiresAt === undefined || input.expiresAt === null ? null : dateValue(input.expiresAt);
    assert(!input.expiresAt || (expiresAt && expiresAt > currentDate), 400, 'CATALOGUE_REVIEW_INVALID', 'invalid validation expiry');
    if (submission.source_payload.contentProductionVersion === 1) {
      assert(evidence.classificationChecked === true, 400, 'CATALOGUE_CLASSIFICATION_CHECK_REQUIRED', 'classification and pedagogical justification must be reviewed');
    }
    validateCatalogueEvidence(method, registrarId, evidence, { approvedAt, now: currentDate });
  } else if (input.decision === 'rejected') {
    assert(validText(input.reason, 2000), 400, 'CATALOGUE_REVIEW_INVALID', 'rejection reason is required');
    method = 'human';
    reason = input.reason.trim();
  } else {
    assert(validText(input.reason, 2000), 400, 'CATALOGUE_REVIEW_INVALID', 'revocation reason is required');
    method = input.method || previous.validation_method || null;
    evidence = isRecord(previous.evidence) ? clone(previous.evidence) : {};
    revokedAt = currentDate;
    reason = input.reason.trim();
  }
  const inserted = await tx`
    insert into flamquiz.catalogue_submission_reviews(
      submission_id, source_question_id, question_hash, status, validation_method,
      validator_id, evidence, pedagogical_note, approved_at, expires_at, revoked_at, reason
    ) values (
      ${submissionId}, ${input.sourceQuestionId}, ${questionHash}, ${status}, ${method},
      ${registrarId}, ${tx.json(evidence)}, ${input.pedagogicalNote.trim()},
      ${approvedAt}, ${expiresAt}, ${revokedAt}, ${reason}
    ) returning review_id
  `;
  let officialValidationId = null;
  if (submission.status === 'published' && input.decision === 'revoked') {
    const authorizations = await tx`
      select * from flamquiz.catalogue_quiz_authorizations
      where quiz_id = ${submission.published_quiz_id} and quiz_version = ${submission.published_quiz_version}
      for update
    `;
    const authorization = authorizations[0];
    assert(authorization && authorization.status === 'active', 409, 'CATALOGUE_AUTHORIZATION_INACTIVE', 'active official authorization not found');
    const mapping = authorization.question_map.find(item => item?.sourceQuestionId === input.sourceQuestionId);
    assert(mapping, 404, 'CATALOGUE_QUESTION_NOT_IN_VARIANT', 'question is not included in the official variant');
    const official = await appendCatalogueQuestionValidation(tx, principal, {
      quizId: submission.published_quiz_id,
      quizVersion: submission.published_quiz_version,
      questionId: mapping.questionId,
      sourceQuestionId: input.sourceQuestionId,
      status: 'revoked',
      registrarId,
      validatorId: registrarId,
      method,
      evidence,
      reason
    }, { tx, now: currentDate });
    officialValidationId = official.validationId;
  }
  let nextStatus = submission.status;
  let reviewNote = input.pedagogicalNote.trim();
  if (submission.status === 'published' && input.decision === 'revoked') {
    nextStatus = 'revoked';
    reviewNote = `Question ${input.sourceQuestionId} révoquée : la variante officielle entière est indisponible. ${reason}`;
  } else if (submission.status !== 'published') {
    const reviews = await readReviews(tx, submissionId);
    const latest = new Map();
    for (const review of reviews) latest.set(review.source_question_id, review);
    const questionCount = submission.source_payload.questions.length;
    nextStatus = latest.size === questionCount && [...latest.values()].every(review => review.status === 'approved') ? 'ready' : 'in_review';
  }
  await tx`
    update flamquiz.catalogue_submissions set status = ${nextStatus}, review_note = ${reviewNote}
    where submission_id = ${submissionId}
  `;
  await recordCatalogueAudit(tx, principal, {
    eventType: 'catalogue.submission.question.reviewed',
    registrarId,
    submissionId,
    quizId: submission.published_quiz_id,
    quizVersion: submission.published_quiz_version,
    validationId: officialValidationId,
    detail: { reviewId: inserted[0].review_id, sourceQuestionId: input.sourceQuestionId, decision: status, method }
  });
  return readDetail(tx, principal, submissionId);
}

async function publishContribution(tx, principal, submissionId, input, now) {
  assert(isRecord(input) && input.confirmation === 'PUBLIER', 400, 'CATALOGUE_PUBLICATION_CONFIRMATION_REQUIRED', 'explicit publication confirmation required');
  const registrarId = await actorFor(tx, principal, 'administer');
  const submissionRows = await tx`
    select * from flamquiz.catalogue_submissions where submission_id = ${submissionId} for update
  `;
  const submission = submissionRows[0];
  assert(submission, 404, 'CATALOGUE_SUBMISSION_NOT_FOUND', 'contribution not found');
  assert(submission.contributor_account_id !== principal.accountId, 403, 'CATALOGUE_CONFLICT_OF_INTEREST', 'contributor cannot publish their own submission');
  if (submission.status === 'published') {
    return { duplicate: true, submission: await readDetail(tx, principal, submissionId) };
  }
  assert(!['revoked', 'rejected'].includes(submission.status), 409, 'CATALOGUE_SUBMISSION_INACTIVE', 'inactive contribution cannot be published');
  const reviews = await readReviews(tx, submissionId);
  const latest = new Map();
  for (const review of reviews) latest.set(review.source_question_id, review);
  const result = await registerCatalogueQuizAuthorization(tx, principal, {
    payload: submission.source_payload,
    registrarId,
    editorialKey: submission.editorial_key,
    contribution: {
      registrarId: submission.registrar_id,
      accountId: submission.contributor_account_id,
      sourcePayloadHash: submission.source_payload_hash,
      rightsBasis: submission.rights_basis,
      rightsNote: submission.rights_note,
      rightsConfirmed: submission.rights_confirmed
    }
  }, {
    tx,
    now,
    submission: { ...submission, reviews: [...latest.values()] },
    permission: 'administer',
    preparedReviews: true,
    auditEventType: 'catalogue.submission.published',
    duplicateAuditEventType: 'catalogue.submission.duplicate',
    submissionId
  });
  await tx`
    update flamquiz.catalogue_submissions
    set status = 'published', published_contribution_id = ${result.contributionId},
      published_quiz_id = ${result.quiz.quizId}, published_quiz_version = ${result.quiz.quizVersion},
      review_note = ${'Version officielle immuable publiée après revue indépendante.'}
    where submission_id = ${submissionId}
  `;
  return {
    duplicate: result.duplicate,
    quiz: result.quiz,
    payloadHash: result.payloadHash,
    contributionId: result.contributionId,
    submission: await readDetail(tx, principal, submissionId)
  };
}

async function revokeAuthorization(tx, principal, quizId, quizVersion, input, now) {
  assert(validIdentifier(quizId) && validIdentifier(quizVersion) && isRecord(input)
    && input.confirmation === 'REVOQUER' && validText(input.reason, 2000),
  400, 'CATALOGUE_REVOCATION_INVALID', 'explicit confirmation and revocation reason required');
  const registrarId = await actorFor(tx, principal, 'revoke');
  const result = await revokeCatalogueQuizAuthorization(tx, principal, {
    quizId,
    quizVersion,
    registrarId,
    revokedBy: registrarId,
    reason: input.reason.trim()
  }, { tx, now });
  await tx`
    update flamquiz.catalogue_submissions
    set status = 'revoked', review_note = ${input.reason.trim()}
    where published_quiz_id = ${quizId} and published_quiz_version = ${quizVersion}
  `;
  return result;
}

async function listAudit(tx, principal, query) {
  const registrar = await readAccess(tx, principal);
  assert(canReadAll(registrar), 403, 'CATALOGUE_REGISTRAR_FORBIDDEN', 'elevated registrar permission required');
  const submissionId = query.get('submissionId') || null;
  const contributionId = query.get('contributionId') || null;
  const quizId = query.get('quizId') || null;
  assert(!submissionId || UUID.test(submissionId), 400, 'CATALOGUE_FILTER_INVALID', 'invalid submission filter');
  assert(!contributionId || UUID.test(contributionId), 400, 'CATALOGUE_FILTER_INVALID', 'invalid contribution filter');
  assert(!quizId || validIdentifier(quizId), 400, 'CATALOGUE_FILTER_INVALID', 'invalid quiz filter');
  const requestedLimit = Number(query.get('limit') || 50);
  assert(Number.isSafeInteger(requestedLimit) && requestedLimit >= 1 && requestedLimit <= 100,
    400, 'CATALOGUE_FILTER_INVALID', 'invalid result limit');
  const submissionFragment = submissionId ? tx`and a.submission_id = ${submissionId}` : tx``;
  const contributionFragment = contributionId ? tx`and a.contribution_id = ${contributionId}` : tx``;
  const quizFragment = quizId ? tx`and a.quiz_id = ${quizId}` : tx``;
  const rows = await tx`
    select a.*, r.display_name as registrar_display_name
    from flamquiz.catalogue_audit_events a
    left join flamquiz.catalogue_registrars r on r.registrar_id = a.registrar_id
    where true ${submissionFragment} ${contributionFragment} ${quizFragment}
    order by a.audit_id desc limit ${requestedLimit}
  `;
  return rows.map(row => ({
    auditId: row.audit_id,
    eventType: row.event_type,
    registrar: row.registrar_id ? { registrarId: row.registrar_id, displayName: row.registrar_display_name } : null,
    quizId: row.quiz_id,
    quizVersion: row.quiz_version,
    contributionId: row.contribution_id,
    submissionId: row.submission_id,
    validationId: row.validation_id,
    detail: clone(row.detail || {}),
    createdAt: row.created_at
  }));
}

async function registerRegistrar(sql, principal, input) {
  assert(isRecord(input) && validText(input.email, 254) && validText(input.displayName, 120)
    && Array.isArray(input.permissions) && input.permissions.length > 0
    && input.permissions.every(permission => PERMISSIONS.has(permission))
    && new Set(input.permissions).size === input.permissions.length && validText(input.reason, 2000),
  400, 'CATALOGUE_REGISTRAR_INVALID', 'invalid registrar registration');
  const actorRegistrarId = await sql.begin(tx => actorFor(tx, principal, 'administer'));
  const users = await sql`select id from auth.users where lower(email) = lower(${input.email.trim()})`;
  assert(users[0], 404, 'CATALOGUE_ACCOUNT_NOT_FOUND', 'target account not found');
  const registrarId = `curator-${randomUUID()}`;
  const result = await registerCatalogueRegistrar(sql, principal, {
    actorRegistrarId,
    registrarId,
    accountId: users[0].id,
    displayName: input.displayName.trim(),
    permissions: input.permissions,
    reason: input.reason.trim()
  });
  return {
    registrarId: result.registrar_id,
    displayName: result.display_name,
    status: result.status,
    createdAt: result.created_at
  };
}

async function changeRegistrarPermission(sql, principal, registrarId, input) {
  assert(validIdentifier(registrarId) && isRecord(input) && PERMISSIONS.has(input.permission)
    && ['active', 'revoked'].includes(input.status) && validText(input.reason, 2000),
  400, 'CATALOGUE_REGISTRAR_PERMISSION_INVALID', 'invalid registrar permission change');
  const actorRegistrarId = await sql.begin(tx => actorFor(tx, principal, 'administer'));
  return await setCatalogueRegistrarPermission(sql, principal, {
    actorRegistrarId,
    registrarId,
    permission: input.permission,
    status: input.status,
    reason: input.reason.trim()
  });
}

async function changeRegistrarStatus(sql, principal, registrarId, input) {
  assert(validIdentifier(registrarId) && isRecord(input) && ['active', 'revoked'].includes(input.status),
    400, 'CATALOGUE_REGISTRAR_INVALID', 'invalid registrar status change');
  if (input.status === 'revoked') assert(validText(input.reason, 2000), 400, 'CATALOGUE_REVOCATION_INVALID', 'revocation reason is required');
  const actorRegistrarId = await sql.begin(tx => actorFor(tx, principal, 'administer'));
  return await setCatalogueRegistrarStatus(sql, principal, {
    actorRegistrarId,
    registrarId,
    status: input.status,
    reason: input.reason === undefined ? null : String(input.reason).trim()
  });
}

export async function handleCuratorRequest({ sql, principal, method, path, query, body = null }) {
  if (method === 'GET' && path === '/curator/session') {
    const access = await getCatalogueAccountAccess(sql, principal);
    return {
      status: 200,
      body: {
        ...access,
        publicationPermission: 'administer',
        lessons: access.access ? LESSON_CATALOGUE.map(lesson => ({ ...lesson })) : []
      }
    };
  }
  if (method === 'GET' && path === '/curator/contributions') {
    return { status: 200, body: { contributions: await sql.begin(tx => listSubmissions(tx, principal, query)) } };
  }
  if (method === 'POST' && path === '/curator/contributions') {
    return { status: 201, body: { contribution: await sql.begin(tx => submitContribution(tx, principal, body)) } };
  }
  const detailMatch = /^\/curator\/contributions\/([0-9a-f-]{36})$/.exec(path);
  if (method === 'GET' && detailMatch) {
    assert(UUID.test(detailMatch[1]), 400, 'CATALOGUE_SUBMISSION_INVALID', 'invalid submission identity');
    return { status: 200, body: { contribution: await sql.begin(tx => readDetail(tx, principal, detailMatch[1])) } };
  }
  const reviewMatch = /^\/curator\/contributions\/([0-9a-f-]{36})\/reviews$/.exec(path);
  if (method === 'POST' && reviewMatch) {
    assert(UUID.test(reviewMatch[1]), 400, 'CATALOGUE_SUBMISSION_INVALID', 'invalid submission identity');
    return { status: 201, body: { contribution: await sql.begin(tx => reviewQuestion(tx, principal, reviewMatch[1], body, new Date())) } };
  }
  const publishMatch = /^\/curator\/contributions\/([0-9a-f-]{36})\/publish$/.exec(path);
  if (method === 'POST' && publishMatch) {
    assert(UUID.test(publishMatch[1]), 400, 'CATALOGUE_SUBMISSION_INVALID', 'invalid submission identity');
    return { status: 200, body: await sql.begin(tx => publishContribution(tx, principal, publishMatch[1], body, new Date())) };
  }
  const revokeMatch = /^\/curator\/authorizations\/([A-Za-z0-9._:-]{1,128})\/([A-Za-z0-9._:-]{1,128})\/revoke$/.exec(path);
  if (method === 'POST' && revokeMatch) {
    return { status: 200, body: { revocation: await sql.begin(tx => revokeAuthorization(tx, principal, revokeMatch[1], revokeMatch[2], body, new Date())) } };
  }
  if (method === 'GET' && path === '/curator/audit') {
    return { status: 200, body: { events: await sql.begin(tx => listAudit(tx, principal, query)) } };
  }
  if (method === 'GET' && path === '/curator/registrars') {
    const actorRegistrarId = await sql.begin(tx => actorFor(tx, principal, 'administer'));
    return { status: 200, body: { registrars: await listCatalogueRegistrars(sql, principal, actorRegistrarId) } };
  }
  if (method === 'POST' && path === '/curator/registrars') {
    return { status: 201, body: { registrar: await registerRegistrar(sql, principal, body) } };
  }
  const permissionMatch = /^\/curator\/registrars\/([A-Za-z0-9._:-]{1,128})\/permissions$/.exec(path);
  if (method === 'POST' && permissionMatch) {
    return { status: 200, body: { permission: await changeRegistrarPermission(sql, principal, permissionMatch[1], body) } };
  }
  const statusMatch = /^\/curator\/registrars\/([A-Za-z0-9._:-]{1,128})\/status$/.exec(path);
  if (method === 'POST' && statusMatch) {
    return { status: 200, body: { registrar: await changeRegistrarStatus(sql, principal, statusMatch[1], body) } };
  }
  assert(false, 404, 'NOT_FOUND', 'curator route not found');
}

import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../../backend/src/app.js';
import { createDatabase } from '../../backend/src/db.js';
import {
  envValue, createParent, makeRuntime, requestHeaders, publishPersonalQuiz,
  authorisedQuizzes, completeVariant, seedRootRegistrar, humanEvidence,
  automatedEvidence, PASSWORD, LESSON_ID
} from './catalogue-helpers.js';

const SUPABASE_URL = envValue('SUPABASE_URL', 'API_URL').replace(/\/$/, '');
const SERVICE_KEY = envValue('SUPABASE_SERVICE_ROLE_KEY', 'SERVICE_ROLE_KEY', 'SECRET_KEY');
const ANON_KEY = envValue('SUPABASE_ANON_KEY', 'SUPABASE_PUBLISHABLE_KEY', 'ANON_KEY');
const DATABASE_URL = envValue('DATABASE_URL', 'DB_URL');
const PEPPER = process.env.PIN_PEPPER || 'm174-local-test-pepper-0123456789';
const ROOT = 'root-m174';

assert.ok(SUPABASE_URL && SERVICE_KEY && ANON_KEY && DATABASE_URL, 'environnement L3 incomplet');
for (const [name, value] of [['SUPABASE_URL', SUPABASE_URL], ['DATABASE_URL', DATABASE_URL]]) {
  assert.ok(/127\.0\.0\.1|localhost|::1/.test(value), `${name} doit être loopback`);
}

const sql = createDatabase(DATABASE_URL);
let app;
let baseUrl;

test.before(async () => {
  app = createApp({ sql, supabaseUrl: SUPABASE_URL, serviceRoleKey: SERVICE_KEY, pinPepper: PEPPER, allowedOrigins: [] });
  await new Promise(resolve => app.server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${app.server.address().port}`;
});

test.after(async () => {
  await new Promise(resolve => app.server.close(resolve));
  await sql.end();
});

function runtime() {
  return makeRuntime({ baseUrl, supabaseUrl: SUPABASE_URL, anonKey: ANON_KEY });
}

async function principalFor(currentRuntime, profileId) {
  return await app.authenticator.authorize({ headers: await requestHeaders(currentRuntime) }, profileId);
}

async function createFamilyRuntime(label, suffix) {
  const email = `m174-${label}-${suffix}@example.test`;
  await createParent(SUPABASE_URL, SERVICE_KEY, email);
  const currentRuntime = runtime();
  await currentRuntime.signIn(email, PASSWORD);
  await currentRuntime.enrollDevice(`l3-m174-${label}`);
  const family = await currentRuntime.createFamily(`Famille ${label} M174`);
  const profile = await currentRuntime.createProfile(`Profil ${label}`, family.snapshot.revision, '6e');
  const profileId = profile.profile.profile_id;
  const principal = await principalFor(currentRuntime, profileId);
  return { runtime: currentRuntime, email, familyId: family.family.family_id, profileId, principal };
}

async function api(currentRuntime, path, method = 'GET', body = undefined) {
  const response = await fetch(baseUrl + path, {
    method,
    headers: await requestHeaders(currentRuntime),
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const payload = await response.json();
  return { status: response.status, body: payload };
}

function contributionInput(source, editorialKey) {
  return {
    lessonId: LESSON_ID,
    editorialKey,
    pedagogicalNote: 'Contenu arithmétique simple à relire question par question.',
    rights: {
      basis: 'original',
      note: 'Contenu original de test, droits de publication confirmés.',
      confirmed: true
    },
    payload: source.payload
  };
}

async function submit(currentRuntime, source, editorialKey) {
  const response = await api(currentRuntime, '/curator/contributions', 'POST', contributionInput(source, editorialKey));
  assert.equal(response.status, 201, JSON.stringify(response.body));
  return response.body.contribution;
}

async function review(currentRuntime, submissionId, sourceQuestionId, decision = 'approved', overrides = {}) {
  return await api(currentRuntime, `/curator/contributions/${submissionId}/reviews`, 'POST', {
    sourceQuestionId,
    decision,
    method: decision === 'approved' ? 'human' : undefined,
    evidence: decision === 'approved' ? humanEvidence() : undefined,
    pedagogicalNote: 'Réponse et explication examinées indépendamment.',
    reason: decision === 'approved' ? undefined : 'Motif éditorial explicite et vérifiable.',
    ...overrides
  });
}

async function grant(root, target, registrarId, permission, status = 'active') {
  const response = await api(root.runtime, `/curator/registrars/${registrarId}/permissions`, 'POST', {
    permission,
    status,
    reason: `Attribution ou retrait contrôlé de ${permission}.`
  });
  assert.equal(response.status, 200, JSON.stringify(response.body));
  return response.body;
}

test('M174 — processus curateur opérationnel sur Auth et PostgreSQL réels', async t => {
  const suffix = Date.now();
  let root;
  let contributor;
  let validator;
  let ordinary;
  let contributorRegistrarId;
  let validatorRegistrarId;
  let firstSubmission;
  let otherSubmission;
  let firstVariant;
  let revisedSubmission;
  let revisedVariant;
  let automatedVariant;

  await t.test('identité dérivée du compte, permissions et refus des utilisateurs ordinaires', async () => {
    root = await createFamilyRuntime('root', suffix);
    contributor = await createFamilyRuntime('contributor', suffix);
    validator = await createFamilyRuntime('validator', suffix);
    ordinary = await createFamilyRuntime('ordinary', suffix);
    await seedRootRegistrar(sql, root.principal, ROOT);
    const ordinarySession = await api(ordinary.runtime, '/curator/session');
    assert.equal(ordinarySession.status, 200);
    assert.equal(ordinarySession.body.access, false);
    assert.equal((await api(ordinary.runtime, '/curator/contributions')).status, 403);
    const registration = await api(root.runtime, '/curator/registrars', 'POST', {
      email: contributor.email,
      displayName: 'Contributeur M174',
      permissions: ['contribute'],
      reason: 'Bootstrap contrôlé du contributeur de test.'
    });
    assert.equal(registration.status, 201, JSON.stringify(registration.body));
    contributorRegistrarId = registration.body.registrar.registrarId;
    assert.equal(Object.hasOwn(registration.body.registrar, 'account_id'), false);
    assert.equal(Object.hasOwn(registration.body.registrar, 'accountId'), false);
    const validatorRegistration = await api(root.runtime, '/curator/registrars', 'POST', {
      email: validator.email,
      displayName: 'Validateur M174',
      permissions: ['validate_human', 'validate_automated', 'revoke', 'administer'],
      reason: 'Bootstrap contrôlé du validateur indépendant.'
    });
    assert.equal(validatorRegistration.status, 201, JSON.stringify(validatorRegistration.body));
    validatorRegistrarId = validatorRegistration.body.registrar.registrarId;
    const selfRegistration = await api(root.runtime, '/curator/registrars', 'POST', {
      email: root.email,
      displayName: 'Auto-administration',
      permissions: ['administer'],
      reason: 'Tentative interdite.'
    });
    assert.equal(selfRegistration.status, 403);
    assert.equal(selfRegistration.body.code, 'CATALOGUE_SELF_ADMINISTRATION_FORBIDDEN');
    const selfGrant = await api(contributor.runtime, `/curator/registrars/${contributorRegistrarId}/permissions`, 'POST', {
      permission: 'administer', status: 'active', reason: 'Auto-attribution interdite.'
    });
    assert.equal(selfGrant.status, 403);
    assert.equal(selfGrant.body.code, 'CATALOGUE_REGISTRAR_FORBIDDEN');
    const contributorSession = await api(contributor.runtime, '/curator/session');
    assert.deepEqual(contributorSession.body.registrar.permissions, ['contribute']);
    assert.ok(contributorSession.body.lessons.some(lesson => lesson.lessonId === LESSON_ID));
  });

  await t.test('soumission privée sans publication automatique ni identifiants privés dans la réponse', async () => {
    const source = await publishPersonalQuiz(contributor.runtime, contributor.profileId, 'private-source-m174');
    const response = await api(contributor.runtime, '/curator/contributions', 'POST', {
      ...contributionInput(source, 'calcul-curator-m174'),
      registrarId: ROOT,
      accountId: root.principal.accountId,
      status: 'published',
      publishedQuizId: 'catalogue-forged'
    });
    assert.equal(response.status, 201, JSON.stringify(response.body));
    firstSubmission = response.body.contribution;
    assert.equal(firstSubmission.status, 'pending');
    assert.equal(firstSubmission.publishedQuizId, null);
    assert.equal(firstSubmission.registrar.registrarId, contributorRegistrarId);
    assert.equal(firstSubmission.reviews.length, 2);
    assert.ok(firstSubmission.reviews.every(review => review.status === 'pending'));
    assert.match(firstSubmission.sourcePayloadHash, /^[a-f0-9]{64}$/);
    const serialized = JSON.stringify(response.body);
    for (const privateValue of [
      root.principal.accountId, contributor.principal.accountId, contributor.familyId,
      contributor.profileId, 'private-source-m174', source.quizVersion
    ]) {
      assert.equal(serialized.includes(privateValue), false, privateValue);
    }
    assert.equal(serialized.includes('contributorAccountId'), false);
    assert.equal(serialized.includes('sourceQuizId'), false);
    const authorizations = await sql`
      select 1 from flamquiz.catalogue_quiz_authorizations where editorial_key = 'calcul-curator-m174'
    `;
    assert.equal(authorizations.length, 0);
    const stored = await sql`
      select contributor_account_id, registrar_id, status from flamquiz.catalogue_submissions
      where submission_id = ${firstSubmission.submissionId}
    `;
    assert.equal(stored[0].contributor_account_id, contributor.principal.accountId);
    assert.equal(stored[0].registrar_id, contributorRegistrarId);
    assert.equal(stored[0].status, 'pending');
  });

  await t.test('filtres, états vides et isolation des contributions entre familles', async () => {
    const otherSource = await publishPersonalQuiz(root.runtime, root.profileId, 'other-private-m174');
    otherSubmission = await submit(root.runtime, otherSource, 'autre-contribution-privee-m174');
    const ownList = await api(contributor.runtime, '/curator/contributions');
    assert.equal(ownList.status, 200);
    assert.deepEqual(ownList.body.contributions.map(item => item.submissionId), [firstSubmission.submissionId]);
    assert.equal((await api(contributor.runtime, `/curator/contributions/${otherSubmission.submissionId}`)).status, 403);
    const independentDetail = await api(validator.runtime, `/curator/contributions/${firstSubmission.submissionId}`);
    assert.equal(independentDetail.status, 200);
    assert.equal(independentDetail.body.contribution.payload.questions.length, 2);
    const pending = await api(root.runtime, '/curator/contributions?status=pending');
    assert.equal(pending.status, 200);
    assert.equal(pending.body.contributions.length, 2);
    const lesson = await api(root.runtime, `/curator/contributions?lessonId=${encodeURIComponent(LESSON_ID)}`);
    assert.equal(lesson.body.contributions.length, 2);
    const empty = await api(root.runtime, '/curator/contributions?from=2999-01-01T00%3A00%3A00.000Z');
    assert.deepEqual(empty.body.contributions, []);
    assert.equal((await api(root.runtime, '/curator/contributions?status=forged')).status, 400);
    const malformed = await api(root.runtime, '/curator/contributions/------------------------------------');
    assert.equal(malformed.status, 400);
    assert.equal(malformed.body.code, 'CATALOGUE_SUBMISSION_INVALID');
  });

  await t.test('conflit contributeur, validateur falsifié et preuves automatisées insuffisantes', async () => {
    await grant(root, contributor, contributorRegistrarId, 'validate_human');
    const conflict = await review(contributor.runtime, firstSubmission.submissionId, 'q1');
    assert.equal(conflict.status, 403);
    assert.equal(conflict.body.code, 'CATALOGUE_CONFLICT_OF_INTEREST');
    await grant(root, contributor, contributorRegistrarId, 'validate_human', 'revoked');
    const forbidden = await review(contributor.runtime, firstSubmission.submissionId, 'q1');
    assert.equal(forbidden.status, 403);
    assert.equal(forbidden.body.code, 'CATALOGUE_REGISTRAR_FORBIDDEN');
    const approved = await review(validator.runtime, firstSubmission.submissionId, 'q1', 'approved', {
      validatorId: ROOT,
      registrarId: ROOT,
      validatorAccountId: root.principal.accountId
    });
    assert.equal(approved.status, 201, JSON.stringify(approved.body));
    const latest = approved.body.contribution.reviews.filter(item => item.sourceQuestionId === 'q1').at(-1);
    assert.equal(latest.validator.registrarId, validatorRegistrarId);
    assert.equal(latest.status, 'approved');
    const stored = await sql`
      select validator_id from flamquiz.catalogue_submission_reviews
      where review_id = ${latest.reviewId}
    `;
    assert.equal(stored[0].validator_id, validatorRegistrarId);
    const insufficient = automatedEvidence();
    insufficient.sources = insufficient.sources.slice(0, 1);
    const refused = await review(validator.runtime, firstSubmission.submissionId, 'q2', 'approved', {
      method: 'automated', evidence: insufficient
    });
    assert.equal(refused.status, 422);
    assert.equal(refused.body.code, 'CATALOGUE_INSUFFICIENT_INDEPENDENT_SOURCES');
    const afterRefusal = await api(validator.runtime, `/curator/contributions/${firstSubmission.submissionId}`);
    assert.equal(afterRefusal.body.contribution.reviews.filter(item => item.sourceQuestionId === 'q2').at(-1).status, 'pending');
  });

  await t.test('publication explicite partielle, partage entre familles et rejeu idempotent', async () => {
    const badConfirmation = await api(validator.runtime, `/curator/contributions/${firstSubmission.submissionId}/publish`, 'POST', {
      confirmation: 'OUI'
    });
    assert.equal(badConfirmation.status, 400);
    const published = await api(validator.runtime, `/curator/contributions/${firstSubmission.submissionId}/publish`, 'POST', {
      confirmation: 'PUBLIER'
    });
    assert.equal(published.status, 200, JSON.stringify(published.body));
    assert.equal(published.body.duplicate, false);
    firstVariant = published.body.quiz;
    assert.equal(firstVariant.questions.length, 1);
    assert.equal(firstVariant.contentScope, 'official');
    assert.equal(published.body.submission.status, 'published');
    const maps = await sql`
      select question_map from flamquiz.catalogue_quiz_authorizations
      where quiz_id = ${firstVariant.quizId} and quiz_version = ${firstVariant.quizVersion}
    `;
    assert.equal(maps[0].question_map.length, 1);
    assert.equal(maps[0].question_map[0].sourceQuestionId, 'q1');
    const validations = await sql`
      select status, question_id from flamquiz.catalogue_question_validations
      where quiz_id = ${firstVariant.quizId} and quiz_version = ${firstVariant.quizVersion}
      order by validation_id
    `;
    assert.equal(validations.length, 2);
    assert.equal(validations.filter(row => row.status === 'approved').length, 1);
    assert.equal(validations.filter(row => row.status === 'pending' && row.question_id === null).length, 1);
    for (const current of [root, contributor]) {
      const quizzes = await authorisedQuizzes(current.runtime, current.profileId);
      const official = quizzes.find(quiz => quiz.quizId === firstVariant.quizId && quiz.quizVersion === firstVariant.quizVersion);
      assert.ok(official);
      assert.deepEqual(official, firstVariant);
      assert.equal(JSON.stringify(official).includes(current.familyId), false);
      assert.equal(JSON.stringify(official).includes(current.profileId), false);
    }
    const before = await sql`select count(*)::int as count from flamquiz.catalogue_contributions`;
    const duplicate = await api(validator.runtime, `/curator/contributions/${firstSubmission.submissionId}/publish`, 'POST', {
      confirmation: 'PUBLIER'
    });
    assert.equal(duplicate.status, 200);
    assert.equal(duplicate.body.duplicate, true);
    const after = await sql`select count(*)::int as count from flamquiz.catalogue_contributions`;
    assert.equal(after[0].count, before[0].count);
  });

  await t.test('modification éditoriale dans une nouvelle version immuable', async () => {
    const source = await publishPersonalQuiz(contributor.runtime, contributor.profileId, 'private-revised-m174');
    const input = contributionInput(source, 'calcul-curator-m174');
    input.payload = {
      ...input.payload,
      questions: input.payload.questions.map((question, index) => index === 0
        ? { ...question, why: 'Explication éditorialement révisée et relue.' }
        : question)
    };
    const created = await api(contributor.runtime, '/curator/contributions', 'POST', input);
    assert.equal(created.status, 201, JSON.stringify(created.body));
    revisedSubmission = created.body.contribution;
    for (const questionId of ['q1', 'q2']) {
      const response = await review(validator.runtime, revisedSubmission.submissionId, questionId);
      assert.equal(response.status, 201, JSON.stringify(response.body));
    }
    const published = await api(validator.runtime, `/curator/contributions/${revisedSubmission.submissionId}/publish`, 'POST', {
      confirmation: 'PUBLIER'
    });
    assert.equal(published.status, 200, JSON.stringify(published.body));
    revisedVariant = published.body.quiz;
    assert.equal(revisedVariant.quizId, firstVariant.quizId);
    assert.notEqual(revisedVariant.quizVersion, firstVariant.quizVersion);
    assert.equal(revisedVariant.questions.length, 2);
    const versions = await sql`
      select quiz_version, payload_hash, content_hash from flamquiz.catalogue_quiz_authorizations
      where quiz_id = ${firstVariant.quizId} order by quiz_version
    `;
    assert.equal(versions.length, 2);
    assert.ok(versions.every(row => /^[a-f0-9]{64}$/.test(row.payload_hash) && /^[a-f0-9]{64}$/.test(row.content_hash)));
    const old = (await authorisedQuizzes(root.runtime, root.profileId))
      .find(quiz => quiz.quizId === firstVariant.quizId && quiz.quizVersion === firstVariant.quizVersion);
    assert.deepEqual(old, firstVariant);
  });

  await t.test('révocation globale, historique des tentatives et révocation de question en variante entière', async () => {
    await completeVariant(root.runtime, root.profileId, firstVariant, 'm174-root');
    await completeVariant(contributor.runtime, contributor.profileId, firstVariant, 'm174-contributor');
    const revoked = await api(validator.runtime,
      `/curator/authorizations/${firstVariant.quizId}/${firstVariant.quizVersion}/revoke`, 'POST', {
        confirmation: 'REVOQUER', reason: 'Retrait éditorial global contrôlé M174.'
      });
    assert.equal(revoked.status, 200, JSON.stringify(revoked.body));
    for (const current of [root, contributor]) {
      const quizzes = await authorisedQuizzes(current.runtime, current.profileId);
      assert.equal(quizzes.some(quiz => quiz.quizId === firstVariant.quizId && quiz.quizVersion === firstVariant.quizVersion), false);
      assert.equal(quizzes.some(quiz => quiz.quizId === revisedVariant.quizId && quiz.quizVersion === revisedVariant.quizVersion), true);
    }
    const attempts = await sql`
      select family_id, profile_id from flamquiz.attempts where quiz_id = ${firstVariant.quizId}
      order by family_id
    `;
    assert.equal(attempts.length, 2);
    for (const current of [root, contributor]) {
      const snapshot = await current.runtime.getProfileSnapshot(current.profileId, 'm153');
      assert.equal(snapshot.snapshot.data.history.filter(entry => entry.quizId === firstVariant.quizId).length, 1);
    }
    const questionRevoked = await review(validator.runtime, revisedSubmission.submissionId, 'q1', 'revoked');
    assert.equal(questionRevoked.status, 201, JSON.stringify(questionRevoked.body));
    assert.equal(questionRevoked.body.contribution.status, 'revoked');
    assert.match(questionRevoked.body.contribution.reviewNote, /variante officielle entière est indisponible/);
    for (const current of [root, contributor]) {
      const quizzes = await authorisedQuizzes(current.runtime, current.profileId);
      assert.equal(quizzes.some(quiz => quiz.quizId === revisedVariant.quizId && quiz.quizVersion === revisedVariant.quizVersion), false);
    }
    const remainingAttempts = await sql`select 1 from flamquiz.attempts where quiz_id = ${firstVariant.quizId}`;
    assert.equal(remainingAttempts.length, 2);
  });

  await t.test('double publication concurrente sans double autorisation', async () => {
    const source = await publishPersonalQuiz(contributor.runtime, contributor.profileId, 'private-concurrent-m174');
    const submission = await submit(contributor.runtime, source, 'calcul-concurrent-m174');
    for (const questionId of ['q1', 'q2']) {
      assert.equal((await review(validator.runtime, submission.submissionId, questionId)).status, 201);
    }
    const responses = await Promise.all([
      api(validator.runtime, `/curator/contributions/${submission.submissionId}/publish`, 'POST', { confirmation: 'PUBLIER' }),
      api(validator.runtime, `/curator/contributions/${submission.submissionId}/publish`, 'POST', { confirmation: 'PUBLIER' })
    ]);
    assert.ok(responses.every(response => response.status === 200), JSON.stringify(responses));
    assert.deepEqual(responses.map(response => response.body.duplicate).sort(), [false, true]);
    const authorizations = await sql`
      select quiz_id, quiz_version from flamquiz.catalogue_quiz_authorizations
      where editorial_key = 'calcul-concurrent-m174'
    `;
    assert.equal(authorizations.length, 1);
    const stored = await sql`
      select status, published_contribution_id from flamquiz.catalogue_submissions
      where submission_id = ${submission.submissionId}
    `;
    assert.equal(stored[0].status, 'published');
    assert.ok(stored[0].published_contribution_id);
  });

  await t.test('validation automatisée corroborée, sources dépendantes, contradictions et expiration', async () => {
    const source = await publishPersonalQuiz(contributor.runtime, contributor.profileId, 'private-automated-m174');
    const submission = await submit(contributor.runtime, source, 'calcul-automated-m174');
    const dependent = automatedEvidence();
    dependent.sources[1] = { ...dependent.sources[1], url: dependent.sources[0].url, independenceGroup: dependent.sources[0].independenceGroup };
    const dependentResponse = await review(validator.runtime, submission.submissionId, 'q1', 'approved', {
      method: 'automated', evidence: dependent
    });
    assert.equal(dependentResponse.status, 422);
    assert.equal(dependentResponse.body.code, 'CATALOGUE_INSUFFICIENT_INDEPENDENT_SOURCES');
    const contradictory = automatedEvidence();
    contradictory.contradictions = 'present';
    const contradictionResponse = await review(validator.runtime, submission.submissionId, 'q1', 'approved', {
      method: 'automated', evidence: contradictory
    });
    assert.equal(contradictionResponse.status, 422);
    assert.equal(contradictionResponse.body.code, 'CATALOGUE_HUMAN_VALIDATION_REQUIRED');
    for (const questionId of ['q1', 'q2']) {
      const approved = await review(validator.runtime, submission.submissionId, questionId, 'approved', {
        method: 'automated', evidence: automatedEvidence()
      });
      assert.equal(approved.status, 201, JSON.stringify(approved.body));
    }
    const published = await api(validator.runtime, `/curator/contributions/${submission.submissionId}/publish`, 'POST', { confirmation: 'PUBLIER' });
    assert.equal(published.status, 200, JSON.stringify(published.body));
    automatedVariant = published.body.quiz;
    assert.equal(automatedVariant.questions.length, 2);
    for (const current of [root, contributor]) {
      assert.ok((await authorisedQuizzes(current.runtime, current.profileId))
        .some(quiz => quiz.quizId === automatedVariant.quizId && quiz.quizVersion === automatedVariant.quizVersion));
    }
    const expiringSource = await publishPersonalQuiz(contributor.runtime, contributor.profileId, 'private-expiring-m174');
    const expiring = await submit(contributor.runtime, expiringSource, 'calcul-expiring-m174');
    const shortLived = await review(validator.runtime, expiring.submissionId, 'q1', 'approved', {
      method: 'automated', evidence: automatedEvidence(), expiresAt: new Date(Date.now() + 2000).toISOString()
    });
    assert.equal(shortLived.status, 201, JSON.stringify(shortLived.body));
    assert.equal((await review(validator.runtime, expiring.submissionId, 'q2')).status, 201);
    await new Promise(resolve => setTimeout(resolve, 2200));
    const expiringPublished = await api(validator.runtime, `/curator/contributions/${expiring.submissionId}/publish`, 'POST', { confirmation: 'PUBLIER' });
    assert.equal(expiringPublished.status, 200, JSON.stringify(expiringPublished.body));
    assert.equal(expiringPublished.body.quiz.questions.length, 1);
    const expiringMap = await sql`
      select question_map from flamquiz.catalogue_quiz_authorizations
      where quiz_id = ${expiringPublished.body.quiz.quizId} and quiz_version = ${expiringPublished.body.quiz.quizVersion}
    `;
    assert.deepEqual(expiringMap[0].question_map.map(item => item.sourceQuestionId), ['q2']);
  });

  await t.test('les décisions concurrentes ne permettent pas une validation obsolète à la publication', async () => {
    const source = await publishPersonalQuiz(contributor.runtime, contributor.profileId, 'private-review-race-m174');
    const submission = await submit(contributor.runtime, source, 'calcul-review-race-m174');
    assert.equal((await review(validator.runtime, submission.submissionId, 'q2')).status, 201);
    const responses = await Promise.all([
      review(validator.runtime, submission.submissionId, 'q1', 'approved'),
      review(validator.runtime, submission.submissionId, 'q1', 'rejected')
    ]);
    assert.ok(responses.every(response => response.status === 201), JSON.stringify(responses));
    const latest = await sql`
      select status from flamquiz.catalogue_submission_reviews
      where submission_id = ${submission.submissionId} and source_question_id = 'q1'
      order by review_id desc limit 1
    `;
    const published = await api(validator.runtime, `/curator/contributions/${submission.submissionId}/publish`, 'POST', { confirmation: 'PUBLIER' });
    assert.equal(published.status, 200, JSON.stringify(published.body));
    const maps = await sql`
      select question_map from flamquiz.catalogue_quiz_authorizations
      where quiz_id = ${published.body.quiz.quizId} and quiz_version = ${published.body.quiz.quizVersion}
    `;
    const expected = latest[0].status === 'approved' ? ['q1', 'q2'] : ['q2'];
    assert.deepEqual(maps[0].question_map.map(item => item.sourceQuestionId), expected);
  });

  await t.test('désactivation, réactivation sans permissions automatiques et audit assaini', async () => {
    const deactivated = await api(validator.runtime, `/curator/registrars/${validatorRegistrarId}/status`, 'POST', {
      status: 'revoked', reason: 'Auto-désactivation refusée.'
    });
    assert.equal(deactivated.status, 403);
    const rootDeactivation = await api(root.runtime, `/curator/registrars/${validatorRegistrarId}/status`, 'POST', {
      status: 'revoked', reason: 'Suspension contrôlée des habilitations.'
    });
    assert.equal(rootDeactivation.status, 200, JSON.stringify(rootDeactivation.body));
    assert.equal((await api(validator.runtime, '/curator/session')).body.access, false);
    assert.equal((await api(validator.runtime, '/curator/contributions')).status, 403);
    for (const current of [root, contributor]) {
      assert.equal((await authorisedQuizzes(current.runtime, current.profileId))
        .some(quiz => quiz.quizId === automatedVariant.quizId && quiz.quizVersion === automatedVariant.quizVersion), false);
    }
    const reactivated = await api(root.runtime, `/curator/registrars/${validatorRegistrarId}/status`, 'POST', {
      status: 'active'
    });
    assert.equal(reactivated.status, 200, JSON.stringify(reactivated.body));
    const session = await api(validator.runtime, '/curator/session');
    assert.equal(session.body.access, true);
    assert.deepEqual(session.body.registrar.permissions, []);
    assert.equal((await api(validator.runtime, '/curator/contributions')).status, 403);
    const stillForbidden = await review(validator.runtime, revisedSubmission.submissionId, 'q2', 'revoked');
    assert.equal(stillForbidden.status, 403);
    const registrars = await api(root.runtime, '/curator/registrars');
    assert.equal(registrars.status, 200);
    assert.equal(JSON.stringify(registrars.body).includes(validator.principal.accountId), false);
    const audit = await api(root.runtime, '/curator/audit?limit=100');
    assert.equal(audit.status, 200, JSON.stringify(audit.body));
    const eventTypes = new Set(audit.body.events.map(event => event.eventType));
    for (const eventType of [
      'catalogue.registrar.registered', 'catalogue.permission.granted', 'catalogue.permission.revoked',
      'catalogue.submission.submitted', 'catalogue.submission.published', 'catalogue.authorization.revoked',
      'catalogue.registrar.deactivated', 'catalogue.registrar.activated'
    ]) assert.ok(eventTypes.has(eventType), eventType);
    const serialized = JSON.stringify(audit.body);
    for (const current of [root, contributor, validator, ordinary]) {
      assert.equal(serialized.includes(current.principal.accountId), false);
      assert.equal(serialized.includes(current.familyId), false);
      assert.equal(serialized.includes(current.profileId), false);
    }
    assert.equal(Object.hasOwn(audit.body.events[0], 'account_id'), false);
  });

  await t.test('RLS, privilèges publics et immutabilité des preuves', async () => {
    const privileges = await sql`
      select
        has_table_privilege('anon', 'flamquiz.catalogue_submissions', 'SELECT') as anon_submissions,
        has_table_privilege('authenticated', 'flamquiz.catalogue_submissions', 'SELECT') as authenticated_submissions,
        has_table_privilege('anon', 'flamquiz.catalogue_submission_reviews', 'SELECT') as anon_reviews,
        has_table_privilege('authenticated', 'flamquiz.catalogue_submission_reviews', 'SELECT') as authenticated_reviews
    `;
    assert.deepEqual(privileges[0], {
      anon_submissions: false,
      authenticated_submissions: false,
      anon_reviews: false,
      authenticated_reviews: false
    });
    await assert.rejects(() => sql`
      update flamquiz.catalogue_submissions
      set source_payload = jsonb_set(source_payload, '{title}', '"Falsification"')
      where submission_id = ${firstSubmission.submissionId}
    `, /immutable/);
    await assert.rejects(() => sql`
      update flamquiz.catalogue_submission_reviews set reason = 'Falsification'
      where submission_id = ${firstSubmission.submissionId}
    `, /append-only/);
  });
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createApp } from '../../backend/src/app.js';
import { createDatabase } from '../../backend/src/db.js';
import {
  envValue, createParent, makeRuntime, requestHeaders,
  authorisedQuizzes, completeVariant, seedRootRegistrar, PASSWORD
} from './catalogue-helpers.js';
import {
  M175_LESSON_ID, M175_SYNTHETIC_MARKER,
  createM175SyntheticSubmission, createM175SyntheticEvidence
} from '../fixtures/m175/synthetic-quiz.js';

const SUPABASE_URL = envValue('SUPABASE_URL', 'API_URL').replace(/\/$/, '');
const SERVICE_KEY = envValue('SUPABASE_SERVICE_ROLE_KEY', 'SERVICE_ROLE_KEY', 'SECRET_KEY');
const ANON_KEY = envValue('SUPABASE_ANON_KEY', 'SUPABASE_PUBLISHABLE_KEY', 'ANON_KEY');
const DATABASE_URL = envValue('DATABASE_URL', 'DB_URL');
const PEPPER = process.env.PIN_PEPPER || 'm175-local-test-pepper-0123456789';

assert.ok(SUPABASE_URL && SERVICE_KEY && ANON_KEY && DATABASE_URL, 'environnement L3 M175 incomplet');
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
  const email = `m175-${label}-${suffix}@example.test`;
  await createParent(SUPABASE_URL, SERVICE_KEY, email);
  const currentRuntime = runtime();
  await currentRuntime.signIn(email, PASSWORD);
  await currentRuntime.enrollDevice(`l3-m175-${label}-${suffix}`);
  const family = await currentRuntime.createFamily(`Famille synthèse M175 ${label}`);
  const profile = await currentRuntime.createProfile(`Profil synthèse ${label}`, family.snapshot.revision, '6e');
  const profileId = profile.profile.profile_id;
  const principal = await principalFor(currentRuntime, profileId);
  return { runtime: currentRuntime, email, familyId: family.family.family_id, profileId, principal };
}

async function officialFor(current, variant) {
  const quizzes = await authorisedQuizzes(current.runtime, current.profileId);
  return quizzes.find(quiz => quiz.quizId === variant.quizId && quiz.quizVersion === variant.quizVersion);
}

async function historyAndProgression(current, quizId) {
  const response = await current.runtime.getProfileSnapshot(current.profileId, 'm153');
  const snapshot = response.snapshot;
  return {
    revision: snapshot.revision,
    data: snapshot.data,
    history: snapshot.data.history.filter(entry => entry.quizId === quizId),
    lesson: snapshot.data.progression.lessons.find(entry => entry.lessonId === M175_LESSON_ID)
  };
}

test('M175 — leçon synthétique jouable, deux familles isolées et révocation globale', async t => {
  const suffix = Date.now();
  const rootRegistrarId = `root-m175-${suffix}`;
  const editorialKey = `m175-synthetic-do-not-publish-${suffix}`;
  let familyA;
  let familyB;
  let submission;
  let variant;
  let aiBaseline;

  await t.test('le dossier réel reste pendant et la fixture synthétique est seule soumise', async () => {
    const dossier = JSON.parse(await readFile(new URL('../../reports/m175/solides-volumes.revue-humaine.json', import.meta.url), 'utf8'));
    assert.equal(dossier.proposedQuestions.length, 8);
    assert.ok(dossier.proposedQuestions.every(question => question.status === 'pending_human_review'
      && question.humanReview.decision === null && question.rights.rightsConfirmed === false));
    assert.equal(dossier.publication.submittedToCurator, false);
    assert.equal(dossier.publication.officiallyPublished, false);

    familyA = await createFamilyRuntime('a', suffix);
    familyB = await createFamilyRuntime('b', suffix);
    assert.notEqual(familyA.familyId, familyB.familyId);
    assert.notEqual(familyA.profileId, familyB.profileId);
    aiBaseline = (await sql`select count(*)::int as count from flamquiz.ai_generations`)[0].count;
    await seedRootRegistrar(sql, familyA.principal, rootRegistrarId);
    const registration = await familyA.runtime.registerCuratorRegistrar({
      email: familyB.email,
      displayName: 'Validateur technique synthétique M175 B',
      permissions: ['validate_human', 'revoke', 'administer'],
      reason: 'Revue indépendante de la fixture synthétique dans la stack jetable M175.'
    });
    assert.ok(registration.registrar.registrarId);

    const input = createM175SyntheticSubmission(editorialKey);
    assert.ok(input.payload.title.startsWith(M175_SYNTHETIC_MARKER));
    assert.equal(JSON.stringify(input).includes('m175-solides-q'), false);
    const response = await familyA.runtime.submitCuratorContribution(input);
    submission = response.contribution;
    assert.equal(submission.status, 'pending');
    assert.equal(submission.lessonId, M175_LESSON_ID);
    assert.equal(submission.publishedQuizId, null);
    assert.equal(submission.reviews.length, 2);
    assert.ok(submission.reviews.every(review => review.status === 'pending'));
    const authorizations = await sql`
      select 1 from flamquiz.catalogue_quiz_authorizations where editorial_key = ${editorialKey}
    `;
    assert.equal(authorizations.length, 0, 'la soumission ne publie rien automatiquement');
  });

  await t.test('la famille B relit et publie la même version technique pour les deux familles', async () => {
    for (const sourceQuestionId of ['q1', 'q2']) {
      const response = await familyB.runtime.reviewCuratorQuestion(submission.submissionId, {
        sourceQuestionId,
        decision: 'approved',
        method: 'human',
        evidence: createM175SyntheticEvidence(),
        pedagogicalNote: 'Revue technique de la fixture synthétique uniquement ; aucune validation du dossier réel.'
      });
      assert.equal(response.contribution.reviews.filter(review => review.sourceQuestionId === sourceQuestionId).at(-1).status, 'approved');
    }
    const published = await familyB.runtime.publishCuratorContribution(submission.submissionId, 'PUBLIER');
    assert.equal(published.duplicate, false);
    variant = published.quiz;
    assert.equal(variant.lessonId, M175_LESSON_ID);
    assert.equal(variant.contentScope, 'official');
    assert.equal(variant.questions.length, 2);
    assert.ok(variant.title.startsWith(M175_SYNTHETIC_MARKER));

    const officialA = await officialFor(familyA, variant);
    const officialB = await officialFor(familyB, variant);
    assert.ok(officialA && officialB);
    assert.equal(officialA.quizId, officialB.quizId);
    assert.equal(officialA.quizVersion, officialB.quizVersion);
    assert.deepEqual(officialA, officialB);
    assert.deepEqual(officialA, variant);
    for (const quiz of [officialA, officialB]) {
      for (const key of ['familyId', 'profileId', 'registrarId', 'contributionId', 'contributorAccountId', 'sourceQuizId', 'sourceQuizVersion', 'editorialKey']) {
        assert.equal(Object.hasOwn(quiz, key), false, key);
      }
    }
    const copies = await sql`select 1 from flamquiz.quiz_versions where quiz_id = ${variant.quizId}`;
    assert.equal(copies.length, 0, 'aucune copie par famille du contenu officiel');
    const global = await sql`
      select quiz_id, quiz_version from flamquiz.catalogue_quiz_authorizations
      where quiz_id = ${variant.quizId} and quiz_version = ${variant.quizVersion}
    `;
    assert.equal(global.length, 1);
    await assert.rejects(() => familyA.runtime.putProfileDocument(familyA.profileId, variant.quizId, {
      ...variant,
      best: variant.questions.length
    }, 0), error => error?.status === 403 && error?.code === 'CATALOGUE_IDENTITY_RESERVED');
    const privateCopies = await sql`
      select 1 from flamquiz.profile_documents
      where family_id = ${familyA.familyId} and profile_id = ${familyA.profileId} and document_id = ${variant.quizId}
    `;
    assert.equal(privateCopies.length, 0, 'aucun document privé ne peut copier le quiz officiel');
  });

  await t.test('les tentatives, résultats, snapshots et progressions restent privés dans les deux sens', async () => {
    const bBefore = await historyAndProgression(familyB, variant.quizId);
    assert.equal(bBefore.history.length, 0);
    await completeVariant(familyA.runtime, familyA.profileId, variant, `m175-a-${suffix}`);
    const aAfter = await historyAndProgression(familyA, variant.quizId);
    const bAfterA = await historyAndProgression(familyB, variant.quizId);
    assert.equal(aAfter.history.length, 1);
    assert.equal(aAfter.history[0].familyId, familyA.familyId);
    assert.equal(aAfter.history[0].profileId, familyA.profileId);
    assert.equal(aAfter.lesson.attempts, 1);
    assert.equal(bAfterA.history.length, 0);
    assert.equal(bAfterA.revision, bBefore.revision);
    assert.deepEqual(bAfterA.data, bBefore.data, 'la progression de A ne modifie pas B');

    await completeVariant(familyB.runtime, familyB.profileId, variant, `m175-b-${suffix}`);
    const bAfter = await historyAndProgression(familyB, variant.quizId);
    const aAfterB = await historyAndProgression(familyA, variant.quizId);
    assert.equal(bAfter.history.length, 1);
    assert.equal(bAfter.history[0].familyId, familyB.familyId);
    assert.equal(bAfter.history[0].profileId, familyB.profileId);
    assert.equal(bAfter.lesson.attempts, 1);
    assert.notEqual(aAfter.history[0].attemptId, bAfter.history[0].attemptId);
    assert.equal(aAfterB.revision, aAfter.revision);
    assert.deepEqual(aAfterB.data, aAfter.data, 'la progression de B ne modifie pas A');

    const attempts = await sql`
      select family_id, profile_id, attempt_id, quiz_id, quiz_version, outcome, status
      from flamquiz.attempts where quiz_id = ${variant.quizId} order by family_id
    `;
    assert.equal(attempts.length, 2);
    assert.deepEqual(new Set(attempts.map(row => row.family_id)), new Set([familyA.familyId, familyB.familyId]));
    assert.deepEqual(new Set(attempts.map(row => row.profile_id)), new Set([familyA.profileId, familyB.profileId]));
    assert.ok(attempts.every(row => row.quiz_version === variant.quizVersion && row.status === 'completed'));
    await assert.rejects(() => familyA.runtime.getProfileSnapshot(familyB.profileId, 'm153'), error => error?.status === 403);
    await assert.rejects(() => familyB.runtime.getProfileSnapshot(familyA.profileId, 'm153'), error => error?.status === 403);
    await assert.rejects(() => familyA.runtime.getProfileDocuments(familyB.profileId), error => error?.status === 403);
    await assert.rejects(() => familyB.runtime.getProfileDocuments(familyA.profileId), error => error?.status === 403);
  });

  await t.test('révoquer une question masque toute la variante pour les deux familles sans effacer l’historique', async () => {
    const attemptsBefore = await sql`
      select family_id, profile_id, attempt_id, quiz_id, quiz_version, outcome, status
      from flamquiz.attempts where quiz_id = ${variant.quizId} order by family_id
    `;
    const aBefore = await historyAndProgression(familyA, variant.quizId);
    const bBefore = await historyAndProgression(familyB, variant.quizId);
    const revoked = await familyB.runtime.reviewCuratorQuestion(submission.submissionId, {
      sourceQuestionId: 'q1',
      decision: 'revoked',
      reason: 'Révocation technique de la fixture synthétique M175.',
      pedagogicalNote: 'Une seule question révoquée rend toute la variante indisponible selon M173.'
    });
    assert.equal(revoked.contribution.status, 'revoked');
    assert.match(revoked.contribution.reviewNote, /variante officielle entière est indisponible/);
    assert.equal(await officialFor(familyA, variant), undefined);
    assert.equal(await officialFor(familyB, variant), undefined);

    const attemptsAfter = await sql`
      select family_id, profile_id, attempt_id, quiz_id, quiz_version, outcome, status
      from flamquiz.attempts where quiz_id = ${variant.quizId} order by family_id
    `;
    assert.deepEqual(attemptsAfter, attemptsBefore);
    for (const [current, before] of [[familyA, aBefore], [familyB, bBefore]]) {
      const after = await historyAndProgression(current, variant.quizId);
      assert.equal(after.history.length, 1);
      assert.equal(after.lesson.attempts, 1);
      assert.equal(after.revision, before.revision);
      assert.deepEqual(after.data, before.data);
    }
    const snapshot = await familyB.runtime.getProfileSnapshot(familyB.profileId, 'm153');
    await assert.rejects(() => familyB.runtime.completeQuiz(familyB.profileId, {
      operationId: `op-m175-after-revocation-${suffix}`,
      attemptId: `attempt-m175-after-revocation-${suffix}`,
      quizId: variant.quizId,
      quizVersion: variant.quizVersion,
      baseRevision: snapshot.snapshot.revision,
      answers: variant.questions.map((question, index) => ({
        questionId: `q${index + 1}`,
        choiceId: question.choiceIds[question.answer]
      }))
    }), error => error?.status === 404);
    const finalAttempts = await sql`select attempt_id from flamquiz.attempts where quiz_id = ${variant.quizId}`;
    assert.equal(finalAttempts.length, 2);
    const aiFinal = (await sql`select count(*)::int as count from flamquiz.ai_generations`)[0].count;
    assert.equal(aiFinal, aiBaseline, 'aucune génération IA ni consommation associée');
    assert.ok(M175_SYNTHETIC_MARKER.includes('NE PAS PUBLIER'));
  });
});

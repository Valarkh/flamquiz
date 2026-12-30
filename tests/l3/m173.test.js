import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../../backend/src/app.js';
import { createDatabase } from '../../backend/src/db.js';
import {
  registerCatalogueQuizAuthorization,
  appendCatalogueQuestionValidation,
  revokeCatalogueQuizAuthorization
} from '../../backend/src/catalogue-authorizations.js';
import {
  registerCatalogueRegistrar,
  setCatalogueRegistrarPermission,
  revokeCatalogueRegistrar
} from '../../backend/src/catalogue-registrars.js';
import {
  envValue, createParent, makeRuntime, requestHeaders, publishPersonalQuiz,
  approved, registrationInput, authorisedQuizzes, completeVariant, seedRootRegistrar,
  automatedEvidence, technicalQuestions, PASSWORD, LESSON_ID
} from './catalogue-helpers.js';

const SUPABASE_URL = envValue('SUPABASE_URL', 'API_URL').replace(/\/$/, '');
const SERVICE_KEY = envValue('SUPABASE_SERVICE_ROLE_KEY', 'SERVICE_ROLE_KEY', 'SECRET_KEY');
const ANON_KEY = envValue('SUPABASE_ANON_KEY', 'SUPABASE_PUBLISHABLE_KEY', 'ANON_KEY');
const DATABASE_URL = envValue('DATABASE_URL', 'DB_URL');
const PEPPER = process.env.PIN_PEPPER || 'm173-local-test-pepper-0123456789';
const ROOT = 'root-a';
const CONTRIBUTOR = 'contributor-b';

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
  const email = `m173-${label}-${suffix}@example.test`;
  await createParent(SUPABASE_URL, SERVICE_KEY, email);
  const currentRuntime = runtime();
  await currentRuntime.signIn(email, PASSWORD);
  await currentRuntime.enrollDevice(`l3-m173-${label}`);
  const family = await currentRuntime.createFamily(`Famille ${label} M173`);
  const profile = await currentRuntime.createProfile(`Profil ${label}`, family.snapshot.revision, '6e');
  const profileId = profile.profile.profile_id;
  const principal = await principalFor(currentRuntime, profileId);
  return { runtime: currentRuntime, familyId: family.family.family_id, profileId, principal };
}

test('M173 — catalogue officiel partagé, contributions privées et registrateurs habilités', async t => {
  const suffix = Date.now();
  let a;
  let b;
  let sharedVariant;
  let partialVariant;
  let expiringVariant;
  let permissionVariant;
  let sourceA;
  let sourceB;

  await t.test('deux familles réelles et un registrateur limité sont créées', async () => {
    a = await createFamilyRuntime('a', suffix);
    b = await createFamilyRuntime('b', suffix);
    await seedRootRegistrar(sql, a.principal, ROOT);
    await registerCatalogueRegistrar(sql, a.principal, {
      actorRegistrarId: ROOT,
      registrarId: CONTRIBUTOR,
      accountId: b.principal.accountId,
      displayName: 'Contributeur famille B',
      permissions: ['contribute', 'validate_human', 'validate_automated']
    });
    await assert.rejects(() => registerCatalogueRegistrar(sql, b.principal, {
      actorRegistrarId: CONTRIBUTOR,
      registrarId: 'self-admin',
      accountId: b.principal.accountId,
      displayName: 'Auto-administration interdite',
      permissions: ['administer']
    }), error => error?.code === 'CATALOGUE_REGISTRAR_FORBIDDEN');
    await assert.rejects(() => setCatalogueRegistrarPermission(sql, b.principal, {
      actorRegistrarId: CONTRIBUTOR,
      registrarId: CONTRIBUTOR,
      permission: 'revoke',
      status: 'active'
    }), error => error?.code === 'CATALOGUE_REGISTRAR_FORBIDDEN');
  });

  await t.test('les deux familles lisent le même contenu officiel sans copie privée', async () => {
    sourceA = await publishPersonalQuiz(a.runtime, a.profileId, 'personal-a-m173');
    const registration = await registerCatalogueQuizAuthorization(sql, a.principal,
      registrationInput(sourceA, ROOT, 'calcul-commun-m173', [approved('human', ROOT), approved('human', ROOT)])
    );
    sharedVariant = registration.quiz;
    const quizzesA = await authorisedQuizzes(a.runtime, a.profileId);
    const quizzesB = await authorisedQuizzes(b.runtime, b.profileId);
    const sharedA = quizzesA.find(quiz => quiz.quizId === sharedVariant.quizId);
    const sharedB = quizzesB.find(quiz => quiz.quizId === sharedVariant.quizId);
    assert.ok(sharedA && sharedB);
    assert.equal(sharedA.quizVersion, sharedB.quizVersion);
    assert.deepEqual(sharedA, sharedB);
    assert.equal(sharedA.contentScope, 'official');
    for (const key of ['familyId', 'profileId', 'registrarId', 'contributionId', 'contributorAccountId', 'sourceQuizId', 'sourceQuizVersion', 'editorialKey']) {
      assert.equal(Object.hasOwn(sharedA, key), false, key);
      assert.equal(Object.hasOwn(sharedB, key), false, key);
    }
    const copies = await sql`select family_id, profile_id from flamquiz.quiz_versions where quiz_id = ${sharedVariant.quizId}`;
    assert.equal(copies.length, 0);
    const globalRows = await sql`select quiz_id, quiz_version from flamquiz.catalogue_quiz_authorizations where quiz_id = ${sharedVariant.quizId}`;
    assert.equal(globalRows.length, 1);
  });

  await t.test('une seconde contribution identique déduplique et les documents restent privés', async () => {
    sourceB = await publishPersonalQuiz(b.runtime, b.profileId, 'personal-b-m173');
    const registration = await registerCatalogueQuizAuthorization(sql, b.principal,
      registrationInput(sourceB, CONTRIBUTOR, 'calcul-commun-m173', [approved('human', CONTRIBUTOR), approved('human', CONTRIBUTOR)])
    );
    assert.equal(registration.duplicate, true);
    assert.equal(registration.quiz.quizId, sharedVariant.quizId);
    assert.equal(registration.quiz.quizVersion, sharedVariant.quizVersion);
    const authorizations = await sql`select quiz_id from flamquiz.catalogue_quiz_authorizations where quiz_id = ${sharedVariant.quizId}`;
    const contributions = await sql`
      select c.contribution_id from flamquiz.catalogue_contributions c
      join flamquiz.catalogue_quiz_authorizations a on a.contribution_id = c.contribution_id
      where a.quiz_id = ${sharedVariant.quizId}
    `;
    const allContributions = await sql`
      select contribution_id from flamquiz.catalogue_contributions
      where contributor_account_id = ${a.principal.accountId} or contributor_account_id = ${b.principal.accountId}
    `;
    assert.equal(authorizations.length, 1);
    assert.equal(contributions.length, 1);
    assert.equal(allContributions.length, 2);
    await assert.rejects(() => a.runtime.getProfileDocuments(b.profileId), error => error?.status === 403);
    await assert.rejects(() => b.runtime.getProfileDocuments(a.profileId), error => error?.status === 403);
    const documentsA = await a.runtime.getProfileDocuments(a.profileId);
    const documentsB = await b.runtime.getProfileDocuments(b.profileId);
    assert.equal(documentsA.documents.some(document => document.id === 'personal-b-m173'), false);
    assert.equal(documentsB.documents.some(document => document.id === 'personal-a-m173'), false);
    assert.equal(documentsA.documents.some(document => document.id === sharedVariant.quizId), false);
    assert.equal(documentsB.documents.some(document => document.id === sharedVariant.quizId), false);
  });

  await t.test('identité éditoriale stable et nouvelle version sans altération de l’ancienne', async () => {
    const initial = await registerCatalogueQuizAuthorization(sql, a.principal,
      registrationInput(sourceA, ROOT, 'calcul-versionne-m173', [approved('human', ROOT), approved('human', ROOT)])
    );
    const published = await a.runtime.publishQuizVersion(a.profileId, {
      quizId: 'personal-a-m173',
      chapterId: 'nombres-et-calculs',
      title: 'Calcul révisé',
      subject: 'Maths',
      level: '6e',
      lessonId: LESSON_ID,
      quizType: 'training',
      questions: technicalQuestions(2)
    });
    const documents = await a.runtime.getProfileDocuments(a.profileId);
    const personal = documents.documents.find(document => document.id === 'personal-a-m173');
    const revisedPayload = {
      ...sourceA.payload,
      quizVersion: published.quiz.quizVersion,
      title: 'Calcul révisé',
      questions: sourceA.payload.questions.map((question, index) => index === 0
        ? { ...question, why: 'Explication révisée et relue.' }
        : question)
    };
    await a.runtime.putProfileDocument(a.profileId, 'personal-a-m173', revisedPayload, personal.revision);
    const revised = await registerCatalogueQuizAuthorization(sql, a.principal,
      registrationInput({ payload: revisedPayload }, ROOT, 'calcul-versionne-m173', [approved('human', ROOT), approved('human', ROOT)])
    );
    assert.equal(revised.duplicate, false);
    assert.equal(revised.quiz.quizId, initial.quiz.quizId);
    assert.notEqual(revised.quiz.quizVersion, initial.quiz.quizVersion);
    const maps = await sql`
      select quiz_version, question_map from flamquiz.catalogue_quiz_authorizations
      where quiz_id = ${initial.quiz.quizId} order by quiz_version
    `;
    assert.equal(maps.length, 2);
    assert.notEqual(maps[0].question_map[0].questionHash, maps[1].question_map[0].questionHash);
    for (const current of [a, b]) {
      const versions = (await authorisedQuizzes(current.runtime, current.profileId))
        .filter(quiz => quiz.quizId === initial.quiz.quizId);
      assert.deepEqual(new Set(versions.map(quiz => quiz.quizVersion)),
        new Set([initial.quiz.quizVersion, revised.quiz.quizVersion]));
    }
    const copies = await sql`select 1 from flamquiz.quiz_versions where quiz_id = ${initial.quiz.quizId}`;
    assert.equal(copies.length, 0);
  });

  await t.test('mutation personnelle sans effet et complétions strictement isolées', async () => {
    const documents = await b.runtime.getProfileDocuments(b.profileId);
    const personal = documents.documents.find(document => document.id === 'personal-b-m173');
    await b.runtime.putProfileDocument(b.profileId, 'personal-b-m173', {
      ...personal.payload,
      questions: personal.payload.questions.map(question => ({ ...question, why: 'MUTATION PRIVÉE' }))
    }, personal.revision);
    for (const current of [a, b]) {
      const quizzes = await authorisedQuizzes(current.runtime, current.profileId);
      const official = quizzes.find(quiz => quiz.quizId === sharedVariant.quizId);
      assert.ok(official.questions.every(question => question.why !== 'MUTATION PRIVÉE'));
    }
    await completeVariant(a.runtime, a.profileId, sharedVariant, 'm173-a');
    await completeVariant(b.runtime, b.profileId, sharedVariant, 'm173-b');
    const attempts = await sql`
      select family_id, profile_id, quiz_id, quiz_version from flamquiz.attempts
      where quiz_id = ${sharedVariant.quizId} order by family_id
    `;
    assert.equal(attempts.length, 2);
    assert.deepEqual(new Set(attempts.map(row => row.family_id)), new Set([a.familyId, b.familyId]));
    assert.deepEqual(new Set(attempts.map(row => row.profile_id)), new Set([a.profileId, b.profileId]));
    for (const current of [a, b]) {
      const snapshot = await current.runtime.getProfileSnapshot(current.profileId, 'm153');
      const history = snapshot.snapshot.data.history.filter(entry => entry.quizId === sharedVariant.quizId);
      assert.equal(history.length, 1);
      assert.equal(history[0].familyId, current.familyId);
      assert.equal(history[0].profileId, current.profileId);
      const lesson = snapshot.snapshot.data.progression.lessons.find(entry => entry.lessonId === LESSON_ID);
      assert.equal(lesson.attempts, 1);
    }
  });

  await t.test('falsification client et excès de permissions sont refusés', async () => {
    const response = await fetch(`${baseUrl}/profiles/${b.profileId}/catalogue/authorizations`, {
      method: 'POST',
      headers: await requestHeaders(b.runtime),
      body: JSON.stringify(registrationInput(sourceB, CONTRIBUTOR, 'forged-m173', [approved('human', CONTRIBUTOR), approved('human', CONTRIBUTOR)]))
    });
    assert.equal(response.status, 404);
    const invalidRights = registrationInput(sourceB, CONTRIBUTOR, 'rights-forged-m173', [approved('human', CONTRIBUTOR), approved('human', CONTRIBUTOR)]);
    invalidRights.contribution.rightsConfirmed = false;
    await assert.rejects(() => registerCatalogueQuizAuthorization(sql, b.principal, invalidRights),
      error => error?.code === 'CATALOGUE_CONTRIBUTION_RIGHTS_INVALID');
    await assert.rejects(() => registerCatalogueQuizAuthorization(sql, b.principal,
      registrationInput(sourceB, CONTRIBUTOR, 'validator-forged-m173', [approved('human', ROOT), approved('human', ROOT)])
    ), error => error?.code === 'CATALOGUE_VALIDATOR_IDENTITY_INVALID');
    await assert.rejects(() => b.runtime.publishQuizVersion(b.profileId, {
      quizId: 'catalogue-forged',
      chapterId: 'nombres-et-calculs',
      title: 'Falsification',
      subject: 'Maths',
      lessonId: LESSON_ID,
      quizType: 'training',
      questions: [{ id: 'q1', choices: [{ id: 'q1-c1' }, { id: 'q1-c2' }], correctChoiceId: 'q1-c1' }]
    }), error => error?.status === 403 && error?.code === 'CATALOGUE_IDENTITY_RESERVED');
    await assert.rejects(() => revokeCatalogueQuizAuthorization(sql, b.principal, {
      quizId: sharedVariant.quizId,
      quizVersion: sharedVariant.quizVersion,
      registrarId: CONTRIBUTOR,
      revokedBy: CONTRIBUTOR
    }), error => error?.code === 'CATALOGUE_REGISTRAR_FORBIDDEN');
    assert.ok((await authorisedQuizzes(a.runtime, a.profileId)).some(quiz => quiz.quizId === sharedVariant.quizId));
    assert.ok((await authorisedQuizzes(b.runtime, b.profileId)).some(quiz => quiz.quizId === sharedVariant.quizId));
    await setCatalogueRegistrarPermission(sql, a.principal, {
      actorRegistrarId: ROOT,
      registrarId: CONTRIBUTOR,
      permission: 'revoke',
      status: 'active'
    });
  });

  await t.test('validation partielle, révocation de question et expiration sont globales', async () => {
    const partialSource = await publishPersonalQuiz(a.runtime, a.profileId, 'personal-partial-m173', 3);
    partialVariant = (await registerCatalogueQuizAuthorization(sql, a.principal,
      registrationInput(partialSource, ROOT, 'calcul-partiel-m173', [
        approved('automated', ROOT),
        { status: 'pending', reason: 'Revue secondaire requise' },
        approved('automated', ROOT)
      ])
    )).quiz;
    assert.equal(partialVariant.questions.length, 2);
    for (const current of [a, b]) {
      const official = (await authorisedQuizzes(current.runtime, current.profileId))
        .find(quiz => quiz.quizId === partialVariant.quizId);
      assert.equal(official.questions.length, 2);
    }
    await appendCatalogueQuestionValidation(sql, b.principal, {
      quizId: partialVariant.quizId,
      quizVersion: partialVariant.quizVersion,
      questionId: 'q1',
      sourceQuestionId: 'q1',
      status: 'revoked',
      registrarId: CONTRIBUTOR,
      validatorId: CONTRIBUTOR,
      reason: 'Révocation par le registrateur désormais habilité'
    });
    for (const current of [a, b]) {
      assert.equal((await authorisedQuizzes(current.runtime, current.profileId)).some(quiz => quiz.quizId === partialVariant.quizId), false);
    }
    const expiringSource = await publishPersonalQuiz(a.runtime, a.profileId, 'personal-expiring-m173');
    expiringVariant = (await registerCatalogueQuizAuthorization(sql, a.principal,
      registrationInput(expiringSource, ROOT, 'calcul-expiration-m173', [approved('automated', ROOT), approved('automated', ROOT)])
    )).quiz;
    await appendCatalogueQuestionValidation(sql, a.principal, {
      quizId: expiringVariant.quizId,
      quizVersion: expiringVariant.quizVersion,
      questionId: 'q1',
      sourceQuestionId: 'q1',
      registrarId: ROOT,
      ...approved('automated', ROOT, {
        evidence: automatedEvidence(-4 * 60 * 60 * 1000),
        approvedAt: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString(),
        expiresAt: new Date(Date.now() - 60 * 60 * 1000).toISOString()
      })
    });
    for (const current of [a, b]) {
      assert.equal((await authorisedQuizzes(current.runtime, current.profileId)).some(quiz => quiz.quizId === expiringVariant.quizId), false);
    }
  });

  await t.test('révocation globale visible après refresh sans effacer les données personnelles', async () => {
    await revokeCatalogueQuizAuthorization(sql, a.principal, {
      quizId: sharedVariant.quizId,
      quizVersion: sharedVariant.quizVersion,
      registrarId: ROOT,
      revokedBy: ROOT,
      reason: 'Retrait editorial global M173'
    });
    for (const current of [a, b]) {
      assert.equal((await authorisedQuizzes(current.runtime, current.profileId)).some(quiz => quiz.quizId === sharedVariant.quizId), false);
      const documents = await current.runtime.getProfileDocuments(current.profileId);
      assert.ok(documents.documents.some(document => document.id.startsWith('personal-')));
    }
    const attempts = await sql`select attempt_id from flamquiz.attempts where quiz_id = ${sharedVariant.quizId}`;
    assert.equal(attempts.length, 2);
    const snapshot = await b.runtime.getProfileSnapshot(b.profileId, 'm153');
    await assert.rejects(() => b.runtime.completeQuiz(b.profileId, {
      operationId: `op-m173-after-revocation-${suffix}`,
      attemptId: `attempt-m173-after-revocation-${suffix}`,
      quizId: sharedVariant.quizId,
      quizVersion: sharedVariant.quizVersion,
      baseRevision: snapshot.snapshot.revision,
      answers: sharedVariant.questions.map((question, index) => ({ questionId: `q${index + 1}`, choiceId: question.choiceIds[question.answer] }))
    }), error => error?.status === 404);
    const audit = await sql`
      select event_type from flamquiz.catalogue_audit_events
      where quiz_id = ${sharedVariant.quizId} order by audit_id
    `;
    assert.ok(audit.some(row => row.event_type === 'catalogue.authorization.registered'));
    assert.ok(audit.some(row => row.event_type === 'catalogue.authorization.revoked'));
    await assert.rejects(() => sql`
      update flamquiz.catalogue_audit_events set detail = ${sql.json({ forged: true })}
      where quiz_id = ${sharedVariant.quizId}
    `, /append-only/);
    await assert.rejects(() => sql`
      update flamquiz.catalogue_quiz_authorizations set revocation_reason = 'Falsification'
      where quiz_id = ${sharedVariant.quizId} and quiz_version = ${sharedVariant.quizVersion}
    `, /immutable/);
    await assert.rejects(() => sql`
      update flamquiz.catalogue_question_validations set reason = 'Falsification'
      where quiz_id = ${partialVariant.quizId}
    `, /append-only/);
    await assert.rejects(() => sql`
      delete from flamquiz.catalogue_contributions where contributor_account_id = ${b.principal.accountId}
    `, /append-only/);
  });

  await t.test('révocation des permissions et du registrateur ferme les lectures et écritures', async () => {
    const source = await publishPersonalQuiz(b.runtime, b.profileId, 'personal-permission-m173');
    permissionVariant = (await registerCatalogueQuizAuthorization(sql, b.principal,
      registrationInput(source, CONTRIBUTOR, 'calcul-permission-m173', [approved('automated', CONTRIBUTOR), approved('automated', CONTRIBUTOR)])
    )).quiz;
    for (const current of [a, b]) {
      assert.ok((await authorisedQuizzes(current.runtime, current.profileId)).some(quiz => quiz.quizId === permissionVariant.quizId));
    }
    await setCatalogueRegistrarPermission(sql, a.principal, {
      actorRegistrarId: ROOT,
      registrarId: CONTRIBUTOR,
      permission: 'validate_automated',
      status: 'revoked',
      reason: 'Permission automatisée suspendue'
    });
    for (const current of [a, b]) {
      assert.equal((await authorisedQuizzes(current.runtime, current.profileId)).some(quiz => quiz.quizId === permissionVariant.quizId), false);
    }
    await setCatalogueRegistrarPermission(sql, a.principal, {
      actorRegistrarId: ROOT,
      registrarId: CONTRIBUTOR,
      permission: 'validate_automated',
      status: 'active'
    });
    for (const current of [a, b]) {
      assert.ok((await authorisedQuizzes(current.runtime, current.profileId)).some(quiz => quiz.quizId === permissionVariant.quizId));
    }
    await revokeCatalogueRegistrar(sql, a.principal, {
      actorRegistrarId: ROOT,
      registrarId: CONTRIBUTOR,
      reason: 'Habilitation terminée'
    });
    for (const current of [a, b]) {
      assert.equal((await authorisedQuizzes(current.runtime, current.profileId)).some(quiz => quiz.quizId === permissionVariant.quizId), false);
    }
    const anotherSource = await publishPersonalQuiz(b.runtime, b.profileId, 'personal-revoked-registrar-m173');
    await assert.rejects(() => registerCatalogueQuizAuthorization(sql, b.principal,
      registrationInput(anotherSource, CONTRIBUTOR, 'calcul-registrar-revoque-m173', [approved('human', CONTRIBUTOR), approved('human', CONTRIBUTOR)])
    ), error => error?.code === 'CATALOGUE_REGISTRAR_FORBIDDEN');
  });

  await t.test('RLS et privileges publics restent fermés', async () => {
    const privileges = await sql`
      select
        has_table_privilege('anon', 'flamquiz.catalogue_quiz_authorizations', 'SELECT') as anon_authorizations,
        has_table_privilege('authenticated', 'flamquiz.catalogue_quiz_authorizations', 'SELECT') as authenticated_authorizations,
        has_table_privilege('anon', 'flamquiz.catalogue_contributions', 'SELECT') as anon_contributions,
        has_table_privilege('authenticated', 'flamquiz.catalogue_registrars', 'SELECT') as authenticated_registrars
    `;
    assert.deepEqual(privileges[0], {
      anon_authorizations: false,
      authenticated_authorizations: false,
      anon_contributions: false,
      authenticated_registrars: false
    });
  });
});

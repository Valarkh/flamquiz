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
  envValue, createParent, makeRuntime, requestHeaders, publishPersonalQuiz,
  automatedEvidence, approved, registrationInput, authorisedQuizzes,
  completeVariant, seedRootRegistrar
} from './catalogue-helpers.js';

const SUPABASE_URL = envValue('SUPABASE_URL', 'API_URL').replace(/\/$/, '');
const SERVICE_KEY = envValue('SUPABASE_SERVICE_ROLE_KEY', 'SERVICE_ROLE_KEY', 'SECRET_KEY');
const ANON_KEY = envValue('SUPABASE_ANON_KEY', 'SUPABASE_PUBLISHABLE_KEY', 'ANON_KEY');
const DATABASE_URL = envValue('DATABASE_URL', 'DB_URL');
const PEPPER = process.env.PIN_PEPPER || 'm172-local-test-pepper-0123456789';
const PASSWORD = 'parent-pass-123';
const REGISTRAR = 'curator-17';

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

test('M172 — validation graduée, variantes, révocation et intégrité dans le registre officiel', async t => {
  const suffix = Date.now();
  const email = `m172-parent-${suffix}@example.test`;
  await createParent(SUPABASE_URL, SERVICE_KEY, email);
  const currentRuntime = runtime();
  await currentRuntime.signIn(email, PASSWORD);
  await currentRuntime.enrollDevice('l3-m172-appareil-1');
  const family = await currentRuntime.createFamily('Famille M172');
  const alice = await currentRuntime.createProfile('Alice', family.snapshot.revision, '6e');
  const profileId = alice.profile.profile_id;
  const bob = await currentRuntime.createProfile('Bob', alice.familySnapshot.revision, '6e');
  const otherProfileId = bob.profile.profile_id;
  const principal = await principalFor(currentRuntime, profileId);
  const otherPrincipal = await principalFor(currentRuntime, otherProfileId);
  await seedRootRegistrar(sql, principal, REGISTRAR);

  let humanSourcePayload;
  let humanVariant;
  let partialVariant;
  let expiringVariant;

  await t.test('quiz personnel et publication technique ne créent aucune autorisation', async () => {
    const source = await publishPersonalQuiz(currentRuntime, profileId, 'personal-m172');
    assert.deepEqual(await authorisedQuizzes(currentRuntime, profileId), []);
    const documents = await currentRuntime.getProfileDocuments(profileId);
    assert.ok(documents.documents.some(document => document.id === 'personal-m172'));
    await assert.rejects(() => currentRuntime.putProfileDocument(profileId, 'personal-m172', {
      ...source.payload,
      pedagogicalStatus: 'approved',
      catalogueApproved: true,
      contentScope: 'official'
    }, 1), error => error?.status === 403 && error?.code === 'CATALOGUE_IDENTITY_RESERVED');
    const unchangedDocuments = await currentRuntime.getProfileDocuments(profileId);
    assert.deepEqual(
      unchangedDocuments.documents.find(document => document.id === 'personal-m172')?.payload,
      source.payload
    );
    assert.deepEqual(await authorisedQuizzes(currentRuntime, profileId), []);
    const response = await fetch(`${baseUrl}/profiles/${profileId}/catalogue/authorizations`, {
      method: 'POST',
      headers: await requestHeaders(currentRuntime),
      body: JSON.stringify(registrationInput(source, REGISTRAR, 'forged-client', [approved('human', REGISTRAR), approved('human', REGISTRAR)]))
    });
    assert.equal(response.status, 404);
    await completeVariant(currentRuntime, profileId, source.payload, 'm172-personal');
  });

  await t.test('validation humaine traçable et variante technique globale distincte', async () => {
    const source = await publishPersonalQuiz(currentRuntime, profileId, 'personal-human-m172');
    humanSourcePayload = source.payload;
    const registration = await registerCatalogueQuizAuthorization(sql, principal,
      registrationInput(source, REGISTRAR, 'calcul-humain-m172', [approved('human', REGISTRAR), approved('human', REGISTRAR)])
    );
    humanVariant = registration.quiz;
    assert.ok(humanVariant.quizId.startsWith('catalogue-'));
    assert.equal(humanVariant.contentScope, 'official');
    assert.equal(humanVariant.questions.length, 2);
    assert.equal(humanVariant.chapterId, 'Nombres et calculs');
    assert.equal(Object.hasOwn(humanVariant, 'profileId'), false);
    assert.equal(Object.hasOwn(humanVariant, 'familyId'), false);
    const quizzes = await authorisedQuizzes(currentRuntime, profileId);
    assert.ok(quizzes.some(quiz => quiz.quizId === humanVariant.quizId && quiz.quizVersion === humanVariant.quizVersion));
    const rows = await sql`
      select a.registrar_id, a.payload_hash, a.content_hash, c.source_quiz_id, c.contributor_account_id
      from flamquiz.catalogue_quiz_authorizations a
      join flamquiz.catalogue_contributions c on c.contribution_id = a.contribution_id
      where a.quiz_id = ${humanVariant.quizId}
    `;
    assert.equal(rows[0].source_quiz_id, 'personal-human-m172');
    assert.equal(rows[0].registrar_id, REGISTRAR);
    assert.equal(rows[0].contributor_account_id, principal.accountId);
    assert.match(rows[0].payload_hash, /^[a-f0-9]{64}$/);
    assert.match(rows[0].content_hash, /^[a-f0-9]{64}$/);
    const validations = await sql`
      select validation_method, validator_id, evidence from flamquiz.catalogue_question_validations
      where quiz_id = ${humanVariant.quizId}
    `;
    assert.equal(validations.length, 2);
    assert.ok(validations.every(row => row.validation_method === 'human' && row.validator_id === REGISTRAR
      && typeof row.evidence.reviewNote === 'string'));
    const privateCopies = await sql`select 1 from flamquiz.quiz_versions where quiz_id = ${humanVariant.quizId}`;
    assert.equal(privateCopies.length, 0);
    await completeVariant(currentRuntime, profileId, humanVariant, 'm172-human');
    const currentDocument = await currentRuntime.getProfileDocuments(profileId);
    const personalDocument = currentDocument.documents.find(document => document.id === 'personal-human-m172');
    await currentRuntime.putProfileDocument(profileId, 'personal-human-m172', {
      ...personalDocument.payload,
      questions: personalDocument.payload.questions.map(question => ({ ...question, why: 'FALSIFIED' }))
    }, personalDocument.revision);
    const afterMutation = await authorisedQuizzes(currentRuntime, otherProfileId);
    const authorised = afterMutation.find(quiz => quiz.quizId === humanVariant.quizId);
    assert.ok(authorised.questions.every(question => question.why !== 'FALSIFIED'));
  });

  await t.test('validation automatisée partielle avec provenance et scoring réel', async () => {
    const source = await publishPersonalQuiz(currentRuntime, profileId, 'personal-auto-m172', 3);
    const registration = await registerCatalogueQuizAuthorization(sql, principal,
      registrationInput(source, REGISTRAR, 'calcul-auto-m172', [
        approved('automated', REGISTRAR),
        { status: 'pending', reason: 'Source secondaire à revoir' },
        approved('automated', REGISTRAR)
      ])
    );
    partialVariant = registration.quiz;
    assert.equal(partialVariant.questions.length, 2);
    assert.deepEqual(partialVariant.questions.map(question => question.q), ['Combien font 2 + 2 ?', 'Combien font 4 + 4 ?']);
    const authorised = (await authorisedQuizzes(currentRuntime, otherProfileId))
      .find(quiz => quiz.quizId === partialVariant.quizId);
    assert.equal(authorised.questions.length, 2);
    const pending = await sql`
      select status, question_id, source_question_id, reason from flamquiz.catalogue_question_validations
      where quiz_id = ${partialVariant.quizId} and status = 'pending'
    `;
    assert.equal(pending.length, 1);
    assert.equal(pending[0].question_id, null);
    assert.equal(pending[0].source_question_id, 'q2');
    const automated = await sql`
      select validation_method, evidence from flamquiz.catalogue_question_validations
      where quiz_id = ${partialVariant.quizId} and status = 'approved'
    `;
    assert.equal(automated.length, 2);
    assert.ok(automated.every(row => row.validation_method === 'automated'
      && row.evidence.sources.length === 2
      && row.evidence.sources.every(source => typeof source.url === 'string' && typeof source.consultedAt === 'string')));
    await completeVariant(currentRuntime, otherProfileId, partialVariant, 'm172-partial');
  });

  await t.test('sources automatisées insuffisantes refusées sans variante', async () => {
    const before = (await authorisedQuizzes(currentRuntime, profileId)).map(quiz => `${quiz.quizId}@${quiz.quizVersion}`);
    const source = await publishPersonalQuiz(currentRuntime, profileId, 'personal-insufficient-m172');
    const evidence = automatedEvidence();
    evidence.sources = evidence.sources.slice(0, 1);
    await assert.rejects(() => registerCatalogueQuizAuthorization(sql, principal,
      registrationInput(source, REGISTRAR, 'calcul-insufficient-m172', [
        approved('automated', REGISTRAR, { evidence }), approved('automated', REGISTRAR, { evidence })
      ])
    ), error => error?.code === 'CATALOGUE_INSUFFICIENT_INDEPENDENT_SOURCES');
    const after = (await authorisedQuizzes(currentRuntime, profileId)).map(quiz => `${quiz.quizId}@${quiz.quizVersion}`);
    assert.deepEqual(after, before);
  });

  await t.test('révocation globale et révocation par question sont fail-closed pour tous les profils', async () => {
    await revokeCatalogueQuizAuthorization(sql, principal, {
      quizId: humanVariant.quizId,
      quizVersion: humanVariant.quizVersion,
      registrarId: REGISTRAR,
      revokedBy: REGISTRAR,
      reason: 'Révocation pédagogique documentée'
    });
    assert.equal((await authorisedQuizzes(currentRuntime, profileId)).some(quiz => quiz.quizId === humanVariant.quizId), false);
    assert.equal((await authorisedQuizzes(currentRuntime, otherProfileId)).some(quiz => quiz.quizId === humanVariant.quizId), false);
    await appendCatalogueQuestionValidation(sql, principal, {
      quizId: partialVariant.quizId,
      quizVersion: partialVariant.quizVersion,
      questionId: 'q1',
      sourceQuestionId: 'q1',
      status: 'revoked',
      registrarId: REGISTRAR,
      validatorId: REGISTRAR,
      reason: 'Question retirée'
    });
    assert.equal((await authorisedQuizzes(currentRuntime, otherProfileId)).some(quiz => quiz.quizId === partialVariant.quizId), false);
    const history = await sql`
      select status from flamquiz.catalogue_question_validations
      where quiz_id = ${partialVariant.quizId} and question_id = 'q1' and source_question_id = 'q1'
      order by validation_id
    `;
    assert.deepEqual(history.map(row => row.status), ['approved', 'revoked']);
  });

  await t.test('validation périmée exclue sans modifier la version immuable', async () => {
    const source = await publishPersonalQuiz(currentRuntime, profileId, 'personal-expiring-m172');
    const registration = await registerCatalogueQuizAuthorization(sql, principal,
      registrationInput(source, REGISTRAR, 'calcul-expiring-m172', [
        approved('automated', REGISTRAR), approved('automated', REGISTRAR)
      ])
    );
    expiringVariant = registration.quiz;
    assert.ok((await authorisedQuizzes(currentRuntime, otherProfileId)).some(quiz => quiz.quizId === expiringVariant.quizId));
    await appendCatalogueQuestionValidation(sql, principal, {
      quizId: expiringVariant.quizId,
      quizVersion: expiringVariant.quizVersion,
      questionId: 'q1',
      sourceQuestionId: 'q1',
      registrarId: REGISTRAR,
      ...approved('automated', REGISTRAR, {
        evidence: automatedEvidence(-4 * 60 * 60 * 1000),
        approvedAt: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString(),
        expiresAt: new Date(Date.now() - 60 * 60 * 1000).toISOString()
      })
    });
    assert.equal((await authorisedQuizzes(currentRuntime, profileId)).some(quiz => quiz.quizId === expiringVariant.quizId), false);
    const technical = await sql`
      select technical_questions from flamquiz.catalogue_quiz_authorizations
      where quiz_id = ${expiringVariant.quizId} and quiz_version = ${expiringVariant.quizVersion}
    `;
    assert.equal(technical[0].technical_questions.length, 2);
  });

  await t.test('sources privées isolées, identités validées et registre infalsifiable', async () => {
    await assert.rejects(() => registerCatalogueQuizAuthorization(sql, otherPrincipal,
      registrationInput({ payload: humanSourcePayload }, REGISTRAR, 'calcul-humain-m172', [
        approved('human', REGISTRAR), approved('human', REGISTRAR)
      ])
    ), error => error?.status === 404 || error?.code === 'CATALOGUE_SOURCE_VERSION_NOT_FOUND' || error?.code === 'CATALOGUE_REGISTRAR_FORBIDDEN');
    const otherEmail = `m172-other-${suffix}@example.test`;
    await createParent(SUPABASE_URL, SERVICE_KEY, otherEmail);
    const otherRuntime = runtime();
    await otherRuntime.signIn(otherEmail, PASSWORD);
    await otherRuntime.enrollDevice('l3-m172-appareil-2');
    await assert.rejects(() => otherRuntime.getProfileCatalogueQuizzes(profileId), error => error?.status === 403);
    await assert.rejects(() => sql`
      update flamquiz.catalogue_quiz_authorizations
      set payload = ${sql.json({ forged: true })}
      where quiz_id = ${expiringVariant.quizId}
    `, /immutable/);
    const columns = await sql`
      select column_name from information_schema.columns
      where table_schema = 'flamquiz' and table_name = 'catalogue_quiz_authorizations'
        and column_name in ('family_id', 'profile_id', 'source_quiz_id', 'source_quiz_version')
    `;
    assert.equal(columns.length, 0);
  });
});

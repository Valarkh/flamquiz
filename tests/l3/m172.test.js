import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createApp } from '../../backend/src/app.js';
import { createDatabase } from '../../backend/src/db.js';
import {
  registerCatalogueQuizAuthorization,
  appendCatalogueQuestionValidation,
  revokeCatalogueQuizAuthorization
} from '../../backend/src/catalogue-authorizations.js';
import { parseRuntimeConfig, createFlamQuizRuntime } from '../../runtime/src/index.js';

const require = createRequire(new URL('../../backend/package.json', import.meta.url));
const { createClient } = require('@supabase/supabase-js');

function envValue(...names) {
  for (const name of names) {
    const raw = process.env[name];
    if (raw) return raw.trim().replace(/^['"]|['"]$/g, '');
  }
  return '';
}

const SUPABASE_URL = envValue('SUPABASE_URL', 'API_URL').replace(/\/$/, '');
const SERVICE_KEY = envValue('SUPABASE_SERVICE_ROLE_KEY', 'SERVICE_ROLE_KEY', 'SECRET_KEY');
const ANON_KEY = envValue('SUPABASE_ANON_KEY', 'SUPABASE_PUBLISHABLE_KEY', 'ANON_KEY');
const DATABASE_URL = envValue('DATABASE_URL', 'DB_URL');
const PEPPER = process.env.PIN_PEPPER || 'm172-local-test-pepper-0123456789';
const PASSWORD = 'parent-pass-123';
const LESSON_ID = '6e.maths.nombres-et-calculs.calcul';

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

async function authAdmin(path, body) {
  const response = await fetch(SUPABASE_URL + '/auth/v1' + path, {
    method: 'POST',
    headers: { apikey: SERVICE_KEY, authorization: `Bearer ${SERVICE_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify(body)
  });
  const payload = await response.json().catch(() => ({}));
  return { status: response.status, payload };
}

async function createParent(email) {
  const created = await authAdmin('/admin/users', { email, password: PASSWORD, email_confirm: true });
  assert.ok([200, 201].includes(created.status), `création ${email}: ${JSON.stringify(created.payload)}`);
}

function memoryStorage() {
  const map = new Map();
  return {
    getItem: key => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => { map.set(key, String(value)); },
    removeItem: key => { map.delete(key); }
  };
}

function memoryDeviceStorage() {
  let deviceId = null;
  return { get: async () => deviceId, set: async value => { deviceId = value ?? null; } };
}

function makeRuntime() {
  const config = parseRuntimeConfig({
    schemaVersion: 1,
    api: { baseUrl },
    supabase: { url: SUPABASE_URL, anonKey: ANON_KEY }
  });
  const storage = memoryStorage();
  return createFlamQuizRuntime({
    config,
    deviceStorage: memoryDeviceStorage(),
    fetchImpl: globalThis.fetch,
    createSupabaseClient: (url, key, options) => createClient(url, key, {
      ...options,
      auth: { ...options.auth, storage, autoRefreshToken: false, detectSessionInUrl: false }
    })
  });
}

async function requestHeaders(runtime) {
  const session = await runtime.getSession();
  const deviceId = await runtime.getDeviceId();
  return { authorization: `Bearer ${session.access_token}`, 'x-device-id': deviceId, 'content-type': 'application/json' };
}

async function principalFor(runtime, profileId) {
  return await app.authenticator.authorize({ headers: await requestHeaders(runtime) }, profileId);
}

function technicalQuestions(count) {
  return Array.from({ length: count }, (_, index) => ({
    id: `q${index + 1}`,
    choices: [{ id: `q${index + 1}-c1` }, { id: `q${index + 1}-c2` }],
    correctChoiceId: `q${index + 1}-c1`
  }));
}

async function publishPersonalQuiz(runtime, profileId, quizId, count = 2) {
  const published = await runtime.publishQuizVersion(profileId, {
    quizId,
    chapterId: 'nombres-et-calculs',
    title: 'Calcul',
    subject: 'Maths',
    level: '6e',
    lessonId: LESSON_ID,
    quizType: 'training',
    questions: technicalQuestions(count)
  });
  const quizVersion = published.quiz.quizVersion;
  const payload = {
    id: quizId,
    quizId,
    quizVersion,
    title: 'Calcul',
    subject: 'Maths',
    subjectId: 'Maths',
    level: '6e',
    levelId: '6e',
    chapterId: 'nombres-et-calculs',
    chapitre: 'Nombres et calculs',
    lessonId: LESSON_ID,
    quizType: 'training',
    train: true,
    questions: Array.from({ length: count }, (_, index) => ({
      q: `Combien font ${index + 2} + ${index + 2} ?`,
      choices: [String((index + 2) * 2), String(index + 20)],
      answer: 0,
      why: `Le résultat est ${(index + 2) * 2}.`,
      tip: 'Calculer étape par étape.',
      choiceIds: [`q${index + 1}-c1`, `q${index + 1}-c2`]
    })),
    best: null
  };
  await runtime.putProfileDocument(profileId, quizId, payload, 0);
  return { payload, quizVersion };
}

function iso(offsetMs) {
  return new Date(Date.now() + offsetMs).toISOString();
}

function automatedEvidence(consultedOffset = -3 * 60 * 60 * 1000) {
  return {
    answerCorroborated: true,
    explanationCorroborated: true,
    contextChecked: true,
    contradictionsChecked: true,
    factClass: 'simple',
    sensitivity: 'none',
    complexity: 'simple',
    ambiguity: 'none',
    contradictions: 'none',
    sources: [
      {
        url: 'https://education.example.fr/arithmetique',
        title: 'Référentiel de mathématiques',
        publisher: 'Ministère exemple',
        consultedAt: iso(consultedOffset),
        independent: true,
        role: 'domain',
        independenceGroup: 'ministry',
        conclusion: 'concordant',
        supportsAnswer: true,
        supportsExplanation: true
      },
      {
        url: 'https://university.example.org/arithmetique',
        title: 'Notes de cours universitaires',
        publisher: 'Université exemple',
        consultedAt: iso(consultedOffset),
        independent: true,
        role: 'domain',
        independenceGroup: 'university',
        conclusion: 'concordant',
        supportsAnswer: true,
        supportsExplanation: true
      }
    ]
  };
}

function humanEvidence() {
  return {
    answerCorroborated: true,
    explanationCorroborated: true,
    contextChecked: true,
    contradictionsChecked: true,
    factClass: 'simple',
    sensitivity: 'none',
    complexity: 'simple',
    ambiguity: 'none',
    contradictions: 'none',
    reviewNote: 'Réponse et explication relues par un valideur humain identifié.',
    sources: []
  };
}

function approved(method, overrides = {}) {
  return {
    status: 'approved',
    method,
    validatorId: method === 'human' ? 'curator-17' : 'protocol-v1',
    evidence: method === 'human' ? humanEvidence() : automatedEvidence(),
    approvedAt: iso(-60 * 60 * 1000),
    ...overrides
  };
}

async function authorisedQuizzes(runtime, profileId) {
  const response = await runtime.getProfileCatalogueQuizzes(profileId);
  return response.catalogueQuizzes.quizzes;
}

let completionCounter = 0;
async function completeVariant(runtime, profileId, variant) {
  const snapshot = await runtime.getProfileSnapshot(profileId, 'm153');
  completionCounter += 1;
  const result = await runtime.completeQuiz(profileId, {
    operationId: `op-m172-${completionCounter}`,
    attemptId: `attempt-m172-${completionCounter}`,
    quizId: variant.quizId,
    quizVersion: variant.quizVersion,
    baseRevision: snapshot.snapshot.revision,
    answers: variant.questions.map((question, index) => ({
      questionId: `q${index + 1}`,
      choiceId: question.choiceIds[question.answer]
    }))
  });
  assert.equal(result.status, 'applied', JSON.stringify(result));
  assert.equal(result.outcome.earnedPoints, variant.questions.length);
}

test('M172 — autorisation pédagogique serveur, provenance, variantes et révocation', async t => {
  const suffix = Date.now();
  const email = `m172-parent-${suffix}@example.test`;
  await createParent(email);
  const runtime = makeRuntime();
  await runtime.signIn(email, PASSWORD);
  await runtime.enrollDevice('l3-m172-appareil-1');
  const family = await runtime.createFamily('Famille M172');
  const familyId = family.family.family_id;
  const alice = await runtime.createProfile('Alice', family.snapshot.revision, '6e');
  const profileId = alice.profile.profile_id;
  const bob = await runtime.createProfile('Bob', alice.familySnapshot.revision, '6e');
  const otherProfileId = bob.profile.profile_id;
  const principal = await principalFor(runtime, profileId);
  const otherPrincipal = await principalFor(runtime, otherProfileId);

  let humanSourcePayload;
  let humanVariant;
  let partialVariant;
  let expiringVariant;

  await t.test('quiz personnel et publication technique ne créent aucune autorisation', async () => {
    const source = await publishPersonalQuiz(runtime, profileId, 'personal-m172');
    assert.deepEqual(await authorisedQuizzes(runtime, profileId), []);
    const documents = await runtime.getProfileDocuments(profileId);
    assert.ok(documents.documents.some(document => document.id === 'personal-m172'));
    await runtime.putProfileDocument(profileId, 'personal-m172', {
      ...source.payload,
      pedagogicalStatus: 'approved',
      catalogueApproved: true
    }, 1);
    assert.deepEqual(await authorisedQuizzes(runtime, profileId), []);
    const response = await fetch(`${baseUrl}/profiles/${profileId}/catalogue/authorizations`, {
      method: 'POST',
      headers: await requestHeaders(runtime),
      body: JSON.stringify({ payload: source.payload, validations: [approved('human'), approved('human')] })
    });
    assert.equal(response.status, 404);
    assert.deepEqual(await authorisedQuizzes(runtime, otherProfileId), []);
  });

  await t.test('validation humaine traçable et variante technique distincte', async () => {
    const source = await publishPersonalQuiz(runtime, profileId, 'personal-human-m172');
    humanSourcePayload = source.payload;
    const registration = await registerCatalogueQuizAuthorization(sql, principal, {
      payload: source.payload,
      validations: [approved('human'), approved('human')],
      registrarId: 'curator-17'
    });
    humanVariant = registration.quiz;
    assert.ok(humanVariant.quizId.startsWith('catalogue-'));
    assert.notEqual(humanVariant.quizId, source.payload.quizId);
    assert.notEqual(`${humanVariant.quizId}@${humanVariant.quizVersion}`, `${source.payload.quizId}@${source.quizVersion}`);
    assert.equal(humanVariant.questions.length, 2);
    assert.equal(humanVariant.chapterId, 'Nombres et calculs');
    assert.equal(humanVariant.train, true);
    const quizzes = await authorisedQuizzes(runtime, profileId);
    assert.ok(quizzes.some(quiz => quiz.quizId === humanVariant.quizId && quiz.quizVersion === humanVariant.quizVersion));
    const rows = await sql`
      select source_quiz_id, registrar_id, payload_hash from flamquiz.catalogue_quiz_authorizations
      where family_id = ${familyId} and profile_id = ${profileId} and quiz_id = ${humanVariant.quizId}
    `;
    assert.equal(rows[0].source_quiz_id, 'personal-human-m172');
    assert.equal(rows[0].registrar_id, 'curator-17');
    assert.match(rows[0].payload_hash, /^[a-f0-9]{64}$/);
    const validations = await sql`
      select validation_method, validator_id, evidence from flamquiz.catalogue_question_validations
      where family_id = ${familyId} and profile_id = ${profileId} and quiz_id = ${humanVariant.quizId}
    `;
    assert.equal(validations.length, 2);
    assert.ok(validations.every(row => row.validation_method === 'human' && row.validator_id === 'curator-17'
      && typeof row.evidence.reviewNote === 'string'));
    await completeVariant(runtime, profileId, humanVariant);
    const currentDocument = await runtime.getProfileDocuments(profileId);
    const personalDocument = currentDocument.documents.find(document => document.id === 'personal-human-m172');
    await runtime.putProfileDocument(profileId, 'personal-human-m172', {
      ...personalDocument.payload,
      questions: personalDocument.payload.questions.map(question => ({ ...question, why: 'FALSIFIED' }))
    }, personalDocument.revision);
    const afterMutation = await authorisedQuizzes(runtime, profileId);
    const authorised = afterMutation.find(quiz => quiz.quizId === humanVariant.quizId);
    assert.ok(authorised.questions.every(question => question.why !== 'FALSIFIED'));
  });

  await t.test('validation automatisée partielle avec provenance et scoring réel', async () => {
    const source = await publishPersonalQuiz(runtime, profileId, 'personal-auto-m172', 3);
    const registration = await registerCatalogueQuizAuthorization(sql, principal, {
      payload: source.payload,
      validations: [approved('automated'), { status: 'pending', reason: 'Source secondaire à revoir' }, approved('automated')],
      registrarId: 'protocol-v1'
    });
    partialVariant = registration.quiz;
    assert.equal(partialVariant.questions.length, 2);
    assert.deepEqual(partialVariant.questions.map(question => question.q), ['Combien font 2 + 2 ?', 'Combien font 4 + 4 ?']);
    const quizzes = await authorisedQuizzes(runtime, profileId);
    const authorised = quizzes.find(quiz => quiz.quizId === partialVariant.quizId);
    assert.equal(authorised.questions.length, 2);
    const technical = await sql`
      select questions from flamquiz.quiz_versions
      where family_id = ${familyId} and profile_id = ${profileId}
        and quiz_id = ${partialVariant.quizId} and quiz_version = ${partialVariant.quizVersion}
    `;
    assert.equal(technical[0].questions.length, 2);
    const pending = await sql`
      select status, question_id, source_question_id, reason from flamquiz.catalogue_question_validations
      where family_id = ${familyId} and profile_id = ${profileId} and quiz_id = ${partialVariant.quizId}
        and status = 'pending'
    `;
    assert.equal(pending.length, 1);
    assert.equal(pending[0].question_id, null);
    assert.equal(pending[0].source_question_id, 'q2');
    const automated = await sql`
      select validation_method, evidence from flamquiz.catalogue_question_validations
      where family_id = ${familyId} and profile_id = ${profileId} and quiz_id = ${partialVariant.quizId}
        and status = 'approved'
    `;
    assert.equal(automated.length, 2);
    assert.ok(automated.every(row => row.validation_method === 'automated'
      && row.evidence.sources.length === 2
      && row.evidence.sources.every(source => typeof source.url === 'string' && typeof source.consultedAt === 'string')));
    await completeVariant(runtime, profileId, partialVariant);
  });

  await t.test('sources automatisées insuffisantes refusées sans variante', async () => {
    const before = (await authorisedQuizzes(runtime, profileId)).map(quiz => `${quiz.quizId}@${quiz.quizVersion}`);
    const source = await publishPersonalQuiz(runtime, profileId, 'personal-insufficient-m172');
    const evidence = automatedEvidence();
    evidence.sources = evidence.sources.slice(0, 1);
    await assert.rejects(() => registerCatalogueQuizAuthorization(sql, principal, {
      payload: source.payload,
      validations: [approved('automated', { evidence }), approved('automated', { evidence })],
      registrarId: 'protocol-v1'
    }), error => error?.code === 'CATALOGUE_INSUFFICIENT_INDEPENDENT_SOURCES');
    const after = (await authorisedQuizzes(runtime, profileId)).map(quiz => `${quiz.quizId}@${quiz.quizVersion}`);
    assert.deepEqual(after, before);
  });

  await t.test('révocation globale et révocation par question sont fail-closed', async () => {
    await revokeCatalogueQuizAuthorization(sql, principal, {
      quizId: humanVariant.quizId,
      quizVersion: humanVariant.quizVersion,
      revokedBy: 'curator-17',
      reason: 'Révocation pédagogique documentée'
    });
    assert.equal((await authorisedQuizzes(runtime, profileId)).some(quiz => quiz.quizId === humanVariant.quizId), false);
    await appendCatalogueQuestionValidation(sql, principal, {
      quizId: partialVariant.quizId,
      quizVersion: partialVariant.quizVersion,
      questionId: 'q1',
      sourceQuestionId: 'q1',
      status: 'revoked',
      validatorId: 'curator-17',
      reason: 'Question retirée'
    });
    assert.equal((await authorisedQuizzes(runtime, profileId)).some(quiz => quiz.quizId === partialVariant.quizId), false);
    const history = await sql`
      select status from flamquiz.catalogue_question_validations
      where family_id = ${familyId} and profile_id = ${profileId} and quiz_id = ${partialVariant.quizId}
        and question_id = 'q1' and source_question_id = 'q1' order by validation_id
    `;
    assert.deepEqual(history.map(row => row.status), ['approved', 'revoked']);
  });

  await t.test('validation périmée exclue sans modifier la version immuable', async () => {
    const source = await publishPersonalQuiz(runtime, profileId, 'personal-expiring-m172');
    const registration = await registerCatalogueQuizAuthorization(sql, principal, {
      payload: source.payload,
      validations: [approved('automated'), approved('automated')],
      registrarId: 'protocol-v1'
    });
    expiringVariant = registration.quiz;
    assert.ok((await authorisedQuizzes(runtime, profileId)).some(quiz => quiz.quizId === expiringVariant.quizId));
    await appendCatalogueQuestionValidation(sql, principal, {
      quizId: expiringVariant.quizId,
      quizVersion: expiringVariant.quizVersion,
      questionId: 'q1',
      sourceQuestionId: 'q1',
      ...approved('automated', {
        evidence: automatedEvidence(-4 * 60 * 60 * 1000),
        approvedAt: iso(-3 * 60 * 60 * 1000),
        expiresAt: iso(-60 * 60 * 1000)
      })
    });
    assert.equal((await authorisedQuizzes(runtime, profileId)).some(quiz => quiz.quizId === expiringVariant.quizId), false);
    const technical = await sql`
      select questions from flamquiz.quiz_versions
      where family_id = ${familyId} and profile_id = ${profileId}
        and quiz_id = ${expiringVariant.quizId} and quiz_version = ${expiringVariant.quizVersion}
    `;
    assert.equal(technical[0].questions.length, 2);
  });

  await t.test('isolation entre profils et familles et refus de falsification du registre', async () => {
    assert.deepEqual(await authorisedQuizzes(runtime, otherProfileId), []);
    await assert.rejects(() => registerCatalogueQuizAuthorization(sql, otherPrincipal, {
      payload: humanSourcePayload,
      validations: [approved('human'), approved('human')],
      registrarId: 'curator-17'
    }), error => error?.status === 404 || error?.code === 'CATALOGUE_SOURCE_VERSION_NOT_FOUND');
    const otherEmail = `m172-other-${suffix}@example.test`;
    await createParent(otherEmail);
    const otherRuntime = makeRuntime();
    await otherRuntime.signIn(otherEmail, PASSWORD);
    await otherRuntime.enrollDevice('l3-m172-appareil-2');
    await assert.rejects(() => otherRuntime.getProfileCatalogueQuizzes(profileId), error => error?.status === 403);
    await assert.rejects(() => sql`
      update flamquiz.catalogue_quiz_authorizations
      set payload = ${sql.json({ forged: true })}
      where family_id = ${familyId} and profile_id = ${profileId} and quiz_id = ${expiringVariant.quizId}
    `, /immutable/);
  });
});

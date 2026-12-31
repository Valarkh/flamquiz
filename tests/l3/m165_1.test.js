// M165.1 — preuves L3 réelles des trois arbitrages : badges acquis permanents (acquisition en
// transaction de complétion, jamais retirés, pas de rétro-attribution everBest), niveau courant
// contrôlé serveur (compteurs isolés par niveau, historique conservé, falsification client refusée),
// idempotence des récompenses et intégrité de la projection historique.
// Chaîne réelle : runtime + pont + backend + GoTrue + PostgreSQL (CI Docker). Storage local mémoire (déclaré).
// Le vieillissement 30 jours est simulé par des INSERT de tentatives datées dans le futur
// (données de test jetables) : les tables attempts/operations/reward_events sont immuables
// (triggers vérifiés), aucun UPDATE/DELETE n'est utilisé.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { createApp } from '../../backend/src/app.js';
import { createDatabase } from '../../backend/src/db.js';
import { parseRuntimeConfig, createFlamQuizRuntime, createClaudeCompatibility } from '../../runtime/src/index.js';
import { createLocalStore } from '../../prototype-local/m153-quiz-completion/src/simulated-adapters.js';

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
const PEPPER = process.env.PIN_PEPPER || 'm160-local-test-pepper-0123456789';
const PARENT_PASSWORD = 'parent-pass-123';
const LESSONS = [
  '6e.maths.nombres-et-calculs.calcul',
  '6e.maths.nombres-et-calculs.nombres-decimaux',
  '6e.maths.nombres-et-calculs.fractions'
];

assert.ok(SUPABASE_URL && SERVICE_KEY && ANON_KEY && DATABASE_URL, 'environnement L3 incomplet');
for (const [name, value] of [['SUPABASE_URL', SUPABASE_URL], ['DATABASE_URL', DATABASE_URL]]) {
  assert.ok(/127\.0\.0\.1|localhost|::1/.test(value), `${name} doit être loopback`);
}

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
  const created = await authAdmin('/admin/users', { email, password: PARENT_PASSWORD, email_confirm: true });
  assert.ok([200, 201].includes(created.status), `création ${email}: ${JSON.stringify(created.payload)}`);
}

const sql = createDatabase(DATABASE_URL);
let server;
let baseUrl;

test.before(async () => {
  const app = createApp({ sql, supabaseUrl: SUPABASE_URL, serviceRoleKey: SERVICE_KEY, pinPepper: PEPPER, allowedOrigins: [] });
  server = app.server;
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  await new Promise(resolve => server.close(resolve));
  await sql.end();
});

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

function makeRuntime({ storage, deviceStorage, fetchImpl = globalThis.fetch }) {
  const config = parseRuntimeConfig({
    schemaVersion: 1,
    api: { baseUrl },
    supabase: { url: SUPABASE_URL, anonKey: ANON_KEY }
  });
  return createFlamQuizRuntime({
    config,
    deviceStorage,
    fetchImpl,
    createSupabaseClient: (url, key, options) => createClient(url, key, {
      ...options,
      auth: { ...options.auth, storage, autoRefreshToken: false, detectSessionInUrl: false }
    })
  });
}

function serverQuestions(count) {
  return Array.from({ length: count }, (_, index) => ({
    id: `q${index + 1}`, points: 1,
    choices: [{ id: `q${index + 1}-c1` }, { id: `q${index + 1}-c2` }],
    correctChoiceId: `q${index + 1}-c1`
  }));
}

function clientQuiz(quizId, quizVersion, lessonId, count) {
  return {
    quizId, quizVersion, lessonId, train: true, title: 'Leçon', subject: 'Maths', level: '6e', chapitre: 'Nombres et calculs',
    questions: Array.from({ length: count }, (_, index) => ({
      q: `Question ${index + 1} ?`, choices: ['a', 'b'], answer: 0,
      choiceIds: [`q${index + 1}-c1`, `q${index + 1}-c2`], why: 'parce que'
    }))
  };
}

async function publishTraining(runtime, profileId, quizId, lessonId) {
  const response = await runtime.publishQuizVersion(profileId, {
    quizId, chapterId: 'nombres-et-calculs', title: 'Leçon', subject: 'Maths', level: '6e',
    lessonId, quizType: 'training', questions: serverQuestions(8).map(({ points, ...question }) => question)
  });
  return response.quiz.quizVersion;
}

// INSERT direct de tentatives datées (simulation du temps) : operations + attempts, sans complétion.
// Les empreintes respectent les contraintes hex 64 des tables.
const digest = value => createHash('sha256').update(value).digest('hex');
async function insertDirectAttempt({ familyId, profileId, quizId, quizVersion, attemptId, earnedPoints, maxScore, createdAtSql }) {
  await sql`
    insert into flamquiz.operations(
      family_id, profile_id, operation_id, attempt_id, payload_hash, operation_fingerprint, status, revision
    ) values (
      ${familyId}, ${profileId}, ${'op-' + attemptId}, ${attemptId}, ${digest('payload-' + attemptId)},
      ${digest('fingerprint-' + attemptId)}, 'applied', 1
    )`;
  await sql`
    insert into flamquiz.attempts(
      family_id, profile_id, attempt_id, operation_id, quiz_id, quiz_version, payload_hash, outcome, status, created_at
    ) values (
      ${familyId}, ${profileId}, ${attemptId}, ${'op-' + attemptId}, ${quizId}, ${quizVersion},
      ${digest('payload-' + attemptId)},
      ${sql.json({
        chapterId: 'nombres-et-calculs', percent: (earnedPoints / maxScore) * 100,
        earnedPoints, maxScore, newRecord: false, stars: 0
      })}::jsonb,
      'completed', ${createdAtSql}
    )`;
}

test('L3 M165.1 : badges acquis permanents, niveau serveur, anti-falsification, idempotence, intégrité', async () => {
  const suffix = Date.now();
  const email1 = `m1651-p1-${suffix}@example.test`;
  await createParent(email1);
  const runtime1 = makeRuntime({ storage: memoryStorage(), deviceStorage: memoryDeviceStorage() });
  await runtime1.signIn(email1, PARENT_PASSWORD);
  await runtime1.enrollDevice('l3-m1651-appareil-1');
  const family = await runtime1.createFamily('Famille M165.1');
  const familyId = family.family.family_id;
  const profile = await runtime1.createProfile('Alice', family.snapshot.revision);
  const profileId = profile.profile.profile_id;
  const recorded = [];
  const recordingFetch = async (url, options = {}) => {
    if (String(url).includes('/completions') && options.method === 'POST') recorded.push(JSON.parse(String(options.body)));
    return fetch(url, options);
  };
  const runtimeRec = makeRuntime({ storage: memoryStorage(), deviceStorage: memoryDeviceStorage(), fetchImpl: recordingFetch });
  await runtimeRec.signIn(email1, PARENT_PASSWORD);
  const compat = createClaudeCompatibility({ runtime: runtimeRec, familyId, profileId, createLocalStore: () => createLocalStore() });

  // 1. Badge q1 historique semé explicitement, puis complétion réelle : il est conservé sans nouvelle attribution.
  await sql`
    insert into flamquiz.quiz_versions(
      family_id, profile_id, quiz_id, quiz_version, title, subject, level, quiz_type, chapter_id, questions, reward
    ) values (
      ${familyId}, ${profileId}, 'photo-m1651', 'v1', 'Photo M165.1', 'Maths', '6e', 'photo', 'maths',
      ${sql.json(serverQuestions(2))}::jsonb, ${sql.json({ bonus: false, thresholds: [] })}::jsonb
    )`;
  await sql`
    insert into flamquiz.profile_badges(family_id, profile_id, badge_id, acquired_at)
    values (${familyId}, ${profileId}, 'q1', now() - interval '30 days')`;
  const photoResult = await compat.completeQuiz({
    quizId: 'photo-m1651', quizVersion: 'v1', title: 'Photo M165.1', subject: 'Maths', level: '6e', chapitre: 'maths',
    questions: [
      { q: 'Q1 ?', choices: ['a', 'b'], answer: 0, choiceIds: ['q1-c1', 'q1-c2'], why: 'w' },
      { q: 'Q2 ?', choices: ['a', 'b'], answer: 0, choiceIds: ['q2-c1', 'q2-c2'], why: 'w' }
    ]
  }, [0, 0]);
  assert.equal(photoResult.remoteStatus, 'confirmed');
  const acquiredAfterPhoto = await sql`select badge_id from flamquiz.profile_badges where family_id = ${familyId} and profile_id = ${profileId}`;
  assert.deepEqual(acquiredAfterPhoto.map(row => row.badge_id), ['q1'], 'q1 historique conservé, aucun nouveau badge photo');

  // 2. Idempotence : rejeu du POST -> duplicate, aucune récompense ni badge en double.
  const rewardsBefore = await sql`select count(*)::int as n from flamquiz.reward_events where family_id = ${familyId} and profile_id = ${profileId}`;
  const badgesBefore = await sql`select count(*)::int as n from flamquiz.profile_badges where family_id = ${familyId} and profile_id = ${profileId}`;
  const replay = await runtimeRec.completeQuiz(profileId, recorded[0]);
  assert.equal(replay.duplicate === true || replay.duplicateAttempt === true, true);
  const rewardsAfter = await sql`select count(*)::int as n from flamquiz.reward_events where family_id = ${familyId} and profile_id = ${profileId}`;
  const badgesAfter = await sql`select count(*)::int as n from flamquiz.profile_badges where family_id = ${familyId} and profile_id = ${profileId}`;
  assert.equal(rewardsAfter[0].n, rewardsBefore[0].n, 'aucune récompense en double');
  assert.equal(badgesAfter[0].n, badgesBefore[0].n, 'aucun badge en double');

  // 3. Trois leçons d'entraînement réelles 8/8 -> badge e3 acquis.
  const versions = {};
  for (const [index, lessonId] of LESSONS.entries()) {
    const quizId = `training-${index}`;
    versions[lessonId] = await publishTraining(runtime1, profileId, quizId, lessonId);
    const result = await compat.completeQuiz(clientQuiz(quizId, versions[lessonId], lessonId, 8), [0, 0, 0, 0, 0, 0, 0, 0]);
    assert.equal(result.remoteStatus, 'confirmed');
  }
  const acquiredAfterLessons = await sql`select badge_id from flamquiz.profile_badges where family_id = ${familyId} and profile_id = ${profileId}`;
  assert.ok(acquiredAfterLessons.some(row => row.badge_id === 'e3'), 'e3 acquis après 3 leçons explorées');

  // 4. Reset 30 jours simulé par des tentatives FUTURES en INSERT direct (tables immuables respectées) :
  // la progression courante reset, le badge acquis e3 est CONSERVÉ.
  for (const [index, lessonId] of LESSONS.entries()) {
    await insertDirectAttempt({
      familyId, profileId, quizId: `training-${index}`, quizVersion: versions[lessonId],
      attemptId: `reset-${index}`, earnedPoints: 1, maxScore: 8,
      createdAtSql: sql`now() + interval '40 days'`
    });
  }
  const snapshotReset = await runtime1.getProfileSnapshot(profileId, 'm153');
  const progressionReset = snapshotReset.snapshot.data.progression;
  assert.equal(progressionReset.metrics.explored, 0, 'progression courante resetée après 40 jours');
  assert.ok(!progressionReset.eligibleBadges.includes('e3'), 'e3 ne est plus éligible courant');
  assert.ok(progressionReset.badges.includes('e3'), 'e3 acquis est CONSERVÉ définitivement (arbitrage 1)');
  assert.ok(progressionReset.badges.includes('q1'), 'q1 acquis conservé également');

  // 5. Niveau courant contrôlé serveur : passage à Seconde -> compteurs isolés, historique conservé.
  const beforeLevel = await runtime1.getProfileSnapshot(profileId, 'dec035');
  const historyLengthBefore = beforeLevel.snapshot.data.history.length;
  const levelResult = await runtime1.setProfileLevel(profileId, 'Seconde', beforeLevel.snapshot.revision);
  assert.equal(levelResult.level, 'Seconde');
  const snapshotSeconde = await runtime1.getProfileSnapshot(profileId, 'm153');
  const progressionSeconde = snapshotSeconde.snapshot.data.progression;
  assert.equal(progressionSeconde.metrics.quiz, 0, 'les compteurs du niveau 6e ne fuient pas vers Seconde');
  assert.equal(progressionSeconde.metrics.explored, 0);
  assert.equal(progressionSeconde.lessons.length, 23, 'catalogue filtré sur le niveau courant (Seconde)');
  assert.ok(progressionSeconde.lessons.every(lesson => lesson.lessonId.startsWith('seconde.')), 'aucune leçon 6e dans les compteurs');
  assert.equal(snapshotSeconde.snapshot.data.history.length, historyLengthBefore, 'historique des anciens niveaux conservé');
  assert.ok(progressionSeconde.badges.includes('e3'), 'les badges acquis survivent au changement de niveau');

  // 6. Anti-falsification : body.level client ignoré, le niveau serveur est imposé.
  const forgedLevel = await runtime1.publishQuizVersion(profileId, {
    quizId: 'level-forge', chapterId: 'x', title: 'Forgé', subject: 'Maths', level: '6e',
    quizType: 'training', questions: serverQuestions(2).map(({ points, ...question }) => question)
  });
  assert.ok(forgedLevel.quiz.quizVersion);
  const storedLevel = await sql`select level from flamquiz.quiz_versions where family_id = ${familyId} and profile_id = ${profileId} and quiz_id = 'level-forge'`;
  assert.equal(storedLevel[0].level, 'Seconde', 'le niveau serveur est imposé, pas celui du client');

  // 7. Route niveau : liste blanche et CAS.
  await assert.rejects(() => runtime1.setProfileLevel(profileId, 'Terminale', beforeLevel.snapshot.revision), error => error?.status === 400);
  await assert.rejects(() => runtime1.setProfileLevel(profileId, '6e', 0), error => error?.status === 409, 'CAS sur révision obsolète');

  // 8. Intégrité de la projection historique.
  assert.ok(Array.isArray(snapshotSeconde.snapshot.data.projection.completedQuizIds));
  assert.equal(typeof snapshotSeconde.snapshot.data.projection.bestPercentByQuiz, 'object');
  assert.equal(typeof snapshotSeconde.snapshot.data.projection.chapterAverages, 'object');
  assert.equal(typeof snapshotSeconde.snapshot.data.projection.starsTotal, 'number');

  // 9. Isolation familiale sur le niveau et la projection.
  const email2 = `m1651-p2-${suffix}@example.test`;
  await createParent(email2);
  const runtime2 = makeRuntime({ storage: memoryStorage(), deviceStorage: memoryDeviceStorage() });
  await runtime2.signIn(email2, PARENT_PASSWORD);
  await runtime2.enrollDevice('l3-m1651-appareil-2');
  await runtime2.createFamily('Famille M165.1 bis');
  await assert.rejects(() => runtime2.setProfileLevel(profileId, '6e', 0), error => error?.status === 403);
  await assert.rejects(() => runtime2.getProfileSnapshot(profileId, 'm153'), error => error?.status === 403);
});

test('L3 M165.1 : aucune attribution rétroactive sur everBest (profil sans acquisition serveur)', async () => {
  const suffix = Date.now();
  const email = `m1651-p3-${suffix}@example.test`;
  await createParent(email);
  const runtime = makeRuntime({ storage: memoryStorage(), deviceStorage: memoryDeviceStorage() });
  await runtime.signIn(email, PARENT_PASSWORD);
  await runtime.enrollDevice('l3-m1651-appareil-3');
  const family = await runtime.createFamily('Famille M165.1 retro');
  const familyId = family.family.family_id;
  const profile = await runtime.createProfile('Bob', family.snapshot.revision);
  const profileId = profile.profile.profile_id;

  // Tentatives INSÉRÉES DIRECTEMENT (hors complétion serveur) : everBest 8 partout,
  // progression courante resetée, aucun badge jamais acquis.
  for (const [index, lessonId] of LESSONS.entries()) {
    const quizId = `retro-${index}`;
    const quizVersion = await publishTraining(runtime, profileId, quizId, lessonId);
    await insertDirectAttempt({
      familyId, profileId, quizId, quizVersion, attemptId: `retro-old-${index}`,
      earnedPoints: 8, maxScore: 8, createdAtSql: sql`now() - interval '40 days'`
    });
    await insertDirectAttempt({
      familyId, profileId, quizId, quizVersion, attemptId: `retro-new-${index}`,
      earnedPoints: 1, maxScore: 8, createdAtSql: sql`now()`
    });
  }
  const snapshot = await runtime.getProfileSnapshot(profileId, 'm153');
  const progression = snapshot.snapshot.data.progression;
  assert.ok(progression.lessons.filter(lesson => LESSONS.includes(lesson.lessonId)).every(lesson => lesson.everBest === 8), 'everBest 8 partout');
  assert.equal(progression.metrics.explored, 0, 'progression courante sous le seuil');
  assert.deepEqual(progression.acquiredBadges, [], 'aucun badge acquis serveur');
  assert.ok(!progression.badges.includes('e3'), 'AUCUNE attribution rétroactive sur everBest (arbitrage 1)');
  assert.ok(!progression.badges.includes('em') && !progression.badges.includes('ea'));
});

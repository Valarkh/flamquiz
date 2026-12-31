// M165 — preuves L3 réelles : projection pédagogique certifiée (moteur alimenté par les tentatives
// vérifiées et les récompenses serveur), métadonnées lessonId des versions immuables, non-casse de
// la projection historique, refus des lessonId forgés hors catalogue, isolation inter-familles.
// Chaîne réelle : runtime + pont claude-compat + backend + GoTrue + PostgreSQL (CI Docker).
// Seul le storage local est en mémoire (déclaré) ; le quiz photo est semé en SQL (contour documenté M163).
import test from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import { createRequire } from 'node:module';
import { createApp } from '../../backend/src/app.js';
import { createDatabase } from '../../backend/src/db.js';
import { parseRuntimeConfig, createFlamQuizRuntime, createClaudeCompatibility } from '../../runtime/src/index.js';
import { createLocalStore } from '../../prototype-local/m153-quiz-completion/src/simulated-adapters.js';
import { validateServerSnapshot } from '../../runtime/src/snapshot-guard.js';
import { validateCertifiedProgression } from '../../runtime-app/src/native-home.js';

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
const LESSON_ID = '6e.maths.nombres-et-calculs.calcul';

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

function trainingQuestions(count) {
  return Array.from({ length: count }, (_, index) => ({
    id: `q${index + 1}`,
    choices: [{ id: `q${index + 1}-c1` }, { id: `q${index + 1}-c2` }],
    correctChoiceId: `q${index + 1}-c1`
  }));
}

function clientQuiz(quizId, quizVersion, lessonId, count) {
  return {
    quizId,
    quizVersion,
    lessonId,
    train: true,
    title: 'Calcul',
    subject: 'Maths',
    level: '6e',
    chapitre: 'Nombres et calculs',
    questions: Array.from({ length: count }, (_, index) => ({
      q: `Question ${index + 1} ?`,
      choices: ['a', 'b'],
      answer: 0,
      choiceIds: [`q${index + 1}-c1`, `q${index + 1}-c2`],
      why: 'parce que'
    }))
  };
}

test('L3 progression certifiée : lessonId immuable, moteur alimenté serveur, projection historique intacte, forgés refusés', async () => {
  const suffix = Date.now();
  const email1 = `m165-p1-${suffix}@example.test`;
  await createParent(email1);
  const runtime1 = makeRuntime({ storage: memoryStorage(), deviceStorage: memoryDeviceStorage() });
  await runtime1.signIn(email1, PARENT_PASSWORD);
  await runtime1.enrollDevice('l3-m165-appareil-1');
  const family = await runtime1.createFamily('Famille M165');
  const familyId = family.family.family_id;
  const profile = await runtime1.createProfile('Alice', family.snapshot.revision);
  const profileId = profile.profile.profile_id;
  const compat = createClaudeCompatibility({
    runtime: runtime1, familyId, profileId, createLocalStore: () => createLocalStore()
  });

  // 1. Quiz d'entraînement publié avec son lessonId stable (version immuable).
  const published = await runtime1.publishQuizVersion(profileId, {
    quizId: 'training-calcul',
    chapterId: 'nombres-et-calculs',
    title: 'Calcul',
    subject: 'Maths',
    level: '6e',
    lessonId: LESSON_ID,
    quizType: 'training',
    questions: trainingQuestions(8)
  });
  const publishedVersion = published.quiz?.quizVersion;
  assert.ok(publishedVersion, 'version immuable publiée');
  const stored = await sql`select lesson_id, quiz_type from flamquiz.quiz_versions where family_id = ${familyId} and profile_id = ${profileId} and quiz_id = 'training-calcul'`;
  assert.equal(stored[0].lesson_id, LESSON_ID, 'lesson_id persisté dans la version immuable');
  assert.equal(stored[0].quiz_type, 'training');

  // 2. Complétion réelle via le pont : 8/8 à l'entraînement.
  const result = await compat.completeQuiz(clientQuiz('training-calcul', publishedVersion, LESSON_ID, 8), [0, 0, 0, 0, 0, 0, 0, 0]);
  assert.equal(result.remoteStatus, 'confirmed', JSON.stringify(result.sync ?? result.syncError));

  // 3. Projection certifiée : leçon comptée, projection historique intacte.
  const snapshot = await runtime1.getProfileSnapshot(profileId, 'm153');
  const progression = snapshot.snapshot.data.progression;
  assert.ok(progression, 'progression certifiée présente dans le snapshot');
  const lesson = progression.lessons.find(item => item.lessonId === LESSON_ID);
  assert.ok(lesson, 'leçon du catalogue présente');
  assert.equal(lesson.currentBest, 8);
  assert.equal(lesson.explored, true, 'seuil historique 4 atteint');
  assert.equal(lesson.mastered, true, 'seuil 6 atteint');
  assert.equal(progression.metrics.explored, 1);
  assert.equal(progression.metrics.maths, 1);
  assert.equal(progression.metrics.quiz, 0, "l'entraînement n'est pas un quiz photo (historique)");
  assert.ok(!progression.badges.includes('q1'), 'pas de badge quiz pour un entraînement');
  // Projection historique inchangée dans les mêmes snapshots.
  assert.deepEqual(snapshot.snapshot.data.projection.completedQuizIds, ['training-calcul']);
  assert.equal(snapshot.snapshot.data.projection.bestPercentByQuiz['training-calcul'], 100);
  assert.equal(typeof snapshot.snapshot.data.projection.chapterAverages, 'object');
  assert.equal(typeof snapshot.snapshot.data.projection.starsTotal, 'number');
  assert.ok(snapshot.snapshot.data.history.some(entry => entry.quizId === 'training-calcul'));

  // 4. lessonId forgé hors catalogue : publié (format valide) mais ignoré par le moteur.
  const forged = await runtime1.publishQuizVersion(profileId, {
    quizId: 'training-forge',
    chapterId: 'nombres-et-calculs',
    title: 'Calcul forgé',
    subject: 'Maths',
    level: '6e',
    lessonId: '6e.maths.nombres-et-calculs.inconnu',
    quizType: 'training',
    questions: trainingQuestions(8)
  });
  await compat.completeQuiz(clientQuiz('training-forge', forged.quiz?.quizVersion, '6e.maths.nombres-et-calculs.inconnu', 8), [0, 0, 0, 0, 0, 0, 0, 0]);
  const snapshot2 = await runtime1.getProfileSnapshot(profileId, 'm153');
  const progression2 = snapshot2.snapshot.data.progression;
  assert.equal(progression2.lessons.some(item => item.lessonId === '6e.maths.nombres-et-calculs.inconnu'), false,
    'un lessonId hors catalogue ne crée aucune progression de leçon');
  assert.equal(progression2.metrics.explored, 1, 'les compteurs leçons ne bougent pas');
  assert.equal(progression2.lessons.find(item => item.lessonId === LESSON_ID).currentBest, 8, 'la leçon connue est inchangée');

  // 5. Quiz photo semé en SQL (contour documenté M163) : aucune nouvelle récompense de volume ou de score.
  const photoQuestions = trainingQuestions(2).map(question => ({ ...question, points: 1 }));
  await sql`
    insert into flamquiz.quiz_versions(
      family_id, profile_id, quiz_id, quiz_version, title, subject, level, quiz_type,
      chapter_id, questions, reward
    ) values (
      ${familyId}, ${profileId}, 'quiz-photo-m165', 'v1', 'Quiz photo M165', 'Maths', '6e', 'photo',
      'maths', ${sql.json(photoQuestions)}::jsonb, ${sql.json({ bonus: false, thresholds: [] })}::jsonb
    )`;
  const photoResult = await compat.completeQuiz({
    quizId: 'quiz-photo-m165', quizVersion: 'v1', title: 'Quiz photo M165', subject: 'Maths', level: '6e', chapitre: 'maths',
    questions: [
      { q: 'Q1 ?', choices: ['a', 'b'], answer: 0, choiceIds: ['q1-c1', 'q1-c2'], why: 'w' },
      { q: 'Q2 ?', choices: ['a', 'b'], answer: 0, choiceIds: ['q2-c1', 'q2-c2'], why: 'w' }
    ]
  }, [0, 0]);
  assert.equal(photoResult.remoteStatus, 'confirmed');
  const snapshot3 = await runtime1.getProfileSnapshot(profileId, 'm153');
  const progression3 = snapshot3.snapshot.data.progression;
  assert.equal(progression3.metrics.quiz, 1);
  assert.equal(progression3.metrics.perfect, 1);
  assert.ok(!progression3.eligibleBadges.includes('q1'), 'aucun nouveau badge q1 pour le volume');
  assert.ok(!progression3.eligibleBadges.includes('p1'), 'aucun nouveau badge p1 pour un score parfait');
  assert.deepEqual(progression3.badges, [], 'aucun badge automatique après le quiz photo');
  assert.equal(progression3.metrics.stars, photoResult.outcome.stars, 'étoiles = récompenses serveur');
  assert.equal(snapshot3.snapshot.data.projection.starsTotal, photoResult.outcome.stars, 'starsTotal historique cohérent');

  // 6. Isolation inter-familles sur la projection.
  const email2 = `m165-p2-${suffix}@example.test`;
  await createParent(email2);
  const runtime2 = makeRuntime({ storage: memoryStorage(), deviceStorage: memoryDeviceStorage() });
  await runtime2.signIn(email2, PARENT_PASSWORD);
  await runtime2.enrollDevice('l3-m165-appareil-2');
  await runtime2.createFamily('Famille M165 bis');
  await assert.rejects(() => runtime2.getProfileSnapshot(profileId, 'm153'), error => error?.status === 403);
});


test('L3 A01 : même operation_id dans deux profils d’une famille reste strictement isolé', async () => {
  const suffix = Date.now();
  const email = `m165-a01-${suffix}@example.test`;
  await createParent(email);
  const runtime = makeRuntime({ storage: memoryStorage(), deviceStorage: memoryDeviceStorage() });
  await runtime.signIn(email, PARENT_PASSWORD);
  await runtime.enrollDevice('l3-a01-appareil');
  const family = await runtime.createFamily('Famille A01');
  const familyId = family.family.family_id;

  let familySnapshot = await runtime.getFamilySnapshot();
  const profileA = await runtime.createProfile('Alice A01', familySnapshot.snapshot.revision);
  familySnapshot = await runtime.getFamilySnapshot();
  const profileB = await runtime.createProfile('Bob A01', familySnapshot.snapshot.revision);
  const profileAId = profileA.profile.profile_id;
  const profileBId = profileB.profile.profile_id;

  // Les quiz photo sont semés directement en SQL : la publication cliente
  // est volontairement réservée aux quiz sans récompense (training/bonus).
  const photoQuestions = trainingQuestions(2).map(question => ({ ...question, points: 1 }));
  for (const profileId of [profileAId, profileBId]) {
    await sql`
      insert into flamquiz.quiz_versions(
        family_id, profile_id, quiz_id, quiz_version, title, subject, level, quiz_type,
        chapter_id, questions, reward
      ) values (
        ${familyId}, ${profileId}, 'a01-shared-quiz', 'v1', 'Quiz partagé A01', 'Maths', '6e', 'photo',
        'nombres-et-calculs', ${sql.json(photoQuestions)}::jsonb, ${sql.json({ bonus: false, thresholds: [] })}::jsonb
      )`;
  }
  const quizVersion = 'v1';
  const primeQuiz = await runtime.publishQuizVersion(profileBId, {
    quizId: 'a01-prime-quiz', chapterId: 'nombres-et-calculs', title: 'Quiz préalable A01',
    subject: 'Maths', level: '6e', quizType: 'training', questions: trainingQuestions(2)
  });

  const beforeA = await runtime.getProfileSnapshot(profileAId, 'm153');
  const beforeB = await runtime.getProfileSnapshot(profileBId, 'm153');
  await runtime.completeQuiz(profileBId, {
    operationId: 'a01-prime-operation', attemptId: 'a01-prime-attempt',
    quizId: 'a01-prime-quiz', quizVersion: primeQuiz.quiz.quizVersion,
    answers: [{ questionId: 'q1', choiceId: 'q1-c1' }, { questionId: 'q2', choiceId: 'q2-c1' }],
    baseRevision: beforeB.snapshot.revision
  });
  const afterPrimeB = await runtime.getProfileSnapshot(profileBId, 'm153');

  const sharedOperationId = 'a01-same-operation-two-profiles';
  await runtime.completeQuiz(profileAId, {
    operationId: sharedOperationId, attemptId: 'a01-attempt-alice',
    quizId: 'a01-shared-quiz', quizVersion,
    answers: [{ questionId: 'q1', choiceId: 'q1-c1' }, { questionId: 'q2', choiceId: 'q2-c1' }],
    baseRevision: beforeA.snapshot.revision
  });
  await runtime.completeQuiz(profileBId, {
    operationId: sharedOperationId, attemptId: 'a01-attempt-bob',
    quizId: 'a01-shared-quiz', quizVersion,
    answers: [{ questionId: 'q1', choiceId: 'q1-c1' }, { questionId: 'q2', choiceId: 'q2-c1' }],
    baseRevision: afterPrimeB.snapshot.revision
  });

  const [snapshotA, snapshotB] = await Promise.all([
    runtime.getProfileSnapshot(profileAId, 'm153'),
    runtime.getProfileSnapshot(profileBId, 'm153')
  ]);
  const sharedHistoryA = snapshotA.snapshot.data.history.filter(item => item.operationId === sharedOperationId);
  const sharedHistoryB = snapshotB.snapshot.data.history.filter(item => item.operationId === sharedOperationId);
  assert.equal(sharedHistoryA.length, 1, 'Alice ne voit qu’une tentative liée à son opération');
  assert.equal(sharedHistoryB.length, 1, 'Bob ne voit qu’une tentative liée à son opération');
  assert.equal(sharedHistoryA[0].attemptId, 'a01-attempt-alice');
  assert.equal(sharedHistoryB[0].attemptId, 'a01-attempt-bob');
  assert.equal(snapshotA.snapshot.data.progression.metrics.quiz, 1, 'Alice : aucun doublon de progression');
  assert.equal(snapshotB.snapshot.data.progression.metrics.quiz, 1, 'Bob : aucun doublon de progression');
  assert.equal(snapshotA.snapshot.data.progression.metrics.stars, 0, 'Alice : aucune étoile automatique dupliquée');
  assert.equal(snapshotB.snapshot.data.progression.metrics.stars, 0, 'Bob : aucune étoile automatique dupliquée');

  const operations = await sql`
    select profile_id, operation_id, revision
    from flamquiz.operations
    where family_id = ${familyId} and operation_id = ${sharedOperationId}
    order by profile_id
  `;
  assert.equal(operations.length, 2, 'l’identifiant est présent dans les deux profils de la même famille');
  assert.notEqual(operations[0].revision, operations[1].revision, 'les révisions distinctes sont bien exercées');
});

test('L3 catalogue natif : niveau serveur, leçons canoniques et autorisation inter-familles', async () => {
  const suffix = Date.now();
  const email = `m165-catalogue-${suffix}@example.test`;
  await createParent(email);
  const requests = [];
  const runtime = makeRuntime({
    storage: memoryStorage(),
    deviceStorage: memoryDeviceStorage(),
    fetchImpl: (url, init) => {
      requests.push(String(url));
      return globalThis.fetch(url, init);
    }
  });
  await runtime.signIn(email, PARENT_PASSWORD);
  await runtime.enrollDevice('l3-catalogue-appareil');
  await runtime.createFamily('Famille catalogue');
  let familySnapshot = await runtime.getFamilySnapshot();
  const profileA = await runtime.createProfile('Alice catalogue', familySnapshot.snapshot.revision, '6e');
  familySnapshot = await runtime.getFamilySnapshot();
  const profileB = await runtime.createProfile('Bob catalogue', familySnapshot.snapshot.revision, 'Seconde');
  familySnapshot = await runtime.getFamilySnapshot();
  const profileC = await runtime.createProfile('Camille catalogue', familySnapshot.snapshot.revision, '5e');
  const profileAId = profileA.profile.profile_id;
  const profileBId = profileB.profile.profile_id;
  const profileCId = profileC.profile.profile_id;

  const [catalogueA, catalogueB, catalogueC] = await Promise.all([
    runtime.getProfileCatalogue(profileAId),
    runtime.getProfileCatalogue(profileBId),
    runtime.getProfileCatalogue(profileCId)
  ]);
  assert.equal(catalogueA.catalogue.profileId, profileAId);
  assert.equal(catalogueA.catalogue.level, '6e');
  assert.equal(catalogueA.catalogue.contentAvailability, 'referenced');
  assert.equal(catalogueA.catalogue.lessons.length, 34);
  assert.ok(catalogueA.catalogue.lessons.every(lesson => lesson.level === '6e' && lesson.lessonId.startsWith('6e.')));
  assert.equal(catalogueB.catalogue.profileId, profileBId);
  assert.equal(catalogueB.catalogue.level, 'Seconde');
  assert.equal(catalogueB.catalogue.lessons.length, 23);
  assert.ok(catalogueB.catalogue.lessons.every(lesson => lesson.level === 'Seconde' && lesson.lessonId.startsWith('seconde.')));
  assert.equal(catalogueC.catalogue.profileId, profileCId);
  assert.equal(catalogueC.catalogue.level, '5e');
  assert.equal(catalogueC.catalogue.contentAvailability, 'referenced');
  assert.equal(catalogueC.catalogue.lessons.length, 11);
  assert.ok(catalogueC.catalogue.lessons.every(lesson => lesson.level === '5e' && lesson.lessonId.startsWith('5e.')));
  assert.ok([...catalogueA.catalogue.lessons, ...catalogueB.catalogue.lessons, ...catalogueC.catalogue.lessons].every(lesson => (
    typeof lesson.lessonId === 'string' && typeof lesson.subjectId === 'string'
    && typeof lesson.chapterId === 'string' && typeof lesson.title === 'string'
    && !('questions' in lesson) && !('content' in lesson)
  )));
  assert.equal(new Set([...catalogueA.catalogue.lessons, ...catalogueB.catalogue.lessons, ...catalogueC.catalogue.lessons].map(lesson => lesson.lessonId)).size, 68);
  assert.equal(requests.some(url => url.includes('/ai/')), false, 'aucun appel IA ou quota pendant la consultation');

  const otherEmail = `m165-catalogue-other-${suffix}@example.test`;
  await createParent(otherEmail);
  const otherRuntime = makeRuntime({ storage: memoryStorage(), deviceStorage: memoryDeviceStorage() });
  await otherRuntime.signIn(otherEmail, PARENT_PASSWORD);
  await otherRuntime.enrollDevice('l3-catalogue-autre-appareil');
  await otherRuntime.createFamily('Autre famille catalogue');
  await assert.rejects(() => otherRuntime.getProfileCatalogue(profileAId), error => error?.status === 403);
  await assert.rejects(() => otherRuntime.getProfileCatalogue(profileBId), error => error?.status === 403);
  await assert.rejects(() => otherRuntime.getProfileCatalogue(profileCId), error => error?.status === 403);
});


test('L3 A05 : un quiz conserve son chapitre à travers toutes ses versions', async () => {
  const suffix = Date.now();
  const email = `m165-a05-${suffix}@example.test`;
  await createParent(email);
  const runtime = makeRuntime({ storage: memoryStorage(), deviceStorage: memoryDeviceStorage() });
  await runtime.signIn(email, PARENT_PASSWORD);
  await runtime.enrollDevice('l3-a05-appareil');
  const family = await runtime.createFamily('Famille A05');
  const familyId = family.family.family_id;
  const familySnapshot = await runtime.getFamilySnapshot();
  const created = await runtime.createProfile('Alice A05', familySnapshot.snapshot.revision, '6e');
  const profileId = created.profile.profile_id;
  const quizId = 'a05-chapter-immutable';
  const originalChapter = 'nombres-et-calculs';
  const changedChapter = 'geometrie-et-mesures';

  const published = await runtime.publishQuizVersion(profileId, {
    quizId,
    chapterId: originalChapter,
    title: 'Quiz A05',
    subject: 'Maths',
    quizType: 'training',
    lessonId: LESSON_ID,
    questions: trainingQuestions(8)
  });
  const before = await runtime.getProfileSnapshot(profileId, 'm153');
  await runtime.completeQuiz(profileId, {
    operationId: 'a05-chapter-operation',
    attemptId: 'a05-chapter-attempt',
    quizId,
    quizVersion: published.quiz.quizVersion,
    answers: trainingQuestions(8).map(question => ({ questionId: question.id, choiceId: question.correctChoiceId })),
    baseRevision: before.snapshot.revision
  });

  await assert.rejects(
    () => runtime.updateQuizMetadata(profileId, quizId, {
      quizVersion: published.quiz.quizVersion,
      chapterId: changedChapter
    }),
    error => error?.status === 409 && error?.code === 'QUIZ_CHAPTER_IMMUTABLE'
  );
  await assert.rejects(
    () => runtime.publishQuizVersion(profileId, {
      quizId,
      chapterId: changedChapter,
      title: 'Quiz A05 déplacé',
      subject: 'Maths',
      quizType: 'training',
      lessonId: LESSON_ID,
      questions: trainingQuestions(8)
    }),
    error => error?.status === 409 && error?.code === 'QUIZ_CHAPTER_IMMUTABLE'
  );

  // Une évolution de titre/version reste permise si le chapitre historique est conservé.
  const sameChapterUpdate = await runtime.updateQuizMetadata(profileId, quizId, {
    quizVersion: published.quiz.quizVersion,
    title: 'Quiz A05 actualisé'
  });
  assert.notEqual(sameChapterUpdate.quiz.quizVersion, published.quiz.quizVersion);
  assert.equal(sameChapterUpdate.quiz.chapterId, originalChapter,
    'sans chapitre fourni par un ancien document, le serveur conserve le chapitre canonique');
  const after = await runtime.getProfileSnapshot(profileId, 'm153');
  assert.equal(after.snapshot.data.history.length, 1);
  assert.equal(after.snapshot.data.history[0].quizVersion, published.quiz.quizVersion);
  assert.equal(after.snapshot.data.history[0].chapterId, originalChapter);

  // Même sans tentative, une ancienne version peut encore être jouée hors ligne :
  // changer son chapitre sous le même quizId serait donc dangereux.
  const unplayedId = 'a05-chapter-before-attempt';
  const unplayed = await runtime.publishQuizVersion(profileId, {
    quizId: unplayedId,
    chapterId: originalChapter,
    title: 'Quiz sans tentative',
    subject: 'Maths',
    quizType: 'training',
    questions: trainingQuestions(2)
  });
  await assert.rejects(
    () => runtime.updateQuizMetadata(profileId, unplayedId, {
      quizVersion: unplayed.quiz.quizVersion,
      chapterId: changedChapter
    }),
    error => error?.status === 409 && error?.code === 'QUIZ_CHAPTER_IMMUTABLE'
  );
  const versions = await sql`
    select distinct chapter_id
    from flamquiz.quiz_versions
    where family_id = ${familyId}
      and profile_id = ${profileId}
      and quiz_id = ${unplayedId}
  `;
  assert.deepEqual(versions.map(row => row.chapter_id), [originalChapter]);

  // Déplacer une activité vers un autre chapitre nécessite une nouvelle identité quizId.
  const moved = await runtime.publishQuizVersion(profileId, {
    quizId: 'a05-new-quiz-identity',
    chapterId: changedChapter,
    title: 'Nouvelle activité dans le nouveau chapitre',
    subject: 'Maths',
    quizType: 'training',
    questions: trainingQuestions(2)
  });
  assert.equal(moved.quiz.chapterId, changedChapter);
});


test('L3 A02 : le snapshot PostgreSQL réel passe la validation de scope, digest et progression native', async () => {
  const suffix = Date.now();
  const email = `m165-a02-native-${suffix}@example.test`;
  await createParent(email);
  const runtime = makeRuntime({ storage: memoryStorage(), deviceStorage: memoryDeviceStorage() });
  await runtime.signIn(email, PARENT_PASSWORD);
  await runtime.enrollDevice('l3-a02-native-device');
  const family = await runtime.createFamily('Famille A02 native');
  const familyId = family.family.family_id;
  const familySnapshot = await runtime.getFamilySnapshot();
  const created = await runtime.createProfile('Alice A02', familySnapshot.snapshot.revision, '6e');
  const profileId = created.profile.profile_id;
  const response = await runtime.getProfileSnapshot(profileId, 'm153');
  const snapshot = await validateServerSnapshot(response.snapshot, { familyId, profileId }, webcrypto);
  const validated = validateCertifiedProgression(snapshot.data.progression);
  assert.ok(validated, 'progression serveur rejetée : ' + JSON.stringify(snapshot.data.progression));
  assert.equal(validated.view.stars, 0);
  assert.equal(validated.view.badgeCount, 0);
});


test('L3 A04 : un journal hors ligne conserve seulement les entrées pending valides et le serveur reste autoritaire', async () => {
  const suffix = Date.now();
  const email = `m165-a04-log-${suffix}@example.test`;
  await createParent(email);
  const runtime = makeRuntime({ storage: memoryStorage(), deviceStorage: memoryDeviceStorage() });
  await runtime.signIn(email, PARENT_PASSWORD);
  await runtime.enrollDevice('l3-a04-log-device');
  await runtime.createFamily('Famille A04 journal');
  const familySnapshot = await runtime.getFamilySnapshot();
  const created = await runtime.createProfile('Alice A04', familySnapshot.snapshot.revision, '6e');
  const profileId = created.profile.profile_id;
  const localPending = {
    t: Date.now(), s: 2, ok: 6, n: 8, u: true, c: '6e', p: profileId,
    ti: 'Quiz hors ligne', i: 'quiz-local-a04', ch: 'nombres-et-calculs', m: 'Maths',
    a: 'attempt-local-a04', o: 'operation-local-a04', pending: true, quizType: 'photo', injected: 'must-not-persist'
  };
  const forgedConfirmed = { ...localPending, a: 'attempt-forged-a04', o: 'operation-forged-a04', confirmed: true, ch: 'injected' };
  const missingAttempt = { ...localPending, a: undefined, o: undefined, pending: true };
  await runtime.putProfileDocument(profileId, 'etoiles', {
    id: 'etoiles',
    total: 999,
    log: [localPending, forgedConfirmed, missingAttempt]
  }, 0);

  const response = await runtime.getProfileDocuments(profileId);
  const stars = response.documents.find(document => document.id === 'etoiles');
  assert.ok(stars);
  assert.equal(stars.payload.total, 0, 'le total d’étoiles vient du serveur');
  assert.equal(stars.payload.log.length, 1);
  assert.deepEqual(stars.payload.log[0], {
    t: localPending.t, s: 2, ok: 6, n: 8, u: 1, c: '6e', p: profileId,
    ti: 'Quiz hors ligne', i: 'quiz-local-a04', ch: 'nombres-et-calculs', m: 'Maths',
    a: 'attempt-local-a04', o: 'operation-local-a04', pending: true, confirmed: false, quizType: 'photo'
  });
});

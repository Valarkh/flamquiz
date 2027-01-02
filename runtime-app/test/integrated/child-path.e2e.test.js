import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { createDatabase } from '../../../backend/src/db.js';
import { assertNoAiGeneration } from './ai-request-contract.js';
import {
  createParent, makeRuntime, seedRootRegistrar, authorisedQuizzes, technicalQuestions,
  PASSWORD, LESSON_ID
} from '../../../tests/l3/catalogue-helpers.js';
import {
  M175_LESSON_ID, M175_SYNTHETIC_MARKER,
  createM175SyntheticSubmission, createM175SyntheticEvidence
} from '../../../tests/fixtures/m175/synthetic-quiz.js';

const SUPABASE_URL = (process.env.SUPABASE_URL || process.env.API_URL || '').replace(/\/$/, '');
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SERVICE_ROLE_KEY || process.env.SECRET_KEY || '';
const ANON_KEY = process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_PUBLISHABLE_KEY || process.env.ANON_KEY || '';
const DATABASE_URL = process.env.DATABASE_URL || process.env.DB_URL || '';
const API_BASE_URL = (process.env.API_BASE_URL || 'http://127.0.0.1:43229').replace(/\/$/, '');
const APP_ORIGIN = (process.env.APP_ORIGIN || 'http://127.0.0.1:4173').replace(/\/$/, '');
const PRIVATE_MARKER = 'FIXTURE PRIVÉE CHANTIER 1 — NE PAS PUBLIER';

assert.ok(SUPABASE_URL && SERVICE_KEY && ANON_KEY && DATABASE_URL, 'environnement child-path incomplet');
for (const [name, value] of Object.entries({ SUPABASE_URL, DATABASE_URL, API_BASE_URL, APP_ORIGIN })) {
  assert.ok(/127\.0\.0\.1|localhost|::1/.test(value), `${name} doit être loopback`);
}

const state = {
  sql: null,
  browser: null,
  suffix: 0,
  familyA: null,
  familyB: null,
  privateQuiz: null,
  officialA: null,
  officialB: null,
  aiBaseline: 0,
  contexts: []
};

function nodeRuntime() {
  return makeRuntime({ baseUrl: API_BASE_URL, supabaseUrl: SUPABASE_URL, anonKey: ANON_KEY });
}

async function createAccount(label) {
  const email = `child-path-${label}-${state.suffix}@example.test`;
  await createParent(SUPABASE_URL, SERVICE_KEY, email);
  const runtime = nodeRuntime();
  await runtime.signIn(email, PASSWORD);
  await runtime.enrollDevice(`child-path-${label}-${state.suffix}`);
  const family = await runtime.createFamily(`Famille fixture Child Path ${label}`);
  const profile = await runtime.createProfile(`Profil fixture ${label}`, family.snapshot.revision, '6e');
  const profileId = profile.profile.profile_id;
  const session = await runtime.getSession();
  return {
    runtime,
    email,
    familyId: family.family.family_id,
    profileId,
    principal: { accountId: session.user.id, familyId: family.family.family_id, profileId }
  };
}

async function newContext(label) {
  const context = await state.browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  page.setDefaultTimeout(30000);
  const entry = { label, context, page, email: '', pageErrors: [], aiRequests: [] };
  page.on('pageerror', error => entry.pageErrors.push(error.message));
  page.on('request', request => {
    try {
      const url = new URL(request.url());
      if (/\/ai(?:\/|$)/i.test(url.pathname) || /ai-generation|generate/i.test(url.pathname)) entry.aiRequests.push({ method: request.method(), url: request.url() });
    } catch {}
  });
  await page.route(url => ['fonts.googleapis.com', 'fonts.gstatic.com'].includes(new URL(url).hostname), route => route.abort());
  state.contexts.push(entry);
  return entry;
}

async function login(entry) {
  await entry.page.goto(APP_ORIGIN + '/', { waitUntil: 'domcontentloaded' });
  await entry.page.locator('#auth-form').waitFor();
  await entry.page.locator('#auth-form input[name=email]').fill(entry.email);
  await entry.page.locator('#auth-form input[name=password]').fill(PASSWORD);
  await entry.page.locator('#auth-submit').click();
  await entry.page.locator('#profile-form').waitFor({ timeout: 40000 });
}

async function openChildSpace(page, profileId) {
  const picker = page.locator('#child-picker');
  if (await picker.count()) await picker.first().click();
  await page.locator(`[data-profile-choice="${profileId}"]`).click();
  await page.locator('[data-screen=child-space]').waitFor({ timeout: 40000 });
  await page.locator('.native-hero').waitFor({ timeout: 40000 });
}

async function reopenChildSpace(page, profileId) {
  await page.locator('#child-picker').waitFor({ timeout: 40000 });
  await openChildSpace(page, profileId);
}

async function openCatalogueLesson(page, lessonId = M175_LESSON_ID) {
  await page.locator('[data-native-nav=catalogue]').click();
  const lesson = page.locator(`[data-catalogue-lesson="${lessonId}"]`);
  await lesson.waitFor({ timeout: 40000 });
  await lesson.click();
  await page.locator('[data-catalogue-lesson-detail]').waitFor();
}

async function openPrivateQuiz(page, quizId) {
  await page.locator('[data-native-nav=quizzes]').click();
  const button = page.locator(`[data-native-quiz][data-quiz-id="${quizId}"]`);
  await button.waitFor({ timeout: 40000 });
  await button.click();
}

async function answerQuestion(frame, questionFragment, choiceLabel, { last = false, correct = true, explanation = null } = {}) {
  const canvas = frame.locator(`canvas[aria-label*="${questionFragment}"]`);
  await canvas.waitFor({ timeout: 30000 });
  await frame.locator(`button.hit[aria-label="${choiceLabel}"]`).dispatchEvent('click');
  await frame.locator(`canvas[aria-label*="${questionFragment}"][aria-label*="${correct ? 'Bravo' : 'Pas tout à fait'}"]`).waitFor({ timeout: 30000 });
  if (explanation) assert.match(await canvas.getAttribute('aria-label'), new RegExp(explanation.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  await frame.locator(`button.hit[aria-label="${last ? 'Voir le score' : 'Question suivante'}"]`).dispatchEvent('click');
}

async function finishAndReturn(frame, page, expectedScore) {
  await frame.getByText('Tu as obtenu :').waitFor({ timeout: 60000 });
  await frame.getByText(expectedScore).waitFor({ timeout: 30000 });
  await frame.getByRole('button', { name: 'Retour à l’accueil' }).dispatchEvent('click');
  await page.locator('.native-hero').waitFor({ timeout: 40000 });
}

async function waitForSql(description, query, predicate, timeoutMs = 40000) {
  const deadline = Date.now() + timeoutMs;
  let last = null;
  while (Date.now() < deadline) {
    last = await query();
    if (predicate(last)) return last;
    await new Promise(resolvePromise => setTimeout(resolvePromise, 500));
  }
  throw new Error(`SQL timeout: ${description} — dernier état: ${JSON.stringify(last)}`);
}

async function attemptsFor(profileId, quizId) {
  return await state.sql`
    select attempt_id, operation_id, family_id, profile_id, quiz_id, quiz_version, outcome, status, created_at
    from flamquiz.attempts
    where profile_id = ${profileId} and quiz_id = ${quizId}
    order by created_at, attempt_id`;
}

async function snapshotState(current, quizId, lessonId) {
  const response = await current.runtime.getProfileSnapshot(current.profileId, 'm153');
  const snapshot = response.snapshot;
  return {
    revision: snapshot.revision,
    history: snapshot.data.history.filter(entry => entry.quizId === quizId),
    projection: snapshot.data.projection,
    lesson: snapshot.data.progression.lessons.find(entry => entry.lessonId === lessonId)
  };
}

async function localOfficialOperations(page, quizId) {
  return await page.evaluate(async identifier => {
    const databases = await indexedDB.databases();
    const matches = [];
    for (const description of databases) {
      if (!description.name?.startsWith('flamquiz-sync-')) continue;
      const db = await new Promise((resolve, reject) => {
        const request = indexedDB.open(description.name);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      if (!db.objectStoreNames.contains('operations')) {
        db.close();
        continue;
      }
      const records = await new Promise((resolve, reject) => {
        const request = db.transaction('operations', 'readonly').objectStore('operations').getAll();
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      db.close();
      for (const record of records) {
        if (record.documentId === identifier
          || (Array.isArray(record.value?.questions) && JSON.stringify(record.value).includes(identifier))) {
          matches.push({ documentId: record.documentId, status: record.status });
        }
      }
    }
    return matches;
  }, quizId);
}

async function publishOfficial(label) {
  const editorialKey = `child-path-${label}-synthetic-do-not-publish-${state.suffix}`;
  const submitted = await state.familyA.runtime.submitCuratorContribution(createM175SyntheticSubmission(editorialKey));
  const submissionId = submitted.contribution.submissionId;
  for (const sourceQuestionId of ['q1', 'q2']) {
    await state.familyB.runtime.reviewCuratorQuestion(submissionId, {
      sourceQuestionId,
      decision: 'approved',
      method: 'human',
      evidence: createM175SyntheticEvidence(),
      pedagogicalNote: 'Fixture technique Child Path uniquement, sans validation pédagogique réelle.'
    });
  }
  const published = await state.familyB.runtime.publishCuratorContribution(submissionId, 'PUBLIER');
  assert.ok(published.quiz.title.startsWith(M175_SYNTHETIC_MARKER));
  return { variant: published.quiz, submissionId };
}

async function revokeOfficial(official) {
  const response = await state.familyB.runtime.reviewCuratorQuestion(official.submissionId, {
    sourceQuestionId: 'q1',
    decision: 'revoked',
    reason: 'Révocation technique Child Path dans la stack jetable.',
    pedagogicalNote: 'La variante synthétique entière doit devenir indisponible.'
  });
  assert.equal(response.contribution.status, 'revoked');
}

async function publishPrivateFixture() {
  const quizId = `quiz-child-path-private-${state.suffix}`;
  const published = await state.familyA.runtime.publishQuizVersion(state.familyA.profileId, {
    quizId,
    chapterId: 'nombres-et-calculs',
    title: PRIVATE_MARKER,
    subject: 'Maths',
    level: '6e',
    lessonId: LESSON_ID,
    quizType: 'training',
    questions: technicalQuestions(2)
  });
  const quizVersion = published.quiz.quizVersion;
  const payload = {
    id: quizId,
    quizId,
    quizVersion,
    title: PRIVATE_MARKER,
    subject: 'Maths',
    subjectId: 'Maths',
    level: '6e',
    levelId: '6e',
    chapterId: 'nombres-et-calculs',
    chapitre: 'Nombres et calculs',
    lessonId: LESSON_ID,
    quizType: 'training',
    train: true,
    questions: [
      {
        q: 'FIXTURE PRIVÉE — Combien font 2 + 2 ?',
        choices: ['4', '5'],
        answer: 0,
        why: '2 + 2 = 4.',
        tip: 'Fixture privée réservée au test.',
        choiceIds: ['q1-c1', 'q1-c2']
      },
      {
        q: 'FIXTURE PRIVÉE — Combien font 3 + 3 ?',
        choices: ['6', '7'],
        answer: 0,
        why: '3 + 3 = 6.',
        tip: 'Fixture privée réservée au test.',
        choiceIds: ['q2-c1', 'q2-c2']
      }
    ],
    best: null
  };
  await state.familyA.runtime.putProfileDocument(state.familyA.profileId, quizId, payload, 0);
  return { payload, quizVersion };
}

test.before(async () => {
  state.sql = createDatabase(DATABASE_URL);
  state.browser = await chromium.launch({ headless: true });
  state.suffix = Date.now();
  state.aiBaseline = (await state.sql`select count(*)::int as count from flamquiz.ai_generations`)[0].count;
  state.familyA = await createAccount('a');
  state.familyB = await createAccount('b');
  await seedRootRegistrar(state.sql, state.familyA.principal, `root-child-path-${state.suffix}`);
  await state.familyA.runtime.registerCuratorRegistrar({
    email: state.familyB.email,
    displayName: 'Validateur technique Child Path B',
    permissions: ['validate_human', 'revoke', 'administer'],
    reason: 'Revue indépendante de fixtures synthétiques dans la stack jetable Child Path.'
  });
  state.privateQuiz = await publishPrivateFixture();
  state.officialA = await publishOfficial('a');
  state.officialB = await publishOfficial('b');
});

test.after(async () => {
  for (const entry of state.contexts) await entry.context.close().catch(() => {});
  await state.browser?.close().catch(() => {});
  await state.sql?.end().catch(() => {});
});

test('CHANTIER 1 LOT 1 — parcours privé réel et autorisations officielles fail-closed', async t => {
  await t.test('quiz privé publié par les routes réelles : reprise, explication, tentatives et progression', async () => {
    const entry = await newContext('private');
    entry.email = state.familyA.email;
    await login(entry);
    const page = entry.page;
    const quizId = state.privateQuiz.payload.quizId;
    const baseline = await snapshotState(state.familyA, quizId, LESSON_ID);
    await openChildSpace(page, state.familyA.profileId);
    await openPrivateQuiz(page, quizId);
    let frame = page.frameLocator('iframe.game-frame');
    await answerQuestion(frame, '2 + 2', '4');
    await frame.locator('canvas[aria-label*="3 + 3"]').waitFor();
    await page.locator('#native-game-home').click();
    await page.locator(`[data-paused-quiz="${quizId}"]`).waitFor({ timeout: 40000 });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await reopenChildSpace(page, state.familyA.profileId);
    await page.locator(`[data-paused-quiz="${quizId}"]`).waitFor({ timeout: 40000 });
    await page.locator('#resume-quiz').click();
    frame = page.frameLocator('iframe.game-frame');
    await frame.locator('canvas[aria-label*="3 + 3"]').waitFor({ timeout: 40000 });
    assert.equal(await frame.locator('canvas[aria-label*="2 + 2"]').count(), 0);
    await answerQuestion(frame, '3 + 3', '6', { last: true });
    await finishAndReturn(frame, page, '2 / 2');
    await waitForSql('première tentative privée', () => attemptsFor(state.familyA.profileId, quizId), rows => rows.length === 1);

    await openPrivateQuiz(page, quizId);
    frame = page.frameLocator('iframe.game-frame');
    await answerQuestion(frame, '2 + 2', '5', { correct: false, explanation: '2 + 2 = 4.' });
    await answerQuestion(frame, '3 + 3', '7', { last: true, correct: false, explanation: '3 + 3 = 6.' });
    await finishAndReturn(frame, page, '0 / 2');
    await waitForSql('deuxième tentative privée', () => attemptsFor(state.familyA.profileId, quizId), rows => rows.length === 2);

    await openPrivateQuiz(page, quizId);
    frame = page.frameLocator('iframe.game-frame');
    await answerQuestion(frame, '2 + 2', '4');
    await answerQuestion(frame, '3 + 3', '6', { last: true });
    await finishAndReturn(frame, page, '2 / 2');
    const attempts = await waitForSql('troisième tentative privée', () => attemptsFor(state.familyA.profileId, quizId), rows => rows.length === 3);
    assert.deepEqual(attempts.map(row => Number(row.outcome.earnedPoints)), [2, 0, 2]);
    assert.ok(attempts.every(row => row.status === 'completed' && row.quiz_version === state.privateQuiz.quizVersion));
    const snapshot = await snapshotState(state.familyA, quizId, LESSON_ID);
    assert.equal(snapshot.history.length, 3);
    assert.equal(Number(snapshot.history[0].earnedPoints), 2, 'le premier résultat reste intact');
    assert.equal(snapshot.lesson.attempts, baseline.lesson.attempts + 3);
    assert.equal(snapshot.lesson.currentBest, 2);
    assert.equal(snapshot.lesson.everBest, 2);
    assert.equal(snapshot.lesson.explored, false, 'la répétition ne franchit pas le seuil pédagogique de 4 points');
    assert.equal(snapshot.lesson.mastered, false, 'la répétition ne valide pas la maîtrise');
    assert.equal(Number(snapshot.projection.bestPercentByQuiz[quizId]), 100, 'le meilleur pourcentage conserve le premier plein score');
    const rewards = await state.sql`
      select stars from flamquiz.reward_events where profile_id = ${state.familyA.profileId} and quiz_id = ${quizId}
    `;
    assert.equal(rewards.length, 3);
    assert.ok(rewards.every(row => Number(row.stars) === 0), 'les règles de récompense training sont inchangées');

    const current = await state.familyA.runtime.getProfileSnapshot(state.familyA.profileId, 'm153');
    await assert.rejects(() => state.familyA.runtime.completeQuiz(state.familyA.profileId, {
      operationId: `op-child-path-unauthorized-${state.suffix}`,
      attemptId: `attempt-child-path-unauthorized-${state.suffix}`,
      quizId: 'quiz-child-path-not-authorized',
      quizVersion: 'v1',
      baseRevision: current.snapshot.revision,
      answers: [{ questionId: 'q1', choiceId: 'q1-c1' }]
    }), error => error?.status === 404);
    assert.equal((await attemptsFor(state.familyA.profileId, 'quiz-child-path-not-authorized')).length, 0);
    assert.deepEqual(entry.pageErrors, []);
    assertNoAiGeneration(entry.aiRequests);
  });

  await t.test('lancement officiel revalidé, refus après révocation et absence de copie privée', async () => {
    const entry = await newContext('official-a');
    entry.email = state.familyA.email;
    await login(entry);
    const page = entry.page;
    const quizId = state.officialA.variant.quizId;
    await openChildSpace(page, state.familyA.profileId);
    await openCatalogueLesson(page);
    await page.locator(`[data-catalogue-quiz][data-quiz-id="${quizId}"]`).click();
    let frame = page.frameLocator('iframe.game-frame');
    await answerQuestion(frame, 'Combien de cubes', '4');
    await answerQuestion(frame, 'Combien font 1', '2', { last: true });
    await finishAndReturn(frame, page, '2 / 2');
    await waitForSql('tentative officielle A', () => attemptsFor(state.familyA.profileId, quizId), rows => rows.length === 1);
    const copies = await state.sql`
      select 1 from flamquiz.profile_documents where profile_id = ${state.familyA.profileId} and document_id = ${quizId}
    `;
    assert.equal(copies.length, 0);
    assert.deepEqual(await localOfficialOperations(page, quizId), []);

    await openCatalogueLesson(page);
    const stale = page.locator(`[data-catalogue-quiz][data-quiz-id="${quizId}"]`);
    await stale.waitFor();
    await revokeOfficial(state.officialA);
    await stale.click();
    await page.locator('[data-status]').filter({ hasText: 'n’est plus autorisé' }).waitFor({ timeout: 40000 });
    assert.equal(await page.locator('iframe.game-frame').count(), 0);
    await openCatalogueLesson(page);
    assert.equal(await page.locator(`[data-catalogue-quiz][data-quiz-id="${quizId}"]`).count(), 0);
    assert.equal(await page.locator(`[data-catalogue-quiz][data-quiz-id="${state.officialB.variant.quizId}"]`).count(), 1);
    assert.equal((await attemptsFor(state.familyA.profileId, quizId)).length, 1, 'la tentative historique est conservée');
    assert.equal((await authorisedQuizzes(state.familyA.runtime, state.familyA.profileId)).some(quiz => quiz.quizId === quizId), false);
    assert.equal((await authorisedQuizzes(state.familyB.runtime, state.familyB.profileId)).some(quiz => quiz.quizId === quizId), false);
    assert.deepEqual(await localOfficialOperations(page, quizId), []);
    assert.deepEqual(entry.pageErrors, []);
    assertNoAiGeneration(entry.aiRequests);
  });

  await t.test('reprise officielle en ligne, refus hors ligne puis fermeture après révocation', async () => {
    const entry = await newContext('official-b');
    entry.email = state.familyA.email;
    await login(entry);
    const page = entry.page;
    const quizId = state.officialB.variant.quizId;
    await openChildSpace(page, state.familyA.profileId);
    await openCatalogueLesson(page);
    await page.locator(`[data-catalogue-quiz][data-quiz-id="${quizId}"]`).click();
    let frame = page.frameLocator('iframe.game-frame');
    await answerQuestion(frame, 'Combien de cubes', '4');
    await frame.locator('canvas[aria-label*="Combien font 1"]').waitFor();
    await page.locator('#native-game-home').click();
    await page.locator(`[data-paused-quiz="${quizId}"]`).waitFor({ timeout: 40000 });

    await page.evaluate(profileId => {
      const key = `flamquiz.quiz-session.v1.${profileId}`;
      const session = JSON.parse(localStorage.getItem(key));
      session.quiz.contentScope = undefined;
      session.quiz.quizType = undefined;
      session.quiz.train = undefined;
      session.quiz.questions[1].q = 'QUESTION LOCALE ALTÉRÉE — NE JAMAIS AFFICHER';
      session.updatedAt = new Date().toISOString();
      localStorage.setItem(key, JSON.stringify(session));
    }, state.familyA.profileId);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await reopenChildSpace(page, state.familyA.profileId);
    await page.locator(`[data-paused-quiz="${quizId}"]`).waitFor({ timeout: 40000 });
    await page.locator('#resume-quiz').click();
    frame = page.frameLocator('iframe.game-frame');
    await frame.locator('canvas[aria-label*="Combien font 1"]').waitFor({ timeout: 40000 });
    assert.equal(await frame.locator('canvas[aria-label*="QUESTION LOCALE ALTÉRÉE"]').count(), 0);
    await page.locator('#native-game-home').click();
    await page.locator(`[data-paused-quiz="${quizId}"]`).waitFor({ timeout: 40000 });

    await entry.context.setOffline(true);
    await page.locator('#resume-quiz').click();
    await page.locator('[data-status]').filter({ hasText: 'ne peut pas être revalidée' }).waitFor({ timeout: 40000 });
    assert.equal(await page.locator('iframe.game-frame').count(), 0);
    assert.equal(await page.locator(`[data-paused-quiz="${quizId}"]`).count(), 0);

    await entry.context.setOffline(false);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await reopenChildSpace(page, state.familyA.profileId);
    await page.locator(`[data-paused-quiz="${quizId}"]`).waitFor({ timeout: 40000 });
    await page.locator('#resume-quiz').click();
    frame = page.frameLocator('iframe.game-frame');
    await frame.locator('canvas[aria-label*="Combien font 1"]').waitFor({ timeout: 40000 });
    assert.equal(await frame.locator('canvas[aria-label*="Combien de cubes"]').count(), 0);
    await page.locator('#native-game-home').click();
    await page.locator(`[data-paused-quiz="${quizId}"]`).waitFor({ timeout: 40000 });

    await revokeOfficial(state.officialB);
    await page.locator('#resume-quiz').click();
    await page.locator('[data-status]').filter({ hasText: 'n’est plus autorisé' }).waitFor({ timeout: 40000 });
    assert.equal(await page.locator('iframe.game-frame').count(), 0);
    assert.equal(await page.locator(`[data-paused-quiz="${quizId}"]`).count(), 0);
    await waitForSql('session officielle B cleared',
      () => state.sql`select payload from flamquiz.profile_documents where profile_id = ${state.familyA.profileId} and document_id = 'session-quiz'`,
      rows => rows[0]?.payload?.status === 'cleared');
    const localSession = await page.evaluate(profileId => localStorage.getItem(`flamquiz.quiz-session.v1.${profileId}`), state.familyA.profileId);
    assert.ok(localSession);
    assert.equal(JSON.parse(localSession).status, 'cleared');
    assert.equal(JSON.parse(localSession).questions, undefined);
    await openCatalogueLesson(page);
    assert.equal(await page.locator(`[data-catalogue-quiz][data-quiz-id="${quizId}"]`).count(), 0);
    await page.locator('[data-native-nav=quizzes]').click();
    assert.equal(await page.locator(`[data-native-quiz][data-quiz-id="${quizId}"]`).count(), 0);
    assert.equal((await attemptsFor(state.familyA.profileId, quizId)).length, 0);
    assert.equal((await attemptsFor(state.familyA.profileId, state.officialA.variant.quizId)).length, 1);
    assert.deepEqual(await localOfficialOperations(page, quizId), []);
    assert.deepEqual(entry.pageErrors, []);
    assertNoAiGeneration(entry.aiRequests);
  });

  await t.test('aucune génération IA pendant tout le lot', async () => {
    const count = (await state.sql`select count(*)::int as count from flamquiz.ai_generations`)[0].count;
    assert.equal(count, state.aiBaseline);
  });
});

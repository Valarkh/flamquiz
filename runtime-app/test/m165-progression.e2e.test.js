// M165 — L2 Chromium réel : panneau de progression certifiée serveur et publication du lessonId
// stable par un vrai quiz d'entraînement du jeu historique. Backend simulé par mocks (niveau L2).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { canonicalize } from '../../prototype-local/m153-quiz-completion/src/canonical.js';
import { chromium } from 'playwright';

const ORIGIN = 'http://127.0.0.1:4173';
const FAMILY_ID = '11111111-1111-4111-8111-111111111111';
const PROFILE_A = '22222222-2222-4222-8222-222222222222';
const USER_ID = '33333333-3333-4333-8333-333333333333';
const PARENT_PASSWORD = 'parent-pass';

function makeWorld() {
  return {
    profiles: {
      [PROFILE_A]: { profileId: PROFILE_A, displayName: 'Alice', status: 'active', pinEnabled: false, pinRevision: 0 }
    },
    documents: {
      [PROFILE_A]: [
        // Valeurs LOCALES volontairement différentes du serveur : le panneau ne doit pas les utiliser.
        { id: 'etoiles', revision: 1, payload: { id: 'etoiles', total: 999, log: [], badges: ['q1', 'q10', 'q50'], done: {}, seen: {}, level: '6e' } }
      ]
    },
    publishedQuizzes: [],
    sessionDocs: {}
  };
}

function serverProgression() {
  return {
    schemaVersion: 1,
    timeZone: 'Europe/Paris',
    asOfDay: '2026-12-28',
    badgeBasis: 'current',
    metrics: { quiz: 3, days: 2, perfect: 1, up: 0, stars: 7, rev: 0, explored: 2, maths: 1, fr: 1, mastered: 1 },
    eligibleBadges: [],
    acquiredBadges: ['q1', 'p1'],
    badges: ['q1', 'p1'],
    flame: { currentStreak: 0, lostDays: 0, lastActivityDay: '2026-12-28', activeToday: true },
    currentProgress: { explored: 2, maths: 1, fr: 1, mastered: 1 },
    revisionDays: [],
    personalization: { avatarRevisionTier: 0, colorRevisionTier: 0 },
    lessons: [
      { lessonId: 'm165-maths-lesson', subjectId: 'Maths', chapterId: 'm165-maths-chapter', title: 'Calcul', currentBest: 6, everBest: 6, attempts: 1, lastAttemptAt: '2026-12-28T10:00:00.000Z', explored: true, mastered: true },
      { lessonId: 'm165-fr-lesson', subjectId: 'Français', chapterId: 'm165-fr-chapter', title: 'Lecture', currentBest: 4, everBest: 4, attempts: 1, lastAttemptAt: '2026-12-27T10:00:00.000Z', explored: true, mastered: false }
    ]
  };
}

function m153Snapshot(profileId) {
  const revision = 5;
  const data = {
    familyId: FAMILY_ID,
    profileId,
    history: [],
    rewardEvents: [],
    conflicts: [],
    projection: { completedQuizIds: [], bestPercentByQuiz: {}, chapterAverages: {}, starsTotal: 7 },
    progression: serverProgression()
  };
  const payloadHash = createHash('sha256').update(canonicalize({
    familyId: FAMILY_ID, profileId, revision, data
  }), 'utf8').digest('hex');
  return { source: 'server', familyId: FAMILY_ID, profileId, revision, data, payloadHash };
}

async function openApp(t, world) {
  const browser = await chromium.launch({ headless: true });
  t.after(() => browser.close());
  const page = await browser.newPage();
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));

  await page.route('**/runtime-config.json', route => route.fulfill({
    status: 200, contentType: 'application/json',
    body: JSON.stringify({
      schemaVersion: 1, api: { baseUrl: 'http://127.0.0.1:43229' },
      supabase: { url: 'http://localhost:54321', anonKey: 'sb_publishable_test_key' }, ai: { provider: 'unconfigured' }
    })
  }));
  await page.route('**/auth/v1/token**', route => route.fulfill({
    status: 200, contentType: 'application/json',
    body: JSON.stringify({
      access_token: 'test-access-token', token_type: 'bearer', expires_in: 3600,
      expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: 'test-refresh-token',
      user: { id: USER_ID, aud: 'authenticated', role: 'authenticated', email: 'parent@example.test',
        app_metadata: { provider: 'email', providers: ['email'] }, user_metadata: {}, identities: [], created_at: '2026-01-01T00:00:00.000Z' }
    })
  }));
  await page.route('**/devices/enroll', route => route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ ok: true, deviceId: 'dev-1' }) }));
  await page.route('**/family/snapshot', route => route.fulfill({
    status: 200, contentType: 'application/json',
    body: JSON.stringify({
      ok: true,
      snapshot: { source: 'server', scope: { type: 'family', familyId: FAMILY_ID }, revision: 1, payloadHash: '00',
        data: { familyId: FAMILY_ID, name: 'Famille Test', profiles: Object.values(world.profiles) } }
    })
  }));
  await page.route('**/profiles/*/snapshot**', route => {
    const profileId = route.request().url().match(/profiles\/([0-9a-f-]{36})/)[1];
    if (route.request().url().includes('format=m153')) {
      return route.fulfill({
        status: 200, contentType: 'application/json',
        body: JSON.stringify({ ok: true, snapshot: m153Snapshot(profileId) })
      });
    }
    return route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify({ ok: true, snapshot: { source: 'server', scope: { type: 'profile' }, revision: 5, data: {}, payloadHash: '00' } })
    });
  });
  await page.route('**/profiles/*/completions', route => route.abort('failed'));
  await page.route('**/profiles/*/quizzes/*/metadata', route => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, quiz: { quizId: 'quiz-42', quizVersion: 'v1' } }) }));
  await page.route('**/profiles/*/quizzes', route => {
    if (route.request().method() === 'POST') {
      const body = route.request().postDataJSON() || {};
      world.publishedQuizzes.push(body);
      return route.fulfill({
        status: 200, contentType: 'application/json',
        body: JSON.stringify({ ok: true, quiz: { quizId: body.quizId, quizVersion: 'v-test', chapterId: body.chapterId }, duplicate: false })
      });
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, quizzes: [] }) });
  });
  await page.route('**/profiles/*/documents/*', route => {
    const profileId = route.request().url().match(/profiles\/([0-9a-f-]{36})/)[1];
    if (route.request().method() === 'PUT') {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, document: { id: 'doc', revision: 2 } }) });
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, documents: world.documents[profileId] || [] }) });
  });
  await page.route('**/profiles/*/documents', route => {
    const profileId = route.request().url().match(/profiles\/([0-9a-f-]{36})/)[1];
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, documents: world.documents[profileId] || [] }) });
  });
  return { page, pageErrors };
}

async function waitForCondition(condition, timeoutMs = 10000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await condition()) return;
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  throw new Error('condition non atteinte dans le délai imparti');
}

async function loginAndOpenAlice(page) {
  await page.goto(ORIGIN);
  await page.getByRole('heading', { name: 'Bienvenue !' }).waitFor();
  await page.locator('#auth-form input[name=email]').fill('parent@example.test');
  await page.locator('#auth-form input[name=password]').fill(PARENT_PASSWORD);
  await page.locator('#auth-submit').click();
  await page.locator('#child-picker').waitFor();
  await page.locator('#child-picker').click();
  await page.locator(`[data-profile-choice="${PROFILE_A}"]`).click();
  await page.locator('[data-screen=child-space]').waitFor();
  await page.locator('.native-hero').waitFor();
  await page.locator('[data-progression-certified][data-source="fresh"]').waitFor({ timeout: 20000 });
  return page.frameLocator('iframe.game-frame');
}

test('L2 panneau de progression : valeurs certifiées serveur, jamais les valeurs locales', async t => {
  const world = makeWorld();
  const { page, pageErrors } = await openApp(t, world);
  await loginAndOpenAlice(page);
  const panel = page.locator('[data-progression-certified]');
  await panel.waitFor({ state: 'visible', timeout: 15000 });
  assert.equal(await panel.locator('[data-progression-badges]').textContent(), '2 / 19 badges acquis', 'badges historiques serveur (pas les 3 badges locaux forgés)');
  assert.equal(await panel.locator('[data-progression-stars]').textContent(), '7 étoiles historiques', 'étoiles serveur (pas les 999 locales)');
  assert.equal(await panel.locator('[data-progression-flame]').count(), 0);
  assert.doesNotMatch(await panel.textContent(), /Série quotidienne|flamme 4/);
  assert.match(await panel.locator('[data-progression-lessons]').textContent(), /2 leçons explorées, 1 maîtrisées/);
  assert.deepEqual(pageErrors, []);
});

test('L2 entraînement réel : le lessonId stable est publié avec la version immuable du quiz', async t => {
  const world = makeWorld();
  world.documents[PROFILE_A].push({
    id: 'quiz-calcul', revision: 1,
    payload: {
      id: 'quiz-calcul', title: 'Calcul', subject: 'Maths', level: '6e', train: true, bonus: true, best: null,
      questions: Array.from({ length: 8 }, (_, index) => ({
        q: `Calcul ${index + 1} ?`, choices: ['1', '2', '3'], answer: 1, why: 'Explication.', tip: 'Astuce.'
      }))
    }
  });
  const { page, pageErrors } = await openApp(t, world);
  const frame = await loginAndOpenAlice(page);
  await page.locator('[data-quiz-id=quiz-calcul]').dispatchEvent('click');
  await frame.locator('canvas[role="img"]').first().waitFor({ timeout: 15000 });

  // Huit questions : réponse au premier choix puis question suivante (peu importe le score).
  for (let index = 0; index < 8; index += 1) {
    await frame.locator('button.hit').first().dispatchEvent('click');
    const last = index === 7;
    await frame.locator(`button.hit[aria-label="${last ? 'Voir le score' : 'Question suivante'}"]`).dispatchEvent('click');
    if (!last) await page.waitForTimeout(120);
  }
  await frame.getByText('Tu as obtenu :').waitFor({ timeout: 20000 });
  await waitForCondition(() => world.publishedQuizzes.length >= 1);

  const published = world.publishedQuizzes[0];
  assert.equal(published.lessonId, '6e.maths.nombres-et-calculs.calcul', 'lessonId stable déduit du catalogue, pas des questions');
  assert.equal(published.quizType, 'training');
  assert.equal(published.subject, 'Maths');
  assert.equal(published.chapterId, 'nombres-et-calculs');
  assert.equal(published.questions.length, 8);
  assert.deepEqual(pageErrors, []);
});

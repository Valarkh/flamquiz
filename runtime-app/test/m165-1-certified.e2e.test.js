// M165.1 — L2 Chromium réel : écrans du jeu sur projection certifiée, hors ligne avec dernière
// projection synchronisée, opérations en attente distinguées, niveau de profil contrôlé serveur.
// Backend simulé par mocks réseau (niveau L2 assumé).
import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const ORIGIN = 'http://127.0.0.1:4173';
const FAMILY_ID = '11111111-1111-4111-8111-111111111111';
const PROFILE_A = '22222222-2222-4222-8222-222222222222';
const USER_ID = '33333333-3333-4333-8333-333333333333';
const PARENT_PASSWORD = 'parent-pass';

function makeWorld() {
  return {
    profiles: {
      [PROFILE_A]: { profileId: PROFILE_A, displayName: 'Alice', status: 'active', level: '6e', pinEnabled: false, pinRevision: 0 }
    },
    documents: {
      // Badges LOCAUX forgés : l'écran doit afficher la projection serveur, pas ceux-ci.
      [PROFILE_A]: [
        { id: 'etoiles', revision: 1, payload: { id: 'etoiles', total: 999, log: [], badges: ['q1', 'q10', 'q50'], done: {}, seen: {}, level: '6e' } },
        { id: 'quiz-42', revision: 1, payload: { id: 'quiz-42', quizId: 'quiz-42', quizVersion: 'v1', title: 'Quiz démo', subject: 'Maths', level: '6e', best: null, questions: [{ q: 'Combien font 2+2 ?', choices: ['3', '4', '5'], answer: 1, why: '2+2=4.', tip: 'Compte.' }] } }
      ]
    },
    levelCalls: [],
    progression: serverProgression()
  };
}

function serverProgression() {
  return {
    schemaVersion: 1,
    timeZone: 'Europe/Paris',
    asOfDay: '2026-12-29',
    badgeBasis: 'current',
    metrics: { quiz: 3, days: 2, perfect: 1, up: 1, stars: 7, rev: 1, explored: 0, maths: 0, fr: 0, mastered: 0 },
    eligibleBadges: [],
    acquiredBadges: ['q1', 'p1'],
    badges: ['q1', 'p1'],
    flame: { currentStreak: 0, lostDays: 0, lastActivityDay: '2026-12-29', activeToday: true },
    currentProgress: { explored: 0, maths: 0, fr: 0, mastered: 0 },
    revisionDays: ['2026-12-27'],
    personalization: { avatarRevisionTier: 0, colorRevisionTier: 0 },
    lessons: []
  };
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
        body: JSON.stringify({
          ok: true,
          snapshot: {
            source: 'server', familyId: FAMILY_ID, profileId, revision: 5, payloadHash: '00',
            data: {
              familyId: FAMILY_ID, profileId,
              history: [], rewardEvents: [], conflicts: [],
              projection: { completedQuizIds: [], bestPercentByQuiz: {}, chapterAverages: {}, starsTotal: 7 },
              progression: world.progression
            }
          }
        })
      });
    }
    return route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify({ ok: true, snapshot: { source: 'server', scope: { type: 'profile', familyId: FAMILY_ID, profileId }, revision: 5, data: {}, payloadHash: '00' } })
    });
  });
  await page.route('**/profiles/*/level', route => {
    const profileId = route.request().url().match(/profiles\/([0-9a-f-]{36})/)[1];
    const body = route.request().postDataJSON() || {};
    world.levelCalls.push({ profileId, body });
    world.profiles[profileId] = { ...world.profiles[profileId], level: body.level };
    return route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify({
        ok: true, level: body.level, revision: 6,
        familySnapshot: {
          source: 'server', scope: { type: 'family', familyId: FAMILY_ID }, revision: 2, payloadHash: '00',
          data: { familyId: FAMILY_ID, name: 'Famille Test', profiles: Object.values(world.profiles) }
        }
      })
    });
  });
  await page.route('**/profiles/*/completions', route => route.abort('failed'));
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

async function waitForCondition(condition, timeoutMs = 12000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await condition()) return;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error('condition non atteinte dans le délai imparti');
}

async function login(page) {
  await page.goto(ORIGIN);
  await page.getByRole('heading', { name: 'Bienvenue !' }).waitFor();
  await page.locator('#auth-form input[name=email]').fill('parent@example.test');
  await page.locator('#auth-form input[name=password]').fill(PARENT_PASSWORD);
  await page.locator('#auth-submit').click();
  await page.locator('#child-picker').waitFor();
}

async function openAlice(page) {
  const home = page.locator('#child-picker');
  if (await home.count() && await home.first().isVisible().catch(() => false)) await home.first().click();
  await page.locator(`[data-profile-choice="${PROFILE_A}"]`).click();
  await page.locator('[data-screen=child-space]').waitFor();
  await page.locator('.native-hero').waitFor();
  const resume = page.locator('#resume-quiz');
  if (await resume.count() && await resume.first().isVisible().catch(() => false)) await resume.first().dispatchEvent('click');
  else await page.locator('[data-quiz-id=quiz-42]').dispatchEvent('click');
  const frame = page.frameLocator('iframe.game-frame');
  await frame.locator('canvas[aria-label*="2+2"]').waitFor({ timeout: 20000 });
  return page.frames().find(candidate => candidate.url().includes('/legacy/index.html'));
}

test('L2 écran badges du jeu : projection certifiée serveur, pas les badges locaux forgés', async t => {
  const world = makeWorld();
  const { page, pageErrors } = await openApp(t, world);
  await login(page);
  const game = await openAlice(page);
  await waitForCondition(() => game.evaluate(() => (certifiedProgression()?.badges || []).length === 2));

  const text = await game.evaluate(() => { badges(); return document.querySelector('#app').innerText; });
  assert.match(text, /Badges acquis certifiés : 2 sur 19/, 'badges certifiés serveur (pas les 3 locaux forgés)');
  assert.match(text, /Projection certifiée serveur/, 'note de certification affichée');
  assert.doesNotMatch(text, /non certifiées/);
  const stats = await game.evaluate(() => stats());
  assert.equal(stats.quiz, 3, 'compteurs certifiés serveur');
  assert.equal(stats.stars, 7, 'étoiles certifiées (pas les 999 locales)');
  assert.deepEqual(pageErrors, []);
});

test('L2 opérations en attente signalées distinctement des récompenses certifiées', async t => {
  const world = makeWorld();
  const { page, pageErrors } = await openApp(t, world);
  await login(page);
  const game = await openAlice(page);
  await waitForCondition(() => game.evaluate(() => (certifiedProgression()?.badges || []).length === 2));

  // Injection d'une opération locale en attente (simulation d'une synchronisation non confirmée).
  await game.evaluate(async () => {
    await enqueueLocalOperation('etoiles', { id: 'etoiles', total: 7, log: [], badges: [] }, 'pending-test-signature');
  });
  const text = await game.evaluate(() => { badges(); return document.querySelector('#app').innerText; });
  assert.match(text, /en attente de confirmation serveur/, 'opération pending signalée');
  assert.match(text, /ne sont pas encore certifiées/, 'récompense pending non présentée comme certifiée');
  assert.match(text, /Badges acquis certifiés : 2 sur 19/, 'badges affichés = dernière projection certifiée');
  await game.evaluate(() => { localOperations.delete('pending-test'); });
  assert.deepEqual(pageErrors, []);
});

test('L2 hors ligne : dernière projection certifiée synchronisée affichée après rechargement', async t => {
  const world = makeWorld();
  const { page, pageErrors } = await openApp(t, world);
  await login(page);
  const game = await openAlice(page);
  await waitForCondition(() => game.evaluate(() => (certifiedProgression()?.badges || []).length === 2));

  // Coupure réseau totale sur les ressources profil puis rechargement.
  await page.route('**/profiles/*/snapshot**', route => route.abort('failed'));
  await page.route('**/profiles/*/documents**', route => route.abort('failed'));
  await page.reload();
  await page.locator('#child-picker').waitFor();
  const gameOffline = await openAlice(page);
  const text = await gameOffline.evaluate(() => { badges(); return document.querySelector('#app').innerText; });
  assert.match(text, /Badges acquis certifiés : 2 sur 19/, 'dernière projection certifiée restaurée depuis le cache local');
  assert.match(text, /Projection certifiée serveur/, 'provenance certifiée toujours indiquées');
  assert.deepEqual(pageErrors, []);
});

function eligiblePedagogicalProgression() {
  const projection = serverProgression();
  projection.metrics = { ...projection.metrics, explored: 3, maths: 3, mastered: 0 };
  projection.currentProgress = { explored: 3, maths: 3, fr: 0, mastered: 0 };
  projection.eligibleBadges = ['e3'];
  projection.lessons = ['a', 'b', 'c'].map(id => ({
    lessonId: `6e.maths.fixture.${id}`,
    subjectId: 'Maths',
    chapterId: 'fixture',
    title: `Fixture ${id}`,
    currentBest: 4,
    everBest: 4,
    attempts: 1,
    lastAttemptAt: '2026-12-29T10:00:00.000Z',
    explored: true,
    mastered: false
  }));
  return projection;
}

test('L2 M176 hors ligne : un badge pédagogique éligible reste distinct des badges acquis', async t => {
  const world = makeWorld();
  world.progression = eligiblePedagogicalProgression();
  const { page, pageErrors } = await openApp(t, world);
  await login(page);
  let game = await openAlice(page);
  await waitForCondition(() => game.evaluate(() => certifiedProgression()?.eligibleBadges?.includes('e3') === true));

  let text = await game.evaluate(() => { badges(); return document.querySelector('#app').innerText; });
  assert.match(text, /Badges acquis certifiés : 2 sur 19/);
  const eligibleCard = await game.evaluate(() => document.querySelector('[data-badge-id="e3"]').innerText);
  assert.match(eligibleCard, /3 \/ 3/);
  assert.doesNotMatch(eligibleCard, /Acquis certifié/);
  const historicalCard = await game.evaluate(() => document.querySelector('[data-badge-id="q1"]').innerText);
  assert.match(historicalCard, /Acquis certifié — conservé/);

  await page.route('**/profiles/*/snapshot**', route => route.abort('failed'));
  await page.route('**/profiles/*/documents**', route => route.abort('failed'));
  await page.reload();
  await page.locator('#child-picker').waitFor();
  game = await openAlice(page);
  await waitForCondition(() => game.evaluate(() => certifiedProgression()?.eligibleBadges?.includes('e3') === true));
  text = await game.evaluate(() => { badges(); return document.querySelector('#app').innerText; });
  assert.match(text, /Badges acquis certifiés : 2 sur 19/);
  assert.match(text, /Projection certifiée serveur/);
  const offlineEligibleCard = await game.evaluate(() => document.querySelector('[data-badge-id="e3"]').innerText);
  assert.doesNotMatch(offlineEligibleCard, /Acquis certifié/);
  assert.deepEqual(pageErrors, []);
});

test('L2 M176 sans projection : les anciennes valeurs locales ne sont jamais présentées comme acquises', async t => {
  const world = makeWorld();
  world.progression = null;
  const { page, pageErrors } = await openApp(t, world);
  await login(page);
  const game = await openAlice(page);
  const text = await game.evaluate(() => { stars.badges = ['q1', 'q10', 'q50']; badges(); return document.querySelector('#app').innerText; });
  assert.match(text, /Badges acquis certifiés : 0 sur 19/);
  assert.match(text, /aucun badge local n’est présenté comme acquis/);
  assert.doesNotMatch(text, /✅ Acquis/);
  for (const badgeId of ['q1', 'q10', 'q50']) {
    const card = await game.evaluate(id => document.querySelector(`[data-badge-id="${id}"]`).innerText, badgeId);
    assert.match(card, /Valeur locale historique — non certifiée/);
  }
  assert.deepEqual(pageErrors, []);
});

test('L2 espace parent : niveau du profil affiché et changé via la route serveur contrôlée', async t => {
  const world = makeWorld();
  const { page, pageErrors } = await openApp(t, world);
  await login(page);
  // Après connexion, l'espace parental (renderFamily) est affiché directement.
  await page.locator('#profile-form').waitFor();

  assert.equal(await page.locator('[data-level-badge]').textContent(), 'Niveau 6e');
  await page.locator(`[data-level-select="${PROFILE_A}"]`).selectOption('Seconde');
  await page.locator('button', { hasText: 'Changer le niveau' }).click();
  await waitForCondition(() => world.levelCalls.length >= 1);
  assert.equal(world.levelCalls[0].profileId, PROFILE_A);
  assert.equal(world.levelCalls[0].body.level, 'Seconde', 'niveau envoyé à la route serveur');
  assert.equal(typeof world.levelCalls[0].body.baseRevision, 'number', 'CAS de révision profil fourni');
  await page.locator('[data-level-badge]').waitFor();
  assert.equal(await page.locator('[data-level-badge]').textContent(), 'Niveau Seconde', 'badge niveau mis à jour depuis le snapshot serveur');
  assert.deepEqual(pageErrors, []);
});

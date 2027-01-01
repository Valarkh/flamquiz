// M164 — L2 Chromium réel : sauvegarde et reprise fidèle du quiz en cours dans le jeu historique.
// Le backend est simulé par mocks réseau (niveau L2) ; IndexedDB et localStorage sont réels.
import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const ORIGIN = 'http://127.0.0.1:4173';
const ARTIFACT_DIR = process.env.HOME_NATIVE_ARTIFACT_DIR || '/tmp/m183-artifacts';
const FAMILY_ID = '11111111-1111-4111-8111-111111111111';
const PROFILE_A = '22222222-2222-4222-8222-222222222222';
const PROFILE_B = '44444444-4444-4444-8444-444444444444';
const USER_ID = '33333333-3333-4333-8333-333333333333';
const PARENT_PASSWORD = 'parent-pass';
const SESSION_KEY_A = `flamquiz.quiz-session.v1.${PROFILE_A}`;

function makeWorld() {
  return {
    profiles: {
      [PROFILE_A]: { profileId: PROFILE_A, displayName: 'Alice', status: 'active', pinEnabled: false, pinRevision: 0 },
      [PROFILE_B]: { profileId: PROFILE_B, displayName: 'Bob', status: 'active', pinEnabled: true, pinRevision: 1 }
    },
    documents: {
      [PROFILE_A]: [
        { id: 'etoiles', revision: 1, payload: { id: 'etoiles', total: 0, log: [], badges: [], done: {}, seen: {}, level: '6e' } },
        {
          id: 'quiz-42', revision: 1,
          payload: {
            id: 'quiz-42', quizId: 'quiz-42', quizVersion: 'v1', title: 'Quiz démo', subject: 'Maths', level: '6e', best: null,
            questions: [
              { q: 'Combien font 2+2 ?', choices: ['3', '4', '5'], answer: 1, why: '2+2=4.', tip: 'Compte.' },
              { q: 'Combien font 3+3 ?', choices: ['5', '6', '7'], answer: 1, why: '3+3=6.', tip: 'Compte.' },
              { q: 'Combien font 4+4 ?', choices: ['6', '8', '10'], answer: 1, why: '4+4=8.', tip: 'Compte.' }
            ]
          }
        }
      ],
      [PROFILE_B]: []
    },
    sessionDocs: {},
    putCalls: [],
    completions: 0
  };
}

function allDocs(world, profileId) {
  return [...(world.documents[profileId] || []), ...(world.sessionDocs[profileId] || [])];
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
  await page.route('**/sessions/logout', route => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, revoked: true }) }));
  await page.route('**/auth/v1/logout**', route => route.fulfill({ status: 204, body: '' }));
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
    if (route.request().url().includes('format=m153')) return route.abort('failed'); // complétion hors ligne (niveau L2)
    return route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify({ ok: true, snapshot: { source: 'server', scope: { type: 'profile' }, revision: 5, data: {}, payloadHash: '00' } })
    });
  });
  await page.route('**/profiles/*/completions', route => { world.completions += 1; return route.abort('failed'); });
  await page.route('**/profiles/*/quizzes/*/metadata', route => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, quiz: { quizId: 'quiz-42', quizVersion: 'v1' } }) }));
  await page.route('**/profiles/*/pin/verify', route => {
    const { pin } = route.request().postDataJSON() || {};
    if (pin !== '2468') return route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ ok: false, code: 'PIN_INCORRECT' }) });
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, pinEnabled: true, pinRevision: 1, deviceVerifier: { deviceSalt: 'aa'.repeat(16), verifierHash: 'bb'.repeat(64), pinRevision: 1, credentialVersion: 1 } }) });
  });
  await page.route('**/profiles/*/documents/*', async route => {
    const profileId = route.request().url().match(/profiles\/([0-9a-f-]{36})/)[1];
    if (route.request().method() === 'PUT' && route.request().url().includes('/documents/session-quiz')) {
      const body = route.request().postDataJSON() || {};
      world.putCalls.push({ profileId, data: body.data, baseRevision: body.baseRevision });
      const existing = (world.sessionDocs[profileId] || []).find(document => document.id === 'session-quiz');
      if (existing && existing.revision !== body.baseRevision) {
        return route.fulfill({ status: 409, contentType: 'application/json', body: JSON.stringify({ ok: false, code: 'DOCUMENT_REVISION_CONFLICT' }) });
      }
      const revision = (existing?.revision || 0) + 1;
      world.sessionDocs[profileId] = [{ id: 'session-quiz', revision, payload: body.data }];
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, document: { id: 'session-quiz', revision } }) });
    }
    if (route.request().method() === 'PUT') {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, document: { id: 'doc', revision: 2 } }) });
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, documents: allDocs(world, profileId) }) });
  });
  await page.route('**/profiles/*/documents', route => {
    const profileId = route.request().url().match(/profiles\/([0-9a-f-]{36})/)[1];
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, documents: allDocs(world, profileId) }) });
  });
  return { page, pageErrors };
}

async function login(page) {
  await page.goto(ORIGIN);
  await page.getByRole('heading', { name: 'Bienvenue !' }).waitFor();
  await page.locator('#auth-form input[name=email]').fill('parent@example.test');
  await page.locator('#auth-form input[name=password]').fill(PARENT_PASSWORD);
  await page.locator('#auth-submit').click();
  await page.locator('#child-picker').waitFor();
}

async function openProfile(page, profileId) {
  const home = page.locator('#child-picker');
  if (await home.count() && await home.first().isVisible().catch(() => false)) {
    await home.first().click();
  }
  await page.locator(`[data-profile-choice="${profileId}"]`).click();
}

async function openAliceSpace(page) {
  await openProfile(page, PROFILE_A);
  await page.locator('[data-screen=child-space]').waitFor();
  await page.locator('.native-hero').waitFor();
  await page.locator('[data-quiz-id=quiz-42]').waitFor({ timeout: 20000 });
  return page.frameLocator('iframe.game-frame');
}

async function waitForCondition(condition, timeoutMs = 10000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await condition()) return;
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  throw new Error('condition non atteinte dans le délai imparti');
}

async function waitForStablePutCount(world, quietMs = 300, timeoutMs = 10000) {
  const start = Date.now();
  let count = 0;
  let changedAt = start;
  while (Date.now() - start < timeoutMs) {
    if (world.putCalls.length !== count) {
      count = world.putCalls.length;
      changedAt = Date.now();
    }
    if (count > 0 && Date.now() - changedAt >= quietMs) return count;
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  throw new Error(`compteur de sauvegardes instable: ${JSON.stringify(world.putCalls.map(call => ({ title: call.data?.title, status: call.data?.status, questionIndex: call.data?.questionIndex })))}`);
}

async function startDemoQuiz(page, frame) {
  await page.locator('[data-quiz-id=quiz-42]').dispatchEvent('click');
  await frame.locator('canvas[aria-label*="2+2"]').waitFor({ timeout: 20000 });
}

async function answerAndNext(frame, choiceLabel, nextLabel = 'Question suivante') {
  await frame.locator(`button.hit[aria-label="${choiceLabel}"]`).dispatchEvent('click');
  await frame.locator(`button.hit[aria-label="${nextLabel}"]`).dispatchEvent('click');
}

async function outboxOperations(page) {
  return await page.evaluate(async () => {
    const operations = [];
    const databases = await indexedDB.databases();
    for (const info of databases) {
      const db = await new Promise((resolve, reject) => {
        const request = indexedDB.open(info.name);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      if (db.objectStoreNames.contains('outbox')) {
        const entries = await new Promise((resolve, reject) => {
          const request = db.transaction('outbox').objectStore('outbox').getAll();
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => reject(request.error);
        });
        operations.push(...entries);
      }
      db.close();
    }
    return operations;
  });
}

async function localSession(page) {
  return await page.evaluate(key => {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    try { return JSON.parse(JSON.parse(raw)); } catch { return JSON.parse(raw); }
  }, SESSION_KEY_A);
}

test('L2 changement de profil pendant un quiz puis reprise fidèle : question, réponses, score, une seule tentative', async t => {
  const world = makeWorld();
  const { page, pageErrors } = await openApp(t, world);
  await login(page);
  let frame = await openAliceSpace(page);
  await startDemoQuiz(page, frame);

  // Q1 répondue, Q2 affichée : la progression est sauvegardée au fil du quiz.
  await answerAndNext(frame, '4');
  await frame.locator('canvas[aria-label*="3+3"]').waitFor();
  await waitForCondition(() => world.putCalls.some(call => call.data?.questionIndex === 1));
  const saved = world.putCalls.find(call => call.data?.questionIndex === 1);
  assert.equal(saved.profileId, PROFILE_A, 'sauvegarde attribuée au profil d’origine');
  assert.equal(saved.data.profileId, PROFILE_A);
  assert.deepEqual(saved.data.answers, [1, null, null], 'réponse de Q1 conservée');
  assert.equal(saved.data.score, 1);

  // Changement de profil : Bob ne voit aucune session d’Alice.
  await page.locator('#switch-profile').click();
  await page.locator('[data-screen=profile-picker]').waitFor();
  await openProfile(page, PROFILE_B);
  await page.locator('[data-pin-input]').fill('2468');
  await page.locator('#pin-submit').click();
  await page.locator('[data-screen=child-space]').waitFor();
  await page.locator('.native-hero').waitFor();
  assert.equal(await page.locator('[data-paused-quiz]').count(), 0, 'aucune session d’Alice chez Bob');
  assert.equal(await page.locator('[data-quiz-id=quiz-42]').count(), 0, 'aucun quiz d’Alice chez Bob');

  // Retour chez Alice : bandeau de reprise puis restauration exacte de Q2.
  await page.locator('#switch-profile').click();
  await page.locator('[data-screen=profile-picker]').waitFor();
  frame = await openAliceSpace(page);
  await page.locator('[data-paused-quiz="quiz-42"]').waitFor();
  await page.locator('#resume-quiz').click();
  await frame.locator('canvas[aria-label*="3+3"]').waitFor({ timeout: 15000 });
  assert.equal(await frame.locator('canvas[aria-label*="2+2"]').count(), 0, 'Q1 n’est pas rejouée');

  // Fin du quiz : le score restauré (1) s’ajoute aux deux nouvelles réponses.
  await answerAndNext(frame, '6');
  await frame.locator('canvas[aria-label*="4+4"]').waitFor();
  await answerAndNext(frame, '8', 'Voir le score');
  await frame.getByText('Tu as obtenu :').waitFor({ timeout: 15000 });
  await frame.getByText('3 / 3').waitFor();

  // Une seule tentative de complétion, avec les trois réponses : la reprise n’en crée pas de nouvelle.
  const operations = await outboxOperations(page);
  assert.equal(operations.length, 1, 'une seule opération de complétion après reprise');
  assert.ok(JSON.stringify(operations[0]).includes('quiz-42'));
  assert.deepEqual(pageErrors, []);
});

test('L2 rechargement de la page pendant un quiz : reprise à la même question avec les réponses conservées', async t => {
  const world = makeWorld();
  const { page, pageErrors } = await openApp(t, world);
  await login(page);
  let frame = await openAliceSpace(page);
  await startDemoQuiz(page, frame);
  await answerAndNext(frame, '4');
  await frame.locator('canvas[aria-label*="3+3"]').waitFor();
  await waitForCondition(() => world.putCalls.some(call => call.data?.questionIndex === 1));

  await page.reload();
  await page.locator('#child-picker').waitFor();
  frame = await openAliceSpace(page);
  await page.locator('[data-paused-quiz="quiz-42"]').waitFor();
  await page.locator('#resume-quiz').click();
  await frame.locator('canvas[aria-label*="3+3"]').waitFor({ timeout: 15000 });
  assert.equal(await frame.locator('canvas[aria-label*="2+2"]').count(), 0, 'Q1 déjà terminée non rejouée');

  await answerAndNext(frame, '6');
  await frame.locator('canvas[aria-label*="4+4"]').waitFor();
  await answerAndNext(frame, '8', 'Voir le score');
  await frame.getByText('Tu as obtenu :').waitFor({ timeout: 15000 });
  await frame.getByText('3 / 3').waitFor();
  const operations = await outboxOperations(page);
  assert.equal(operations.length, 1, 'toujours une seule tentative après rechargement');
  assert.deepEqual(pageErrors, []);
});

test('L2 interruption réseau : sauvegarde locale, rechargement, reprise hors ligne puis resynchronisation', async t => {
  const world = makeWorld();
  const { page, pageErrors } = await openApp(t, world);
  await login(page);
  let frame = await openAliceSpace(page);
  await startDemoQuiz(page, frame);

  // Coupure réseau sur les documents (sauvegarde distante impossible).
  await page.route('**/profiles/*/documents**', route => route.abort('failed'));
  await answerAndNext(frame, '4');
  await frame.locator('canvas[aria-label*="3+3"]').waitFor();
  await waitForCondition(async () => {
    const local = await localSession(page);
    return local?.questionIndex === 1;
  });
  const putsBefore = world.putCalls.length;

  // Rechargement hors ligne : la copie locale permet la reprise.
  await page.reload();
  await page.locator('#child-picker').waitFor();
  frame = await openAliceSpace(page);
  await page.locator('[data-paused-quiz="quiz-42"]').waitFor();
  await page.locator('#resume-quiz').click();
  await frame.locator('canvas[aria-label*="3+3"]').waitFor({ timeout: 15000 });

  // Retour du réseau : la session est resynchronisée au serveur.
  await page.unroute('**/profiles/*/documents**');
  await answerAndNext(frame, '6');
  await frame.locator('canvas[aria-label*="4+4"]').waitFor();
  await waitForCondition(() => world.putCalls.length > putsBefore && world.putCalls.some(call => call.data?.questionIndex >= 1));
  const lastPut = world.putCalls[world.putCalls.length - 1];
  assert.equal(lastPut.profileId, PROFILE_A, 'resynchronisation attribuée au bon profil');

  await answerAndNext(frame, '8', 'Voir le score');
  await frame.getByText('Tu as obtenu :').waitFor({ timeout: 15000 });
  await frame.getByText('3 / 3').waitFor();
  const operations = await outboxOperations(page);
  assert.equal(operations.length, 1, 'une seule tentative malgré la coupure et la reprise');
  assert.deepEqual(pageErrors, []);
});

test('L2 une session terminée ne se relance pas comme active après rechargement', async t => {
  const world = makeWorld();
  const { page, pageErrors } = await openApp(t, world);
  await login(page);
  let frame = await openAliceSpace(page);
  await startDemoQuiz(page, frame);
  await answerAndNext(frame, '4');
  await frame.locator('canvas[aria-label*="3+3"]').waitFor();
  await answerAndNext(frame, '6');
  await frame.locator('canvas[aria-label*="4+4"]').waitFor();
  await answerAndNext(frame, '8', 'Voir le score');
  await frame.getByText('Tu as obtenu :').waitFor({ timeout: 15000 });
  await waitForCondition(() => (world.sessionDocs[PROFILE_A] || [])[0]?.payload?.status === 'cleared');

  await page.reload();
  await page.locator('#child-picker').waitFor();
  await openAliceSpace(page);
  assert.equal(await page.locator('[data-paused-quiz]').count(), 0, 'aucune reprise proposée pour une session terminée');
  assert.deepEqual(pageErrors, []);
});

test('L2 abandon d’un quiz : la session ne ressuscite pas après rechargement', async t => {
  const world = makeWorld();
  const { page, pageErrors } = await openApp(t, world);
  await login(page);
  let frame = await openAliceSpace(page);
  await startDemoQuiz(page, frame);
  // Le jeu affiche l’astuce du jour (overlay .tip) au PREMIER snapshot appliqué (loaded=true,
  // home() rappelée) : elle peut donc apparaître après l’ouverture du quiz. « Mes derniers quiz »
  // (attendu par startDemoQuiz) garantit que ce snapshot a eu lieu : on ferme l’astuce ici, de
  // façon déterministe, comme le ferait l’enfant. Sans cela, pause() est ignorée (.tip présent)
  // et le test dépendait d’une course temporelle.
  const tipButton = frame.locator('button', { hasText: 'J’ai compris !' });
  if (await tipButton.count()) await tipButton.first().dispatchEvent('click');
  await frame.locator('button.hit[aria-label="4"]').dispatchEvent('click');
  await frame.locator('button[aria-label="Pause"]').dispatchEvent('click');
  await frame.getByRole('heading', { name: 'Pause' }).waitFor({ timeout: 5000 });
  await frame.locator('button', { hasText: 'Quitter le quiz' }).dispatchEvent('click');
  await page.locator('.native-hero').waitFor({ timeout: 15000 });
  assert.equal(await page.locator('iframe.game-frame').count(), 0);
  await waitForCondition(() => (world.sessionDocs[PROFILE_A] || [])[0]?.payload?.status === 'cleared');

  await page.reload();
  await page.locator('#child-picker').waitFor();
  await openAliceSpace(page);
  assert.equal(await page.locator('[data-paused-quiz]').count(), 0, 'aucune reprise après abandon');
  assert.deepEqual(pageErrors, []);
});

test('L2 isolation du canal : messages forgés ignorés (source, profil, schéma)', async t => {
  const world = makeWorld();
  const { page, pageErrors } = await openApp(t, world);
  await login(page);
  const frame = await openAliceSpace(page);
  await startDemoQuiz(page, frame);
  const legitimatePuts = await waitForStablePutCount(world);
  const game = page.frames().find(candidate => candidate.url().includes('/legacy/index.html'));
  assert.ok(game, 'iframe présente');

  const forgedState = {
    sessionVersion: 1, status: 'active', profileId: PROFILE_A, updatedAt: new Date().toISOString(),
    quizId: 'quiz-42', title: 'Quiz forgé', questionIndex: 0, score: 0, answers: [null, null, null],
    quiz: { title: 'Quiz forgé', questions: [
      { q: 'Q1 ?', choices: ['a', 'b'], answer: 0 },
      { q: 'Q2 ?', choices: ['a', 'b'], answer: 1 },
      { q: 'Q3 ?', choices: ['a', 'b'], answer: 0 }
    ] }
  };

  // 1. Message forgé depuis le parent lui-même (mauvaise source) : ignoré.
  await page.evaluate(state => {
    window.postMessage({ v: 1, type: 'flamquiz:session:state', profileId: state.profileId, state }, location.origin);
  }, forgedState);
  // 2. Message forgé depuis l’iframe mais pour un AUTRE profil : ignoré.
  await game.evaluate(state => {
    window.parent.postMessage({ v: 1, type: 'flamquiz:session:state', profileId: '44444444-4444-4444-8444-444444444444', state: { ...state, profileId: '44444444-4444-4444-8444-444444444444' } }, location.origin);
  }, forgedState);
  // 3. Message de la vraie iframe avec un schéma invalide : ignoré.
  await game.evaluate(() => {
    window.parent.postMessage({ v: 1, type: 'flamquiz:session:state', profileId: PROFIL, state: { sessionVersion: 1, status: 'active', profileId: PROFIL, questionIndex: 0, score: 0, answers: [], quiz: {} } }, location.origin);
  });
  await page.waitForTimeout(600);
  const unexpectedPuts = world.putCalls.slice(legitimatePuts).map(call => ({
    title: call.data?.title, status: call.data?.status, profileId: call.data?.profileId,
    questionIndex: call.data?.questionIndex, updatedAt: call.data?.updatedAt
  }));
  assert.equal(world.putCalls.length, legitimatePuts, `aucun message forgé ne déclenche de sauvegarde: ${JSON.stringify(unexpectedPuts)}`);
  assert.equal(await frame.locator('canvas[aria-label*="2+2"]').count(), 1, 'le quiz légitime reste actif');
  assert.equal(await page.locator('[data-paused-quiz]').count(), 0);
  assert.deepEqual(pageErrors, []);
});

test('L2 double activation de Question suivante : une seule question est avancée', async t => {
  const world = makeWorld();
  const { page, pageErrors } = await openApp(t, world);
  await login(page);
  const frame = await openAliceSpace(page);
  await startDemoQuiz(page, frame);
  await frame.locator('button.hit[aria-label="4"]').dispatchEvent('click');
  await frame.locator('button.hit[aria-label="Question suivante"]').evaluate(button => {
    button.click();
    button.click();
  });
  await frame.locator('canvas[aria-label*="3+3"], canvas[aria-label*="4+4"]').first().waitFor({ timeout: 5000 });
  assert.equal(await frame.locator('canvas[aria-label*="3+3"]').count(), 1, 'Q2 reste la question courante');
  assert.equal(await frame.locator('canvas[aria-label*="4+4"]').count(), 0, 'Q3 ne doit pas être sautée');
  assert.deepEqual(pageErrors, []);
});

test('L2 résultat : les corrections restent consultables sans rejouer le quiz', async t => {
  const world = makeWorld();
  const { page, pageErrors } = await openApp(t, world);
  await page.setViewportSize({ width: 360, height: 640 });
  await login(page);
  const frame = await openAliceSpace(page);
  await startDemoQuiz(page, frame);
  await answerAndNext(frame, '3');
  await frame.locator('canvas[aria-label*="3+3"]').waitFor();
  await answerAndNext(frame, '6');
  await frame.locator('canvas[aria-label*="4+4"]').waitFor();
  await answerAndNext(frame, '8', 'Voir le score');
  await frame.getByText('Tu as obtenu :').waitFor({ timeout: 15000 });
  await frame.getByText('2 / 3').waitFor();
  const completionsBefore = world.completions;
  await frame.locator('details.corrections summary').dispatchEvent('click');
  const corrections = frame.locator('details.corrections');
  assert.match(await corrections.textContent(), /Combien font 2\+2/);
  assert.match(await corrections.textContent(), /Ta réponse : 3/);
  assert.match(await corrections.textContent(), /Bonne réponse : 4/);
  assert.match(await corrections.textContent(), /2\+2=4/);
  assert.match(await corrections.textContent(), /Combien font 3\+3/);
  assert.equal(world.completions, completionsBefore, 'la consultation ne relance aucune complétion');
  await corrections.scrollIntoViewIfNeeded();
  mkdirSync(ARTIFACT_DIR, { recursive: true });
  await page.screenshot({ path: resolve(ARTIFACT_DIR, 'm183-mobile-corrections-360x640.png'), fullPage: true });
  assert.deepEqual(pageErrors, []);
});

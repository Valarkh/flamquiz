// M169 — Résilience RÉELLE d'un quiz en cours hors ligne (preuve intégrée).
//
// Chromium réel + shell parental réel + jeu legacy en iframe réelle + runtime réel +
// backend HTTP réel + GoTrue réel + PostgreSQL réel + IndexedDB/localStorage réels.
// AUCUN mock Auth/API/backend : aucune interception page.route sur ces flux (seuls Google
// Fonts sont bloqués, hors flux applicatif). La coupure réseau utilise EXCLUSIVEMENT le
// vrai mode offline de Chromium (context.setOffline), jamais des routes simulant une panne.
//
// Scénarios :
//  P0 — coupure réelle AU MILIEU du quiz : deux réponses supplémentaires hors ligne avec
//       vérification de la copie locale après chacune, zéro écriture serveur pendant la
//       coupure, reconnexion, rechargement, reprise à la question exacte sans rejouer les
//       réponses, fin du quiz, une seule tentative/récompense en SQL, puis rechargement
//       final sans résurrection de la session terminée.
//  P1 — complétion entièrement hors ligne : couper avant la dernière réponse, terminer
//       offline, outbox IndexedDB durable + zéro écriture SQL, reconnexion, une seule
//       tentative et une seule récompense, session distante cleared cohérente.
//  D  — rechargement complet bloquant ALORS QUE le réseau est encore coupé : shell et
//       configuration servis par le service worker, données familiales et session locale
//       restaurées, quiz terminé hors ligne puis synchronisé une seule fois à la reconnexion.
//  B1 — persistance et restauration hors ligne d'un espace invité avec un accès guest.
//  B2 — réactualisation automatique du cache familial après reconnexion, sans reconstruction
//       de l'écran ni requête simultanée redondante.
//
// Exécution : orchestrée par .github/workflows/m169-offline-resilience.yml (Supabase local
// Docker du runner CI, backend node src/server.js sur 127.0.0.1:43229, Vite preview sur
// 127.0.0.1:4173). Ce test ne démarre aucun de ces services lui-même.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { createDatabase } from '../../../backend/src/db.js';
import { parseRuntimeConfig, createFlamQuizRuntime } from '../../../runtime/src/index.js';

const require = createRequire(new URL('../../../backend/package.json', import.meta.url));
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
const ANON_KEY = envValue('SUPABASE_ANON_KEY', 'SUPABASE_PUBLISHABLE_KEY', 'ANON_KEY', 'PUBLISHABLE_KEY');
const DATABASE_URL = envValue('DATABASE_URL', 'DB_URL');
const API_BASE_URL = (envValue('API_BASE_URL') || 'http://127.0.0.1:43229').replace(/\/$/, '');
const APP_ORIGIN = (envValue('APP_ORIGIN') || 'http://127.0.0.1:4173').replace(/\/$/, '');
const PARENT_PASSWORD = 'parent-pass-123';

assert.ok(SUPABASE_URL && SERVICE_KEY && ANON_KEY && DATABASE_URL, 'environnement E2E intégré incomplet');
for (const [name, value] of [['SUPABASE_URL', SUPABASE_URL], ['DATABASE_URL', DATABASE_URL], ['API_BASE_URL', API_BASE_URL], ['APP_ORIGIN', APP_ORIGIN]]) {
  assert.ok(/127\.0\.0\.1|localhost|::1/.test(value), `${name} doit être loopback`);
}

const PUBLIC_FONT_HOSTS = new Set(['fonts.googleapis.com', 'fonts.gstatic.com']);
const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '::1']);

async function authAdmin(path, body) {
  const response = await fetch(SUPABASE_URL + '/auth/v1' + path, {
    method: 'POST',
    headers: { apikey: SERVICE_KEY, authorization: `Bearer ${SERVICE_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify(body)
  });
  const payload = await response.json().catch(() => ({}));
  return { status: response.status, payload };
}

function memoryStorage() {
  const map = new Map();
  return {
    getItem: key => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => { map.set(key, String(value)); },
    removeItem: key => { map.delete(key); }
  };
}

function makeNodeRuntime() {
  const config = parseRuntimeConfig({
    schemaVersion: 1,
    api: { baseUrl: API_BASE_URL },
    supabase: { url: SUPABASE_URL, anonKey: ANON_KEY },
    ai: { provider: 'unconfigured' }
  });
  let deviceId = null;
  return createFlamQuizRuntime({
    config,
    deviceStorage: { get: async () => deviceId, set: async value => { deviceId = value ?? null; } },
    createSupabaseClient: (url, key, options) => createClient(url, key, {
      ...options,
      auth: { ...options.auth, storage: memoryStorage(), autoRefreshToken: false, detectSessionInUrl: false }
    })
  });
}

// Fixture de quiz déterministe : une seule source de vérité pour le document profil (lu par
// le jeu) et la version immuable seedée en SQL. Seed SQL direct (pattern M163/M164/M165/M166 :
// la publication client de quiz photo avec récompenses est interdite par le backend) +
// document profil écrit via l'API réelle.
function fixtureQuiz(quizId, title, questions) {
  return {
    quizVersion: 'v1',
    document: { id: quizId, quizId, quizVersion: 'v1', title, subject: 'Maths', level: '6e', best: null, questions },
    serverQuestions: questions.map((question, index) => ({
      id: 'q' + (index + 1),
      points: 1,
      choices: question.choices.map((_choice, choiceIndex) => ({ id: 'q' + (index + 1) + '-c' + (choiceIndex + 1) })),
      correctChoiceId: 'q' + (index + 1) + '-c' + (question.answer + 1)
    }))
  };
}

const QUIZ_P0 = fixtureQuiz('quiz-m169-p0', 'Quiz M169 P0', [
  { q: 'Combien font 2 plus 2 ?', choices: ['3', '4', '5'], answer: 1, why: '2 plus 2 font 4.', tip: 'Compte sur tes doigts.' },
  { q: 'Combien font 3 plus 3 ?', choices: ['5', '6', '7'], answer: 1, why: '3 plus 3 font 6.', tip: 'Pense au double de 3.' },
  { q: 'Combien font 4 plus 4 ?', choices: ['6', '8', '10'], answer: 1, why: '4 plus 4 font 8.', tip: 'Pense au double de 4.' },
  { q: 'Combien font 5 plus 5 ?', choices: ['9', '10', '11'], answer: 1, why: '5 plus 5 font 10.', tip: 'Pense au double de 5.' }
]);
const QUIZ_P1 = fixtureQuiz('quiz-m169-p1', 'Quiz M169 P1', [
  { q: 'Combien font 1 plus 1 ?', choices: ['1', '2', '3'], answer: 1, why: 'Un et un font deux.', tip: 'Compte sur tes doigts.' },
  { q: 'Combien font 2 plus 3 ?', choices: ['4', '5', '6'], answer: 1, why: '2 plus 3 font 5.', tip: 'Compte en partant de 2.' }
]);
const QUIZ_D = fixtureQuiz('quiz-m169-d', 'Quiz M169 Diagnostic', [
  { q: 'Combien font 6 plus 6 ?', choices: ['10', '12', '14'], answer: 1, why: '6 plus 6 font 12.', tip: 'Pense au double de 6.' },
  { q: 'Combien font 7 plus 7 ?', choices: ['12', '14', '16'], answer: 1, why: '7 plus 7 font 14.', tip: 'Pense au double de 7.' },
  { q: 'Combien font 8 plus 8 ?', choices: ['14', '16', '18'], answer: 1, why: '8 plus 8 font 16.', tip: 'Pense au double de 8.' }
]);

const state = {
  sql: null,
  browser: null,
  suffix: 0,
  email: '',
  node: null,
  familyId: null,
  profiles: {},
  contexts: []
};

test.before(async () => {
  state.sql = createDatabase(DATABASE_URL);
  state.browser = await chromium.launch({ headless: true });
  state.suffix = Date.now();
  state.email = `m169-${state.suffix}@example.test`;
  const created = await authAdmin('/admin/users', { email: state.email, password: PARENT_PASSWORD, email_confirm: true });
  assert.ok([200, 201].includes(created.status), `création parent: ${JSON.stringify(created.payload)}`);
  state.node = makeNodeRuntime();
  await state.node.signIn(state.email, PARENT_PASSWORD);
  await state.node.enrollDevice('m169-node-fixture');
});

test.after(async () => {
  await state.browser?.close().catch(() => {});
  await state.sql?.end().catch(() => {});
});

async function capture(page, name) {
  const artifactDir = process.env.E2E_ARTIFACT_DIR || process.env.HOME_NATIVE_ARTIFACT_DIR || '/tmp/m169-artifacts';
  mkdirSync(artifactDir, { recursive: true });
  await page.screenshot({ path: `${artifactDir}/${name}.png`, fullPage: true });
}

async function newAppContext(label) {
  const context = await state.browser.newContext();
  const page = await context.newPage();
  page.setDefaultTimeout(30000);
  const violations = [];
  const pageErrors = [];
  const consoleErrors = [];
  const familySnapshotRequests = { count: 0 };
  page.on('pageerror', error => pageErrors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') consoleErrors.push(message.text().slice(0, 600));
  });
  page.on('request', request => {
    try {
      const url = new URL(request.url());
      if (request.method() === 'GET' && url.pathname.endsWith('/family/snapshot')) familySnapshotRequests.count += 1;
      if (!LOOPBACK_HOSTS.has(url.hostname) && !PUBLIC_FONT_HOSTS.has(url.hostname)) violations.push(request.url());
    } catch { /* URL non analysable ignorée */ }
  });
  // Seul blocage réseau : Google Fonts (hors flux applicatif, déterminisme sans Internet).
  // AUCUNE route ne simule une panne : la coupure utilise context.setOffline uniquement.
  await page.route(url => PUBLIC_FONT_HOSTS.has(new URL(url).hostname), route => route.abort());
  const entry = { label, context, page, violations, pageErrors, consoleErrors, familySnapshotRequests };
  state.contexts.push(entry);
  return entry;
}

function assertCleanBrowser(entry) {
  assert.deepEqual(entry.violations, [], `[${entry.label}] aucune requête ne doit viser un hôte public hors Google Fonts`);
  assert.deepEqual(entry.pageErrors, [], `[${entry.label}] aucune erreur de page`);
}

async function loginViaUi(page, email) {
  await page.goto(APP_ORIGIN + '/', { waitUntil: 'domcontentloaded' });
  await page.locator('#auth-form').waitFor({ timeout: 30000 });
  await page.locator('#auth-form input[name=email]').fill(email);
  await page.locator('#auth-form input[name=password]').fill(PARENT_PASSWORD);
  await page.locator('#auth-submit').click();
}

async function createProfileViaUi(page, displayName, level = '6e') {
  await page.locator('#profile-form input[name=displayName]').fill(displayName);
  await page.locator('#profile-form select[name=level]').selectOption(level);
  await page.locator('#profile-form button[type=submit]').click();
  await page.waitForFunction(name => {
    const list = document.querySelector('#profiles');
    return !!list && list.textContent.includes(name);
  }, displayName, { timeout: 30000 });
}

async function openChildSpace(page, profileId) {
  const picker = page.locator('#child-picker');
  if (await picker.count()) await picker.first().click();
  await page.locator(`[data-profile-choice="${profileId}"]`).click();
  await page.locator('[data-screen=child-space]').waitFor({ timeout: 30000 });
}

async function leaveChildSpace(page) {
  if (await page.locator('[data-screen=child-space]').count()) {
    await page.locator('#switch-profile').click();
    await page.locator('[data-screen=profile-picker]').waitFor({ timeout: 30000 });
  }
}

async function backToFamilyHome(page, email) {
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => document.querySelector('#profile-form') || document.querySelector('#auth-form'), undefined, { timeout: 40000 });
  if (await page.locator('#auth-form').count()) await loginViaUi(page, email);
  await page.locator('#profile-form').waitFor({ timeout: 40000 });
}

async function waitForAppShell(page) {
  await page.waitForFunction(async () => {
    if (!('serviceWorker' in navigator) || !navigator.serviceWorker.controller) return false;
    const registration = await navigator.serviceWorker.ready;
    if (registration.active?.state !== 'activated') return false;
    const cacheName = (await caches.keys()).find(name => name.startsWith('flamquiz-app-shell-'));
    if (!cacheName) return false;
    const cache = await caches.open(cacheName);
    const scope = new URL(registration.scope);
    const required = ['./index.html', './runtime-config.json', './legacy/index.html', './legacy/revision-legacy-sw.js'];
    const matches = await Promise.all(required.map(path => cache.match(new URL(path, scope).href)));
    return matches.every(Boolean);
  }, undefined, { timeout: 40000 });
  return await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready;
    const cacheName = (await caches.keys()).find(name => name.startsWith('flamquiz-app-shell-'));
    const cache = await caches.open(cacheName);
    return {
      cacheName,
      controlled: Boolean(navigator.serviceWorker.controller),
      precached: (await cache.keys()).length,
      scope: registration.scope
    };
  });
}

async function readFamilyCacheEnvelopes(page) {
  return await page.evaluate(() => Object.keys(localStorage)
    .filter(key => key.startsWith('flamquiz.family-snapshot.v1.'))
    .map(key => {
      const envelope = JSON.parse(localStorage.getItem(key));
      return { key, userId: envelope.userId, at: envelope.at, access: envelope.access, snapshot: envelope.snapshot };
    }));
}

async function waitForFamilyCache(page, { revision, accessKind } = {}) {
  await page.waitForFunction(({ revision, accessKind }) => Object.keys(localStorage)
    .filter(key => key.startsWith('flamquiz.family-snapshot.v1.'))
    .some(key => {
      try {
        const envelope = JSON.parse(localStorage.getItem(key));
        return (revision === undefined || envelope.snapshot?.revision === revision)
          && (accessKind === undefined || envelope.access?.kind === accessKind);
      } catch { return false; }
    }), { revision, accessKind }, { timeout: 30000 });
  return await readFamilyCacheEnvelopes(page);
}

async function gameFrame(page, entry) {
  try {
    await page.locator('.native-hero').waitFor({ timeout: 40000 });
  } catch (error) {
    const bodyText = await page.locator('body').innerText().catch(() => 'N/A');
    throw new Error(`accueil natif non affiché — texte=${JSON.stringify(bodyText.slice(0, 3000))} — pageErrors=${JSON.stringify(entry?.pageErrors || [])} — consoleErrors=${JSON.stringify(entry?.consoleErrors || [])} — cause=${error.message}`);
  }
  const frame = page.frameLocator('iframe.game-frame');
  frame.nativePage = page;
  return frame;
}

async function startQuiz(frame, title) {
  const page = frame.nativePage;
  const resume = page.locator('#resume-quiz');
  if (await resume.count() && await resume.first().isVisible().catch(() => false)) {
    await resume.first().dispatchEvent('click');
  } else {
    await page.locator('[data-native-quiz]', { hasText: title }).first().dispatchEvent('click');
  }
  await frame.locator('canvas[role="img"]').first().waitFor({ timeout: 40000 });
}

async function answerQuestion(frame, questionFragment, choiceLabel, { last = false } = {}) {
  await frame.locator(`canvas[aria-label*="${questionFragment}"]`).waitFor({ timeout: 20000 });
  await frame.locator(`button.hit[aria-label="${choiceLabel}"]`).dispatchEvent('click');
  await frame.locator(`canvas[aria-label*="${questionFragment}"][aria-label*="Bravo"]`).waitFor({ timeout: 20000 });
  await frame.locator(`button.hit[aria-label="${last ? 'Voir le score' : 'Question suivante'}"]`).dispatchEvent('click');
}

async function waitForSql(description, query, predicate, timeoutMs = 40000) {
  const deadline = Date.now() + timeoutMs;
  let last = null;
  while (Date.now() < deadline) {
    last = await query();
    if (predicate(last)) return last;
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  throw new Error(`SQL timeout: ${description} — dernier état: ${JSON.stringify(last)}`);
}

async function attemptsFor(profileId, quizId) {
  return await state.sql`
    select attempt_id, operation_id, quiz_id, quiz_version, outcome, status
    from flamquiz.attempts
    where profile_id = ${profileId} and quiz_id = ${quizId}`;
}

async function sessionDocument(profileId) {
  const rows = await state.sql`
    select revision, payload from flamquiz.profile_documents
    where profile_id = ${profileId} and document_id = 'session-quiz'`;
  return rows[0] || null;
}

// Copie locale de session (localStorage réel du navigateur) : question courante, réponses,
// score. Critères déclaratifs (aucune évaluation de code dans le navigateur, CSP respectée).
async function waitForLocalSession(page, profileId, expected, description) {
  await page.waitForFunction(({ profileId, expected }) => {
    const raw = localStorage.getItem('flamquiz.quiz-session.v1.' + profileId);
    if (!raw) return false;
    try {
      let value = JSON.parse(raw);
      if (typeof value === 'string') value = JSON.parse(value);
      if (expected.questionIndex !== undefined && value.questionIndex !== expected.questionIndex) return false;
      if (expected.score !== undefined && value.score !== expected.score) return false;
      if (expected.status !== undefined && value.status !== expected.status) return false;
      if (expected.answers) {
        for (const [index, answer] of Object.entries(expected.answers)) {
          if (!Array.isArray(value.answers) || value.answers[Number(index)] !== answer) return false;
        }
      }
      return true;
    } catch { return false; }
  }, { profileId, expected }, { timeout: 20000 })
    .catch(error => { throw new Error(`copie locale de session absente ou incorrecte (${description}): ${error.message}`); });
}

async function readLocalSession(page, profileId) {
  return await page.evaluate(profileId => {
    const raw = localStorage.getItem('flamquiz.quiz-session.v1.' + profileId);
    if (!raw) return null;
    let value = JSON.parse(raw);
    if (typeof value === 'string') value = JSON.parse(value);
    return value;
  }, profileId);
}

async function pendingOutboxCount(page) {
  return await page.evaluate(async () => {
    const databases = await indexedDB.databases();
    let count = 0;
    for (const info of databases) {
      const db = await new Promise((resolve, reject) => {
        const request = indexedDB.open(info.name);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      if (db.objectStoreNames.contains('outbox')) {
        count += await new Promise((resolve, reject) => {
          const request = db.transaction('outbox').objectStore('outbox').count();
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => reject(request.error);
        });
      }
      db.close();
    }
    return count;
  });
}

async function seedFixture(runtime, profileId, familyId, fixture) {
  await state.sql`
    insert into flamquiz.quiz_versions(
      family_id, profile_id, quiz_id, quiz_version, title, subject, level, quiz_type,
      chapter_id, questions, reward
    ) values (
      ${familyId}, ${profileId}, ${fixture.document.quizId}, ${fixture.quizVersion},
      ${fixture.document.title}, 'Maths', '6e', 'photo',
      'maths-m169', ${state.sql.json(fixture.serverQuestions)}::jsonb,
      ${state.sql.json({ bonus: false, thresholds: [] })}::jsonb
    )`;
  await runtime.putProfileDocument(profileId, fixture.document.id, fixture.document, 0);
}

test('M169/M185 — résilience réelle hors ligne (P0, P1, P2, rechargement D, cache invité B1 et reconnexion B2)', async (t) => {
  const app1 = await newAppContext('appareil-1');
  const page = app1.page;
  const context = app1.context;

  await t.test('0. création famille et profils par les vrais parcours UI/Auth + fixtures seedées', async () => {
    await loginViaUi(page, state.email);
    await page.locator('#family-form').waitFor({ timeout: 30000 });
    await page.locator('#family-form input[name=name]').fill('Famille M169');
    await page.locator('#family-form button[type=submit]').click();
    await page.locator('#profile-form').waitFor({ timeout: 30000 });
    await createProfileViaUi(page, 'Alice M169');
    await createProfileViaUi(page, 'Bob M169');
    await createProfileViaUi(page, 'Chloe M169');
    const profiles = await state.sql`
      select family_id, profile_id, display_name from flamquiz.profiles
      where display_name in ('Alice M169', 'Bob M169', 'Chloe M169')`;
    assert.equal(profiles.length, 3, 'trois profils créés par UI réelle');
    state.familyId = profiles[0].family_id;
    for (const row of profiles) state.profiles[row.display_name] = row.profile_id;
    assert.ok(profiles.every(row => row.family_id === state.familyId));
    await seedFixture(state.node, state.profiles['Alice M169'], state.familyId, QUIZ_P0);
    await seedFixture(state.node, state.profiles['Bob M169'], state.familyId, QUIZ_P1);
    await seedFixture(state.node, state.profiles['Chloe M169'], state.familyId, QUIZ_D);
  });

  await t.test('P0. coupure réelle au milieu du quiz : réponses conservées, zéro écriture serveur, reprise exacte, unicité', async () => {
    const aliceId = state.profiles['Alice M169'];
    await openChildSpace(page, aliceId);
    let frame = await gameFrame(page, app1);
    await startQuiz(frame, QUIZ_P0.document.title);

    // 1. Une première réponse EN LIGNE, puis attente de la synchronisation serveur de la
    //    session (baseline solide avant la coupure).
    await answerQuestion(frame, '2 plus 2', '4');
    await frame.locator('canvas[aria-label*="3 plus 3"]').waitFor({ timeout: 20000 });
    await waitForLocalSession(page, aliceId, { questionIndex: 1, score: 1, answers: { 0: 1 } }, 'après Q1 en ligne');
    const before = await waitForSql('session synchronisée avant coupure',
      () => sessionDocument(aliceId),
      row => row && row.payload && row.payload.questionIndex === 1 && row.payload.status === 'active');

    // 2. Coupure réseau RÉELLE du contexte Chromium (aucune interception de routes).
    await context.setOffline(true);
    await new Promise(resolve => setTimeout(resolve, 600)); // laisse se terminer les requêtes en vol
    const baseline = await sessionDocument(aliceId);
    assert.equal(Number(baseline.revision), Number(before.revision), 'baseline de coupure stable');

    // 3. DEUX réponses supplémentaires hors ligne, avec vérification de la copie locale
    //    après chacune (question courante, réponses, score).
    await answerQuestion(frame, '3 plus 3', '6');
    await frame.locator('canvas[aria-label*="4 plus 4"]').waitFor({ timeout: 20000 });
    await waitForLocalSession(page, aliceId, { questionIndex: 2, score: 2, status: 'active', answers: { 1: 1 } }, 'après Q2 hors ligne');
    await answerQuestion(frame, '4 plus 4', '8');
    await frame.locator('canvas[aria-label*="5 plus 5"]').waitFor({ timeout: 20000 });
    await waitForLocalSession(page, aliceId, { questionIndex: 3, score: 3, status: 'active', answers: { 2: 1 } }, 'après Q3 hors ligne');
    const localOffline = await readLocalSession(page, aliceId);
    assert.equal(localOffline.profileId, aliceId, 'la session reste attachée à son profil d’origine');
    assert.deepEqual(localOffline.answers.slice(0, 3), [1, 1, 1], 'réponses conservées hors ligne');

    // 4. Aucune écriture serveur ne réussit pendant la coupure : document de session
    //    inchangé (révision et question), aucune tentative, aucune récompense.
    const during = await sessionDocument(aliceId);
    assert.equal(Number(during.revision), Number(baseline.revision), 'aucune écriture du document session pendant la coupure');
    assert.equal(during.payload.questionIndex, baseline.payload.questionIndex, 'question distante inchangée pendant la coupure');
    assert.equal((await attemptsFor(aliceId, QUIZ_P0.document.id)).length, 0, 'aucune tentative serveur pendant la coupure');
    const rewardsDuring = await state.sql`select count(*)::int as n from flamquiz.reward_events where profile_id = ${aliceId}`;
    assert.equal(rewardsDuring[0].n, 0, 'aucune récompense serveur pendant la coupure');

    // 5. Retour réseau réel, rechargement de l'application, reprise à la question EXACTE.
    await context.setOffline(false);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator('#child-picker').waitFor({ timeout: 40000 });
    await openChildSpace(page, aliceId);
    await page.locator('[data-paused-quiz]').waitFor({ timeout: 40000 });
    await page.locator('#resume-quiz').click();
    // Après « Reprendre », le quiz repris s'affiche directement : on attend la question 4.
    frame = page.frameLocator('iframe.game-frame');
    await frame.locator('canvas[aria-label*="5 plus 5"]').waitFor({ timeout: 40000 });
    assert.equal(await frame.locator('canvas[aria-label*="2 plus 2"]').count(), 0, 'la question 1 n’est pas rejouée');
    assert.equal(await frame.locator('canvas[aria-label*="3 plus 3"]').count(), 0, 'la question 2 n’est pas rejouée');
    assert.equal(await frame.locator('canvas[aria-label*="4 plus 4"]').count(), 0, 'la question 3 n’est pas rejouée');
    await waitForSql('snapshot de session resynchronisé au bon profil après reprise',
      () => sessionDocument(aliceId), row => row && row.payload && row.payload.questionIndex === 3 && row.payload.profileId === aliceId, 60000);
    const resumed = await readLocalSession(page, aliceId);
    assert.equal(resumed.questionIndex, 3, 'reprise à la question exacte (index 3)');
    assert.deepEqual(resumed.answers.slice(0, 3), [1, 1, 1], 'réponses restaurées à l’identique');
    assert.equal(resumed.score, 3, 'score restauré à l’identique');

    // 6. Fin du quiz en ligne : une seule tentative et les récompenses attendues en SQL.
    await answerQuestion(frame, '5 plus 5', '10', { last: true });
    await frame.getByText('Tu as obtenu :').waitFor({ timeout: 60000 });
    await frame.getByText('4 / 4').waitFor({ timeout: 30000 });
    assert.equal(await frame.getByText(/en attente de synchronisation/).count(), 0, 'complétion confirmée par le serveur réel');
    const attempts = await waitForSql('tentative unique après reprise',
      () => attemptsFor(aliceId, QUIZ_P0.document.id), rows => rows.length === 1, 60000);
    assert.equal(attempts.length, 1, 'exactement une tentative (pas de doublon après reconnexion)');
    assert.equal(attempts[0].status, 'completed');
    assert.equal(Number(attempts[0].outcome.earnedPoints), 4, '4/4 certifié serveur');
    const rewards = await state.sql`
      select stars from flamquiz.reward_events where profile_id = ${aliceId} and attempt_id = ${attempts[0].attempt_id}`;
    assert.equal(rewards.length, 1, 'une seule attribution de récompense');
    assert.equal(Number(rewards[0].stars), 0, 'aucune nouvelle étoile automatique après reprise');

    // 7. Rechargement final : une session terminée ne ressuscite pas. On attend d'abord la
    //    synchronisation du marqueur cleared (déterminisme inter-tests, cf. correctif M168).
    await waitForSql('marqueur cleared synchronisé',
      () => sessionDocument(aliceId), row => row && row.payload && row.payload.status === 'cleared', 60000);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator('#child-picker').waitFor({ timeout: 40000 });
    await openChildSpace(page, aliceId);
    assert.equal(await page.locator('[data-paused-quiz]').count(), 0, 'une session terminée ne ressuscite pas après rechargement');
    assertCleanBrowser(app1);
  });

  await t.test('P1. complétion entièrement hors ligne : outbox durable, zéro SQL, une seule tentative après reconnexion', async () => {
    const bobId = state.profiles['Bob M169'];
    await backToFamilyHome(page, state.email);
    await openChildSpace(page, bobId);
    const frame = await gameFrame(page, app1);
    await startQuiz(frame, QUIZ_P1.document.title);
    await answerQuestion(frame, '1 plus 1', '2');
    await frame.locator('canvas[aria-label*="2 plus 3"]').waitFor({ timeout: 20000 });
    await waitForLocalSession(page, bobId, { questionIndex: 1, score: 1 }, 'progression en ligne avant coupure');
    await waitForSql('session Bob synchronisée avant coupure',
      () => sessionDocument(bobId), row => row && row.payload && row.payload.questionIndex === 1);

    // Coupure AVANT la dernière réponse : la dernière réponse ET la fin sont jouées offline.
    await context.setOffline(true);
    await new Promise(resolve => setTimeout(resolve, 600));
    const baseline = await sessionDocument(bobId);
    await frame.locator('button.hit[aria-label="5"]').dispatchEvent('click');
    await frame.locator('canvas[aria-label*="2 plus 3"][aria-label*="Bravo"]').waitFor({ timeout: 20000 });
    await frame.locator('button.hit[aria-label="Voir le score"]').dispatchEvent('click');
    await frame.getByText('Tu as obtenu :').waitFor({ timeout: 60000 });
    await frame.getByText(/en attente de synchronisation/).waitFor({ timeout: 60000 });

    // Preuves pendant la coupure : outbox IndexedDB durable, zéro écriture SQL, session
    // distante inchangée (le marqueur cleared reste local tant que le réseau est coupé).
    assert.ok(await pendingOutboxCount(page) >= 1, 'opération de complétion en attente durable dans IndexedDB réel');
    assert.equal((await attemptsFor(bobId, QUIZ_P1.document.id)).length, 0, 'aucune tentative serveur pendant la coupure');
    const rewardsDuring = await state.sql`select count(*)::int as n from flamquiz.reward_events where profile_id = ${bobId}`;
    assert.equal(rewardsDuring[0].n, 0, 'aucune récompense serveur pendant la coupure');
    const during = await sessionDocument(bobId);
    assert.ok(during && baseline, 'document session distant présent avant et pendant la coupure');
    assert.equal(Number(during.revision), Number(baseline.revision), 'document session distant inchangé pendant la coupure');
    await waitForLocalSession(page, bobId, { status: 'cleared' }, 'marqueur cleared local après fin hors ligne');
    const localCleared = await readLocalSession(page, bobId);
    assert.equal(localCleared.status, 'cleared', 'la session locale est marquée terminée hors ligne');

    // Retour réseau : une seule tentative et une seule récompense, session distante cleared.
    await context.setOffline(false);
    const synced = await waitForSql('resynchronisation de la complétion hors ligne',
      () => attemptsFor(bobId, QUIZ_P1.document.id), rows => rows.length === 1, 60000)
      .catch(async () => {
        await page.reload({ waitUntil: 'domcontentloaded' });
        await page.locator('#child-picker').waitFor({ timeout: 40000 });
        await openChildSpace(page, bobId);
        return await waitForSql('resynchronisation après réouverture de session',
          () => attemptsFor(bobId, QUIZ_P1.document.id), rows => rows.length === 1, 60000);
      });
    assert.equal(synced.length, 1, 'exactement une tentative après reconnexion');
    assert.equal(Number(synced[0].outcome.earnedPoints), 2, '2/2 certifié serveur');
    const rewards = await state.sql`
      select stars from flamquiz.reward_events where profile_id = ${bobId} and attempt_id = ${synced[0].attempt_id}`;
    assert.equal(rewards.length, 1, 'un seul événement de récompense après reconnexion');
    assert.equal(Number(rewards[0].stars), 0, 'aucune étoile automatique après synchronisation hors ligne');
    await waitForSql('session distante cleared après resynchronisation',
      () => sessionDocument(bobId), row => row && row.payload && row.payload.status === 'cleared', 60000);
    assertCleanBrowser(app1);
  });

  await t.test('P2. une session terminée hors ligne ne ressuscite pas sur un second appareil', async () => {
    const bobId = state.profiles['Bob M169'];
    // P1 a terminé le quiz de Bob HORS LIGNE puis reconnecté l'appareil 1 : le listener
    // « online » (correctif M169) a propagé le marqueur cleared, vérifié en SQL dans P1.
    // Un second appareil qui ouvre le profil ne doit proposer AUCUNE reprise : sans ce
    // correctif, le document distant était resté « active » et la session terminée
    // ressuscitait (avec un risque de double complétion).
    const app2 = await newAppContext('appareil-2');
    await loginViaUi(app2.page, state.email);
    await app2.page.locator('#profile-form').waitFor({ timeout: 40000 });
    await openChildSpace(app2.page, bobId);
    assert.equal(await app2.page.locator('[data-paused-quiz]').count(), 0,
      'une session terminée hors ligne ne ressuscite pas sur un second appareil après propagation');
    const remote = await sessionDocument(bobId);
    assert.equal(remote.payload.status, 'cleared', 'le distant porte bien le marqueur cleared');
    assertCleanBrowser(app2);
  });

  await t.test('D. rechargement complet hors ligne bloquant, fin du quiz et synchronisation unique', async () => {
    const chloeId = state.profiles['Chloe M169'];
    await backToFamilyHome(page, state.email);
    const shell = await waitForAppShell(page);
    assert.equal(shell.controlled, true);
    assert.ok(shell.precached >= 4);
    await openChildSpace(page, chloeId);
    let frame = await gameFrame(page, app1);
    await startQuiz(frame, QUIZ_D.document.title);
    await answerQuestion(frame, '6 plus 6', '12');
    await frame.locator('canvas[aria-label*="7 plus 7"]').waitFor({ timeout: 20000 });
    await waitForLocalSession(page, chloeId, { questionIndex: 1, score: 1 }, 'Q1 en ligne');
    const baseline = await waitForSql('session D synchronisée avant coupure',
      () => sessionDocument(chloeId), row => row && row.payload && row.payload.questionIndex === 1);

    await context.setOffline(true);
    await new Promise(resolve => setTimeout(resolve, 600));
    await answerQuestion(frame, '7 plus 7', '14');
    await frame.locator('canvas[aria-label*="8 plus 8"]').waitFor({ timeout: 20000 });
    await waitForLocalSession(page, chloeId, { questionIndex: 2, score: 2 }, 'Q2 hors ligne');
    const during = await sessionDocument(chloeId);
    assert.equal(Number(during.revision), Number(baseline.revision));

    await page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.locator('#child-picker').waitFor({ timeout: 40000 });
    await page.locator('[data-family-offline]').waitFor({ timeout: 30000 });
    const config = await page.evaluate(async () => {
      const response = await fetch('./runtime-config.json');
      return { status: response.status, body: await response.json() };
    });
    assert.equal(config.status, 200);
    assert.equal(config.body.schemaVersion, 1);
    assert.equal(config.body.api.baseUrl.replace(/\/$/, ''), API_BASE_URL);
    const restoredCache = await readFamilyCacheEnvelopes(page);
    assert.equal(restoredCache.length, 1);
    assert.equal(restoredCache[0].access.kind, 'adult');
    assert.equal(restoredCache[0].snapshot.data.familyId, state.familyId);
    assert.ok(restoredCache[0].snapshot.data.profiles.some(profile => profile.profileId === chloeId));
    const restoredSession = await readLocalSession(page, chloeId);
    assert.equal(restoredSession.questionIndex, 2);
    assert.equal(restoredSession.score, 2);
    assert.equal(restoredSession.profileId, chloeId);
    await capture(page, 'm185-d-offline-reload');

    await openChildSpace(page, chloeId);
    await page.locator('[data-paused-quiz]').waitFor({ timeout: 40000 });
    await page.locator('#resume-quiz').click();
    frame = page.frameLocator('iframe.game-frame');
    try {
      await frame.locator('canvas[aria-label*="8 plus 8"]').waitFor({ timeout: 40000 });
    } catch (error) {
      await capture(page, 'm185-d-offline-resume-failure');
      throw error;
    }
    await capture(page, 'm185-d-offline-quiz-resumed');
    assert.equal(await frame.locator('canvas[aria-label*="6 plus 6"]').count(), 0);
    assert.equal(await frame.locator('canvas[aria-label*="7 plus 7"]').count(), 0);
    await answerQuestion(frame, '8 plus 8', '16', { last: true });
    await frame.getByText('Tu as obtenu :').waitFor({ timeout: 60000 });
    await frame.getByText('3 / 3').waitFor({ timeout: 30000 });
    await frame.getByText(/en attente de synchronisation/).waitFor({ timeout: 60000 });
    await waitForLocalSession(page, chloeId, { status: 'cleared' }, 'fin D hors ligne');
    assert.ok(await pendingOutboxCount(page) >= 1);
    assert.equal((await attemptsFor(chloeId, QUIZ_D.document.id)).length, 0);
    const rewardsDuring = await state.sql`select count(*)::int as n from flamquiz.reward_events where profile_id = ${chloeId}`;
    assert.equal(rewardsDuring[0].n, 0);
    const clearedDuring = await sessionDocument(chloeId);
    assert.equal(Number(clearedDuring.revision), Number(baseline.revision));
    await capture(page, 'm185-d-offline-quiz-complete');

    await context.setOffline(false);
    const attempts = await waitForSql('tentative D unique après reconnexion sans rechargement',
      () => attemptsFor(chloeId, QUIZ_D.document.id), rows => rows.length === 1, 60000);
    assert.equal(Number(attempts[0].outcome.earnedPoints), 3);
    const rewards = await state.sql`
      select stars from flamquiz.reward_events where profile_id = ${chloeId} and attempt_id = ${attempts[0].attempt_id}`;
    assert.equal(rewards.length, 1);
    assert.equal(Number(rewards[0].stars), 0);
    await waitForSql('session D distante cleared',
      () => sessionDocument(chloeId), row => row && row.payload && row.payload.status === 'cleared', 60000);
    await capture(page, 'm185-d-reconnected');

    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator('#child-picker').waitFor({ timeout: 40000 });
    await openChildSpace(page, chloeId);
    assert.equal(await page.locator('[data-paused-quiz]').count(), 0);
    assert.equal((await attemptsFor(chloeId, QUIZ_D.document.id)).length, 1);
    const rewardsAfterReload = await state.sql`
      select stars from flamquiz.reward_events where profile_id = ${chloeId} and attempt_id = ${attempts[0].attempt_id}`;
    assert.equal(rewardsAfterReload.length, 1);
    await leaveChildSpace(page);
    assertCleanBrowser(app1);
  });

  await t.test('B1. le cache invité conserve son accès guest après redémarrage hors ligne', async () => {
    const guestApp = await newAppContext('invite-m185');
    const guestPage = guestApp.page;
    await guestPage.goto(APP_ORIGIN + '/', { waitUntil: 'domcontentloaded' });
    await guestPage.locator('#guest-start').waitFor({ timeout: 30000 });
    await guestPage.locator('#guest-start').click();
    await guestPage.locator('#guest-bootstrap-form').waitFor({ timeout: 30000 });
    await guestPage.locator('#guest-bootstrap-form input[name=displayName]').fill('Invité M185');
    await guestPage.locator('#guest-bootstrap-form select[name=level]').selectOption('6e');
    await guestPage.locator('#guest-bootstrap-form button[type=submit]').click();
    await guestPage.locator('[data-screen=guest-space]').waitFor({ timeout: 30000 });
    const persisted = await waitForFamilyCache(guestPage);
    assert.equal(persisted.length, 1);
    assert.equal(persisted[0].access.kind, 'guest');
    assert.equal(persisted[0].snapshot.data.profiles[0].displayName, 'Invité M185');
    await waitForAppShell(guestPage);

    await guestApp.context.setOffline(true);
    await guestPage.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
    await guestPage.locator('[data-screen=guest-space]').waitFor({ timeout: 40000 });
    await guestPage.locator('[data-family-offline]').waitFor({ timeout: 30000 });
    const restored = await readFamilyCacheEnvelopes(guestPage);
    assert.equal(restored.length, 1);
    assert.equal(restored[0].access.kind, 'guest');
    assert.match(await guestPage.locator('[data-screen=guest-space]').innerText(), /Invité M185/);
    await capture(guestPage, 'm185-b1-guest-offline');
    assertCleanBrowser(guestApp);
  });

  await t.test('B2. la reconnexion réactualise le cache familial sans reconstruire ni dupliquer la requête', async () => {
    const reconnectApp = await newAppContext('reconnexion-m185');
    const reconnectPage = reconnectApp.page;
    const reconnectContext = reconnectApp.context;
    await loginViaUi(reconnectPage, state.email);
    await reconnectPage.locator('#profile-form').waitFor({ timeout: 40000 });
    await waitForAppShell(reconnectPage);
    const initial = await waitForFamilyCache(reconnectPage, { accessKind: 'adult' });
    assert.equal(initial.length, 1);
    const cachedRevision = initial[0].snapshot.revision;

    await reconnectContext.setOffline(true);
    await reconnectPage.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
    await reconnectPage.locator('#profile-form').waitFor({ timeout: 40000 });
    await reconnectPage.locator('[data-family-offline]').waitFor({ timeout: 30000 });
    await reconnectPage.evaluate(() => { document.querySelector('#profile-form').dataset.m185Probe = 'conserve'; });
    const serverBefore = await state.node.getFamilySnapshot();
    const created = await state.node.createProfile('Reconnexion M185', serverBefore.snapshot.revision, '6e');
    const newerRevision = created.familySnapshot.revision;
    assert.ok(newerRevision > cachedRevision);
    const requestsBefore = reconnectApp.familySnapshotRequests.count;

    await reconnectContext.setOffline(false);
    const refreshed = await waitForFamilyCache(reconnectPage, { revision: newerRevision, accessKind: 'adult' });
    assert.equal(refreshed.length, 1);
    assert.ok(refreshed[0].snapshot.data.profiles.some(profile => profile.displayName === 'Reconnexion M185'));
    assert.equal(reconnectApp.familySnapshotRequests.count, requestsBefore + 1);
    assert.equal(await reconnectPage.locator('#profile-form').getAttribute('data-m185-probe'), 'conserve');
    assert.equal(await reconnectPage.locator('#profile-form').count(), 1);
    await reconnectPage.waitForTimeout(300);
    assert.equal(reconnectApp.familySnapshotRequests.count, requestsBefore + 1);
    await capture(reconnectPage, 'm185-b2-reconnected');

    await reconnectContext.setOffline(true);
    await reconnectPage.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
    await reconnectPage.locator('#profile-form').waitFor({ timeout: 40000 });
    await reconnectPage.locator('[data-family-offline]').waitFor({ timeout: 30000 });
    await reconnectPage.evaluate(() => { document.querySelector('#profile-form').dataset.m185Probe = 'conserve-erreur'; });
    const cacheKey = refreshed[0].key;
    const beforeFailure = await reconnectPage.evaluate(key => localStorage.getItem(key), cacheKey);
    const failureRequestsBefore = reconnectApp.familySnapshotRequests.count;
    await reconnectPage.evaluate(() => window.dispatchEvent(new Event('online')));
    await reconnectPage.waitForTimeout(1000);
    assert.equal(reconnectApp.familySnapshotRequests.count, failureRequestsBefore + 1);
    assert.equal(await reconnectPage.evaluate(key => localStorage.getItem(key), cacheKey), beforeFailure);
    assert.equal(await reconnectPage.locator('#profile-form').getAttribute('data-m185-probe'), 'conserve-erreur');
    assert.equal(await reconnectPage.locator('[data-family-offline]').count(), 1);
    assertCleanBrowser(reconnectApp);
  });
});

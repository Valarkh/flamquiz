// M166 — Parcours E2E INTÉGRÉ réel : Chromium + application parentale réelle + jeu legacy en
// iframe réelle + runtime réel + backend HTTP réel + Supabase Auth (GoTrue) local réel +
// PostgreSQL réel (migrations) + IndexedDB/localStorage réels du navigateur.
//
// AUCUN mock des appels Auth/API/backend dans ce fichier : aucune interception page.route
// sur les flux Auth/API (seuls Google Fonts sont bloqués, hors flux applicatif).
// Les secrets (service_role, DATABASE_URL) ne sont utilisés QUE côté Node (setup + assertions
// SQL) ; le navigateur ne reçoit que l'URL loopback et la clé anon/publishable via
// runtime-config.json généré temporairement par le workflow.
//
// Exécution : orchestrée par .github/workflows/m166-e2e-integrated.yml (Supabase local Docker
// du runner CI, backend node src/server.js sur 127.0.0.1:43229, Vite preview sur
// 127.0.0.1:4173). Ce test ne démarre aucun service lui-même : il suppose ces services prêts.
//
// Limites assumées (documentées dans le rapport M166) :
// - deux contextes Chromium distincts simulent deux appareils mais ne sont pas deux appareils
//   physiques (preuve L4 non couverte) ;
// - les fixtures de quiz « photo » sont seedées directement en SQL (pattern des tests L3
//   M163/M164/M165) car le backend interdit VOLONTAIREMENT la publication client de quiz photo
//   avec récompenses (QUIZ_PUBLICATION_FORBIDDEN) : aucune publication n'est simulée dans
//   Chromium et aucun fournisseur IA n'est utilisé. Les documents profil sont écrits via
//   l'API réelle.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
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

// Fixture de quiz : une seule source de vérité pour le document profil (lu par le jeu) et la
// version immuable seedée en SQL. Les identifiants q<i>-c<j> sont ceux que le jeu et le pont
// dérivent nativement pour un document sans choiceIds explicites. La quiz_version est un
// identifiant de fixture libre : document et seed SQL portent la même valeur.
function fixtureQuiz(quizId, title, questions) {
  return {
    quizVersion: 'v1',
    document: { id: quizId, quizId, quizVersion: 'v1', title, subject: 'Maths', level: '6e', chapitre: 'maths-m166', best: null, questions },
    serverQuestions: questions.map((question, index) => ({
      id: 'q' + (index + 1),
      points: 1,
      choices: question.choices.map((_choice, choiceIndex) => ({ id: 'q' + (index + 1) + '-c' + (choiceIndex + 1) })),
      correctChoiceId: 'q' + (index + 1) + '-c' + (question.answer + 1)
    })),
    correctAnswers: questions.map((question, index) => ({
      questionId: 'q' + (index + 1),
      choiceId: 'q' + (index + 1) + '-c' + (question.answer + 1)
    }))
  };
}

const QUIZ_ALICE = fixtureQuiz('quiz-m166-alice', 'Quiz M166 Alice', [
  { q: 'Combien font 2 plus 2 ?', choices: ['3', '4', '5'], answer: 1, why: '2 plus 2 font 4.', tip: 'Compte sur tes doigts.' },
  { q: 'Combien font 3 plus 3 ?', choices: ['5', '6', '7'], answer: 1, why: '3 plus 3 font 6.', tip: 'Pense au double de 3.' },
  { q: 'Combien font 4 plus 4 ?', choices: ['6', '8', '10'], answer: 1, why: '4 plus 4 font 8.', tip: 'Pense au double de 4.' }
]);
const QUIZ_BOB_OFFLINE = fixtureQuiz('quiz-m166-bob-offline', 'Quiz M166 Bob hors ligne', [
  { q: 'Combien font 1 plus 1 ?', choices: ['1', '2', '3'], answer: 1, why: '1 plus 1 font 2.', tip: 'Un et un font deux.' },
  { q: 'Combien font 2 plus 3 ?', choices: ['4', '5', '6'], answer: 1, why: '2 plus 3 font 5.', tip: 'Compte en partant de 2.' }
]);
const QUIZ_BOB_IDEM = fixtureQuiz('quiz-m166-bob-idem', 'Quiz M166 Bob idempotence', [
  { q: 'Combien font 5 plus 5 ?', choices: ['9', '10', '11'], answer: 1, why: '5 plus 5 font 10.', tip: 'Pense au double de 5.' }
]);

const state = {
  sql: null,
  browser: null,
  suffix: 0,
  emailA: '',
  emailB: '',
  nodeA: null,
  nodeB: null,
  familyA: null,
  aliceId: null,
  bobId: null,
  familyB: null,
  chloeId: null,
  quizVersionAlice: null,
  quizVersionBobOffline: null,
  quizVersionBobIdem: null,
  contexts: []
};

async function newAppContext(label) {
  const context = await state.browser.newContext();
  // Trace PASSIVE de diagnostic M166 : écoute les messages postMessage sans jamais modifier
  // postMessage (un wrap casserait event.source et ferait rejeter les messages du jeu par
  // acceptParentSessionMessage — observé en CI, ne pas réintroduire).
  await context.addInitScript(() => {
    try {
      window.__msgTrace = [];
      window.addEventListener('message', event => {
        try {
          const data = event.data || {};
          window.__msgTrace.push({
            dir: 'recv', type: data.type, profileId: data.profileId,
            questionIndex: data.state?.questionIndex, quizId: data.state?.quizId || data.state?.quiz?.quizId,
            origin: event.origin, sourceIsParent: event.source === window.parent
          });
        } catch { /* trace best-effort */ }
      }, true);
    } catch { /* trace best-effort */ }
  });
  const page = await context.newPage();
  page.setDefaultTimeout(30000);
  const violations = [];
  const pageErrors = [];
  const consoleErrors = [];
  const httpErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') consoleErrors.push(message.text().slice(0, 600));
  });
  page.on('response', response => {
    if (response.status() >= 400) httpErrors.push(response.status() + ' ' + response.request().method() + ' ' + response.url().slice(0, 300));
  });
  page.on('request', request => {
    try {
      const host = new URL(request.url()).hostname;
      if (!LOOPBACK_HOSTS.has(host) && !PUBLIC_FONT_HOSTS.has(host)) violations.push(request.url());
    } catch { /* URL non analysable ignorée */ }
  });
  // Seul blocage réseau : Google Fonts (hors flux applicatif, déterminisme sans Internet).
  await page.route(url => PUBLIC_FONT_HOSTS.has(new URL(url).hostname), route => route.abort());
  const entry = { label, context, page, violations, pageErrors, consoleErrors, httpErrors };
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
  // Attendre le profil DANS LA LISTE (le status « Profil ajouté » du profil précédent peut
  // encore être affiché : une attente sur le status créerait une course).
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

// Point de départ déterministe pour les tests parentaux : rechargement complet puis, si la
// session n'a pas été restaurée, nouvelle connexion par le vrai formulaire. Évite toute
// dépendance à l'écran laissé par le test précédent.
async function backToFamilyHome(page, email) {
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => document.querySelector('#profile-form') || document.querySelector('#auth-form'), undefined, { timeout: 40000 });
  if (await page.locator('#auth-form').count()) {
    await loginViaUi(page, email);
  }
  await page.locator('#profile-form').waitFor({ timeout: 40000 });
}

async function gameFrame(page, entry) {
  try {
    await page.locator('.native-hero').waitFor({ timeout: 40000 });
  } catch (error) {
    const bodyText = await page.locator('body').innerText().catch(() => 'N/A');
    throw new Error(`accueil natif non affiché — texte=${JSON.stringify(bodyText.slice(0, 4000))} — pageErrors=${JSON.stringify(entry?.pageErrors || [])} — consoleErrors=${JSON.stringify(entry?.consoleErrors || [])} — httpErrors=${JSON.stringify(entry?.httpErrors || [])} — cause=${error.message}`);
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

// Seed d'une fixture de quiz « photo » : INSERT SQL direct (fixture explicite, comme les tests
// L3 M163/M164/M165 — la publication client de quiz photo avec récompenses est interdite par
// le backend) + document profil écrit via l'API réelle pour que le jeu liste le quiz.
async function seedFixture(runtime, profileId, familyId, fixture) {
  await state.sql`
    insert into flamquiz.quiz_versions(
      family_id, profile_id, quiz_id, quiz_version, title, subject, level, quiz_type,
      chapter_id, questions, reward
    ) values (
      ${familyId}, ${profileId}, ${fixture.document.quizId}, ${fixture.quizVersion},
      ${fixture.document.title}, 'Maths', '6e', 'photo',
      'maths-m166', ${state.sql.json(fixture.serverQuestions)}::jsonb,
      ${state.sql.json({ bonus: false, thresholds: [] })}::jsonb
    )`;
  await runtime.putProfileDocument(profileId, fixture.document.id, fixture.document, 0);
}

async function seedAliceHistoricalReward() {
  const quizId = 'quiz-m166-alice-history';
  await state.sql`
    insert into flamquiz.quiz_versions(
      family_id, profile_id, quiz_id, quiz_version, title, subject, level, quiz_type,
      chapter_id, questions, reward
    ) values (
      ${state.familyA}, ${state.aliceId}, ${quizId}, 'v1', 'FIXTURE HISTORIQUE M166 — NE PAS PUBLIER',
      'Maths', '6e', 'photo', 'maths-m166', ${state.sql.json(QUIZ_ALICE.serverQuestions)}::jsonb,
      ${state.sql.json({ bonus: false, thresholds: [] })}::jsonb
    )`;
  await state.sql`
    insert into flamquiz.operations(
      family_id, profile_id, operation_id, attempt_id, payload_hash, operation_fingerprint, status, revision
    ) values (
      ${state.familyA}, ${state.aliceId}, 'op-m166-historical', 'attempt-m166-historical',
      ${'a'.repeat(64)}, ${'b'.repeat(64)}, 'applied', 1
    )`;
  await state.sql`
    insert into flamquiz.attempts(
      family_id, profile_id, attempt_id, operation_id, quiz_id, quiz_version, payload_hash, outcome, status, created_at
    ) values (
      ${state.familyA}, ${state.aliceId}, 'attempt-m166-historical', 'op-m166-historical', ${quizId}, 'v1',
      ${'a'.repeat(64)},
      ${state.sql.json({ chapterId: 'maths-m166', percent: 0, earnedPoints: 0, maxScore: 3, newRecord: false, stars: 2 })}::jsonb,
      'completed', now() - interval '30 days'
    )`;
  await state.sql`
    insert into flamquiz.reward_events(
      family_id, profile_id, attempt_id, quiz_id, reward_day, stars, record_bonus, new_record, created_at
    ) values (
      ${state.familyA}, ${state.aliceId}, 'attempt-m166-historical', ${quizId},
      (now() - interval '30 days')::date, 2, false, false, now() - interval '30 days'
    )`;
  await state.sql`
    insert into flamquiz.profile_badges(family_id, profile_id, badge_id, attempt_id, acquired_at)
    values (${state.familyA}, ${state.aliceId}, 'q1', 'attempt-m166-historical', now() - interval '30 days')`;
}

test.before(async () => {
  state.sql = createDatabase(DATABASE_URL);
  state.browser = await chromium.launch({ headless: true });
  state.suffix = Date.now();
  state.emailA = `m166-a-${state.suffix}@example.test`;
  state.emailB = `m166-b-${state.suffix}@example.test`;
  for (const email of [state.emailA, state.emailB]) {
    const created = await authAdmin('/admin/users', { email, password: PARENT_PASSWORD, email_confirm: true });
    assert.ok([200, 201].includes(created.status), `création compte Admin GoTrue: ${JSON.stringify(created.payload)}`);
  }
  // Runtimes Node de test (hors navigateur) : fixtures et assertions API réelles.
  state.nodeA = makeNodeRuntime();
  await state.nodeA.signIn(state.emailA, PARENT_PASSWORD);
  await state.nodeA.enrollDevice('m166-node-fixture-a');
  state.nodeB = makeNodeRuntime();
  await state.nodeB.signIn(state.emailB, PARENT_PASSWORD);
  await state.nodeB.enrollDevice('m166-node-fixture-b');
  // Famille B créée via l'API réelle (le parcours UI prioritaire concerne la famille A).
  const familyB = await state.nodeB.createFamily('Famille M166 B');
  state.familyB = familyB.family.family_id;
  const chloe = await state.nodeB.createProfile('Chloé M166', familyB.snapshot.revision);
  state.chloeId = chloe.profile.profile_id;
});

test.after(async () => {
  for (const entry of state.contexts) {
    await entry.context.close().catch(() => {});
  }
  await state.browser?.close().catch(() => {});
  await state.sql?.end().catch(() => {});
});

test('M166 E2E-1 : parcours parental réel, quiz fixture, reprise après rechargement, complétion certifiée', async () => {
  const app1 = await newAppContext('appareil-1');
  const page = app1.page;

  // 1. Connexion parentale par le vrai formulaire, création famille + profils par l'UI réelle.
  await loginViaUi(page, state.emailA);
  await page.locator('#family-form').waitFor({ timeout: 30000 });
  await page.locator('#family-form input[name=name]').fill('Famille M166 A');
  await page.locator('#family-form button[type=submit]').click();
  await page.locator('#profile-form').waitFor({ timeout: 30000 });
  await createProfileViaUi(page, 'Alice M166');
  await createProfileViaUi(page, 'Bob M166');

  const profiles = await state.sql`
    select family_id, profile_id, display_name, level from flamquiz.profiles
    where display_name in ('Alice M166', 'Bob M166')`;
  assert.equal(profiles.length, 2, 'deux profils créés par UI réelle présents en base');
  state.familyA = profiles[0].family_id;
  state.aliceId = profiles.find(p => p.display_name === 'Alice M166').profile_id;
  state.bobId = profiles.find(p => p.display_name === 'Bob M166').profile_id;
  assert.ok(profiles.every(p => p.family_id === state.familyA && p.level === '6e'));

  // 2. Fixtures de quiz seedées en SQL (fixture explicite, publication photo client interdite
  //    par le backend) + documents profil via l'API réelle pour que le jeu les liste.
  await seedFixture(state.nodeA, state.aliceId, state.familyA, QUIZ_ALICE);
  await seedFixture(state.nodeA, state.bobId, state.familyA, QUIZ_BOB_OFFLINE);
  await seedFixture(state.nodeA, state.bobId, state.familyA, QUIZ_BOB_IDEM);
  await seedAliceHistoricalReward();
  state.quizVersionAlice = QUIZ_ALICE.quizVersion;
  state.quizVersionBobOffline = QUIZ_BOB_OFFLINE.quizVersion;
  state.quizVersionBobIdem = QUIZ_BOB_IDEM.quizVersion;

  // 3. Ouverture du profil enfant et lancement du quiz dans la vraie iframe du jeu.
  await openChildSpace(page, state.aliceId);
  let frame = await gameFrame(page, app1);
  await startQuiz(frame, QUIZ_ALICE.document.title);
  await answerQuestion(frame, '2 plus 2', '4');
  // Passage à la question 2 puis rechargement complet : la session M164 doit être reprise.
  await frame.locator('canvas[aria-label*="3 plus 3"]').waitFor({ timeout: 20000 });
  // La sauvegarde durable est attendue sur la copie locale OU sur le document serveur
  // (les deux sont des preuves réelles de persistance M164 ; le diagnostic distingue les causes).
  let sessionSaved = false;
  try {
    await page.waitForFunction(profileId => {
      const raw = localStorage.getItem('flamquiz.quiz-session.v1.' + profileId);
      if (!raw) return false;
      try {
        let value = JSON.parse(raw);
        if (typeof value === 'string') value = JSON.parse(value);
        return value.questionIndex === 1 && value.profileId === profileId;
      } catch { return false; }
    }, state.aliceId, { timeout: 20000 });
    sessionSaved = true;
  } catch {
    const remote = await state.sql`
      select payload from flamquiz.profile_documents
      where profile_id = ${state.aliceId} and document_id = 'session-quiz'`;
    if (remote[0] && Number(remote[0].payload?.questionIndex) === 1) {
      sessionSaved = true;
    } else {
      const game = page.frames().find(f => f.url().includes('/legacy/index.html'));
      const diag = {
        remoteDocuments: remote.map(r => ({ questionIndex: r.payload?.questionIndex, status: r.payload?.status })),
        localKeys: await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('flamquiz'))),
        localSession: await page.evaluate(profileId => localStorage.getItem('flamquiz.quiz-session.v1.' + profileId)?.slice(0, 400) ?? null, state.aliceId),
        msgTraceParent: await page.evaluate(() => (window.__msgTrace || []).slice(-20)).catch(() => 'N/A'),
        msgTraceGame: game ? await game.evaluate(() => (window.__msgTrace || []).slice(-20)).catch(() => 'N/A') : 'N/A',
        httpErrors: app1.httpErrors,
        pageErrors: app1.pageErrors
      };
      throw new Error('sauvegarde de session M164 introuvable (ni locale ni serveur) — ' + JSON.stringify(diag));
    }
  }
  assert.ok(sessionSaved, 'session sauvegardée au fil du quiz');

  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.locator('#child-picker').waitFor({ timeout: 40000 });
  await openChildSpace(page, state.aliceId);
  await page.locator('[data-paused-quiz]').waitFor({ timeout: 40000 });
  await page.locator('#resume-quiz').click();
  // Après « Reprendre », le jeu affiche le QUIZ repris (pas l'accueil) : on attend directement
  // la question attendue dans l'iframe, sans repasser par l'accueil.
  frame = page.frameLocator('iframe.game-frame');
  // Preuve de reprise fidèle : on retrouve la question 2, pas un nouveau quiz ni la question 1.
  await frame.locator('canvas[aria-label*="3 plus 3"]').waitFor({ timeout: 40000 });
  assert.equal(await frame.locator('canvas[aria-label*="2 plus 2"]').count(), 0, 'la question 1 n est pas rejouée');

  // 4. Fin du quiz dans l'interface réelle : complétion via le pont réel -> backend réel.
  await answerQuestion(frame, '3 plus 3', '6');
  await answerQuestion(frame, '4 plus 4', '8', { last: true });
  await frame.getByText('Tu as obtenu :').waitFor({ timeout: 60000 });
  await frame.getByText('3 / 3').waitFor({ timeout: 30000 });
  assert.equal(await frame.getByText(/en attente de synchronisation/).count(), 0,
    'aucun message en attente : la complétion est confirmée par le serveur réel');

  // 5. Preuves SQL : tentative, reçu, récompenses, révisions, projection, badge acquis.
  const attempts = await waitForSql('attempt Alice confirmé',
    () => attemptsFor(state.aliceId, QUIZ_ALICE.document.id), rows => rows.length === 1);
  const attempt = attempts[0];
  assert.equal(attempt.status, 'completed');
  assert.equal(Number(attempt.outcome.earnedPoints), 3);
  assert.equal(Number(attempt.outcome.maxScore), 3);
  assert.equal(Number(attempt.outcome.percent), 100);
  assert.equal(attempt.quiz_version, state.quizVersionAlice);

  const receipts = await state.sql`
    select status from flamquiz.receipts
    where profile_id = ${state.aliceId} and attempt_id = ${attempt.attempt_id}`;
  assert.equal(receipts.length, 1, 'reçu durable unique');
  assert.equal(receipts[0].status, 'applied');

  const rewards = await state.sql`
    select stars, quiz_id from flamquiz.reward_events
    where profile_id = ${state.aliceId} and attempt_id = ${attempt.attempt_id}`;
  assert.equal(rewards.length, 1, 'un seul événement de récompense');
  assert.equal(Number(rewards[0].stars), 0, 'aucune nouvelle étoile automatique pour le quiz réel');

  const operations = await state.sql`
    select status from flamquiz.operations
    where profile_id = ${state.aliceId} and operation_id = ${attempt.operation_id}`;
  assert.equal(operations.length, 1);
  assert.equal(operations[0].status, 'applied');

  const badges = await state.sql`
    select badge_id from flamquiz.profile_badges
    where profile_id = ${state.aliceId} order by badge_id`;
  assert.ok(badges.some(b => b.badge_id === 'q1'), 'badge historique q1 conservé, sans nouvelle attribution');

  const aggregates = await state.sql`
    select revision, projection from flamquiz.profile_aggregates
    where profile_id = ${state.aliceId}`;
  const projection = aggregates[0].projection;
  assert.ok(projection.completedQuizIds.includes(QUIZ_ALICE.document.id), 'completedQuizIds intact');
  assert.equal(Number(projection.bestPercentByQuiz[QUIZ_ALICE.document.id]), 100, 'bestPercentByQuiz intact');
  assert.equal(Number(projection.starsTotal), 2, 'deux étoiles historiques préservées, aucune nouvelle étoile');
  assert.ok(Number(aggregates[0].revision) >= 1, 'révision profil incrémentée');

  // 6. Projection certifiée réellement affichée dans l'interface (réouverture du profil).
  await leaveChildSpace(page);
  await openChildSpace(page, state.aliceId);
  const panel = page.locator('[data-progression-certified]');
  await page.locator('[data-progression-certified][data-source="fresh"]').waitFor({ state: 'visible', timeout: 40000 });
  assert.match(await panel.locator('[data-progression-stars]').textContent(), /2 étoiles historiques/);
  assert.match(await panel.locator('[data-progression-badges]').textContent(), /[1-9]\d* \/ 19 badges acquis/);
  assertCleanBrowser(app1);

  // Déterminisme inter-tests (course observée en CI, run M168 52390595238) : la fin de quiz
  // déclenche session.clear() en tâche de fond (void, handler END inchangé depuis M164) ; E2E-3
  // vérifie sur un second appareil qu'une session terminée ne ressuscite pas. On attend ici que
  // le marqueur « cleared » soit synchronisé serveur, sans quoi E2E-3 pourrait lire l'ancienne
  // session active pour une raison de timing sans rapport avec le comportement testé.
  // L'assertion métier d'E2E-3 est strictement inchangée.
  await waitForSql('session terminée synchronisée (marqueur cleared)',
    () => state.sql`select payload from flamquiz.profile_documents where profile_id = ${state.aliceId} and document_id = 'session-quiz'`,
    rows => rows[0]?.payload?.status === 'cleared');
});

test('M166 E2E-2 : changement de niveau par UI parentale, révisions profil + famille atomiques (M165.1.1)', async () => {
  assert.ok(state.aliceId && state.bobId && state.quizVersionAlice, 'E2E-1 doit avoir initialisé les profils et fixtures (sinon échec en cascade)');
  const app1 = state.contexts.find(c => c.label === 'appareil-1');
  const page = app1.page;

  // Retour à l'espace parental par un rechargement complet (chemin réel : la session parent
  // persistée rouvre l'espace familial ; sinon nouvelle connexion par le formulaire).
  await backToFamilyHome(page, state.emailA);

  const before = await state.sql`
    select (select revision from flamquiz.profile_aggregates where profile_id = ${state.aliceId}) as profile_revision,
           (select revision from flamquiz.family_aggregates where family_id = ${state.familyA}) as family_revision`;
  const P0 = Number(before[0].profile_revision);
  const R0 = Number(before[0].family_revision);
  const familyBefore = await state.nodeA.getFamilySnapshot();

  await page.locator(`[data-level-select="${state.aliceId}"]`).selectOption('Seconde');
  await page.locator('.profile-item', { hasText: 'Alice M166' }).getByRole('button', { name: 'Changer le niveau' }).click();
  await page.waitForFunction(() => (document.querySelector('[data-status]')?.textContent || '').includes('Niveau mis à jour'), undefined, { timeout: 40000 });

  const after = await state.sql`
    select (select revision from flamquiz.profile_aggregates where profile_id = ${state.aliceId}) as profile_revision,
           (select revision from flamquiz.family_aggregates where family_id = ${state.familyA}) as family_revision,
           (select level from flamquiz.profiles where profile_id = ${state.aliceId}) as level`;
  assert.equal(Number(after[0].profile_revision), P0 + 1, 'révision profil +1');
  assert.equal(Number(after[0].family_revision), R0 + 1, 'révision famille +1 (niveau présent dans le snapshot famille)');
  assert.equal(after[0].level, 'Seconde');

  const familyAfter = await state.nodeA.getFamilySnapshot();
  assert.equal(familyAfter.snapshot.revision, R0 + 1, 'snapshot famille porté par sa nouvelle révision');
  assert.notEqual(familyAfter.snapshot.payloadHash, familyBefore.snapshot.payloadHash, 'hash recalculé');
  assert.equal(familyAfter.snapshot.data.profiles.find(p => p.profileId === state.aliceId).level, 'Seconde');
  assert.match(await page.locator(`[data-level-badge="${state.aliceId}"]`).textContent(), /Niveau Seconde/);

  // L'historique pédagogique du niveau précédent est conservé (projection et badges intacts).
  const badges = await state.sql`select badge_id from flamquiz.profile_badges where profile_id = ${state.aliceId}`;
  assert.ok(badges.some(b => b.badge_id === 'q1'), 'badges acquis conservés après changement de niveau');
  const attempts = await attemptsFor(state.aliceId, QUIZ_ALICE.document.id);
  assert.equal(attempts.length, 1, 'historique des tentatives conservé');
  assertCleanBrowser(app1);
});

test('M166 E2E-3 : second appareil (second contexte Chromium réel) synchronisé sans conflit', async () => {
  assert.ok(state.aliceId && state.bobId && state.quizVersionAlice, 'E2E-1 doit avoir initialisé les profils et fixtures (sinon échec en cascade)');
  const app2 = await newAppContext('appareil-2');
  const page = app2.page;
  await loginViaUi(page, state.emailA);
  await page.locator('#profile-form').waitFor({ timeout: 40000 });
  assert.match(await page.locator(`[data-level-badge="${state.aliceId}"]`).textContent(), /Niveau Seconde/,
    'le second appareil récupère le nouveau niveau sans conflit de hash');

  const familyRevision = await state.sql`
    select revision from flamquiz.family_aggregates where family_id = ${state.familyA}`;
  const R1 = Number(familyRevision[0].revision);

  await openChildSpace(page, state.aliceId);
  assert.equal(await page.locator('[data-paused-quiz]').count(), 0,
    'une session terminée ne ressuscite pas comme active sur un autre appareil');
  // M165.1 — la projection certifiée ne porte QUE sur le niveau COURANT : après le passage en
  // Seconde, aucun quiz n'a été joué à ce niveau, donc 0 étoile courante ; les badges acquis
  // restent permanents et l'historique 6e est conservé (vérifié en SQL ci-dessous).
  const panel = page.locator('[data-progression-certified]');
  await page.locator('[data-progression-certified][data-source="fresh"]').waitFor({ state: 'visible', timeout: 40000 });
  assert.match(await panel.locator('[data-progression-stars]').textContent(), /0 étoiles historiques/,
    'compteurs du niveau courant (Seconde) isolés de ceux de 6e');
  assert.match(await panel.locator('[data-progression-badges]').textContent(), /[1-9]\d* \/ 19 badges acquis/,
    'badges acquis conservés définitivement après changement de niveau');
  const frame = await gameFrame(page, app2);
  const synchronizedQuiz = frame.nativePage.locator('[data-native-quiz]', { hasText: QUIZ_ALICE.document.title });
  await synchronizedQuiz.first().waitFor({ timeout: 30000 });
  assert.ok(await synchronizedQuiz.count() >= 1,
    'le quiz synchronisé est visible sur le second appareil');

  // Preuve API réelle : le snapshot du second appareil porte la projection du niveau courant.
  const snapshotDevice2 = await state.nodeA.getProfileSnapshot(state.aliceId, 'm153');
  const dataDevice2 = snapshotDevice2.snapshot.data || {};
  assert.equal(Number(dataDevice2.progression?.metrics?.stars), 0,
    'projection serveur limitée au niveau courant');
  assert.ok((dataDevice2.progression?.badges || []).includes('q1'),
    'badge q1 acquis conservé dans la projection');
  const familyDevice2 = await state.nodeA.getFamilySnapshot();
  assert.equal(familyDevice2.snapshot.data.profiles.find(p => p.profileId === state.aliceId).level, 'Seconde',
    'niveau courant récupéré par le second appareil');

  // Preuve SQL : l'historique de l'ancien niveau est conservé (étoiles globales, tentatives).
  const history = await state.sql`
    select (select projection->>'starsTotal' from flamquiz.profile_aggregates where profile_id = ${state.aliceId}) as stars_total,
           (select count(*) from flamquiz.attempts where profile_id = ${state.aliceId}) as attempts,
           (select count(*) from flamquiz.profile_badges where profile_id = ${state.aliceId} and badge_id = 'q1') as badge_q1`;
  assert.equal(Number(history[0].stars_total), 2, 'starsTotal global (tous niveaux) conservé');
  assert.ok(Number(history[0].attempts) >= 1, 'tentatives de l ancien niveau conservées');
  assert.equal(Number(history[0].badge_q1), 1, 'badge acquis persisté en base');

  const familyRevisionAfter = await state.sql`
    select revision from flamquiz.family_aggregates where family_id = ${state.familyA}`;
  assert.equal(Number(familyRevisionAfter[0].revision), R1, 'la consultation ne modifie aucune révision');
  assertCleanBrowser(app2);
});

test('M166 E2E-4 : hors ligne réel (réseau coupé) puis resynchronisation backend réelle', async () => {
  assert.ok(state.aliceId && state.bobId && state.quizVersionAlice, 'E2E-1 doit avoir initialisé les profils et fixtures (sinon échec en cascade)');
  const app1 = state.contexts.find(c => c.label === 'appareil-1');
  const page = app1.page;
  const context = app1.context;

  await backToFamilyHome(page, state.emailA);
  await openChildSpace(page, state.bobId);
  const frame = await gameFrame(page, app1);
  await startQuiz(frame, QUIZ_BOB_OFFLINE.document.title);
  // Toutes les réponses sont données EN LIGNE ; seule l'action de fin est jouée hors ligne.
  await answerQuestion(frame, '1 plus 1', '2');
  await frame.locator('canvas[aria-label*="2 plus 3"]').waitFor({ timeout: 20000 });
  await frame.locator('button.hit[aria-label="5"]').dispatchEvent('click');
  await frame.locator('canvas[aria-label*="2 plus 3"][aria-label*="Bravo"]').waitFor({ timeout: 20000 });

  // Coupure réseau RÉELLE du contexte navigateur (aucune interception de routes) juste avant
  // l'action de fin : la complétion doit être durable locally puis resynchronisée.
  await context.setOffline(true);
  await frame.locator('button.hit[aria-label="Voir le score"]').dispatchEvent('click');
  await frame.getByText('Tu as obtenu :').waitFor({ timeout: 60000 });
  await frame.getByText(/en attente de synchronisation/).waitFor({ timeout: 60000 });

  const offlineAttempts = await attemptsFor(state.bobId, QUIZ_BOB_OFFLINE.document.id);
  assert.equal(offlineAttempts.length, 0, 'aucune écriture serveur pendant la coupure');
  assert.ok(await pendingOutboxCount(page) >= 1, 'opération en attente durable dans IndexedDB réel');

  // Retour réseau réel : la synchronisation part sans rejouer une nouvelle tentative.
  await context.setOffline(false);
  const synced = await waitForSql('resynchronisation de la complétion hors ligne',
    () => attemptsFor(state.bobId, QUIZ_BOB_OFFLINE.document.id), rows => rows.length === 1, 60000)
    .catch(async () => {
      // Chemin de reprise réel de l'application : rechargement + réouverture de session.
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.locator('#child-picker').waitFor({ timeout: 40000 });
      await openChildSpace(page, state.bobId);
      return await waitForSql('resynchronisation après réouverture de session',
        () => attemptsFor(state.bobId, QUIZ_BOB_OFFLINE.document.id), rows => rows.length === 1, 60000);
    });
  assert.equal(synced.length, 1, 'exactement une tentative après resynchronisation (pas de doublon)');
  assert.equal(Number(synced[0].outcome.earnedPoints), 2);
  const rewards = await state.sql`
    select stars from flamquiz.reward_events where profile_id = ${state.bobId} and attempt_id = ${synced[0].attempt_id}`;
  assert.equal(rewards.length, 1, 'récompense serveur unique après resynchronisation');
  assertCleanBrowser(app1);
});

test('M166 E2E-5 : idempotence du backend réel — rejeu de la même opération sans doublon', async () => {
  assert.ok(state.aliceId && state.bobId && state.quizVersionAlice, 'E2E-1 doit avoir initialisé les profils et fixtures (sinon échec en cascade)');
  const snapshot = await state.nodeA.getProfileSnapshot(state.bobId, 'm153');
  const baseRevision = snapshot.snapshot.revision;
  const input = {
    operationId: 'op-m166-idem-0001',
    attemptId: 'attempt-m166-idem-0001',
    quizId: QUIZ_BOB_IDEM.document.id,
    quizVersion: state.quizVersionBobIdem,
    answers: QUIZ_BOB_IDEM.correctAnswers,
    baseRevision
  };
  const first = await state.nodeA.completeQuiz(state.bobId, input);
  assert.equal(first.ok, true);
  assert.notEqual(first.duplicate, true, 'premier envoi appliqué');
  assert.equal(Number(first.outcome?.earnedPoints), 1, 'score recalculé par le serveur');

  const second = await state.nodeA.completeQuiz(state.bobId, { ...input });
  assert.equal(second.duplicate, true, 'rejeu de la même opération détecté comme doublon');

  const attempts = await attemptsFor(state.bobId, QUIZ_BOB_IDEM.document.id);
  assert.equal(attempts.length, 1, 'une seule tentative en base après rejeu');
  const receipts = await state.sql`
    select status from flamquiz.receipts where profile_id = ${state.bobId} and operation_id = ${input.operationId}`;
  assert.equal(receipts.length, 1, 'un seul reçu durable');
  const rewards = await state.sql`
    select stars from flamquiz.reward_events where profile_id = ${state.bobId} and attempt_id = ${input.attemptId}`;
  assert.equal(rewards.length, 1, 'aucune récompense supplémentaire après rejeu');

  // Même operationId avec un contenu différent : conflit explicite, aucune mutation silencieuse.
  await assert.rejects(
    () => state.nodeA.completeQuiz(state.bobId, { ...input, attemptId: 'attempt-m166-idem-0002' }),
    error => error?.status === 409 && error?.code === 'OPERATION_ID_CONFLICT'
  );
  const attemptsAfter = await attemptsFor(state.bobId, QUIZ_BOB_IDEM.document.id);
  assert.equal(attemptsAfter.length, 1, 'le conflit ne crée aucune tentative');
});

test('M166 E2E-6 : isolation inter-familles réelle et anti-falsification côté serveur', async () => {
  assert.ok(state.aliceId && state.bobId && state.quizVersionAlice, 'E2E-1 doit avoir initialisé les profils et fixtures (sinon échec en cascade)');
  // Preuve navigateur : un autre compte/famille ne voit aucun quiz de la famille A.
  const appB = await newAppContext('famille-b');
  const page = appB.page;
  await loginViaUi(page, state.emailB);
  await page.locator('#profile-form').waitFor({ timeout: 40000 });
  assert.match(await page.locator('#profiles').textContent(), /Chloé M166/);
  await openChildSpace(page, state.chloeId);
  await gameFrame(page, appB);
  await page.waitForFunction(() => {
    const source = document.querySelector('[data-quiz-source]')?.textContent || '';
    return source && !source.includes('Chargement');
  }, undefined, { timeout: 30000 });
  assert.equal(await page.locator('[data-native-quiz]', { hasText: 'Quiz M166' }).count(), 0,
    'aucun quiz de la famille A visible dans l’accueil natif de la famille B');
  assertCleanBrowser(appB);

  // Preuve API réelle : les documents et les versions de quiz sont scopés famille/profil.
  const documentsB = await state.nodeB.getProfileDocuments(state.chloeId);
  assert.equal((documentsB.documents || []).filter(d => String(d.id).startsWith('quiz-m166')).length, 0);
  const chloeSnapshot = await state.nodeB.getProfileSnapshot(state.chloeId, 'm153');
  await assert.rejects(
    () => state.nodeB.completeQuiz(state.chloeId, {
      operationId: 'op-m166-foreign-0001',
      attemptId: 'attempt-m166-foreign-0001',
      quizId: QUIZ_ALICE.document.id,
      quizVersion: state.quizVersionAlice,
      answers: QUIZ_ALICE.correctAnswers,
      baseRevision: chloeSnapshot.snapshot.revision
    }),
    error => error?.status === 404 && error?.code === 'QUIZ_NOT_FOUND',
    'une famille étrangère ne peut pas jouer un quiz d une autre famille'
  );
  const attemptsB = await state.sql`select attempt_id from flamquiz.attempts where family_id = ${state.familyB}`;
  assert.equal(attemptsB.length, 0, 'aucune tentative écrite pour la famille B');

  // Anti-falsification 1 : les champs de récompense/progression client sont interdits.
  const bobSnapshot = await state.nodeA.getProfileSnapshot(state.bobId, 'm153');
  await assert.rejects(
    () => state.nodeA.completeQuiz(state.bobId, {
      operationId: 'op-m166-forged-0001',
      attemptId: 'attempt-m166-forged-0001',
      quizId: QUIZ_BOB_IDEM.document.id,
      quizVersion: state.quizVersionBobIdem,
      answers: QUIZ_BOB_IDEM.correctAnswers,
      baseRevision: bobSnapshot.snapshot.revision,
      stars: 999,
      percent: 100
    }),
    error => error?.status === 400 && error?.code === 'CLIENT_REWARD_FORBIDDEN',
    'les compteurs et récompenses envoyés par le client sont refusés'
  );

  // Anti-falsification 2 : le niveau d un quiz publié via l API (training, seul type autorisé
  // pour un client) est imposé par le serveur — body.level est ignoré pour certifier.
  await state.nodeA.publishQuizVersion(state.bobId, {
    quizId: 'quiz-m166-bob-level',
    chapterId: 'maths-m166',
    title: 'Quiz M166 Bob niveau',
    subject: 'Maths',
    quizType: 'training',
    level: 'Doctorat',
    questions: QUIZ_BOB_IDEM.serverQuestions.map(q => ({ id: q.id, choices: q.choices, correctChoiceId: q.correctChoiceId }))
  });
  const storedLevel = await state.sql`
    select level from flamquiz.quiz_versions where profile_id = ${state.bobId} and quiz_id = 'quiz-m166-bob-level'`;
  assert.equal(storedLevel[0].level, '6e', 'le niveau stocké est celui du profil côté serveur, jamais la valeur client');

  // Anti-falsification 3 : changement de niveau hors liste blanche refusé, sans effet de bord.
  const aliceSnapshot = await state.nodeA.getProfileSnapshot(state.aliceId, 'dec035');
  await assert.rejects(
    () => state.nodeA.setProfileLevel(state.aliceId, 'Doctorat', aliceSnapshot.snapshot.revision),
    error => error?.status === 400
  );
  const levelAfter = await state.sql`select level from flamquiz.profiles where profile_id = ${state.aliceId}`;
  assert.equal(levelAfter[0].level, 'Seconde', 'aucun changement de niveau après refus');
});

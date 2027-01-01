// M168 — Parcours E2E INTÉGRÉ réel de la génération IA pédagogique :
// Chromium réel + application parentale réelle + création photo native + lecteur de quiz existant +
// runtime réel + backend HTTP réel + Supabase Auth (GoTrue) local réel + PostgreSQL réel + IndexedDB/localStorage
// réels. AUCUN mock des appels Auth/API/backend : aucune interception page.route sur ces flux
// (seuls Google Fonts sont bloqués, hors flux applicatif).
//
// Seul le FOURNISSEUR IA est simulé, uniquement à sa frontière réseau HTTP : un serveur HTTP
// local loopback (127.0.0.1:43330) démarré dans CE process de test, vers lequel le backend réel
// envoie ses vrais appels fetch (AI_BASE_URL configuré par le workflow). Aucun appel fournisseur
// réel, aucune clé réelle, aucune dépense. Les corps de requête fournisseur (images base64) ne
// sont NI stockés NI journalisés : seuls des compteurs et codes sont conservés.
//
// Exécution : orchestrée par .github/workflows/m168-ai-reliability.yml (Supabase local Docker du
// runner CI, backend node src/server.js sur 127.0.0.1:43229 avec AI_* pointant sur 127.0.0.1:43330,
// Vite preview sur 127.0.0.1:4173, AI_RUNTIME_PROVIDER=server).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import http from 'node:http';
import { join } from 'node:path';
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
const PROVIDER_PORT = Number(envValue('AI_PROVIDER_SIM_PORT') || '43330');
const PARENT_PASSWORD = 'parent-pass-123';
const QUIZ_TITLE = 'Les fractions M168';

assert.ok(SUPABASE_URL && SERVICE_KEY && ANON_KEY && DATABASE_URL, 'environnement E2E intégré incomplet');
for (const [name, value] of [['SUPABASE_URL', SUPABASE_URL], ['DATABASE_URL', DATABASE_URL], ['API_BASE_URL', API_BASE_URL], ['APP_ORIGIN', APP_ORIGIN]]) {
  assert.ok(/127\.0\.0\.1|localhost|::1/.test(value), `${name} doit être loopback`);
}

const PUBLIC_FONT_HOSTS = new Set(['fonts.googleapis.com', 'fonts.gstatic.com']);
const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '::1']);

function diagnosticUrl(value) {
  try {
    const url = new URL(value);
    url.search = '';
    url.hash = '';
    return url.href;
  } catch {
    return 'URL invalide';
  }
}

async function httpErrorDescription(response) {
  let code = 'UNSPECIFIED';
  try {
    const payload = await response.json();
    if (typeof payload?.code === 'string' && /^[A-Za-z0-9_.-]{1,128}$/.test(payload.code)) code = payload.code;
  } catch {
    code = 'UNREADABLE';
  }
  return `${response.status()} ${response.request().method()} ${diagnosticUrl(response.url())} code=${code}`;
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

// Fournisseur IA simulé à la frontière réseau HTTP uniquement. Les corps (images, prompts) ne
// sont jamais conservés : on compte les appels et on mémorise seulement le comportement servi.
const providerState = { calls: 0, behavior: 'ok', questionCount: 8, lastHadImage: false };
function providerPayload() {
  if (providerState.behavior === 'unusable') {
    return { choices: [{ message: { content: JSON.stringify({ title: 'Illisible', subject: 'Maths', questions: [] }) } }] };
  }
  return {
    choices: [{
      message: {
        content: JSON.stringify({
          title: QUIZ_TITLE,
          subject: 'Maths',
          questions: Array.from({ length: providerState.questionCount }, (_, index) => ({
            q: `Question M168 ${index + 1} : combien font ${index + 1} plus ${index + 1} ?`,
            choices: ['choix A', 'choix B', 'choix C'],
            answer: 0,
            why: 'Explication bienveillante.',
            tip: 'Astuce courte.'
          }))
        })
      }
    }],
    usage: { prompt_tokens: 10, completion_tokens: 20 }
  };
}

const state = {
  sql: null,
  browser: null,
  providerServer: null,
  suffix: 0,
  emailA: '',
  familyA: null,
  aliceId: null,
  quizId: null,
  contexts: []
};

test.before(async () => {
  state.providerServer = http.createServer(async (req, res) => {
    let size = 0;
    let hadImage = false;
    for await (const chunk of req) {
      size += chunk.length;
      if (!hadImage && chunk.includes(Buffer.from('data:image'))) hadImage = true;
      if (size > 25 * 1024 * 1024) { res.writeHead(413); res.end(); return; }
    }
    providerState.calls += 1;
    providerState.lastHadImage = hadImage;
    const behavior = providerState.behavior;
    if (behavior === '429') {
      res.writeHead(429, { 'content-type': 'application/json', 'retry-after': '60' });
      res.end(JSON.stringify({ error: 'rate limited' }));
      return;
    }
    if (behavior === '500') {
      res.writeHead(500, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ error: 'provider failure' }));
      return;
    }
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify(providerPayload()));
  });
  await new Promise(resolve => state.providerServer.listen(PROVIDER_PORT, '127.0.0.1', resolve));
  state.sql = createDatabase(DATABASE_URL);
  state.browser = await chromium.launch();
  state.suffix = Date.now();
  state.emailA = `m168-e2e-a-${state.suffix}@example.test`;
  const created = await authAdmin('/admin/users', { email: state.emailA, password: PARENT_PASSWORD, email_confirm: true });
  assert.ok([200, 201].includes(created.status), `création parent: ${JSON.stringify(created.payload)}`);
});

test.after(async () => {
  await state.browser?.close().catch(() => {});
  await new Promise(resolve => state.providerServer?.close(resolve));
  await state.sql?.end().catch(() => {});
});

function makeNodeRuntime() {
  const config = parseRuntimeConfig({
    schemaVersion: 1,
    api: { baseUrl: API_BASE_URL },
    supabase: { url: SUPABASE_URL, anonKey: ANON_KEY },
    ai: { provider: 'server' }
  });
  let deviceId = null;
  const storage = new Map();
  return createFlamQuizRuntime({
    config,
    deviceStorage: { get: async () => deviceId, set: async value => { deviceId = value ?? null; } },
    createSupabaseClient: (url, key, options) => createClient(url, key, {
      ...options,
      auth: {
        ...options.auth,
        storage: {
          getItem: key => storage.get(key) ?? null,
          setItem: (key, value) => storage.set(key, String(value)),
          removeItem: key => storage.delete(key)
        },
        autoRefreshToken: false, detectSessionInUrl: false
      }
    })
  });
}

async function newAppContext(label) {
  const context = await state.browser.newContext();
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
    if (response.status() >= 400) {
      void httpErrorDescription(response).then(description => httpErrors.push(description));
    }
  });
  page.on('request', request => {
    try {
      const host = new URL(request.url()).hostname;
      if (!LOOPBACK_HOSTS.has(host) && !PUBLIC_FONT_HOSTS.has(host)) violations.push(request.url());
    } catch { /* URL non analysable ignorée */ }
  });
  await page.route(url => PUBLIC_FONT_HOSTS.has(new URL(url).hostname), route => route.abort());
  const entry = { label, context, page, violations, pageErrors, consoleErrors, httpErrors };
  state.contexts.push(entry);
  return entry;
}

function assertCleanBrowser(entry) {
  assert.deepEqual(entry.violations, [], `[${entry.label}] aucune requête ne doit viser un hôte public hors Google Fonts`);
  assert.deepEqual(entry.pageErrors, [], `[${entry.label}] aucune erreur de page`);
  // Confidentialité : aucune data URL d'image ne doit apparaître dans les erreurs console.
  assert.ok(!entry.consoleErrors.some(text => text.includes('data:image')), `[${entry.label}] aucune image dans les logs console`);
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

async function gameFrameFailureDiagnostics(page, entry, error) {
  const artifactDir = process.env.E2E_ARTIFACT_DIR || '/tmp/m168-artifacts';
  mkdirSync(artifactDir, { recursive: true });
  const stem = (entry?.label || 'm168').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '');
  const screenshot = join(artifactDir, `m168-${stem}-game-frame-failure.png`);
  await page.screenshot({ path: screenshot, fullPage: true }).catch(() => {});
  const worker = await page.evaluate(() => ({
    controlled: Boolean(navigator.serviceWorker?.controller),
    controller: navigator.serviceWorker?.controller?.scriptURL || null
  })).catch(() => null);
  if (worker?.controller) worker.controller = diagnosticUrl(worker.controller);
  return {
    cause: error.message,
    pageErrors: entry?.pageErrors || [],
    consoleErrors: entry?.consoleErrors || [],
    httpErrors: entry?.httpErrors || [],
    frames: page.frames().map(frame => diagnosticUrl(frame.url())),
    bodyText: await page.evaluate(() => (document.body?.innerText || '').slice(0, 3000)).catch(() => 'lecture impossible'),
    serviceWorker: worker,
    providerCalls: providerState.calls,
    screenshot
  };
}

async function nativePhotoHome(page, entry) {
  try {
    await page.locator('[data-photo-creation] [data-photo-input]').waitFor({ timeout: 40000 });
    assert.equal(await page.locator('iframe.game-frame').count(), 0, 'la création photo native ne doit pas ouvrir d’iframe');
  } catch (error) {
    const diagnostics = await gameFrameFailureDiagnostics(page, entry, error);
    throw new Error(`accueil photo natif non affiché — ${JSON.stringify(diagnostics)}`);
  }
  return page;
}

async function makeLessonPng(page) {
  const dataUrl = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 640; canvas.height = 400;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, 640, 400);
    ctx.fillStyle = '#000000'; ctx.font = '28px sans-serif';
    ctx.fillText('Leçon : les fractions', 40, 80);
    ctx.fillText('1/2 + 1/4 = 3/4', 40, 140);
    return canvas.toDataURL('image/png');
  });
  return Buffer.from(dataUrl.split(',')[1], 'base64');
}

async function createQuizViaUi(page, pngBuffer) {
  await page.locator('[data-photo-input]').setInputFiles({ name: 'lecon.png', mimeType: 'image/png', buffer: pngBuffer });
  await page.locator('[data-photo-state="ready"]').waitFor({ timeout: 30000 });
  const generate = page.locator('[data-photo-generate]');
  await generate.waitFor({ timeout: 20000 });
  assert.equal(await generate.isEnabled(), true);
  await generate.click();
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

test('M168 E2E intégré — génération IA réelle de bout en bout, récupération, reprise, erreurs, isolation', async (t) => {
  const app1 = await newAppContext('parent-A');
  const page = app1.page;
  let aliceFrame = null;

  await t.test('1. photo valide : création via le vrai jeu, publication, quiz jouable, preuves SQL', async () => {
    await loginViaUi(page, state.emailA);
    await page.locator('#family-form').waitFor({ timeout: 30000 });
    await page.locator('#family-form input[name=name]').fill('Famille M168 A');
    await page.locator('#family-form button[type=submit]').click();
    await page.locator('#profile-form').waitFor({ timeout: 30000 });
    await createProfileViaUi(page, 'Alice M168');
    const profiles = await state.sql`select family_id, profile_id from flamquiz.profiles where display_name = 'Alice M168'`;
    assert.equal(profiles.length, 1);
    state.familyA = profiles[0].family_id;
    state.aliceId = profiles[0].profile_id;

    await openChildSpace(page, state.aliceId);
    await nativePhotoHome(page, app1);
    const png = await makeLessonPng(page);
    const callsBefore = providerState.calls;
    await createQuizViaUi(page, png);
    await page.locator('[data-photo-result]').getByText('Quiz prêt').waitFor({ timeout: 90000 });
    assert.equal(providerState.calls - callsBefore, 1, 'exactement un appel fournisseur HTTP simulé');
    assert.equal(providerState.lastHadImage, true, 'le backend a bien transmis une image au fournisseur');
    await waitForSql('génération completed', async () => await state.sql`
      select status, quota_debited, quiz_id from flamquiz.ai_generations
      where profile_id = ${state.aliceId} order by created_at desc limit 1`,
      rows => rows[0]?.status === 'completed' && rows[0]?.quota_debited === true);
    const usage = await state.sql`select debited_units, reserved_units from flamquiz.profile_ai_usage where profile_id = ${state.aliceId}`;
    assert.equal(usage[0].debited_units, 1, 'quota débité une fois');
    assert.equal(usage[0].reserved_units, 0);
    const generation = await state.sql`select quiz_id from flamquiz.ai_generations where profile_id = ${state.aliceId} order by created_at desc limit 1`;
    state.quizId = generation[0].quiz_id;
    const docs = await state.sql`select payload from flamquiz.profile_documents where profile_id = ${state.aliceId} and document_id = ${state.quizId}`;
    assert.equal(docs[0].payload.questions.length, 8, 'document affichable persisté par le serveur');
    assert.ok(!JSON.stringify(docs[0].payload).includes('data:image'), 'aucune image dans le document');
    const artifactDir = process.env.E2E_ARTIFACT_DIR || '/tmp/m168-artifacts';
    mkdirSync(artifactDir, { recursive: true });
    const screenshot = join(artifactDir, 'm168-native-photo-result.png');
    await page.screenshot({ path: screenshot, fullPage: true });
    t.diagnostic(`capture du résultat photo natif: ${screenshot}`);

    // Le quiz est jouable dans le lecteur existant et la completion est certifiée serveur.
    await page.locator('[data-photo-start]').click();
    aliceFrame = page.frameLocator('iframe.game-frame');
    for (let index = 1; index <= 8; index++) {
      await answerQuestion(aliceFrame, `Question M168 ${index}`, 'choix A', { last: index === 8 });
    }
    await waitForSql('tentative certifiée', async () => await state.sql`
      select attempt_id, outcome from flamquiz.attempts where profile_id = ${state.aliceId} and quiz_id = ${state.quizId}`,
      rows => rows.length === 1);
    const attempts = await state.sql`select outcome from flamquiz.attempts where profile_id = ${state.aliceId} and quiz_id = ${state.quizId}`;
    assert.equal(attempts[0].outcome.earnedPoints, 8, '8/8 bonnes réponses certifiées serveur');
    const rewards = await state.sql`select stars from flamquiz.reward_events where profile_id = ${state.aliceId}`;
    assert.ok(rewards.length >= 1, 'récompense serveur calculée');
    assertCleanBrowser(app1);
  });

  await t.test('2. rechargement complet : quiz récupéré sans nouvel appel fournisseur, pending réconcilié', async () => {
    const callsBefore = providerState.calls;
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator('#child-picker').waitFor({ timeout: 40000 });
    await openChildSpace(page, state.aliceId);
    await nativePhotoHome(page, app1);
    await page.getByText(QUIZ_TITLE).first().waitFor({ timeout: 40000 });
    assert.equal(providerState.calls, callsBefore, 'aucun nouvel appel fournisseur après rechargement');
    const pending = await page.evaluate(profileId => localStorage.getItem('flamquiz.ai-pending.' + profileId), state.aliceId);
    assert.equal(pending, null, 'pending AI nettoyé après réconciliation (succès déjà persisté)');
    const versions = await state.sql`select count(*)::int as n from flamquiz.quiz_versions where profile_id = ${state.aliceId} and quiz_id = ${state.quizId}`;
    assert.equal(versions[0].n, 1, 'toujours une seule version immuable');
    assertCleanBrowser(app1);
  });

  await t.test('3. erreur fournisseur retryable via UI : message enfant, pending conservé, réessai sans doublon', async () => {
    providerState.behavior = '500';
    const png = await makeLessonPng(page);
    const callsBefore = providerState.calls;
    await createQuizViaUi(page, png);
    await page.getByText(/Le service de création ne répond pas/).waitFor({ timeout: 90000 });
    assert.equal(providerState.calls - callsBefore, 1, 'un appel fournisseur échoué, zéro retry automatique');
    const pending = await page.evaluate(profileId => localStorage.getItem('flamquiz.ai-pending.' + profileId), state.aliceId);
    assert.ok(pending, 'pending conservé après erreur retryable');
    const failedRow = await state.sql`select status from flamquiz.ai_generations where profile_id = ${state.aliceId} order by created_at desc limit 1`;
    assert.equal(failedRow[0].status, 'failed_retryable');
    // Réessai explicite depuis le formulaire natif, fournisseur rétabli : même intention.
    providerState.behavior = 'ok';
    const generationId = JSON.parse(pending).generationId;
    await page.locator('[data-photo-generate]').click();
    await page.locator('[data-photo-result]').getByText('Quiz prêt').waitFor({ timeout: 90000 });
    assert.equal(await page.locator('[data-photo-creation]').getAttribute('data-photo-generation-id'), generationId);
    assert.equal(providerState.calls - callsBefore, 2, 'un seul nouvel appel pour le réessai explicite');
    const usage = await state.sql`select debited_units from flamquiz.profile_ai_usage where profile_id = ${state.aliceId}`;
    assert.equal(usage[0].debited_units, 2, 'deux générations abouties débitent deux unités, aucune pour l’échec');
    const generations = await state.sql`select status, count(*)::int as n from flamquiz.ai_generations where profile_id = ${state.aliceId} group by status`;
    assert.ok(generations.some(row => row.status === 'completed'), 'au moins une génération completed');
    assertCleanBrowser(app1);
  });

  await t.test('4. source inutilisable via UI : message explicite, aucun quiz, aucun débit', async () => {
    providerState.behavior = 'unusable';
    const png = await makeLessonPng(page);
    const usageBefore = await state.sql`select debited_units from flamquiz.profile_ai_usage where profile_id = ${state.aliceId}`;
    await createQuizViaUi(page, png);
    await page.getByText(/Je n’ai pas pu lire la leçon/).waitFor({ timeout: 90000 });
    const row = await state.sql`select status, quota_debited from flamquiz.ai_generations where profile_id = ${state.aliceId} order by created_at desc limit 1`;
    assert.equal(row[0].status, 'unusable_source');
    assert.equal(row[0].quota_debited, false);
    const usageAfter = await state.sql`select debited_units from flamquiz.profile_ai_usage where profile_id = ${state.aliceId}`;
    assert.equal(usageAfter[0].debited_units, usageBefore[0].debited_units, 'aucun débit pour une source illisible');
    providerState.behavior = 'ok';
    assertCleanBrowser(app1);
  });

  await t.test('5. hors ligne puis retour réseau : refus sans intention, reprise explicite unique', async () => {
    await app1.context.setOffline(true);
    const png = await makeLessonPng(page);
    const callsBefore = providerState.calls;
    await createQuizViaUi(page, png);
    await page.getByText(/Pas de connexion internet/).waitFor({ timeout: 30000 });
    assert.equal(providerState.calls, callsBefore);
    assert.equal(await page.evaluate(profileId => localStorage.getItem('flamquiz.ai-pending.' + profileId), state.aliceId), null);
    await app1.context.setOffline(false);
    await page.waitForTimeout(500);
    assert.equal(providerState.calls, callsBefore, 'le retour réseau ne déclenche aucune génération automatique');
    await page.locator('[data-photo-generate]').click();
    await page.locator('[data-photo-result]').getByText('Quiz prêt').waitFor({ timeout: 90000 });
    assert.equal(providerState.calls - callsBefore, 1);
    assertCleanBrowser(app1);
  });

  await t.test('6. isolation : une autre famille ne récupère ni le quiz ni la génération de A', async () => {
    const emailB = `m168-e2e-b-${state.suffix}@example.test`;
    const created = await authAdmin('/admin/users', { email: emailB, password: PARENT_PASSWORD, email_confirm: true });
    assert.ok([200, 201].includes(created.status));
    const appB = await newAppContext('parent-B');
    await loginViaUi(appB.page, emailB);
    await appB.page.locator('#family-form').waitFor({ timeout: 30000 });
    await appB.page.locator('#family-form input[name=name]').fill('Famille M168 B');
    await appB.page.locator('#family-form button[type=submit]').click();
    await appB.page.locator('#profile-form').waitFor({ timeout: 30000 });
    await createProfileViaUi(appB.page, 'Bob M168');
    const profilesB = await state.sql`select family_id, profile_id from flamquiz.profiles where display_name = 'Bob M168'`;
    const bobId = profilesB[0].profile_id;
    await openChildSpace(appB.page, bobId);
    await nativePhotoHome(appB.page, appB);
    assert.equal(await appB.page.getByText(QUIZ_TITLE).count(), 0, 'le quiz de A n’apparaît pas chez B');
    // Tentative de récupération croisée via l'API réelle avec la session de B : refusée.
    const nodeB = makeNodeRuntime();
    await nodeB.signIn(emailB, PARENT_PASSWORD);
    await nodeB.enrollDevice('l3-m168-e2e-b');
    const generationA = await state.sql`select generation_id from flamquiz.ai_generations where profile_id = ${state.aliceId} order by created_at desc limit 1`;
    await assert.rejects(
      nodeB.getAiGeneration(bobId, generationA[0].generation_id),
      error => error.code === 'AI_GENERATION_NOT_FOUND' && error.status === 404
    );
    assertCleanBrowser(appB);
  });

  await t.test('7. exact-8 natif refusé si invalide, puis quiz court M171 adaptatif jouable et récupéré', async () => {
    providerState.behavior = 'ok';
    providerState.questionCount = 2;
    try {
      const png = await makeLessonPng(page);
      const callsBefore = providerState.calls;
      const usageBefore = await state.sql`select debited_units from flamquiz.profile_ai_usage where profile_id = ${state.aliceId}`;
      const completedBefore = await state.sql`select count(*)::int as n from flamquiz.ai_generations where profile_id = ${state.aliceId} and status = 'completed'`;
      await createQuizViaUi(page, png);
      await page.getByText(/contrat de 8 questions/).waitFor({ timeout: 90000 });
      assert.equal(providerState.calls - callsBefore, 1);
      const rejected = await state.sql`select status, provider_code, quota_debited, quiz_id from flamquiz.ai_generations where profile_id = ${state.aliceId} order by created_at desc limit 1`;
      assert.equal(rejected[0].status, 'failed_final');
      assert.equal(rejected[0].provider_code, 'AI_QUIZ_INVALID');
      assert.equal(rejected[0].quota_debited, false);
      assert.match(rejected[0].quiz_id, /^ai-/);
      const rejectedDocs = await state.sql`select document_id from flamquiz.profile_documents where profile_id = ${state.aliceId} and document_id = ${rejected[0].quiz_id}`;
      assert.equal(rejectedDocs.length, 0, 'aucun document affichable pour la réponse invalide');
      const rejectedVersions = await state.sql`select quiz_id from flamquiz.quiz_versions where profile_id = ${state.aliceId} and quiz_id = ${rejected[0].quiz_id}`;
      assert.equal(rejectedVersions.length, 0, 'aucune version immuable pour la réponse invalide');
      const usageAfter = await state.sql`select debited_units from flamquiz.profile_ai_usage where profile_id = ${state.aliceId}`;
      assert.equal(usageAfter[0].debited_units, usageBefore[0].debited_units, 'réponse invalide sans débit');
      const completedAfter = await state.sql`select count(*)::int as n from flamquiz.ai_generations where profile_id = ${state.aliceId} and status = 'completed'`;
      assert.equal(completedAfter[0].n, completedBefore[0].n, 'aucune publication pour la réponse native invalide');

      const nodeA = makeNodeRuntime();
      await nodeA.signIn(state.emailA, PARENT_PASSWORD);
      await nodeA.enrollDevice('m171-adaptive-recovery');
      const generationId = `gen-m171-adaptive-${state.suffix}`;
      const adaptive = await nodeA.generateQuiz({
        profileId: state.aliceId,
        prompt: 'Analyse cette leçon et adapte le nombre de questions au contenu.',
        images: ['data:image/png;base64,' + png.toString('base64')],
        level: '6e',
        generationId
      });
      assert.equal(adaptive.quiz.questions.length, 2);
      assert.equal(adaptive.generation.status, 'completed');
      state.quizId = adaptive.quiz.quizId;
      const docs = await state.sql`select payload from flamquiz.profile_documents where profile_id = ${state.aliceId} and document_id = ${state.quizId}`;
      assert.equal(docs[0].payload.questions.length, 2, 'document court M171 persisté');
      const versions = await state.sql`select questions from flamquiz.quiz_versions where profile_id = ${state.aliceId} and quiz_id = ${state.quizId}`;
      assert.equal(versions[0].questions.length, 2, 'version courte M171 persistée');
      assert.equal(providerState.calls - callsBefore, 2);

      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.locator('#child-picker').waitFor({ timeout: 40000 });
      await openChildSpace(page, state.aliceId);
      await nativePhotoHome(page, app1);
      await page.locator('[data-native-nav=quizzes]').click();
      await page.locator(`[data-quiz-id="${state.quizId}"]`).click();
      aliceFrame = page.frameLocator('iframe.game-frame');
      for (let index = 1; index <= 2; index++) {
        await answerQuestion(aliceFrame, `Question M168 ${index}`, 'choix A', { last: index === 2 });
      }
      await aliceFrame.getByText('2 / 2').waitFor({ timeout: 30000 });
      await waitForSql('tentative M171 certifiée', async () => await state.sql`select outcome from flamquiz.attempts where profile_id = ${state.aliceId} and quiz_id = ${state.quizId}`, rows => rows.length === 1);
      const attempts = await state.sql`select outcome from flamquiz.attempts where profile_id = ${state.aliceId} and quiz_id = ${state.quizId}`;
      assert.equal(attempts.length, 1);
      assert.equal(attempts[0].outcome.earnedPoints, 2);
      assert.equal(attempts[0].outcome.maxScore, 2);
      assert.equal(attempts[0].outcome.percent, 100);
      const recovered = await nodeA.getAiGeneration(state.aliceId, generationId);
      assert.equal(recovered.quiz.questions.length, 2, 'nombre conservé à la reprise runtime');
      assert.equal(providerState.calls - callsBefore, 2, 'rechargement et récupération sans nouvel appel fournisseur');
      assertCleanBrowser(app1);
    } finally {
      providerState.questionCount = 8;
    }
  });
  t.diagnostic(`appels fournisseur HTTP observés: ${providerState.calls}; quiz créé: ${state.quizId || 'aucun'}`);
});

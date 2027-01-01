import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { randomUUID } from 'node:crypto';
import { chromium } from 'playwright';
import { createDatabase } from '../../../backend/src/db.js';
import { parseRuntimeConfig, createFlamQuizRuntime } from '../../../runtime/src/index.js';
import { PROFILE_DELETION_CONFIRMATION, profileIndexedDBNames } from '../../../runtime/src/profile-deletion.js';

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
const ARTIFACT_DIR = process.env.HOME_NATIVE_ARTIFACT_DIR || '/tmp/m190-artifacts';
const PARENT_PASSWORD = 'parent-pass-123';

assert.ok(SUPABASE_URL && SERVICE_KEY && ANON_KEY && DATABASE_URL, 'environnement E2E M184 incomplet');
for (const [name, value] of [['SUPABASE_URL', SUPABASE_URL], ['DATABASE_URL', DATABASE_URL], ['API_BASE_URL', API_BASE_URL], ['APP_ORIGIN', APP_ORIGIN]]) {
  assert.ok(/127\.0\.0\.1|localhost|::1/.test(value), `${name} doit être loopback`);
}

const PUBLIC_FONT_HOSTS = new Set(['fonts.googleapis.com', 'fonts.gstatic.com']);
const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '::1']);
const state = { sql: null, browser: null, node: null, email: '', suffix: 0, familyId: null, aliceId: null, bobId: null, aliceName: '', bobName: '', contexts: [] };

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

const QUIZ = {
  id: 'quiz-m184-offline',
  quizId: 'quiz-m184-offline',
  quizVersion: 'v1',
  title: 'TEST SYNTHÉTIQUE M184 — NE PAS PUBLIER',
  subject: 'Maths',
  level: '6e',
  chapitre: 'maths-m184',
  best: null,
  questions: [
    { q: 'Combien font 2 plus 2 ?', choices: ['3', '4'], answer: 1, why: '2 plus 2 font 4.', tip: 'Compte.' }
  ]
};

async function seedFixture() {
  const serverQuestions = QUIZ.questions.map((question, index) => ({
    id: `q${index + 1}`,
    points: 1,
    choices: question.choices.map((_choice, choiceIndex) => ({ id: `q${index + 1}-c${choiceIndex + 1}` })),
    correctChoiceId: `q${index + 1}-c${question.answer + 1}`
  }));
  await state.sql`
    insert into flamquiz.quiz_versions(
      family_id, profile_id, quiz_id, quiz_version, title, subject, level, quiz_type,
      chapter_id, questions, reward
    ) values (
      ${state.familyId}, ${state.aliceId}, ${QUIZ.quizId}, ${QUIZ.quizVersion},
      ${QUIZ.title}, 'Maths', '6e', 'training', 'maths-m184',
      ${state.sql.json(serverQuestions)}::jsonb,
      ${state.sql.json({ bonus: false, thresholds: [] })}::jsonb
    )
  `;
  await state.node.putProfileDocument(state.aliceId, QUIZ.id, QUIZ, 0);
  await state.node.putProfileDocument(state.bobId, 'note-bob', { id: 'note-bob', text: 'À conserver' }, 0);
}

async function newAppContext(label) {
  const context = await state.browser.newContext({ viewport: { width: 360, height: 640 } });
  const page = await context.newPage();
  page.setDefaultTimeout(30000);
  const violations = [];
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  page.on('request', request => {
    try {
      const host = new URL(request.url()).hostname;
      if (!LOOPBACK_HOSTS.has(host) && !PUBLIC_FONT_HOSTS.has(host)) violations.push(request.url());
    } catch {}
  });
  await page.route(url => PUBLIC_FONT_HOSTS.has(new URL(url).hostname), route => route.abort());
  const entry = { label, context, page, violations, pageErrors };
  state.contexts.push(entry);
  return entry;
}

function assertCleanBrowser(entry) {
  assert.deepEqual(entry.violations, [], `[${entry.label}] aucune requête externe`);
  assert.deepEqual(entry.pageErrors, [], `[${entry.label}] aucune erreur de page`);
}

async function loginViaUi(page) {
  await page.goto(APP_ORIGIN + '/', { waitUntil: 'domcontentloaded' });
  await page.locator('#auth-form').waitFor({ timeout: 30000 });
  await page.locator('#auth-form input[name=email]').fill(state.email);
  await page.locator('#auth-form input[name=password]').fill(PARENT_PASSWORD);
  await page.locator('#auth-submit').click();
}

async function createProfileViaUi(page, displayName) {
  await page.locator('#profile-form input[name=displayName]').fill(displayName);
  await page.locator('#profile-form select[name=level]').selectOption('6e');
  await page.locator('#profile-form button[type=submit]').click();
  await page.waitForFunction(name => document.querySelector('#profiles')?.textContent.includes(name), displayName, { timeout: 30000 });
}

async function openChildSpace(page, profileId) {
  if (await page.locator('#child-picker').count()) await page.locator('#child-picker').click();
  await page.locator(`[data-profile-choice="${profileId}"]`).click();
  await page.locator('[data-screen=child-space]').waitFor({ timeout: 30000 });
  await page.waitForFunction(() => Boolean(window.__FLAMQUIZ_COMPAT__), undefined, { timeout: 30000 });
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

async function capture(page, name) {
  const { mkdirSync } = await import('node:fs');
  const { resolve } = await import('node:path');
  mkdirSync(ARTIFACT_DIR, { recursive: true });
  await page.screenshot({ path: resolve(ARTIFACT_DIR, name), fullPage: true });
}

test.before(async () => {
  state.sql = createDatabase(DATABASE_URL);
  state.browser = await chromium.launch({ headless: true });
  state.suffix = Date.now();
  state.email = `m184-${state.suffix}@example.test`;
  state.aliceName = `Alice M184 ${state.suffix}`;
  state.bobName = `Bob M184 ${state.suffix}`;
  const created = await authAdmin('/admin/users', { email: state.email, password: PARENT_PASSWORD, email_confirm: true });
  assert.ok([200, 201].includes(created.status), `création parent: ${JSON.stringify(created.payload)}`);
  state.node = makeNodeRuntime();
  await state.node.signIn(state.email, PARENT_PASSWORD);
  await state.node.enrollDevice('m184-node-fixture');
});

test.after(async () => {
  for (const entry of state.contexts) await entry.context.close().catch(() => {});
  await state.browser?.close().catch(() => {});
  await state.sql?.end().catch(() => {});
});

test('M184/M190 E2E parent deletion, offline outbox, idempotence, restart and second-device reconciliation', { timeout: 240000 }, async () => {
  const app1 = await newAppContext('parent-appareil-1');
  const page1 = app1.page;
  await loginViaUi(page1);
  await page1.locator('#family-form').waitFor({ timeout: 30000 });
  await page1.locator('#family-form input[name=name]').fill(`Famille M184 ${state.suffix}`);
  await page1.locator('#family-form button[type=submit]').click();
  await page1.locator('#profile-form').waitFor({ timeout: 30000 });
  await createProfileViaUi(page1, state.aliceName);
  await createProfileViaUi(page1, state.bobName);
  const profiles = await state.sql`
    select family_id, profile_id, display_name from flamquiz.profiles
    where display_name in (${state.aliceName}, ${state.bobName})
  `;
  assert.equal(profiles.length, 2);
  state.familyId = profiles[0].family_id;
  state.aliceId = profiles.find(profile => profile.display_name === state.aliceName).profile_id;
  state.bobId = profiles.find(profile => profile.display_name === state.bobName).profile_id;
  await seedFixture();

  const app2 = await newAppContext('parent-appareil-2');
  const page2 = app2.page;
  await loginViaUi(page2);
  await page2.locator('#profile-form').waitFor({ timeout: 40000 });
  await openChildSpace(page2, state.aliceId);
  await page2.evaluate(({ aliceId, bobId, quiz }) => {
    localStorage.setItem(`flamquiz.ai-pending.${aliceId}`, 'synthetic-pending');
    localStorage.setItem(`flamquiz.native-quizzes.${aliceId}`, JSON.stringify({ at: Date.now(), quizzes: [quiz] }));
    localStorage.setItem(`flamquiz.native-quizzes.${bobId}`, JSON.stringify({ at: Date.now(), quizzes: [] }));
  }, { aliceId: state.aliceId, bobId: state.bobId, quiz: QUIZ });
  const secondDeviceId = await page2.evaluate(() => localStorage.getItem('flamquiz.device-id.v1'));
  assert.ok(secondDeviceId);

  await app2.context.setOffline(true);
  const pending = await page2.evaluate(async quiz => {
    const result = await window.__FLAMQUIZ_COMPAT__.completeQuiz(quiz, [1]);
    return { localDurable: result.localDurable, remoteStatus: result.remoteStatus, operationId: result.operationId };
  }, QUIZ);
  assert.equal(pending.localDurable, true);
  assert.equal(pending.remoteStatus, 'pending');
  assert.ok(await pendingOutboxCount(page2) >= 1);
  assert.equal((await state.sql`select count(*)::int as n from flamquiz.attempts where profile_id = ${state.aliceId} and quiz_id = ${QUIZ.quizId}`)[0].n, 0);

  const familyBefore = await state.node.getFamilySnapshot();
  await page1.locator(`[data-delete-profile="${state.aliceId}"]`).click();
  await page1.locator('[data-screen="profile-deletion"]').waitFor();
  const deletionId = await page1.locator('[data-screen="profile-deletion"]').getAttribute('data-deletion-id');
  assert.ok(deletionId);
  assert.match(await page1.locator('[data-screen="profile-deletion"]').innerText(), new RegExp(state.aliceName));
  assert.match(await page1.locator('[data-screen="profile-deletion"]').innerText(), /irréversible/);
  await capture(page1, 'm184-parent-confirmation-mobile.png');

  await page1.locator('#profile-deletion-form input[name=displayName]').fill(state.aliceName);
  await page1.locator('#profile-deletion-form input[name=confirmation]').fill(PROFILE_DELETION_CONFIRMATION);
  await page1.locator('#profile-deletion-form input[name=reauthPassword]').fill('wrong-password');
  await page1.locator('#confirm-profile-deletion').click();
  await page1.waitForFunction(() => document.querySelector('[data-status]')?.textContent.includes('Mot de passe parental incorrect'), undefined, { timeout: 30000 });
  assert.equal((await state.sql`select count(*)::int as n from flamquiz.profiles where profile_id = ${state.aliceId}`)[0].n, 1);

  await app1.context.setOffline(true);
  await page1.locator('#profile-deletion-form input[name=reauthPassword]').fill(PARENT_PASSWORD);
  await page1.locator('#confirm-profile-deletion').click();
  await page1.waitForFunction(() => document.querySelector('[data-status]')?.textContent.includes('Connexion impossible'), undefined, { timeout: 30000 });
  assert.equal(await page1.locator('#confirm-profile-deletion').isEnabled(), true);
  assert.equal((await state.sql`select count(*)::int as n from flamquiz.profiles where profile_id = ${state.aliceId}`)[0].n, 1);
  await capture(page1, 'm184-parent-offline-error-mobile.png');

  await app1.context.setOffline(false);
  await page1.locator('#confirm-profile-deletion').click();
  await page1.waitForFunction(() => {
    const screen = document.querySelector('[data-screen="family"]');
    return screen && (screen.querySelector('[data-status]')?.textContent || '').includes('supprimé');
  }, undefined, { timeout: 60000 });
  await capture(page1, 'm184-parent-after-deletion-mobile.png');
  assert.equal(await page1.locator(`[data-delete-profile="${state.aliceId}"]`).count(), 0);
  assert.equal(await page1.locator(`[data-delete-profile="${state.bobId}"]`).count(), 1);

  const duplicate = await state.node.deleteProfile(state.aliceId, {
    deletionId,
    displayName: state.aliceName,
    confirmation: PROFILE_DELETION_CONFIRMATION,
    reauthPassword: PARENT_PASSWORD,
    baseRevision: familyBefore.snapshot.revision
  });
  assert.equal(duplicate.duplicate, true);
  assert.equal(duplicate.status, 'already_deleted');
  await assert.rejects(() => state.node.deleteProfile(state.aliceId, {
    deletionId: randomUUID(),
    displayName: state.aliceName,
    confirmation: PROFILE_DELETION_CONFIRMATION,
    reauthPassword: PARENT_PASSWORD,
    baseRevision: familyBefore.snapshot.revision
  }), error => error.code === 'PROFILE_ALREADY_DELETED' && error.status === 409);
  assert.equal((await state.sql`select count(*)::int as n from flamquiz.profile_deletions where family_id = ${state.familyId} and profile_id = ${state.aliceId}`)[0].n, 1);
  assert.equal((await state.sql`select count(*)::int as n from flamquiz.profiles where profile_id = ${state.aliceId}`)[0].n, 0);
  assert.equal((await state.sql`select count(*)::int as n from flamquiz.profiles where profile_id = ${state.bobId}`)[0].n, 1);
  assert.equal((await state.sql`select count(*)::int as n from flamquiz.profile_documents where profile_id = ${state.aliceId}`)[0].n, 0);
  assert.equal((await state.sql`select count(*)::int as n from flamquiz.profile_documents where profile_id = ${state.bobId} and document_id = 'note-bob'`)[0].n, 1);

  await app2.context.setOffline(false);
  await page2.locator('[data-screen="profile-picker"]').waitFor({ timeout: 60000 });
  await page2.waitForFunction(() => document.body.innerText.includes('supprimé'), undefined, { timeout: 30000 });
  await capture(page2, 'm184-device-reconciliation-mobile.png');
  assert.equal(await page2.locator(`[data-profile-choice="${state.aliceId}"]`).count(), 0);
  assert.equal(await page2.locator(`[data-profile-choice="${state.bobId}"]`).count(), 1);
  const localAfter = await page2.evaluate(({ aliceId, bobId }) => ({
    pending: localStorage.getItem(`flamquiz.ai-pending.${aliceId}`),
    targetQuiz: localStorage.getItem(`flamquiz.native-quizzes.${aliceId}`),
    siblingQuiz: localStorage.getItem(`flamquiz.native-quizzes.${bobId}`),
    device: localStorage.getItem('flamquiz.device-id.v1'),
    databases: null
  }), { aliceId: state.aliceId, bobId: state.bobId });
  assert.equal(localAfter.pending, null);
  assert.equal(localAfter.targetQuiz, null);
  assert.ok(localAfter.siblingQuiz);
  assert.equal(localAfter.device, secondDeviceId);
  const targetDatabases = profileIndexedDBNames({ deviceId: secondDeviceId, familyId: state.familyId, profileId: state.aliceId });
  const databaseNames = await page2.evaluate(async () => (await indexedDB.databases()).map(database => database.name));
  for (const name of targetDatabases) assert.equal(databaseNames.includes(name), false, name);
  await page2.waitForTimeout(500);
  const databaseNamesAfter = await page2.evaluate(async () => (await indexedDB.databases()).map(database => database.name));
  for (const name of targetDatabases) assert.equal(databaseNamesAfter.includes(name), false, `${name} ne doit pas être recréée`);
  const cachedFamilies = await page2.evaluate(() => Object.keys(localStorage)
    .filter(key => key.startsWith('flamquiz.family-snapshot.v1.'))
    .map(key => JSON.parse(localStorage.getItem(key))));
  assert.ok(cachedFamilies.length >= 1);
  for (const envelope of cachedFamilies) {
    assert.equal(envelope.snapshot.data.profiles.some(profile => profile.profileId === state.aliceId), false);
    assert.equal(envelope.snapshot.data.profiles.some(profile => profile.profileId === state.bobId), true);
  }

  await app2.context.setOffline(true);
  await page2.reload({ waitUntil: 'domcontentloaded' });
  await page2.locator('[data-screen="family"]').waitFor({ timeout: 30000 });
  assert.equal(await page2.locator(`[data-delete-profile="${state.aliceId}"]`).count(), 0);
  assert.equal(await page2.locator(`[data-delete-profile="${state.bobId}"]`).count(), 1);
  const restarted = await page2.evaluate(({ aliceId, bobId }) => ({
    pending: localStorage.getItem(`flamquiz.ai-pending.${aliceId}`),
    targetQuiz: localStorage.getItem(`flamquiz.native-quizzes.${aliceId}`),
    siblingQuiz: localStorage.getItem(`flamquiz.native-quizzes.${bobId}`),
    device: localStorage.getItem('flamquiz.device-id.v1')
  }), { aliceId: state.aliceId, bobId: state.bobId });
  assert.equal(restarted.pending, null);
  assert.equal(restarted.targetQuiz, null);
  assert.ok(restarted.siblingQuiz);
  assert.equal(restarted.device, secondDeviceId);
  assert.equal(await pendingOutboxCount(page2), 0);
  await capture(page2, 'm190-offline-restart-mobile.png');
  const restartedDatabases = await page2.evaluate(async () => (await indexedDB.databases()).map(database => database.name));
  for (const name of targetDatabases) assert.equal(restartedDatabases.includes(name), false, `${name} résurrection au rechargement`);

  const deletionResponse = page2.waitForResponse(response =>
    new URL(response.url()).pathname === '/family/deletions' && response.request().method() === 'GET' && response.status() === 200,
    { timeout: 30000 }
  );
  await app2.context.setOffline(false);
  await deletionResponse;
  await page2.reload({ waitUntil: 'domcontentloaded' });
  await page2.locator('[data-screen="family"]').waitFor({ timeout: 30000 });
  assert.equal(await page2.locator('[data-family-offline]').count(), 0);
  assert.equal(await page2.locator(`[data-delete-profile="${state.aliceId}"]`).count(), 0);
  assert.equal(await page2.locator(`[data-delete-profile="${state.bobId}"]`).count(), 1);
  await capture(page2, 'm190-reconnected-mobile.png');
  const finalDatabases = await page2.evaluate(async () => (await indexedDB.databases()).map(database => database.name));
  for (const name of targetDatabases) assert.equal(finalDatabases.includes(name), false, `${name} résurrection à la reconnexion`);
  for (const table of ['profiles', 'profile_aggregates', 'profile_documents', 'quiz_versions', 'ai_generations', 'profile_ai_usage', 'attempts', 'reward_events', 'operations', 'receipts', 'conflicts', 'profile_badges']) {
    const rows = await state.sql.unsafe(`select count(*)::int as n from flamquiz.${table} where family_id = $1 and profile_id = $2`, [state.familyId, state.aliceId]);
    assert.equal(rows[0].n, 0, table);
  }
  assert.equal((await state.sql`select count(*)::int as n from flamquiz.attempts where profile_id = ${state.aliceId} and quiz_id = ${QUIZ.quizId}`)[0].n, 0);
  assert.equal((await state.sql`select count(*)::int as n from flamquiz.profiles where profile_id = ${state.aliceId}`)[0].n, 0);
  assertCleanBrowser(app1);
  assertCleanBrowser(app2);
});

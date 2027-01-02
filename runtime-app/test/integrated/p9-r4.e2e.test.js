import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { createDatabase } from '../../../backend/src/db.js';

const SUPABASE_URL = (process.env.SUPABASE_URL || process.env.API_URL || '').replace(/\/$/, '');
const DATABASE_URL = process.env.DATABASE_URL || process.env.DB_URL;
const API_BASE_URL = (process.env.API_BASE_URL || 'http://127.0.0.1:43229').replace(/\/$/, '');
const APP_ORIGIN = (process.env.APP_ORIGIN || 'http://127.0.0.1:4173').replace(/\/$/, '');
const EVIDENCE_DIR = process.env.P9_R4_EVIDENCE_DIR || '/tmp';
const API_ORIGIN = new URL(API_BASE_URL).origin;
const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '::1']);

for (const [name, value] of Object.entries({ SUPABASE_URL, DATABASE_URL, API_BASE_URL, APP_ORIGIN })) {
  assert.ok(value, `${name} is required`);
}
for (const [name, value] of Object.entries({ SUPABASE_URL, DATABASE_URL, API_BASE_URL, APP_ORIGIN })) {
  assert.ok(LOOPBACK_HOSTS.has(new URL(value).hostname), `${name} must be loopback`);
}

const state = { browser: null, sql: null, contexts: [] };
const evidence = {
  kind: 'P9-R4 Chromium investigation baseline; not a target specification',
  externalRequestPolicy: 'Non-loopback HTTP requests are logged without query and aborted; loopback traffic is not mocked',
  phases: {},
  storage: {},
  databaseDeltas: {},
  direct: {},
  offline: {},
  requests: []
};

function hostOf(value) {
  return new URL(value).hostname.replace(/^\[|\]$/g, '');
}

function requestFact(request, phase) {
  const url = new URL(request.url());
  return {
    phase,
    method: request.method(),
    origin: url.origin,
    path: url.pathname.replace(/[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/gi, ':uuid'),
    resourceType: request.resourceType(),
    external: !LOOPBACK_HOSTS.has(hostOf(request.url()))
  };
}

async function wireAppPage(entry, page) {
  entry.page = page;
  page.setDefaultTimeout(30000);
  page.on('request', request => {
    if (!/^https?:$/.test(new URL(request.url()).protocol)) return;
    const record = requestFact(request, entry.phase);
    entry.records.push(record);
    entry.requestRecords.set(request, record);
  });
  page.on('response', response => {
    const record = entry.requestRecords.get(response.request());
    if (record) record.status = response.status();
  });
  page.on('requestfailed', request => {
    const record = entry.requestRecords.get(request);
    if (record) record.failed = true;
  });
  page.on('pageerror', error => entry.pageErrors.push(error.message.slice(0, 300)));
  page.on('console', message => {
    if (message.type() !== 'error') return;
    entry.consoleErrorCount += 1;
    entry.consoleErrors.push({ phase: entry.phase, text: message.text().slice(0, 300) });
  });
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (['http:', 'https:'].includes(url.protocol) && !LOOPBACK_HOSTS.has(hostOf(route.request().url()))) {
      await route.abort('blockedbyclient');
      return;
    }
    await route.continue();
  });
}

async function newAppContext(t, contextOptions = {}) {
  const context = await state.browser.newContext(contextOptions);
  const entry = {
    context,
    page: null,
    phase: 'setup',
    records: [],
    requestRecords: new WeakMap(),
    pageErrors: [],
    consoleErrorCount: 0,
    consoleErrors: []
  };
  state.contexts.push(entry);
  t.after(async () => { await context.close().catch(() => {}); });
  await wireAppPage(entry, await context.newPage());
  return entry;
}

async function reopenAppPage(entry) {
  const page = await entry.context.newPage();
  await wireAppPage(entry, page);
  return page;
}

async function databaseCounts() {
  const rows = await state.sql`
    select
      (select count(*)::int from auth.users) as auth_users,
      (select count(*)::int from flamquiz.families) as families,
      (select count(*)::int from flamquiz.profiles) as profiles,
      (select count(*)::int from flamquiz.devices) as devices,
      (select count(*)::int from flamquiz.guest_profiles) as guest_profiles,
      (select count(*)::int from flamquiz.guest_ai_allocations) as allocations
  `;
  return rows[0];
}

function delta(baseline, current) {
  return Object.fromEntries(Object.keys(baseline).map(key => [key, current[key] - baseline[key]]));
}

async function storageFact(page) {
  return await page.evaluate(async () => {
    async function sha256(value) {
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
      return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
    }
    const values = [];
    let hasAuthSession = false;
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index);
      const value = localStorage.getItem(key) || '';
      try {
        const parsed = JSON.parse(value);
        if (parsed?.access_token || parsed?.currentSession?.access_token) hasAuthSession = true;
      } catch {}
      let classification = 'hashed-key';
      if (key === 'flamquiz.device-id.v1') classification = 'flamquiz.device-id.v1';
      else if (key === 'flamquiz.guest-conversion-intent.v1') classification = 'flamquiz.guest-conversion-intent.v1';
      else if (key.startsWith('sb-')) classification = 'supabase.auth-storage';
      values.push({
        key: classification,
        keySha256: classification === 'hashed-key' ? await sha256(key) : null,
        valueLength: value.length,
        valueSha256: await sha256(value)
      });
    }
    const databases = indexedDB.databases ? await indexedDB.databases() : [];
    const registrations = navigator.serviceWorker ? await navigator.serviceWorker.getRegistrations() : [];
    return {
      localStorage: values.sort((a, b) => String(a.key).localeCompare(String(b.key))),
      hasAuthSession,
      hasDeviceId: localStorage.getItem('flamquiz.device-id.v1') !== null,
      hasConversionIntent: localStorage.getItem('flamquiz.guest-conversion-intent.v1') !== null,
      indexedDBCount: databases.length,
      indexedDBNameHashes: await Promise.all(databases.map(database => sha256(database.name || ''))),
      nonShellServiceWorkerCount: registrations.filter(registration => new URL(registration.scope).pathname !== '/').length,
      shellServiceWorkerCount: registrations.filter(registration => new URL(registration.scope).pathname === '/').length
    };
  });
}

async function browserApi(page, path, method = 'GET', body = undefined) {
  return await page.evaluate(async ({ base, path, method, body }) => {
    let token = null;
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index);
      try {
        const value = JSON.parse(localStorage.getItem(key));
        token = value?.access_token || value?.currentSession?.access_token || token;
      } catch {}
    }
    const deviceId = localStorage.getItem('flamquiz.device-id.v1');
    const headers = { authorization: `Bearer ${token}` };
    if (deviceId) headers['x-device-id'] = deviceId;
    if (body !== undefined) headers['content-type'] = 'application/json';
    const response = await fetch(base + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body)
    });
    return { status: response.status, body: await response.json().catch(() => ({})) };
  }, { base: API_BASE_URL, path, method, body });
}

async function waitForSql(description, query, predicate, timeoutMs = 30000) {
  const deadline = Date.now() + timeoutMs;
  let last;
  while (Date.now() < deadline) {
    last = await query();
    if (predicate(last)) return last;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error(`SQL timeout ${description}: ${JSON.stringify(last)}`);
}

function phaseRequests(entry, phase) {
  return entry.records.filter(record => record.phase === phase);
}

function apiRequests(entry, phase) {
  return phaseRequests(entry, phase).filter(record => record.origin === API_ORIGIN);
}

async function captureRevisionDom(page, name, frame = null) {
  const facts = await (frame || page).evaluate(() => ({
    screen: document.querySelector('[data-screen]')?.getAttribute('data-screen') || null,
    navigation: [...document.querySelectorAll('[data-native-nav]')].map(button => ({
      view: button.getAttribute('data-native-nav'),
      label: button.textContent.trim(),
      current: button.getAttribute('aria-current')
    })),
    headings: [...document.querySelectorAll('h1, h2')].map(heading => heading.textContent.trim()).slice(0, 30),
    quizIds: [...document.querySelectorAll('[data-native-quiz][data-quiz-id]')].map(button => button.getAttribute('data-quiz-id')),
    pausedQuizIds: [...document.querySelectorAll('[data-paused-quiz]')].map(section => section.getAttribute('data-paused-quiz')),
    gameFrameCount: document.querySelectorAll('iframe.game-frame').length,
    compatibilityBridge: Boolean(window.__FLAMQUIZ_COMPAT__),
    offlineShell: document.documentElement.dataset.offlineShell || null,
    navigatorOnLine: navigator.onLine,
    nativeContentExcerpt: (document.querySelector('[data-native-content]')?.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 1500),
    appExcerpt: (document.querySelector('#app')?.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 1500)
  }));
  const payload = {
    name,
    headSha: process.env.CI_HEAD_SHA || process.env.GITHUB_SHA || null,
    runId: process.env.GITHUB_RUN_ID || null,
    runAttempt: process.env.GITHUB_RUN_ATTEMPT || null,
    capturedAt: new Date().toISOString(),
    facts
  };
  mkdirSync(EVIDENCE_DIR, { recursive: true });
  writeFileSync(`${EVIDENCE_DIR}/${name}.json`, JSON.stringify(payload, null, 2) + '\n', { mode: 0o600 });
  if (frame) await frame.locator('#app').screenshot({ path: `${EVIDENCE_DIR}/${name}.png` });
  else await page.screenshot({ path: `${EVIDENCE_DIR}/${name}.png`, fullPage: true });
  evidence.dom ||= {};
  evidence.dom[name] = payload;
}

async function openGuestChildSpace(page) {
  await page.locator('#open-guest-game').waitFor({ timeout: 40000 });
  await page.locator('#open-guest-game').click();
  await page.locator('[data-screen=child-space]').waitFor({ timeout: 40000 });
  await page.locator('.native-hero').waitFor({ timeout: 40000 });
  await page.waitForFunction(() => Boolean(window.__FLAMQUIZ_COMPAT__));
}

async function showNativeQuiz(page, quizId, captureName) {
  await page.locator('[data-native-nav=quizzes]').click();
  await page.getByRole('heading', { name: 'Mes quiz / Révisions', exact: true }).waitFor({ timeout: 40000 });
  const quizButton = page.locator(`[data-native-quiz][data-quiz-id="${quizId}"]`);
  await quizButton.waitFor({ timeout: 40000 });
  assert.match(await quizButton.innerText(), /Quiz synthétique P9-R4/);
  await captureRevisionDom(page, captureName);
  return quizButton;
}

async function attemptCount(profileId) {
  const rows = await state.sql`
    select count(*)::int as count from flamquiz.attempts where profile_id = ${profileId}
  `;
  return rows[0].count;
}

test.before(async () => {
  state.sql = createDatabase(DATABASE_URL);
  state.browser = await chromium.launch({ headless: true });
});

test.after(async () => {
  for (const entry of state.contexts) await entry.context.close().catch(() => {});
  await state.browser?.close().catch(() => {});
  await state.sql?.end().catch(() => {});
  evidence.requests = state.contexts.flatMap(entry => entry.records);
  evidence.pageErrors = state.contexts.flatMap(entry => entry.pageErrors);
  evidence.consoleErrorCounts = state.contexts.map(entry => entry.consoleErrorCount);
  evidence.consoleErrors = state.contexts.flatMap(entry => entry.consoleErrors);
  mkdirSync(EVIDENCE_DIR, { recursive: true });
  writeFileSync(`${EVIDENCE_DIR}/p9-r4-browser-evidence.json`, JSON.stringify(evidence, null, 2) + '\n', { mode: 0o600 });
});

test('P9-R4 Chromium — découverte, identité, restauration et interruption réseau réelles', async t => {
  const baseline = await databaseCounts();
  const entry = await newAppContext(t);
  let page = entry.page;
  const context = entry.context;
  const displayName = `Investigation R4 ${randomUUID()}`;

  entry.phase = 'discovery';
  await page.goto(APP_ORIGIN + '/', { waitUntil: 'domcontentloaded' });
  await page.locator('#guest-start').waitFor({ timeout: 40000 });
  await page.waitForTimeout(750);
  await page.waitForFunction(() => document.documentElement.dataset.offlineShell === 'ready');
  const discoveryCounts = await databaseCounts();
  evidence.databaseDeltas.discovery = delta(baseline, discoveryCounts);
  assert.deepEqual(evidence.databaseDeltas.discovery, {
    auth_users: 0, families: 0, profiles: 0, devices: 0, guest_profiles: 0, allocations: 0
  });
  evidence.storage.discovery = await storageFact(page);
  assert.equal(evidence.storage.discovery.hasAuthSession, false);
  assert.equal(evidence.storage.discovery.hasDeviceId, false);
  assert.equal(evidence.storage.discovery.nonShellServiceWorkerCount, 0);
  assert.equal(evidence.storage.discovery.shellServiceWorkerCount, 1);
  const discoveryRequests = phaseRequests(entry, 'discovery');
  assert.ok(discoveryRequests.some(record => record.path === '/runtime-config.json'));
  assert.equal(discoveryRequests.some(record => record.external && record.origin === 'https://fonts.googleapis.com'), false);
  assert.equal(discoveryRequests.some(record => record.path.startsWith('/auth/v1/')), false);
  assert.equal(apiRequests(entry, 'discovery').some(record => /^\/(devices|guest|family|profiles|account|sessions)/.test(record.path)), false);
  evidence.phases.discovery = {
    configRequests: discoveryRequests.filter(record => record.path === '/runtime-config.json').length,
    authRequests: discoveryRequests.filter(record => record.path.startsWith('/auth/v1/')).length,
    businessApiRequests: apiRequests(entry, 'discovery').length,
    externalOrigins: [...new Set(discoveryRequests.filter(record => record.external).map(record => record.origin))]
  };

  entry.phase = 'guest-start';
  await page.locator('#guest-start').click();
  await page.locator('#guest-bootstrap-form').waitFor({ timeout: 40000 });
  await page.waitForTimeout(250);
  const startCounts = await databaseCounts();
  evidence.databaseDeltas.guestStart = delta(baseline, startCounts);
  assert.deepEqual(evidence.databaseDeltas.guestStart, {
    auth_users: 1, families: 0, profiles: 0, devices: 1, guest_profiles: 0, allocations: 0
  });
  evidence.storage.guestStart = await storageFact(page);
  assert.equal(evidence.storage.guestStart.hasAuthSession, true);
  assert.equal(evidence.storage.guestStart.hasDeviceId, true);
  assert.equal(evidence.storage.guestStart.hasConversionIntent, false);
  const startRequests = phaseRequests(entry, 'guest-start');
  assert.ok(startRequests.some(record => record.path.startsWith('/auth/v1/')));
  assert.ok(apiRequests(entry, 'guest-start').some(record => record.method === 'POST' && record.path === '/devices/enroll' && record.status === 201));
  assert.ok(apiRequests(entry, 'guest-start').some(record => record.method === 'GET' && record.path === '/family/snapshot' && record.status === 403));
  evidence.phases.guestStart = {
    authPaths: startRequests.filter(record => record.path.startsWith('/auth/v1/')).map(record => ({ method: record.method, path: record.path, status: record.status ?? null })),
    api: apiRequests(entry, 'guest-start').map(record => ({ method: record.method, path: record.path, status: record.status ?? null }))
  };

  entry.phase = 'bootstrap';
  await page.locator('#guest-bootstrap-form input[name=displayName]').fill(displayName);
  await page.locator('#guest-bootstrap-form button[type=submit]').click();
  await page.locator('[data-screen=guest-space]').waitFor({ timeout: 40000 });
  await page.locator('[data-ai-quota]').waitFor({ state: 'visible', timeout: 40000 });
  const bootstrapCounts = await databaseCounts();
  evidence.databaseDeltas.bootstrap = delta(baseline, bootstrapCounts);
  assert.deepEqual(evidence.databaseDeltas.bootstrap, {
    auth_users: 1, families: 1, profiles: 1, devices: 1, guest_profiles: 1, allocations: 1
  });
  assert.ok(apiRequests(entry, 'bootstrap').some(record => record.method === 'POST' && record.path === '/guest/bootstrap' && record.status === 201));
  const guestRows = await state.sql`
    select p.profile_id, p.family_id, f.owner_account_id
    from flamquiz.profiles p
    join flamquiz.families f on f.family_id = p.family_id
    where p.display_name = ${displayName}
  `;
  assert.equal(guestRows.length, 1);
  const guest = guestRows[0];
  evidence.phases.bootstrap = {
    api: apiRequests(entry, 'bootstrap').map(record => ({ method: record.method, path: record.path, status: record.status ?? null }))
  };

  entry.phase = 'restore';
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.locator('[data-screen=guest-space]').waitFor({ timeout: 40000 });
  await page.locator('[data-ai-quota]').waitFor({ state: 'visible', timeout: 40000 });
  const restoredCounts = await databaseCounts();
  evidence.databaseDeltas.restore = delta(baseline, restoredCounts);
  assert.deepEqual(evidence.databaseDeltas.restore, evidence.databaseDeltas.bootstrap);
  evidence.storage.restore = await storageFact(page);
  assert.equal(evidence.storage.restore.hasAuthSession, true);
  assert.equal(evidence.storage.restore.hasDeviceId, true);
  const restoreRequests = phaseRequests(entry, 'restore');
  assert.ok(apiRequests(entry, 'restore').some(record => record.method === 'GET' && record.path === '/family/snapshot' && record.status === 200));
  assert.equal(restoreRequests.some(record => record.path === '/auth/v1/signup'), false);
  assert.equal(apiRequests(entry, 'restore').some(record => record.method === 'POST' && record.path === '/devices/enroll'), false);
  const restoredDirect = await browserApi(page, '/family/snapshot');
  assert.equal(restoredDirect.status, 200);
  evidence.direct.restoredSnapshot = { status: restoredDirect.status, access: restoredDirect.body.access };
  evidence.phases.restore = {
    auth: restoreRequests.filter(record => record.path.startsWith('/auth/v1/')).map(record => ({ method: record.method, path: record.path, status: record.status ?? null })),
    api: apiRequests(entry, 'restore').map(record => ({ method: record.method, path: record.path, status: record.status ?? null }))
  };

  entry.phase = 'online-game-setup';
  const quizId = `p9r4-${randomUUID()}`;
  const published = await browserApi(page, `/profiles/${guest.profile_id}/quizzes`, 'POST', {
    quizId,
    chapterId: 'investigation-p9-r4',
    lessonId: 'investigation-p9-r4',
    title: 'Quiz synthétique P9-R4',
    subject: 'Maths',
    quizType: 'training',
    questions: [
      { id: 'q1', choices: [{ id: 'q1-c1' }, { id: 'q1-c2' }], correctChoiceId: 'q1-c1' },
      { id: 'q2', choices: [{ id: 'q2-c1' }, { id: 'q2-c2' }], correctChoiceId: 'q2-c2' }
    ]
  });
  assert.equal(published.status, 201);
  const quizVersion = published.body.quiz.quizVersion;
  const document = await browserApi(page, `/profiles/${guest.profile_id}/documents/${quizId}`, 'PUT', {
    baseRevision: 0,
    data: {
      id: quizId,
      quizId,
      quizVersion,
      title: 'Quiz synthétique P9-R4',
      subject: 'Maths',
      subjectId: 'Maths',
      level: '6e',
      levelId: '6e',
      chapterId: 'investigation-p9-r4',
      chapitre: 'Investigation P9-R4',
      lessonId: 'investigation-p9-r4',
      quizType: 'training',
      train: true,
      questions: [
        {
          q: 'Combien font 2 + 2 ?',
          choices: ['4', '5'],
          answer: 0,
          why: '2 + 2 = 4.',
          tip: 'Fixture synthétique P9-R4.',
          choiceIds: ['q1-c1', 'q1-c2']
        },
        {
          q: 'Combien font 3 + 3 ?',
          choices: ['5', '6'],
          answer: 1,
          why: '3 + 3 = 6.',
          tip: 'Fixture synthétique P9-R4.',
          choiceIds: ['q2-c1', 'q2-c2']
        }
      ],
      best: null
    }
  });
  assert.equal(document.status, 200);
  await openGuestChildSpace(page);
  const quizButton = await showNativeQuiz(page, quizId, 'p9-r4-native-revisions-online');

  await quizButton.click();
  const gameFrame = page.frameLocator('iframe.game-frame');
  await gameFrame.locator('canvas[role="img"]').first().waitFor({ timeout: 40000 });
  await captureRevisionDom(page, 'p9-r4-native-quiz-launched');
  const legacyFrame = page.frames().find(candidate => candidate.url().includes('/legacy/index.html'));
  assert.ok(legacyFrame, 'le parcours legacy doit être initialisé après le lancement du quiz');
  await legacyFrame.evaluate(() => reviews());
  await legacyFrame.getByText('Mes révisions', { exact: true }).waitFor({ timeout: 40000 });
  assert.match(await legacyFrame.locator('#app').innerText(), /Quiz synthétique P9-R4/);
  await captureRevisionDom(page, 'p9-r4-legacy-revisions-online', legacyFrame);

  await page.locator('#native-game-home').click();
  await page.locator(`[data-paused-quiz="${quizId}"]`).waitFor({ timeout: 40000 });
  await page.locator('#abandon-quiz').click();
  await page.locator(`[data-paused-quiz="${quizId}"]`).waitFor({ state: 'detached', timeout: 40000 });
  await page.locator('[data-native-nav=home]').click();
  await page.locator('.native-hero').waitFor({ timeout: 40000 });
  await page.locator('[data-native-nav=quizzes]').click();
  await quizButton.waitFor({ timeout: 40000 });
  await captureRevisionDom(page, 'p9-r4-native-internal-navigation');
  await page.evaluate(async () => {
    await window.__FLAMQUIZ_COMPAT__.syncPendingCompletions();
    return true;
  });

  entry.phase = 'offline';
  await context.setOffline(true);
  const offlineResult = await page.evaluate(async ({ quizId, quizVersion }) => {
    const result = await window.__FLAMQUIZ_COMPAT__.completeQuiz({
      quizId,
      quizVersion,
      subject: 'Maths',
      questions: [
        { choices: ['A', 'B'], answer: 0, choiceIds: ['q1-c1', 'q1-c2'] },
        { choices: ['A', 'B'], answer: 1, choiceIds: ['q2-c1', 'q2-c2'] }
      ]
    }, [0, 1]);
    return {
      remoteStatus: result.remoteStatus,
      syncError: result.syncError,
      localDurable: result.localDurable === true
    };
  }, { quizId, quizVersion });
  assert.deepEqual(offlineResult, { remoteStatus: 'pending', syncError: 'NETWORK_UNAVAILABLE', localDurable: true });
  const attemptsOffline = await attemptCount(guest.profile_id);
  assert.equal(attemptsOffline, 0);
  evidence.storage.offline = await storageFact(page);
  assert.ok(evidence.storage.offline.indexedDBCount > 0);
  evidence.offline.during = { ...offlineResult, serverAttempts: attemptsOffline };

  entry.phase = 'offline-reload';
  const offlineReloadResponse = await page.reload({ waitUntil: 'domcontentloaded', timeout: 40000 });
  assert.equal(offlineReloadResponse.status(), 200);
  assert.equal(offlineReloadResponse.fromServiceWorker(), true);
  assert.equal(await page.evaluate(() => navigator.onLine), false);
  await openGuestChildSpace(page);
  await showNativeQuiz(page, quizId, 'p9-r4-native-revisions-offline-reload');
  assert.equal(await attemptCount(guest.profile_id), 0);
  evidence.offline.reload = {
    status: offlineReloadResponse.status(),
    fromServiceWorker: offlineReloadResponse.fromServiceWorker(),
    navigatorOnLine: false,
    serverAttempts: 0
  };

  entry.phase = 'offline-reopen';
  await page.close();
  page = await reopenAppPage(entry);
  const offlineReopenResponse = await page.goto(APP_ORIGIN + '/', { waitUntil: 'domcontentloaded', timeout: 40000 });
  assert.equal(offlineReopenResponse.status(), 200);
  assert.equal(offlineReopenResponse.fromServiceWorker(), true);
  assert.equal(await page.evaluate(() => navigator.onLine), false);
  await openGuestChildSpace(page);
  await showNativeQuiz(page, quizId, 'p9-r4-native-revisions-offline-reopen');
  assert.equal(await attemptCount(guest.profile_id), 0);
  evidence.storage.offlineReopen = await storageFact(page);
  assert.ok(evidence.storage.offlineReopen.indexedDBCount > 0);
  evidence.offline.reopen = {
    scope: 'page closed then reopened in the same Chromium context',
    status: offlineReopenResponse.status(),
    fromServiceWorker: offlineReopenResponse.fromServiceWorker(),
    navigatorOnLine: false,
    serverAttempts: 0
  };

  entry.phase = 'reconnect';
  await context.setOffline(false);
  await page.evaluate(async () => {
    await window.__FLAMQUIZ_COMPAT__.syncPendingCompletions();
    return true;
  });
  await waitForSql('reconnected attempt', () => attemptCount(guest.profile_id), count => count === 1);
  await page.evaluate(async () => {
    await window.__FLAMQUIZ_COMPAT__.syncPendingCompletions();
    return true;
  });
  const attemptsReconnected = await attemptCount(guest.profile_id);
  assert.equal(attemptsReconnected, 1);
  const reconnectedDirect = await browserApi(page, '/family/snapshot');
  assert.equal(reconnectedDirect.status, 200);
  evidence.offline.afterReconnect = {
    serverAttempts: attemptsReconnected,
    directSnapshotStatus: reconnectedDirect.status,
    completionPostStatuses: apiRequests(entry, 'reconnect')
      .filter(record => record.method === 'POST' && record.path.endsWith('/completions'))
      .map(record => record.status ?? null)
  };
  evidence.phases.offline = {
    failedLoopbackRequests: ['offline', 'offline-reload', 'offline-reopen']
      .flatMap(phase => phaseRequests(entry, phase))
      .filter(record => record.failed)
      .map(record => ({ method: record.method, origin: record.origin, path: record.path }))
  };
  evidence.phases.reconnect = {
    api: apiRequests(entry, 'reconnect').map(record => ({ method: record.method, path: record.path, status: record.status ?? null }))
  };

  const storageState = await context.storageState();
  await context.close();
  const reopenedEntry = await newAppContext(t, { storageState });
  reopenedEntry.phase = 'new-context-online';
  const reopenedPage = reopenedEntry.page;
  const newContextResponse = await reopenedPage.goto(APP_ORIGIN + '/', { waitUntil: 'domcontentloaded', timeout: 40000 });
  assert.equal(newContextResponse.status(), 200);
  await openGuestChildSpace(reopenedPage);
  await showNativeQuiz(reopenedPage, quizId, 'p9-r4-native-revisions-new-context-online');
  assert.equal(await attemptCount(guest.profile_id), 1);
  evidence.offline.newContextOnline = {
    scope: 'fresh Chromium context restored from storageState after reconnection',
    status: newContextResponse.status(),
    serverAttempts: 1
  };
  for (const appEntry of state.contexts) assert.deepEqual(appEntry.pageErrors, []);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import http from 'node:http';
import { chromium } from 'playwright';
import { createDatabase } from '../../../backend/src/db.js';
import { createGuestErasureService } from '../../../backend/src/guest-erasure.js';
import { TABLE_SCOPES, fingerprintRows } from '../../../tests/p9-r3/schema.mjs';

const SUPABASE_URL = (process.env.SUPABASE_URL || process.env.API_URL || '').replace(/\/$/, '');
const DATABASE_URL = process.env.DATABASE_URL || process.env.DB_URL;
const API_BASE_URL = (process.env.API_BASE_URL || 'http://127.0.0.1:43229').replace(/\/$/, '');
const APP_ORIGIN = (process.env.APP_ORIGIN || 'http://127.0.0.1:4173').replace(/\/$/, '');
const PROVIDER_PORT = Number(process.env.AI_PROVIDER_SIM_PORT || 43330);
const EVIDENCE_FILE = process.env.P9_R5_BROWSER_EVIDENCE_FILE || '';
for (const [name, value] of Object.entries({ SUPABASE_URL, DATABASE_URL, API_BASE_URL, APP_ORIGIN })) assert.ok(value, `${name} is required`);
for (const [name, value] of Object.entries({ SUPABASE_URL, DATABASE_URL, API_BASE_URL, APP_ORIGIN })) assert.ok(['127.0.0.1', 'localhost', '::1'].includes(new URL(value).hostname), `${name} must be loopback`);

const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '::1']);
const PUBLIC_FONT_HOSTS = new Set(['fonts.googleapis.com', 'fonts.gstatic.com']);
const state = { browser: null, sql: null, erasure: null, providerServer: null, adapterServer: null, adapterUrl: '', adapterToken: randomUUID(), adapterCalls: 0, providerCalls: 0, contexts: [], userIds: [], moduleSource: '', evidence: { schema: 'p9-r5-browser-evidence-v1', scenarios: {}, cleanup: [] } };
const identifier = value => { assert.match(value, /^[A-Za-z_][A-Za-z0-9_]*$/); return `"${value}"`; };
const qualified = (schema, table) => `${identifier(schema)}.${identifier(table)}`;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
function errorView(error) { return { name: String(error?.name || 'Error'), code: error?.code ? String(error.code).slice(0, 80) : null }; }
function providerPayload() {
  const quiz = {
    title: 'Quiz synthétique P9-R5',
    subject: 'Maths',
    questions: Array.from({ length: 8 }, (_, index) => ({
      q: `Question ${index + 1} ?`,
      choices: ['A', 'B', 'C'],
      answer: 0,
      why: 'Synthétique.',
      tip: 'Synthétique.'
    }))
  };
  return {
    choices: [{ message: { content: JSON.stringify(quiz) } }],
    usage: { prompt_tokens: 1, completion_tokens: 1 }
  };
}
async function listen(server, port = 0) { await new Promise(resolve => server.listen(port, '127.0.0.1', resolve)); return `http://127.0.0.1:${server.address().port}`; }
async function closeServer(server) { if (server?.listening) await new Promise(resolve => server.close(resolve)); }

async function newAppContext(t, label) {
  const context = await state.browser.newContext();
  const page = await context.newPage();
  page.setDefaultTimeout(30000);
  const entry = { label, context, page, errors: [], violations: [] };
  page.on('pageerror', error => entry.errors.push(error.message.slice(0, 300)));
  page.on('request', request => {
    try { const host = new URL(request.url()).hostname; if (!LOOPBACK_HOSTS.has(host) && !PUBLIC_FONT_HOSTS.has(host)) entry.violations.push(request.url().slice(0, 300)); } catch {}
  });
  await page.route(url => PUBLIC_FONT_HOSTS.has(new URL(url).hostname), route => route.abort());
  state.contexts.push(entry);
  t.after(async () => { await context.close().catch(() => {}); });
  return entry;
}
async function startGuest(page, displayName) {
  await page.goto(APP_ORIGIN + '/', { waitUntil: 'domcontentloaded' });
  await page.locator('#guest-start').waitFor();
  await page.locator('#guest-start').click();
  await page.locator('#guest-bootstrap-form').waitFor({ timeout: 40000 });
  await page.locator('#guest-bootstrap-form input[name=displayName]').fill(displayName);
  await page.locator('#guest-bootstrap-form button[type=submit]').click();
  await page.locator('[data-screen=guest-space]').waitFor({ timeout: 40000 });
}
async function guestRow(displayName) {
  const rows = await state.sql`select p.profile_id, p.family_id, f.owner_account_id, d.device_id from flamquiz.profiles p join flamquiz.families f on f.family_id = p.family_id join flamquiz.devices d on d.account_id = f.owner_account_id where p.display_name = ${displayName}`;
  assert.equal(rows.length, 1);
  return { profileId: rows[0].profile_id, familyId: rows[0].family_id, userId: rows[0].owner_account_id, deviceId: rows[0].device_id };
}
async function authToken(page) {
  return page.evaluate(() => {
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index);
      try { const value = JSON.parse(localStorage.getItem(key)); const token = value?.currentSession?.access_token || value?.access_token; if (token) return token; } catch {}
    }
    return null;
  });
}
async function inspectionPage(context) {
  const page = await context.newPage();
  await page.goto(APP_ORIGIN + '/runtime-config.json', { waitUntil: 'domcontentloaded' });
  await page.addScriptTag({ type: 'module', content: `${state.moduleSource}\nwindow.__p9r5 = { cleanupGuestBrowser, indexedDBNamesForGuest };` });
  await page.waitForFunction(() => Boolean(window.__p9r5?.cleanupGuestBrowser));
  return page;
}
async function tableExists(schema, table) {
  const rows = await state.sql`select exists(select 1 from information_schema.tables where table_schema = ${schema} and table_name = ${table} and table_type = 'BASE TABLE') as present`;
  return rows[0].present === true;
}
async function scopedRows(entry, guest) {
  const table = qualified(entry.schema, entry.table);
  if (entry.scope === 'account') return state.sql.unsafe(`select * from ${table} where ${identifier(entry.columns[0])} = $1`, [guest.userId]);
  if (entry.scope === 'family') return state.sql.unsafe(`select * from ${table} where ${identifier(entry.columns[0])} = $1`, [guest.familyId]);
  return state.sql.unsafe(`select * from ${table} where ${identifier(entry.columns[0])} = $1 and ${identifier(entry.columns[1])} = $2`, [guest.familyId, guest.profileId]);
}
async function serverSnapshot(guest) {
  const snapshot = {};
  for (const entry of TABLE_SCOPES) {
    const key = `${entry.schema}.${entry.table}`;
    if (!await tableExists(entry.schema, entry.table)) { snapshot[key] = { present: false, count: 0, sha256: null }; continue; }
    const rows = await scopedRows(entry, guest);
    snapshot[key] = { present: true, count: rows.length, sha256: fingerprintRows(rows) };
  }
  return snapshot;
}
function remainingRows(snapshot) { return Object.fromEntries(Object.entries(snapshot).filter(([, value]) => value.present && value.count > 0)); }

async function storageFact(page, targetIds) {
  return page.evaluate(async ids => {
    const textHash = async value => {
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
      return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
    };
    const matches = value => ids.some(id => String(value ?? '').includes(id));
    const web = async storage => {
      const records = [];
      let targetAuthSessions = 0;
      for (let index = 0; index < storage.length; index += 1) {
        const key = storage.key(index);
        const value = storage.getItem(key) || '';
        let parsed = null;
        try { parsed = JSON.parse(value); } catch {}
        const token = parsed?.currentSession?.access_token || parsed?.access_token;
        if (token) {
          try { const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))); if (ids.includes(payload.sub)) targetAuthSessions += 1; } catch {}
        }
        records.push({ key: key.startsWith('sb-') ? 'supabase.auth-storage' : key.startsWith('flamquiz.') ? 'flamquiz.scoped-key' : 'other.key', keySha256: await textHash(key), valueSha256: await textHash(value), targetMatch: matches(key) || matches(value) });
      }
      return { records: records.sort((a, b) => a.keySha256.localeCompare(b.keySha256)), targetAuthSessions };
    };
    const local = await web(localStorage);
    const session = await web(sessionStorage);
    const infos = indexedDB.databases ? await indexedDB.databases() : [];
    const databases = [];
    for (const info of infos.sort((a, b) => String(a.name).localeCompare(String(b.name)))) {
      const db = await new Promise((resolve, reject) => { const request = indexedDB.open(info.name); request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
      const stores = [];
      for (const name of Array.from(db.objectStoreNames).sort()) {
        const records = await new Promise((resolve, reject) => { const request = db.transaction(name, 'readonly').objectStore(name).getAll(); request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
        stores.push({ name, count: records.length, sha256: await textHash(JSON.stringify(records)), targetMatch: matches(JSON.stringify(records)) });
      }
      databases.push({ nameSha256: await textHash(db.name), version: db.version, targetNameMatch: matches(db.name), stores });
      db.close();
    }
    const cacheNames = (await caches.keys()).sort();
    const cacheFacts = [];
    for (const name of cacheNames) {
      const cache = await caches.open(name);
      const requests = await cache.keys();
      cacheFacts.push({ nameSha256: await textHash(name), targetNameMatch: matches(name), count: requests.length, sha256: await textHash(JSON.stringify(requests.map(request => request.url))) });
    }
    const registrations = navigator.serviceWorker ? await navigator.serviceWorker.getRegistrations() : [];
    const localMatches = local.records.filter(record => record.targetMatch).length + local.targetAuthSessions;
    const sessionMatches = session.records.filter(record => record.targetMatch).length + session.targetAuthSessions;
    const dbMatches = databases.filter(database => database.targetNameMatch || database.stores.some(store => store.targetMatch)).length;
    const cacheMatches = cacheFacts.filter(cache => cache.targetNameMatch).length;
    return { localStorage: local, sessionStorage: session, indexedDB: databases, caches: cacheFacts, serviceWorkers: { count: registrations.length, targetMatches: registrations.filter(row => matches(row.scope)).length }, targetResidueCount: localMatches + sessionMatches + dbMatches + cacheMatches + registrations.filter(row => matches(row.scope)).length };
  }, targetIds);
}

async function seedStorage(page, scope, witness, operation) {
  return page.evaluate(async ({ scope, witness, operation }) => {
    const put = (key, value) => localStorage.setItem(key, value);
    put('flamquiz.device-id.v1', scope.deviceId);
    put('flamquiz.guest-conversion-intent.v1', scope.conversionIntentId);
    for (const prefix of ['ai-pending', 'quiz-session.v1', 'certified-progression', 'pin.v1']) put(`flamquiz.${prefix}.${scope.profileId}`, JSON.stringify({ profileId: scope.profileId, synthetic: true }));
    put(`flamquiz.quiz-session.v1.${witness.profileId}`, JSON.stringify({ profileId: witness.profileId, witness: true }));
    put(`flamquiz.ai-pending.${witness.profileId}`, JSON.stringify({ profileId: witness.profileId, witness: true }));
    sessionStorage.setItem(`flamquiz.quiz-session.v1.${scope.profileId}`, JSON.stringify({ profileId: scope.profileId, synthetic: true }));
    sessionStorage.setItem(`flamquiz.quiz-session.v1.${witness.profileId}`, JSON.stringify({ profileId: witness.profileId, witness: true }));
    const makeStores = db => {
      if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta', { keyPath: 'key' });
      if (!db.objectStoreNames.contains('outbox')) { const store = db.createObjectStore('outbox', { keyPath: 'sequence' }); store.createIndex('operationId', 'operationId', { unique: true }); store.createIndex('attemptId', 'attemptId', { unique: true }); }
      for (const [name, keyPath] of [['receipts', 'operationId'], ['cacheSnapshot', 'key'], ['conflicts', 'key'], ['quarantine', 'key'], ['state', 'key']]) if (!db.objectStoreNames.contains(name)) db.createObjectStore(name, { keyPath });
    };
    const open = name => new Promise((resolve, reject) => {
      const request = indexedDB.open(name);
      request.onupgradeneeded = () => makeStores(request.result);
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const db = request.result;
        const missing = ['meta', 'outbox', 'receipts', 'cacheSnapshot', 'conflicts', 'quarantine', 'state'].some(store => !db.objectStoreNames.contains(store));
        if (!missing) { resolve(db); return; }
        const version = db.version + 1;
        db.close();
        const upgrade = indexedDB.open(name, version);
        upgrade.onupgradeneeded = () => makeStores(upgrade.result);
        upgrade.onerror = () => reject(upgrade.error);
        upgrade.onsuccess = () => resolve(upgrade.result);
      };
    });
    const names = window.__p9r5.indexedDBNamesForGuest(scope);
    for (const name of [...names, ...window.__p9r5.indexedDBNamesForGuest(witness)]) {
      const db = await open(name);
      const isWitness = name.includes(witness.profileId) || name.includes(encodeURIComponent(witness.profileId));
      const currentScope = isWitness ? witness : scope;
      const tx = db.transaction(['meta', 'outbox', 'receipts', 'cacheSnapshot', 'conflicts', 'quarantine', 'state'], 'readwrite');
      tx.objectStore('meta').put({ key: 'state', schema: 1, scope: currentScope, nextSequence: 2 });
      tx.objectStore('outbox').put(isWitness ? { ...operation, sequence: 1, operationId: 'witness-operation', attemptId: 'witness-attempt', profileId: witness.profileId } : operation);
      tx.objectStore('state').put({ key: 'projection', profileId: currentScope.profileId, synthetic: true });
      await new Promise((resolve, reject) => { tx.oncomplete = resolve; tx.onerror = () => reject(tx.error); tx.onabort = () => reject(tx.error); });
      db.close();
    }
    await caches.open(scope.cacheNames[0]).then(cache => cache.put('/p9-r5-target', new Response('target synthetic')));
    await caches.open('flamquiz-p9r5-witness').then(cache => cache.put('/p9-r5-witness', new Response('witness synthetic')));
    return names;
  }, { scope, witness, operation });
}

async function runCleanup(page, scope, confirmation) {
  return page.evaluate(async ({ scope, supabaseUrl, adapterUrl, adapterToken, confirmation }) => {
    const confirmServerErasure = confirmation === 'adapter' ? async () => {
      const response = await fetch(adapterUrl + '/internal/guest-erasure', { method: 'POST', headers: { 'content-type': 'application/json', 'x-p9-r5-test': adapterToken }, body: JSON.stringify({ accountId: scope.accountId }) });
      return response.json();
    } : async () => confirmation;
    return window.__p9r5.cleanupGuestBrowser({ scope, supabaseUrl, confirmServerErasure, blockedTimeoutMs: 150 });
  }, { scope, supabaseUrl: SUPABASE_URL, adapterUrl: state.adapterUrl, adapterToken: state.adapterToken, confirmation });
}
async function replayOldOperation(page, guest, operation) {
  return page.evaluate(async ({ base, guest, operation, token }) => {
    const response = await fetch(base + `/profiles/${guest.profileId}/completions`, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'x-device-id': guest.deviceId, 'content-type': 'application/json' }, body: JSON.stringify({ operationId: operation.operationId, attemptId: operation.attemptId, quizId: 'old-quiz', quizVersion: 'old-version', baseRevision: 0, answers: [] }) });
    return { status: response.status, body: await response.json().catch(() => ({})) };
  }, { base: API_BASE_URL, guest, operation, token: guest.token });
}
function publicScope(guest) { return { label: guest.label, scopeSha256: fingerprintRows([{ userId: guest.userId, familyId: guest.familyId, profileId: guest.profileId, deviceId: guest.deviceId }]) }; }
function redact(value) {
  if (typeof value === 'string') return value.replace(/[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/gi, '<uuid>').replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, '<jwt>').replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '<email>');
  if (Array.isArray(value)) return value.map(redact);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, redact(item)]));
  return value;
}
async function saveEvidence() { if (!EVIDENCE_FILE) return; await mkdir(dirname(EVIDENCE_FILE), { recursive: true }); await writeFile(EVIDENCE_FILE, JSON.stringify(redact(state.evidence), null, 2) + '\n'); }

test.before(async () => {
  state.sql = createDatabase(DATABASE_URL);
  state.erasure = createGuestErasureService({ sql: state.sql });
  state.moduleSource = await readFile(new URL('../../../runtime/src/guest-erasure.js', import.meta.url), 'utf8');
  state.providerServer = http.createServer(async (req, res) => { for await (const chunk of req) void chunk; state.providerCalls += 1; res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(providerPayload())); });
  await listen(state.providerServer, PROVIDER_PORT);
  state.adapterServer = http.createServer(async (req, res) => {
    res.setHeader('access-control-allow-origin', APP_ORIGIN);
    res.setHeader('access-control-allow-methods', 'POST, OPTIONS');
    res.setHeader('access-control-allow-headers', 'content-type, x-p9-r5-test');
    if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }
    if (req.method !== 'POST' || req.url !== '/internal/guest-erasure' || req.headers['x-p9-r5-test'] !== state.adapterToken) { res.writeHead(404); res.end(); return; }
    let raw = '';
    for await (const chunk of req) { raw += chunk; if (raw.length > 4096) { res.writeHead(413); res.end(); return; } }
    try {
      const body = JSON.parse(raw);
      const result = await state.erasure.purgeGuestAccount(body.accountId);
      state.adapterCalls += 1;
      res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(result));
    } catch { res.writeHead(400, { 'content-type': 'application/json' }); res.end(JSON.stringify({ ok: false, status: 'invalid_target', code: 'GUEST_IDENTITY_INVALID' })); }
  });
  state.adapterUrl = await listen(state.adapterServer);
  state.browser = await chromium.launch({ headless: true });
});
test.after(async () => {
  for (const entry of state.contexts) await entry.context.close().catch(() => {});
  await state.browser?.close().catch(() => {});
  await closeServer(state.adapterServer);
  await closeServer(state.providerServer);
  for (const userId of [...new Set(state.userIds)]) {
    try { await state.erasure.purgeGuestAccount(userId); } catch (error) { state.evidence.cleanup.push({ error: errorView(error) }); }
  }
  await saveEvidence().catch(error => state.evidence.cleanup.push({ evidence: errorView(error) }));
  await state.sql?.end().catch(() => {});
});

test('P9-R5 L2/L3 Chromium — confirmation hors ligne, purge puis nettoyage scopé et rejeu ancien', async t => {
  const targetEntry = await newAppContext(t, 'target');
  const controlEntry = await newAppContext(t, 'control');
  const targetName = `Invité P9-R5 cible ${randomUUID()}`;
  const controlName = `Invité P9-R5 témoin ${randomUUID()}`;
  await startGuest(targetEntry.page, targetName);
  await startGuest(controlEntry.page, controlName);
  const target = { ...await guestRow(targetName), label: 'target', token: await authToken(targetEntry.page), conversionIntentId: randomUUID(), indexedDBNames: [], cacheNames: [], serviceWorkerScopes: [] };
  const control = { ...await guestRow(controlName), label: 'control', token: await authToken(controlEntry.page), conversionIntentId: null, indexedDBNames: [], cacheNames: [], serviceWorkerScopes: [] };
  target.cacheNames = [`flamquiz-p9r5-target-${target.profileId}`];
  target.indexedDBNames = [`flamquiz-p9r5-historical-${target.profileId}`];
  control.indexedDBNames = [`flamquiz-p9r5-historical-${control.profileId}`];
  state.userIds.push(target.userId, control.userId);
  const targetInspection = await inspectionPage(targetEntry.context);
  const controlInspection = await inspectionPage(controlEntry.context);
  const operation = { sequence: 1, operationId: `op-p9-r5-browser-${randomUUID()}`, attemptId: `attempt-p9-r5-browser-${randomUUID()}`, profileId: target.profileId, business: { quizId: 'old-quiz', quizVersion: 'old-version', answers: [] }, status: 'pending' };
  await seedStorage(targetInspection, { ...target, accountId: target.userId }, { ...control, accountId: control.userId }, operation);
  await targetInspection.evaluate(({ control, token }) => localStorage.setItem('sb-witness-auth-token', JSON.stringify({ currentSession: { access_token: token, user: { id: control.userId } } })), { control, token: control.token });
  await targetEntry.page.close();
  await controlEntry.page.close();
  const targetIds = [target.userId, target.familyId, target.profileId, target.deviceId, target.conversionIntentId, operation.operationId, operation.attemptId];
  const controlIds = [control.userId, control.familyId, control.profileId, control.deviceId];
  const beforeTarget = await storageFact(targetInspection, targetIds);
  const beforeControl = await storageFact(controlInspection, controlIds);
  const beforeTargetServer = await serverSnapshot(target);
  const beforeControlServer = await serverSnapshot(control);
  assert.ok(beforeTarget.targetResidueCount > 0);
  assert.ok(beforeTarget.indexedDB.length >= 2);
  assert.ok(beforeTarget.caches.length >= 2);

  await targetEntry.context.setOffline(true);
  const offlineResult = await runCleanup(targetInspection, { ...target, accountId: target.userId }, 'adapter');
  assert.equal(offlineResult.status, 'server_not_confirmed');
  assert.deepEqual(await storageFact(targetInspection, targetIds), beforeTarget);
  await targetEntry.context.setOffline(false);
  const cleaned = await runCleanup(targetInspection, { ...target, accountId: target.userId }, 'adapter');
  assert.equal(cleaned.status, 'cleaned', JSON.stringify(cleaned));
  const afterTarget = await storageFact(targetInspection, targetIds);
  assert.equal(afterTarget.targetResidueCount, 0, JSON.stringify(afterTarget));
  assert.equal(afterTarget.localStorage.targetAuthSessions, 0);
  assert.equal(afterTarget.indexedDB.some(db => db.targetNameMatch), false);
  assert.equal(afterTarget.caches.some(cache => cache.targetNameMatch), false);
  assert.deepEqual(await storageFact(controlInspection, controlIds), beforeControl);
  assert.deepEqual(await serverSnapshot(control), beforeControlServer);
  assert.deepEqual(remainingRows(await serverSnapshot(target)), {});
  const replay = await replayOldOperation(targetInspection, target, operation);
  assert.equal(replay.status, 401);
  assert.deepEqual(remainingRows(await serverSnapshot(target)), {});
  assert.deepEqual(await serverSnapshot(control), beforeControlServer);
  assert.deepEqual(await storageFact(controlInspection, controlIds), beforeControl);

  const freshName = `Invité P9-R5 nouveau ${randomUUID()}`;
  const freshPage = await targetEntry.context.newPage();
  await startGuest(freshPage, freshName);
  const fresh = await guestRow(freshName);
  state.userIds.push(fresh.userId);
  assert.notEqual(fresh.userId, target.userId);
  assert.notEqual(fresh.profileId, target.profileId);
  await freshPage.close();
  const afterFresh = await storageFact(targetInspection, targetIds);
  assert.equal(afterFresh.targetResidueCount, 0);
  state.evidence.scenarios.main = { target: publicScope(target), control: publicScope(control), offlineResult, cleaned, beforeResidueCount: beforeTarget.targetResidueCount, afterResidueCount: afterTarget.targetResidueCount, replayStatus: replay.status, controlUnchanged: true, freshCollision: false, adapterCalls: state.adapterCalls, providerCalls: state.providerCalls };
  t.diagnostic(`P9_R5_BROWSER ${JSON.stringify({ offline: offlineResult.status, cleaned: cleaned.status, before: beforeTarget.targetResidueCount, after: afterTarget.targetResidueCount, replay: replay.status, controlUnchanged: true })}`);
});

test('P9-R5 L2 Chromium — IndexedDB bloquée après confirmation serveur donne local_incomplete', async t => {
  const entry = await newAppContext(t, 'blocked');
  const name = `Invité P9-R5 bloqué ${randomUUID()}`;
  await startGuest(entry.page, name);
  const guest = { ...await guestRow(name), label: 'blocked', token: await authToken(entry.page), conversionIntentId: randomUUID(), indexedDBNames: [], cacheNames: [`flamquiz-p9r5-blocked-${randomUUID()}`], serviceWorkerScopes: [] };
  state.userIds.push(guest.userId);
  const inspection = await inspectionPage(entry.context);
  const witness = { accountId: randomUUID(), familyId: randomUUID(), profileId: randomUUID(), deviceId: randomUUID(), indexedDBNames: [], cacheNames: [], serviceWorkerScopes: [] };
  const operation = { sequence: 1, operationId: `op-blocked-${randomUUID()}`, attemptId: `attempt-blocked-${randomUUID()}`, profileId: guest.profileId, status: 'pending' };
  await seedStorage(inspection, { ...guest, accountId: guest.userId }, witness, operation);
  await entry.page.close();
  const dbName = await inspection.evaluate(scope => window.__p9r5.indexedDBNamesForGuest(scope)[0], { ...guest, accountId: guest.userId });
  await inspection.evaluate(name => new Promise((resolve, reject) => { const request = indexedDB.open(name); request.onsuccess = () => { window.__p9r5BlockedDb = request.result; resolve(); }; request.onerror = () => reject(request.error); }), dbName);
  const result = await runCleanup(inspection, { ...guest, accountId: guest.userId }, 'adapter');
  assert.equal(result.status, 'local_incomplete');
  assert.equal(result.failures.some(failure => failure.area === 'indexedDB'), true);
  assert.equal(await inspection.evaluate(() => Boolean(window.__p9r5BlockedDb)), true);
  await inspection.evaluate(() => { window.__p9r5BlockedDb.close(); delete window.__p9r5BlockedDb; });
  state.evidence.scenarios.blocked = { status: result.status, failures: result.failures, serverConfirmed: true };
});

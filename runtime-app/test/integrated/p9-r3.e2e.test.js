import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import http from 'node:http';
import { chromium } from 'playwright';
import { createDatabase } from '../../../backend/src/db.js';
import { TABLE_SCOPES, fingerprintRows } from '../../../tests/p9-r3/schema.mjs';
import { redactForEvidence } from '../../../tests/p9-r3/redact.mjs';

const SUPABASE_URL = (process.env.SUPABASE_URL || process.env.API_URL || '').replace(/\/$/, '');
const DATABASE_URL = process.env.DATABASE_URL || process.env.DB_URL;
const API_BASE_URL = (process.env.API_BASE_URL || 'http://127.0.0.1:43229').replace(/\/$/, '');
const APP_ORIGIN = (process.env.APP_ORIGIN || 'http://127.0.0.1:4173').replace(/\/$/, '');
const PROVIDER_PORT = Number(process.env.AI_PROVIDER_SIM_PORT || 43330);

for (const [name, value] of Object.entries({ SUPABASE_URL, DATABASE_URL, API_BASE_URL, APP_ORIGIN })) {
  assert.ok(value, `${name} is required`);
}
for (const [name, value] of Object.entries({ SUPABASE_URL, DATABASE_URL, API_BASE_URL, APP_ORIGIN })) {
  assert.ok(['127.0.0.1', 'localhost', '::1'].includes(new URL(value).hostname), `${name} must be loopback`);
}

const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '::1']);
const PUBLIC_FONT_HOSTS = new Set(['fonts.googleapis.com', 'fonts.gstatic.com']);
const state = {
  browser: null,
  sql: null,
  providerServer: null,
  providerCalls: 0,
  contexts: [],
  userIds: [],
  evidence: { schema: 'p9-r3-browser-evidence-v1', target: {}, control: {}, cleanup: [] }
};

function identifier(value) {
  assert.match(value, /^[A-Za-z_][A-Za-z0-9_]*$/);
  return `"${value}"`;
}

function qualified(schema, table) {
  return `${identifier(schema)}.${identifier(table)}`;
}

function errorView(error) {
  return { name: String(error?.name || 'Error'), message: String(error?.message || error).slice(0, 500) };
}

function providerPayload() {
  return {
    choices: [{
      message: {
        content: JSON.stringify({
          title: 'Quiz P9-R3 navigateur',
          subject: 'Maths',
          questions: Array.from({ length: 8 }, (_, index) => ({
            q: `Question P9-R3 ${index + 1} ?`,
            choices: [`Bonne réponse ${index + 1}`, `Mauvaise réponse ${index + 1}`, `Autre choix ${index + 1}`],
            answer: 0,
            why: 'Explication synthétique.',
            tip: 'Astuce synthétique.'
          }))
        })
      }
    }],
    usage: { prompt_tokens: 10, completion_tokens: 20 }
  };
}

async function newAppContext(t, label) {
  const context = await state.browser.newContext();
  const page = await context.newPage();
  page.setDefaultTimeout(30000);
  const entry = { label, context, page, errors: [], violations: [], consoleErrors: [] };
  page.on('pageerror', error => entry.errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') entry.consoleErrors.push(message.text().slice(0, 600));
  });
  page.on('request', request => {
    try {
      const host = new URL(request.url()).hostname;
      if (!LOOPBACK_HOSTS.has(host) && !PUBLIC_FONT_HOSTS.has(host)) entry.violations.push(request.url());
    } catch { }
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
  const rows = await state.sql`
    select p.profile_id, p.family_id, f.owner_account_id, d.device_id
    from flamquiz.profiles p
    join flamquiz.families f on f.family_id = p.family_id
    join flamquiz.devices d on d.account_id = f.owner_account_id
    where p.display_name = ${displayName}
  `;
  assert.equal(rows.length, 1);
  return {
    profileId: rows[0].profile_id,
    familyId: rows[0].family_id,
    userId: rows[0].owner_account_id,
    deviceId: rows[0].device_id
  };
}

async function openGame(page) {
  await page.locator('#open-guest-game').click();
  await page.locator('[data-screen=child-space]').waitFor({ timeout: 40000 });
  const frame = page.frameLocator('iframe.game-frame');
  await Promise.race([
    frame.getByText('Mes révisions').waitFor({ timeout: 40000 }).then(() => 'home').catch(() => null),
    frame.getByText(/astuce du jour/).waitFor({ timeout: 40000 }).then(() => 'tip').catch(() => null)
  ]);
  const tipButton = frame.getByText(/compris/);
  if (await tipButton.count() && await tipButton.first().isVisible().catch(() => false)) {
    await tipButton.first().dispatchEvent('click');
  }
  await frame.getByText('Mes révisions').waitFor({ timeout: 40000 });
  return frame;
}

async function inspectionPage(context) {
  const page = await context.newPage();
  await page.goto(APP_ORIGIN + '/runtime-config.json', { waitUntil: 'domcontentloaded' });
  return page;
}

async function makeLessonPng(page) {
  const dataUrl = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 400;
    const context = canvas.getContext('2d');
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, 640, 400);
    context.fillStyle = '#000000';
    context.font = '28px sans-serif';
    context.fillText('Leçon synthétique P9-R3', 40, 80);
    context.fillText('1/2 + 1/4 = 3/4', 40, 140);
    return canvas.toDataURL('image/png');
  });
  return Buffer.from(dataUrl.split(',')[1], 'base64');
}

async function createQuizViaUi(page, frame) {
  const png = await makeLessonPng(page);
  await frame.locator('input[type=file]').setInputFiles({ name: 'lecon-p9-r3.png', mimeType: 'image/png', buffer: png });
  await frame.getByText('Lancer la création').dispatchEvent('click');
  await frame.getByText('Quiz prêt').waitFor({ timeout: 90000 });
}

async function answerQuestion(frame, index, last = false) {
  const question = `Question P9-R3 ${index} ?`;
  await frame.locator(`canvas[aria-label*="${question}"]`).waitFor({ timeout: 20000 });
  await frame.locator(`button.hit[aria-label="Bonne réponse ${index}"]`).dispatchEvent('click');
  await frame.locator(`canvas[aria-label*="${question}"][aria-label*="Bravo"]`).waitFor({ timeout: 20000 });
  await frame.locator(`button.hit[aria-label="${last ? 'Voir le score' : 'Question suivante'}"]`).dispatchEvent('click');
}

async function waitFor(description, query, predicate, timeoutMs = 40000) {
  const deadline = Date.now() + timeoutMs;
  let last;
  while (Date.now() < deadline) {
    last = await query();
    if (predicate(last)) return last;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error(`timeout ${description}: ${JSON.stringify(last)}`);
}

async function outboxCount(page) {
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

async function storageSnapshot(page) {
  return await page.evaluate(async () => {
    const bytesHash = async value => {
      const digest = await crypto.subtle.digest('SHA-256', value);
      return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
    };
    const textHash = async value => bytesHash(new TextEncoder().encode(value));
    const canonical = async value => {
      if (value === null || value === undefined || typeof value !== 'object') return value;
      if (value instanceof Date) return { $date: value.toISOString() };
      if (value instanceof Blob) return { $blob: value.type, sha256: await bytesHash(await value.arrayBuffer()) };
      if (value instanceof ArrayBuffer) return { $bytes: await bytesHash(value) };
      if (ArrayBuffer.isView(value)) return { $bytes: await bytesHash(value.buffer.slice(value.byteOffset, value.byteOffset + value.byteLength)) };
      if (Array.isArray(value)) return await Promise.all(value.map(canonical));
      const output = {};
      for (const key of Object.keys(value).sort()) output[key] = await canonical(value[key]);
      return output;
    };
    const valueHash = async value => textHash(JSON.stringify(await canonical(value)));
    const webStorage = storage => {
      const records = [];
      for (let index = 0; index < storage.length; index += 1) {
        const key = storage.key(index);
        records.push({ key, value: storage.getItem(key) });
      }
      return records.sort((left, right) => left.key.localeCompare(right.key));
    };
    const hashWebStorage = async storage => {
      const records = webStorage(storage);
      return await Promise.all(records.map(async record => ({
        key: record.key,
        length: record.value === null ? 0 : record.value.length,
        sha256: await textHash(record.value === null ? '' : record.value)
      })));
    };
    const localStorageRecords = await hashWebStorage(localStorage);
    const sessionStorageRecords = await hashWebStorage(sessionStorage);
    const databaseInfos = (await indexedDB.databases()).sort((left, right) => String(left.name).localeCompare(String(right.name)));
    const databases = [];
    for (const info of databaseInfos) {
      const db = await new Promise((resolve, reject) => {
        const request = indexedDB.open(info.name);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      const stores = [];
      for (const name of Array.from(db.objectStoreNames).sort()) {
        const records = await new Promise((resolve, reject) => {
          const request = db.transaction(name, 'readonly').objectStore(name).getAll();
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => reject(request.error);
        });
        stores.push({ name, count: records.length, sha256: await valueHash(records) });
      }
      databases.push({ name: db.name, version: db.version, stores });
      db.close();
    }
    const cacheNames = (await caches.keys()).sort();
    const cacheStorage = [];
    for (const name of cacheNames) {
      const cache = await caches.open(name);
      const requests = await cache.keys();
      cacheStorage.push({
        name,
        count: requests.length,
        sha256: await valueHash(requests.map(request => ({ method: request.method, url: request.url })))
      });
    }
    const registrations = navigator.serviceWorker ? await navigator.serviceWorker.getRegistrations() : [];
    return {
      localStorage: localStorageRecords,
      sessionStorage: sessionStorageRecords,
      indexedDB: databases,
      caches: cacheStorage,
      serviceWorkers: { count: registrations.length, sha256: await valueHash(registrations.map(row => row.scope)) }
    };
  });
}

async function tableExists(schema, table) {
  const rows = await state.sql`
    select exists(
      select 1 from information_schema.tables
      where table_schema = ${schema} and table_name = ${table} and table_type = 'BASE TABLE'
    ) as present
  `;
  return rows[0].present === true;
}

async function scopedRows(entry, guest) {
  const table = qualified(entry.schema, entry.table);
  if (entry.scope === 'account') {
    return await state.sql.unsafe(`select * from ${table} where ${identifier(entry.columns[0])} = $1`, [guest.userId]);
  }
  if (entry.scope === 'family') {
    return await state.sql.unsafe(`select * from ${table} where ${identifier(entry.columns[0])} = $1`, [guest.familyId]);
  }
  return await state.sql.unsafe(
    `select * from ${table} where ${identifier(entry.columns[0])} = $1 and ${identifier(entry.columns[1])} = $2`,
    [guest.familyId, guest.profileId]
  );
}

async function serverSnapshot(guest) {
  const snapshot = {};
  for (const entry of TABLE_SCOPES) {
    const key = `${entry.schema}.${entry.table}`;
    if (!await tableExists(entry.schema, entry.table)) {
      snapshot[key] = { present: false, count: 0, sha256: null };
      continue;
    }
    const rows = await scopedRows(entry, guest);
    snapshot[key] = { present: true, count: rows.length, sha256: fingerprintRows(rows) };
  }
  return snapshot;
}

function remainingRows(snapshot) {
  return Object.fromEntries(Object.entries(snapshot).filter(([, value]) => value.present && value.count > 0));
}

async function browserApi(page, path) {
  return await page.evaluate(async ({ base, path }) => {
    let token = null;
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index);
      try {
        const value = JSON.parse(localStorage.getItem(key));
        token = value?.access_token || value?.currentSession?.access_token || token;
      } catch { }
    }
    const deviceId = localStorage.getItem('flamquiz.device-id.v1');
    const headers = { authorization: `Bearer ${token}` };
    if (deviceId) headers['x-device-id'] = deviceId;
    const response = await fetch(base + path, { headers });
    return { status: response.status, body: await response.json() };
  }, { base: API_BASE_URL, path });
}

async function deleteDirectAuthUser(userId) {
  return await state.sql.begin(async tx => {
    await tx`select set_config('flamquiz.allow_purge', 'on', true)`;
    const users = await tx`select id from auth.users where id = ${userId} for update`;
    if (!users[0]) return { alreadyAbsent: true, deleted: 0 };
    const identities = await tx`select kind from flamquiz.account_identities where account_id = ${userId} for update`;
    assert.equal(identities[0]?.kind, 'guest');
    const deleted = await tx`delete from auth.users where id = ${userId} returning id`;
    return { alreadyAbsent: false, deleted: deleted.length };
  });
}

async function saveEvidence() {
  if (!process.env.P9_R3_BROWSER_EVIDENCE_FILE) return;
  const path = process.env.P9_R3_BROWSER_EVIDENCE_FILE;
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, JSON.stringify(redactForEvidence(state.evidence), null, 2) + '\n');
}

test.before(async () => {
  state.providerServer = http.createServer(async (req, res) => {
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > 25 * 1024 * 1024) {
        res.writeHead(413);
        res.end();
        return;
      }
    }
    state.providerCalls += 1;
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify(providerPayload()));
  });
  await new Promise(resolve => state.providerServer.listen(PROVIDER_PORT, '127.0.0.1', resolve));
  state.sql = createDatabase(DATABASE_URL);
  state.browser = await chromium.launch({ headless: true });
});

test.after(async () => {
  for (const userId of state.userIds) {
    try {
      await deleteDirectAuthUser(userId);
    } catch (error) {
      state.evidence.cleanup.push({ userId, error: errorView(error) });
    }
  }
  for (const entry of state.contexts) await entry.context.close().catch(() => {});
  await state.browser?.close().catch(() => {});
  await new Promise(resolve => state.providerServer?.close(resolve));
  await saveEvidence().catch(error => state.evidence.cleanup.push({ evidence: errorView(error) }));
  await state.sql?.end().catch(() => {});
});

test('P9-R3 L2/L3 navigateur — résidus locaux après suppression serveur et isolation du témoin', async t => {
  const targetEntry = await newAppContext(t, 'cible');
  const controlEntry = await newAppContext(t, 'temoin');
  const targetName = `Invité P9-R3 navigateur cible ${randomUUID()}`;
  const controlName = `Invité P9-R3 navigateur témoin ${randomUUID()}`;
  await startGuest(targetEntry.page, targetName);
  await startGuest(controlEntry.page, controlName);
  const target = await guestRow(targetName);
  const control = await guestRow(controlName);
  state.userIds.push(target.userId, control.userId);
  const targetFrame = await openGame(targetEntry.page);
  await openGame(controlEntry.page);
  const targetInspection = await inspectionPage(targetEntry.context);
  const controlInspection = await inspectionPage(controlEntry.context);
  await controlEntry.page.close();
  await createQuizViaUi(targetEntry.page, targetFrame);
  await targetFrame.getByText('Faire le quiz ici').dispatchEvent('click');
  for (let index = 1; index <= 7; index += 1) await answerQuestion(targetFrame, index);
  await targetEntry.context.setOffline(true);
  await answerQuestion(targetFrame, 8, true);
  await waitFor('outbox hors ligne', () => outboxCount(targetEntry.page), count => count > 0);
  const pendingBefore = await outboxCount(targetInspection);
  assert.ok(pendingBefore > 0);
  const beforeTargetStorage = await storageSnapshot(targetInspection);
  const beforeControlStorage = await storageSnapshot(controlInspection);
  const beforeTargetServer = await serverSnapshot(target);
  const beforeControlServer = await serverSnapshot(control);
  assert.ok(beforeTargetServer['flamquiz.quiz_versions'].count >= 1);
  assert.ok(beforeTargetServer['flamquiz.ai_generations'].count >= 1);
  const deletion = await deleteDirectAuthUser(target.userId);
  assert.equal(deletion.deleted, 1);
  const afterDeleteStorage = await storageSnapshot(targetInspection);
  const afterDeleteControlStorage = await storageSnapshot(controlInspection);
  const afterDeleteServer = await serverSnapshot(target);
  assert.deepEqual(afterDeleteControlStorage, beforeControlStorage);
  assert.deepEqual(await serverSnapshot(control), beforeControlServer);
  assert.ok(afterDeleteStorage.localStorage.some(row => row.key === 'flamquiz.device-id.v1'));
  assert.ok(afterDeleteStorage.indexedDB.some(db => db.name.includes(target.profileId) || db.name.includes(target.familyId)));
  await targetEntry.context.setOffline(false);
  await targetEntry.page.waitForTimeout(1500);
  const oldToken = await browserApi(targetEntry.page, '/family/snapshot');
  assert.equal(oldToken.status, 401, JSON.stringify(oldToken.body));
  const afterReconnectStorage = await storageSnapshot(targetInspection);
  const afterReconnectServer = await serverSnapshot(target);
  assert.deepEqual(afterReconnectServer, afterDeleteServer, 'server residues must not resurrect after reconnect');
  assert.deepEqual(await serverSnapshot(control), beforeControlServer);
  assert.deepEqual(await storageSnapshot(controlInspection), beforeControlStorage);
  await targetEntry.page.reload({ waitUntil: 'domcontentloaded' });
  await targetEntry.page.waitForTimeout(1500);
  await targetEntry.page.close();
  const afterReloadStorage = await storageSnapshot(targetInspection);
  const afterReloadServer = await serverSnapshot(target);
  assert.deepEqual(afterReloadServer, afterDeleteServer, 'server residues must not resurrect after reload');
  assert.deepEqual(await serverSnapshot(control), beforeControlServer);
  assert.deepEqual(await storageSnapshot(controlInspection), beforeControlStorage);
  state.evidence.target = {
    ids: target,
    pendingOutboxBefore: pendingBefore,
    deletion,
    beforeStorage: beforeTargetStorage,
    afterDeleteStorage,
    afterReconnectStorage,
    afterReloadStorage,
    beforeServer: beforeTargetServer,
    afterDeleteServer,
    remainingAfterDelete: remainingRows(afterDeleteServer),
    remainingAfterReconnect: remainingRows(afterReconnectServer),
    remainingAfterReload: remainingRows(afterReloadServer),
    oldTokenStatus: oldToken.status
  };
  state.evidence.control = {
    ids: control,
    beforeStorage: beforeControlStorage,
    afterStorage: await storageSnapshot(controlInspection),
    beforeServer: beforeControlServer,
    afterServer: await serverSnapshot(control),
    unchanged: true
  };
  state.evidence.providerCalls = state.providerCalls;
  t.diagnostic(`P9_R3_BROWSER_TARGET_KEYS ${JSON.stringify(redactForEvidence({
    before: beforeTargetStorage.localStorage.map(row => row.key),
    afterDelete: afterDeleteStorage.localStorage.map(row => row.key),
    afterReconnect: afterReconnectStorage.localStorage.map(row => row.key),
    afterReload: afterReloadStorage.localStorage.map(row => row.key)
  }))}`);
  t.diagnostic(`P9_R3_BROWSER_DATABASES ${JSON.stringify(redactForEvidence({
    before: beforeTargetStorage.indexedDB.map(db => ({ name: db.name, stores: db.stores })),
    afterDelete: afterDeleteStorage.indexedDB.map(db => ({ name: db.name, stores: db.stores })),
    afterReload: afterReloadStorage.indexedDB.map(db => ({ name: db.name, stores: db.stores }))
  }))}`);
  t.diagnostic(`P9_R3_BROWSER_SERVER ${JSON.stringify(redactForEvidence({
    remainingAfterDelete: state.evidence.target.remainingAfterDelete,
    remainingAfterReconnect: state.evidence.target.remainingAfterReconnect,
    remainingAfterReload: state.evidence.target.remainingAfterReload,
    oldTokenStatus: oldToken.status,
    pendingOutboxBefore: pendingBefore,
    pendingOutboxAfterReconnect: await outboxCount(targetInspection),
    controlUnchanged: true
  }))}`);
});

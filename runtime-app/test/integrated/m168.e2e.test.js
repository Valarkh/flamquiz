// M168 — Parcours E2E INTÉGRÉ réel de la génération IA pédagogique :
// Chromium réel + application parentale réelle + jeu legacy en iframe réelle + runtime réel +
// backend HTTP réel + Supabase Auth (GoTrue) local réel + PostgreSQL réel + IndexedDB/localStorage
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
import http from 'node:http';
import { readFileSync, readdirSync, readlinkSync } from 'node:fs';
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
const providerState = { calls: 0, behavior: 'ok', lastHadImage: false };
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
          questions: Array.from({ length: 8 }, (_, index) => ({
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

const PROVIDER_HOST = '127.0.0.1';
const CLEANUP_TIMEOUT_MS = 5000;
const HTTP_CLEANUP_TIMEOUT_MS = 2000;

const state = {
  sql: null,
  browser: null,
  providerServer: null,
  providerServerError: null,
  suffix: 0,
  emailA: '',
  familyA: null,
  aliceId: null,
  quizId: null,
  contexts: [],
  cleanupPromise: null,
  cleanupPrimaryError: null,
  cleanupFailure: null,
  cleanupErrorsAttached: false
};

function diagnostic(event) {
  try { console.error(JSON.stringify(event)); } catch {}
}

function safeCode(error, fallback = 'UNKNOWN') {
  const code = error?.code;
  return typeof code === 'string' && /^[A-Za-z0-9_:-]{1,80}$/.test(code) ? code : fallback;
}

function safeName(error) {
  const name = error?.name;
  return typeof name === 'string' && /^[A-Za-z0-9_:-]{1,80}$/.test(name) ? name : 'Error';
}

function safeCommand(argv) {
  const parts = [];
  for (const [index, value] of (argv || []).entries()) {
    if (typeof value !== 'string' || !value) continue;
    if (index === 0 || /\.(?:cjs|js|mjs)$/.test(value) || value === '--test' || /^--test-concurrency=\d+$/.test(value)) {
      parts.push(value.split(/[\\/]/).pop());
    }
  }
  return parts.join(' ') || 'unavailable';
}

function readProc(path) {
  try { return readFileSync(path, 'utf8'); } catch { return null; }
}

function processDetails(pid) {
  const rawCommand = readProc(`/proc/${pid}/cmdline`);
  const stat = readProc(`/proc/${pid}/stat`);
  let ppid = null;
  if (stat) {
    const fields = stat.slice(stat.lastIndexOf(') ') + 2).split(' ');
    const parsed = Number(fields[1]);
    if (Number.isInteger(parsed)) ppid = parsed;
  }
  return {
    pid,
    ppid,
    command: safeCommand(rawCommand === null ? [] : rawCommand.split('\0').filter(Boolean))
  };
}

function socketOwners(inode) {
  if (!inode || inode === '0') return { status: 'unavailable', processes: [] };
  let entries;
  try { entries = readdirSync('/proc'); } catch { return { status: 'unavailable', processes: [] }; }
  const processes = [];
  for (const entry of entries) {
    if (!/^\d+$/.test(entry)) continue;
    let fds;
    try { fds = readdirSync(`/proc/${entry}/fd`); } catch { continue; }
    for (const fd of fds) {
      try {
        if (readlinkSync(`/proc/${entry}/fd/${fd}`) !== `socket:[${inode}]`) continue;
        processes.push(processDetails(Number(entry)));
        break;
      } catch {}
    }
  }
  return { status: processes.length > 0 ? 'resolved' : 'unresolved', processes };
}

function portOccupation(port) {
  const sockets = [];
  let supported = false;
  for (const table of ['/proc/net/tcp', '/proc/net/tcp6']) {
    const content = readProc(table);
    if (content === null) continue;
    supported = true;
    for (const line of content.split('\n').slice(1)) {
      const fields = line.trim().split(/\s+/);
      if (fields.length < 10) continue;
      const local = fields[1];
      const localPort = Number.parseInt(local.split(':').at(-1), 16);
      if (localPort !== port) continue;
      const inode = fields[9];
      sockets.push({
        table,
        local,
        state: fields[3],
        listening: fields[3] === '0A',
        inode,
        owner: socketOwners(inode)
      });
    }
  }
  return { supported, occupied: supported ? sockets.length > 0 : null, sockets };
}

async function listenProvider(server) {
  diagnostic({
    event: 'm168_provider_before_listen',
    timestamp: new Date().toISOString(),
    pid: process.pid,
    ppid: process.ppid,
    command: safeCommand(process.argv),
    address: PROVIDER_HOST,
    port: PROVIDER_PORT,
    occupation: portOccupation(PROVIDER_PORT)
  });
  await new Promise((resolve, reject) => {
    let settled = false;
    function removeListeners() {
      server.off('error', onError);
      server.off('listening', onListening);
    }
    function onListening() {
      if (settled) return;
      settled = true;
      server.off('listening', onListening);
      resolve();
    }
    function onError(error) {
      if (settled) {
        if (!state.providerServerError) state.providerServerError = error;
        diagnostic({
          event: 'm168_provider_server_error',
          timestamp: new Date().toISOString(),
          pid: process.pid,
          ppid: process.ppid,
          error: {
            name: safeName(error),
            code: safeCode(error),
            address: typeof error?.address === 'string' ? error.address : null,
            port: Number.isInteger(error?.port) ? error.port : null
          }
        });
        return;
      }
      settled = true;
      removeListeners();
      diagnostic({
        event: error?.code === 'EADDRINUSE' ? 'm168_provider_collision' : 'm168_provider_listen_error',
        timestamp: new Date().toISOString(),
        pid: process.pid,
        ppid: process.ppid,
        collision: error?.code === 'EADDRINUSE',
        error: {
          name: safeName(error),
          code: safeCode(error),
          address: typeof error?.address === 'string' ? error.address : null,
          port: Number.isInteger(error?.port) ? error.port : null
        },
        occupation: portOccupation(PROVIDER_PORT)
      });
      reject(error);
    }
    server.on('error', onError);
    server.once('listening', onListening);
    try {
      server.listen(PROVIDER_PORT, PROVIDER_HOST);
    } catch (error) {
      onError(error);
    }
  });
}

function cleanupError(resource, error) {
  const code = safeCode(error, 'M168_CLEANUP_FAILED');
  const wrapped = new Error(`${resource} cleanup failed (${code})`);
  wrapped.name = safeName(error);
  wrapped.code = code;
  wrapped.resource = resource;
  return wrapped;
}

async function attemptCleanup(resource, operation, timeoutMs = CLEANUP_TIMEOUT_MS, onTimeout = null) {
  let timer;
  try {
    await Promise.race([
      Promise.resolve().then(operation),
      new Promise((_, reject) => {
        timer = setTimeout(() => {
          try { onTimeout?.(); } catch {}
          const error = new Error(`${resource} cleanup timed out`);
          error.code = 'M168_CLEANUP_TIMEOUT';
          reject(error);
        }, timeoutMs);
      })
    ]);
    return null;
  } catch (error) {
    return cleanupError(resource, error);
  } finally {
    clearTimeout(timer);
  }
}

async function closeHttpServer(server) {
  const closing = new Promise((resolve, reject) => {
    server.close(error => {
      if (error && error.code !== 'ERR_SERVER_NOT_RUNNING') reject(error);
      else resolve();
    });
  });
  try {
    server.closeIdleConnections?.();
    server.closeAllConnections?.();
  } catch (error) {
    closing.catch(() => {});
    try { server.closeAllConnections?.(); } catch {}
    throw error;
  }
  await closing;
}

async function cleanupResources(primaryError = null) {
  if (primaryError && !state.cleanupPrimaryError) state.cleanupPrimaryError = primaryError;
  if (!state.cleanupPromise) {
    state.cleanupPromise = (async () => {
      const errors = [];
      const contexts = state.contexts.splice(0);
      for (const [index, entry] of contexts.entries()) {
        const error = await attemptCleanup(`browserContext[${index}]`, () => entry.context.close());
        if (error) errors.push(error);
      }
      const browser = state.browser;
      state.browser = null;
      if (browser) {
        const error = await attemptCleanup('browser', () => browser.close());
        if (error) errors.push(error);
      }
      const server = state.providerServer;
      state.providerServer = null;
      if (server) {
        const error = await attemptCleanup(
          'providerServer',
          () => closeHttpServer(server),
          HTTP_CLEANUP_TIMEOUT_MS,
          () => server.closeAllConnections?.()
        );
        if (error) errors.push(error);
      }
      const providerError = state.providerServerError;
      state.providerServerError = null;
      if (providerError) errors.push(cleanupError('providerServer', providerError));
      const sql = state.sql;
      state.sql = null;
      if (sql) {
        const error = await attemptCleanup('sql', () => sql.end());
        if (error) errors.push(error);
      }
      return errors;
    })().catch(error => [cleanupError('resources', error)]);
  }
  let errors;
  try { errors = await state.cleanupPromise; } catch (error) { errors = [cleanupError('resources', error)]; }
  if (errors.length === 0) return;
  const primary = primaryError || state.cleanupPrimaryError;
  const descriptors = errors.map(error => ({ resource: error.resource, name: error.name, code: error.code }));
  if (primary) {
    if (!state.cleanupErrorsAttached) {
      state.cleanupErrorsAttached = true;
      try {
        Object.defineProperty(primary, 'cleanupErrors', { value: descriptors, configurable: true });
      } catch {}
      diagnostic({ event: 'm168_cleanup_error', primaryCode: safeCode(primary), errors: descriptors });
    }
    return;
  }
  if (!state.cleanupFailure) {
    state.cleanupFailure = new AggregateError(errors, 'M168 cleanup failed');
    diagnostic({ event: 'm168_cleanup_error', errors: descriptors });
  }
  throw state.cleanupFailure;
}

test.before(async () => {
  try {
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
    await listenProvider(state.providerServer);
    state.sql = createDatabase(DATABASE_URL);
    state.browser = await chromium.launch();
    state.suffix = Date.now();
    state.emailA = `m168-e2e-a-${state.suffix}@example.test`;
    const created = await authAdmin('/admin/users', { email: state.emailA, password: PARENT_PASSWORD, email_confirm: true });
    assert.ok([200, 201].includes(created.status), `création parent: ${JSON.stringify(created.payload)}`);
  } catch (error) {
    try {
      await cleanupResources(error);
    } catch (secondaryError) {
      diagnostic({
        event: 'm168_cleanup_error',
        primaryCode: safeCode(error),
        errors: [{ resource: 'cleanup', name: safeName(secondaryError), code: safeCode(secondaryError) }]
      });
    }
    throw error;
  }
});

test.after(async () => {
  await cleanupResources();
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
  page.on('pageerror', error => pageErrors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') consoleErrors.push(message.text().slice(0, 600));
  });
  page.on('request', request => {
    try {
      const host = new URL(request.url()).hostname;
      if (!LOOPBACK_HOSTS.has(host) && !PUBLIC_FONT_HOSTS.has(host)) violations.push(request.url());
    } catch { /* URL non analysable ignorée */ }
  });
  await page.route(url => PUBLIC_FONT_HOSTS.has(new URL(url).hostname), route => route.abort());
  const entry = { label, context, page, violations, pageErrors, consoleErrors };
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
  await page.evaluate(profileId => {
    const iframe = document.createElement('iframe');
    iframe.className = 'game-frame standalone-legacy';
    iframe.src = `/legacy/index.html?profileId=${encodeURIComponent(profileId)}`;
    iframe.referrerPolicy = 'no-referrer';
    document.querySelector('#app').replaceChildren(iframe);
  }, profileId);
}

async function gameFrame(page, entry) {
  const frame = page.frameLocator('iframe.game-frame');
  try {
    await Promise.race([
      frame.getByText('Mes révisions').waitFor({ timeout: 40000 }).then(() => 'home').catch(() => null),
      frame.getByText(/astuce du jour/).waitFor({ timeout: 40000 }).then(() => 'tip').catch(() => null)
    ]);
    const tipButton = frame.getByText(/compris/);
    if (await tipButton.count() && await tipButton.first().isVisible().catch(() => false)) {
      await tipButton.first().dispatchEvent('click');
    }
    await frame.getByText('Mes révisions').waitFor({ timeout: 40000 });
  } catch (error) {
    const game = page.frames().find(f => f.url().includes('/legacy/index.html'));
    const bodyText = game ? await game.evaluate(() => (document.body?.innerText || '').slice(0, 3000)).catch(e => 'lecture impossible: ' + e.message) : 'N/A';
    throw new Error(`jeu non affiché — texte=${JSON.stringify(bodyText)} — pageErrors=${JSON.stringify(entry?.pageErrors || [])} — consoleErrors=${JSON.stringify(entry?.consoleErrors || [])} — cause=${error.message}`);
  }
  return frame;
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

async function createQuizViaUi(frame, page, pngBuffer) {
  await backToGameHome(frame);
  await frame.locator('input[type=file]').setInputFiles({ name: 'lecon.png', mimeType: 'image/png', buffer: pngBuffer });
  await frame.getByText('Lancer la création').waitFor({ timeout: 20000 });
  await frame.getByText('Lancer la création').dispatchEvent('click');
}

async function backToGameHome(frame) {
  // Retourne à l'accueil du jeu si un écran de résultat/erreur propose le bouton.
  const back = frame.getByText('Retour à l’accueil');
  if (await back.count() && await back.first().isVisible().catch(() => false)) {
    await back.first().dispatchEvent('click');
    await frame.getByText('Mes révisions').waitFor({ timeout: 30000 });
  }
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
    aliceFrame = await gameFrame(page, app1);
    const png = await makeLessonPng(page);
    const callsBefore = providerState.calls;
    await createQuizViaUi(aliceFrame, page, png);
    // Le jeu affiche « Quiz prêt » uniquement après publication serveur + document persisté.
    await aliceFrame.getByText('Quiz prêt').waitFor({ timeout: 90000 });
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

    // Le quiz est jouable dans la vraie iframe et la completion est certifiée serveur.
    await aliceFrame.getByText('Faire le quiz ici').dispatchEvent('click');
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
    aliceFrame = await gameFrame(page, app1);
    await aliceFrame.getByText('Mes derniers quiz').waitFor({ timeout: 40000 });
    await aliceFrame.getByText(QUIZ_TITLE).first().waitFor({ timeout: 40000 });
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
    await createQuizViaUi(aliceFrame, page, png);
    await aliceFrame.getByText(/Le service de création ne répond pas/).waitFor({ timeout: 90000 });
    assert.equal(providerState.calls - callsBefore, 1, 'un appel fournisseur échoué, zéro retry automatique');
    const pending = await page.evaluate(profileId => localStorage.getItem('flamquiz.ai-pending.' + profileId), state.aliceId);
    assert.ok(pending, 'pending conservé après erreur retryable');
    const failedRow = await state.sql`select status from flamquiz.ai_generations where profile_id = ${state.aliceId} order by created_at desc limit 1`;
    assert.equal(failedRow[0].status, 'failed_retryable');
    // Réessai explicite depuis le bouton du jeu, fournisseur rétabli : même intention.
    providerState.behavior = 'ok';
    await aliceFrame.getByText('Réessayer').dispatchEvent('click');
    await aliceFrame.getByText('Quiz prêt').waitFor({ timeout: 90000 });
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
    await createQuizViaUi(aliceFrame, page, png);
    await aliceFrame.getByText(/Je n’ai pas pu lire la leçon/).waitFor({ timeout: 90000 });
    const row = await state.sql`select status, quota_debited from flamquiz.ai_generations where profile_id = ${state.aliceId} order by created_at desc limit 1`;
    assert.equal(row[0].status, 'unusable_source');
    assert.equal(row[0].quota_debited, false);
    const usageAfter = await state.sql`select debited_units from flamquiz.profile_ai_usage where profile_id = ${state.aliceId}`;
    assert.equal(usageAfter[0].debited_units, usageBefore[0].debited_units, 'aucun débit pour une source illisible');
    providerState.behavior = 'ok';
    assertCleanBrowser(app1);
  });

  await t.test('5. hors ligne puis retour réseau : message clair, reprise possible', async () => {
    await app1.context.setOffline(true);
    const png = await makeLessonPng(page);
    await createQuizViaUi(aliceFrame, page, png);
    await aliceFrame.getByText(/Pas de connexion internet/).waitFor({ timeout: 30000 });
    await app1.context.setOffline(false);
    // Retour réseau : une nouvelle intention aboutit normalement (le fournisseur est rétabli).
    await aliceFrame.getByText('Réessayer').dispatchEvent('click');
    await aliceFrame.getByText('Quiz prêt').waitFor({ timeout: 90000 });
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
    const frameB = await gameFrame(appB.page, appB);
    await frameB.getByText('Mes révisions').waitFor({ timeout: 40000 });
    assert.equal(await frameB.getByText(QUIZ_TITLE).count(), 0, 'le quiz de A n’apparaît pas chez B');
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
});

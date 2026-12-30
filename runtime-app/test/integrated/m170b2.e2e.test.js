import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import http from 'node:http';
import { chromium } from 'playwright';
import { createDatabase } from '../../../backend/src/db.js';

const SUPABASE_URL = (process.env.SUPABASE_URL || process.env.API_URL || '').replace(/\/$/, '');
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SERVICE_ROLE_KEY || process.env.SECRET_KEY;
const DATABASE_URL = process.env.DATABASE_URL || process.env.DB_URL;
const API_BASE_URL = (process.env.API_BASE_URL || 'http://127.0.0.1:43229').replace(/\/$/, '');
const APP_ORIGIN = (process.env.APP_ORIGIN || 'http://127.0.0.1:4173').replace(/\/$/, '');
const PROVIDER_PORT = Number(process.env.AI_PROVIDER_SIM_PORT || 43330);
for (const [name, value] of Object.entries({ SUPABASE_URL, SERVICE_KEY, DATABASE_URL, API_BASE_URL, APP_ORIGIN })) assert.ok(value, `${name} is required`);
for (const [name, value] of Object.entries({ SUPABASE_URL, DATABASE_URL, API_BASE_URL, APP_ORIGIN })) {
  assert.ok(['127.0.0.1', 'localhost', '::1'].includes(new URL(value).hostname), `${name} must be loopback`);
}

const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '::1']);
const PUBLIC_FONT_HOSTS = new Set(['fonts.googleapis.com', 'fonts.gstatic.com']);
const state = { browser: null, sql: null, providerServer: null, contexts: [] };
const providerState = { calls: 0, behavior: 'ok', lastHadImage: false, lastImageMetadata: [] };
const GPS_MARKER = 'P9R2_GPS_SECRET_48_8566_2_3522';

function hasExifApp1(bytes) {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return false;
  let offset = 2;
  while (offset + 4 <= bytes.length) {
    if (bytes[offset] !== 0xff) return false;
    const marker = bytes[offset + 1];
    offset += 2;
    if (marker === 0xd8 || marker === 0xd9 || (marker >= 0xd0 && marker <= 0xd7)) continue;
    if (marker === 0xda) return false;
    const length = bytes.readUInt16BE(offset);
    if (length < 2 || offset + length > bytes.length) return false;
    if (marker === 0xe1 && bytes.subarray(offset + 2, offset + 8).toString('binary') === 'Exif\0\0') return true;
    offset += length;
  }
  return false;
}

function providerImageMetadata(raw) {
  try {
    const payload = JSON.parse(raw.toString('utf8'));
    const content = payload.messages?.[1]?.content;
    if (!Array.isArray(content)) return [];
    return content.flatMap(part => {
      const url = part?.image_url?.url;
      if (typeof url !== 'string') return [];
      const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(url);
      if (!match) return [];
      const bytes = Buffer.from(match[2], 'base64');
      return [{
        mediaType: match[1],
        sha256: createHash('sha256').update(bytes).digest('hex'),
        size: bytes.length,
        jpegSignature: bytes.length >= 4 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff && bytes[bytes.length - 2] === 0xff && bytes[bytes.length - 1] === 0xd9,
        hasExif: hasExifApp1(bytes),
        hasGpsMarker: bytes.includes(Buffer.from(GPS_MARKER))
      }];
    });
  } catch {
    return [];
  }
}

function addExifGps(jpeg) {
  const payload = Buffer.concat([Buffer.from('Exif\0\0', 'binary'), Buffer.from(GPS_MARKER)]);
  const segment = Buffer.alloc(4 + payload.length);
  segment.writeUInt16BE(0xffe1, 0);
  segment.writeUInt16BE(payload.length + 2, 2);
  payload.copy(segment, 4);
  return Buffer.concat([jpeg.subarray(0, 2), segment, jpeg.subarray(2)]);
}

function providerPayload() {
  if (providerState.behavior === 'unusable') {
    return { choices: [{ message: { content: JSON.stringify({ title: 'Illisible', subject: 'Maths', questions: [] }) } }] };
  }
  return {
    choices: [{
      message: {
        content: JSON.stringify({
          title: 'Les fractions B2 Chromium',
          subject: 'Maths',
          questions: Array.from({ length: 8 }, (_, index) => ({
            q: `Question B2 UI ${index + 1} : combien font ${index + 1} plus ${index + 1} ?`,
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

function assertCleanBrowser(entry) {
  assert.deepEqual(entry.violations, []);
  assert.deepEqual(entry.errors, []);
  assert.ok(!entry.consoleErrors.some(text => text.includes('data:image')), 'no lesson image in console errors');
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
    select p.profile_id, p.family_id, f.owner_account_id
    from flamquiz.profiles p
    join flamquiz.families f on f.family_id = p.family_id
    where p.display_name = ${displayName}
  `;
  assert.equal(rows.length, 1);
  return rows[0];
}

async function browserApi(page, path, method = 'GET', body = undefined) {
  return await page.evaluate(async ({ base, path, method, body }) => {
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
    if (body !== undefined) headers['content-type'] = 'application/json';
    const response = await fetch(base + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    return { status: response.status, body: await response.json() };
  }, { base: API_BASE_URL, path, method, body });
}

async function gameFrame(page, entry) {
  await page.evaluate(() => {
    const profileId = document.querySelector('[data-screen="child-space"]')?.getAttribute('data-active-profile');
    const host = document.querySelector('[data-game-host]');
    if (!profileId || !host) throw new Error('native game host unavailable');
    for (const selector of ['[data-native-content]', '.native-nav', '[data-native-game-bar]', '[data-paused-container]']) {
      document.querySelector(selector)?.remove();
    }
    const iframe = document.createElement('iframe');
    iframe.className = 'game-frame standalone-legacy';
    iframe.src = `/legacy/index.html?profileId=${encodeURIComponent(profileId)}`;
    iframe.referrerPolicy = 'no-referrer';
    host.replaceChildren(iframe);
    host.hidden = false;
  });
  const frame = page.frameLocator('iframe.game-frame');
  try {
    await frame.getByText('Mes révisions').waitFor({ timeout: 40000 });
  } catch (error) {
    const game = page.frames().find(candidate => candidate.url().includes('/legacy/index.html'));
    const text = game ? await game.evaluate(() => document.body?.innerText || '').catch(() => '') : '';
    throw new Error(`game unavailable: ${text.slice(0, 1000)} — ${entry.errors.join('; ')} — ${error.message}`);
  }
  return frame;
}

async function makeLessonPng(page, label) {
  const dataUrl = await page.evaluate(text => {
    const canvas = document.createElement('canvas');
    canvas.width = 640; canvas.height = 400;
    const context = canvas.getContext('2d');
    context.fillStyle = '#ffffff'; context.fillRect(0, 0, 640, 400);
    context.fillStyle = '#000000'; context.font = '28px sans-serif';
    context.fillText(text, 40, 80);
    context.fillText('1/2 + 1/4 = 3/4', 40, 140);
    return canvas.toDataURL('image/png');
  }, label);
  return Buffer.from(dataUrl.split(',')[1], 'base64');
}

async function makeLessonJpegWithExif(page, label) {
  const dataUrl = await page.evaluate(text => {
    const canvas = document.createElement('canvas');
    canvas.width = 1800; canvas.height = 1200;
    const context = canvas.getContext('2d');
    context.fillStyle = '#ffffff'; context.fillRect(0, 0, 1800, 1200);
    context.fillStyle = '#000000'; context.font = '28px sans-serif';
    context.fillText(text, 40, 80);
    context.fillText('1/2 + 1/4 = 3/4', 40, 140);
    return canvas.toDataURL('image/jpeg', 0.85);
  }, label);
  return addExifGps(Buffer.from(dataUrl.split(',')[1], 'base64'));
}

async function backToGameHome(frame) {
  const back = frame.getByText('Retour à l’accueil');
  if (await back.count() && await back.first().isVisible().catch(() => false)) {
    await back.first().dispatchEvent('click');
    await frame.getByText('Mes révisions').waitFor({ timeout: 30000 });
  }
}

async function createQuizViaUi(frame, image) {
  const file = Buffer.isBuffer(image) ? { name: 'lecon.png', mimeType: 'image/png', buffer: image } : image;
  await backToGameHome(frame);
  await frame.locator('input[type=file]').setInputFiles(file);
  await frame.getByText('Lancer la création').waitFor({ timeout: 20000 });
  await frame.getByText('Lancer la création').dispatchEvent('click');
}

async function waitForSql(description, query, predicate, timeoutMs = 40000) {
  const deadline = Date.now() + timeoutMs;
  let last;
  while (Date.now() < deadline) {
    last = await query();
    if (predicate(last)) return last;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error(`SQL timeout ${description}: ${JSON.stringify(last)}`);
}

test.before(async () => {
  state.providerServer = http.createServer(async (req, res) => {
    let size = 0;
    let hadImage = false;
    const chunks = [];
    for await (const chunk of req) {
      chunks.push(chunk);
      size += chunk.length;
      if (!hadImage && chunk.includes(Buffer.from('data:image'))) hadImage = true;
      if (size > 25 * 1024 * 1024) { res.writeHead(413); res.end(); return; }
    }
    providerState.calls += 1;
    providerState.lastHadImage = hadImage;
    providerState.lastImageMetadata = providerImageMetadata(Buffer.concat(chunks));
    if (providerState.behavior === '500') {
      res.writeHead(500, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ error: 'provider failure' }));
      return;
    }
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify(providerPayload()));
  });
  await new Promise(resolve => state.providerServer.listen(PROVIDER_PORT, '127.0.0.1', resolve));
  state.sql = createDatabase(DATABASE_URL);
  state.browser = await chromium.launch({ headless: true });
});

test.after(async () => {
  for (const entry of state.contexts) await entry.context.close().catch(() => {});
  await state.browser?.close().catch(() => {});
  await new Promise(resolve => state.providerServer?.close(resolve));
  await state.sql?.end().catch(() => {});
});

test('M170-B2 Chromium+backend réel : solde invité, publication, erreurs et épuisement', async t => {
  const entry = await newAppContext(t, 'guest-quota');
  const page = entry.page;
  const displayName = `Invité B2 UI ${randomUUID()}`;
  await startGuest(page, displayName);
  const guest = await guestRow(displayName);
  const panel = page.locator('[data-ai-quota]');
  await panel.waitFor({ state: 'visible', timeout: 40000 });
  assert.match(await panel.textContent(), /3 \/ 3 générations disponibles/);
  let allocation = await state.sql`select granted_units, debited_units, reserved_units, state from flamquiz.guest_ai_allocations where account_id = ${guest.owner_account_id}`;
  assert.deepEqual(allocation[0], { granted_units: 3, debited_units: 0, reserved_units: 0, state: 'active' });

  await page.locator('#open-guest-game').click();
  await page.locator('[data-screen=child-space]').waitFor({ timeout: 40000 });
  const frame = await gameFrame(page, entry);
  const firstPng = await makeLessonPng(page, 'Leçon B2 UI 1');
  let callsBefore = providerState.calls;
  await createQuizViaUi(frame, firstPng);
  await frame.getByText('Quiz prêt').waitFor({ timeout: 90000 });
  await page.waitForFunction(() => document.querySelector('[data-ai-quota]')?.textContent.includes('2 / 3 générations disponibles'), undefined, { timeout: 40000 });
  assert.equal(providerState.calls - callsBefore, 1);
  assert.equal(providerState.lastHadImage, true);
  allocation = await state.sql`select granted_units, debited_units, reserved_units from flamquiz.guest_ai_allocations where account_id = ${guest.owner_account_id}`;
  assert.deepEqual(allocation[0], { granted_units: 3, debited_units: 1, reserved_units: 0 });

  providerState.behavior = 'unusable';
  const unusablePng = await makeLessonPng(page, 'Leçon B2 UI illisible');
  callsBefore = providerState.calls;
  await createQuizViaUi(frame, unusablePng);
  await frame.getByText(/Je n’ai pas pu lire la leçon/).waitFor({ timeout: 90000 });
  assert.equal(providerState.calls - callsBefore, 1);
  assert.match(await panel.textContent(), /2 \/ 3 générations disponibles/);
  allocation = await state.sql`select debited_units, reserved_units from flamquiz.guest_ai_allocations where account_id = ${guest.owner_account_id}`;
  assert.deepEqual(allocation[0], { debited_units: 1, reserved_units: 0 });

  providerState.behavior = 'ok';
  const secondPng = await makeLessonPng(page, 'Leçon B2 UI 2');
  await createQuizViaUi(frame, secondPng);
  await frame.getByText('Quiz prêt').waitFor({ timeout: 90000 });
  await page.waitForFunction(() => document.querySelector('[data-ai-quota]')?.textContent.includes('1 / 3 générations disponibles'), undefined, { timeout: 40000 });
  allocation = await state.sql`select debited_units, reserved_units from flamquiz.guest_ai_allocations where account_id = ${guest.owner_account_id}`;
  assert.deepEqual(allocation[0], { debited_units: 2, reserved_units: 0 });

  const thirdPng = await makeLessonPng(page, 'Leçon B2 UI 3');
  const thirdBody = {
    prompt: 'Les images montrent une leçon. Crée 8 questions.',
    images: ['data:image/png;base64,' + thirdPng.toString('base64')],
    chapterId: 'fractions',
    generationId: 'gen-b2-ui-' + randomUUID(),
    availableUnits: 999
  };
  const third = await browserApi(page, `/profiles/${guest.profile_id}/ai/quiz`, 'POST', thirdBody);
  assert.equal(third.status, 200, JSON.stringify(third.body));
  assert.equal(third.body.quota.availableUnits, 0);
  assert.equal(third.body.quota.grantedUnits, 3);

  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.locator('[data-screen=guest-space]').waitFor({ timeout: 40000 });
  await panel.waitFor({ state: 'visible', timeout: 40000 });
  assert.match(await panel.textContent(), /0 \/ 3 générations disponibles/);

  callsBefore = providerState.calls;
  const fourth = await browserApi(page, `/profiles/${guest.profile_id}/ai/quiz`, 'POST', {
    ...thirdBody,
    generationId: 'gen-b2-ui-' + randomUUID()
  });
  assert.equal(fourth.status, 429, JSON.stringify(fourth.body));
  assert.equal(fourth.body.code, 'AI_QUOTA_EXCEEDED');
  assert.equal(providerState.calls, callsBefore, 'no provider call at zero credit');

  const replay = await browserApi(page, `/profiles/${guest.profile_id}/ai/quiz`, 'POST', thirdBody);
  assert.equal(replay.status, 200, JSON.stringify(replay.body));
  assert.equal(replay.body.duplicate, true);
  assert.equal(providerState.calls, callsBefore, 'idempotent replay needs no provider call');
  allocation = await state.sql`select granted_units, debited_units, reserved_units from flamquiz.guest_ai_allocations where account_id = ${guest.owner_account_id}`;
  assert.deepEqual(allocation[0], { granted_units: 3, debited_units: 3, reserved_units: 0 });
  const completed = await state.sql`select count(*)::int as n from flamquiz.ai_generations where profile_id = ${guest.profile_id} and status = 'completed'`;
  assert.equal(completed[0].n, 3);
  const usage = await state.sql`select debited_units, reserved_units from flamquiz.profile_ai_usage where profile_id = ${guest.profile_id}`;
  assert.deepEqual(usage[0], { debited_units: 3, reserved_units: 0 }, 'M168 metrics remain coherent but are not the guest authority');
  assertCleanBrowser(entry);
});

test('P9-R2 L3 : assainissement fail-closed, zéro effet SQL sur refus et octets provider assainis', async t => {
  const entry = await newAppContext(t, 'p9-r2-photo');
  const page = entry.page;
  const displayName = `Invité P9-R2 ${randomUUID()}`;
  await startGuest(page, displayName);
  const guest = await guestRow(displayName);
  await page.locator('#open-guest-game').click();
  await page.locator('[data-screen=child-space]').waitFor({ timeout: 40000 });
  const frame = await gameFrame(page, entry);
  const game = page.frames().find(candidate => candidate.url().includes('/legacy/index.html'));
  assert.ok(game);
  await game.evaluate(() => {
    const originalSample = sample;
    window.__p9r2SampleCalls = 0;
    sample = {
      json(...args) {
        window.__p9r2SampleCalls += 1;
        return originalSample.json(...args);
      }
    };
  });
  const aiPosts = [];
  const onRequest = request => {
    if (request.method() === 'POST' && /\/profiles\/[0-9a-f-]+\/ai\/quiz$/.test(new URL(request.url()).pathname)) {
      aiPosts.push(request.url());
    }
  };
  page.on('request', onRequest);
  t.after(() => page.off('request', onRequest));
  const providerCallsBefore = providerState.calls;
  const resetEvidence = async () => {
    aiPosts.length = 0;
    await game.evaluate(() => { window.__p9r2SampleCalls = 0; });
  };
  const assertNoGeneration = async () => {
    assert.equal(await game.evaluate(() => window.__p9r2SampleCalls), 0, 'sample.json must not be called');
    assert.deepEqual(aiPosts, [], 'no generation POST must be emitted');
    assert.equal(providerState.calls, providerCallsBefore, 'no provider call must be emitted');
    const evidence = await state.sql`
      select
        (select count(*)::int from flamquiz.ai_generations where profile_id = ${guest.profile_id}) as generations,
        (select coalesce(sum(debited_units), 0)::int from flamquiz.profile_ai_usage where profile_id = ${guest.profile_id}) as debited,
        (select coalesce(sum(reserved_units), 0)::int from flamquiz.profile_ai_usage where profile_id = ${guest.profile_id}) as reserved
    `;
    assert.deepEqual(evidence[0], { generations: 0, debited: 0, reserved: 0 });
    const allocation = await state.sql`
      select debited_units, reserved_units from flamquiz.guest_ai_allocations
      where account_id = ${guest.owner_account_id}
    `;
    assert.deepEqual(allocation[0], { debited_units: 0, reserved_units: 0 });
  };
  const clearSelectedPhotos = async () => {
    await backToGameHome(frame);
    await game.evaluate(() => {
      for (const photo of enAttente) URL.revokeObjectURL(photo.url);
      enAttente.length = 0;
    });
  };
  const submitRejected = async files => {
    await clearSelectedPhotos();
    await frame.locator('input[type=file]').setInputFiles(files);
    await frame.getByText('Lancer la création').dispatchEvent('click');
    try {
      await frame.getByText(/Une photo n’a pas pu être lue/).waitFor({ timeout: 30000 });
    } catch (error) {
      const body = await frame.locator('body').innerText();
      const sampleCalls = await game.evaluate(() => window.__p9r2SampleCalls);
      throw new Error(`image_rejected not shown: ${body.slice(0, 1000)} — sampleCalls=${sampleCalls} — aiPosts=${aiPosts.length}`);
    }
    await assertNoGeneration();
  };
  const validPng = await makeLessonPng(page, 'Leçon P9-R2 valide');

  await resetEvidence();
  await game.evaluate(() => {
    window.__p9r2OriginalToBlob = HTMLCanvasElement.prototype.toBlob;
    HTMLCanvasElement.prototype.toBlob = function (callback) { callback(null); };
  });
  await submitRejected([{ name: 'toblob-null.png', mimeType: 'image/png', buffer: validPng }]);
  await game.evaluate(() => {
    HTMLCanvasElement.prototype.toBlob = window.__p9r2OriginalToBlob;
    delete window.__p9r2OriginalToBlob;
  });

  await resetEvidence();
  await game.evaluate(() => {
    window.__p9r2OriginalCreateImageBitmap = window.createImageBitmap;
    window.createImageBitmap = async () => { throw new DOMException('rejected', 'EncodingError'); };
  });
  await submitRejected([{ name: 'decode-failure.png', mimeType: 'image/png', buffer: validPng }]);
  await game.evaluate(() => {
    window.createImageBitmap = window.__p9r2OriginalCreateImageBitmap;
    delete window.__p9r2OriginalCreateImageBitmap;
  });

  await resetEvidence();
  await submitRejected([
    { name: 'valide.png', mimeType: 'image/png', buffer: validPng },
    { name: 'corrompue.png', mimeType: 'image/png', buffer: Buffer.from('not an image') }
  ]);

  const original = await makeLessonJpegWithExif(page, 'Leçon P9-R2 EXIF');
  assert.equal(hasExifApp1(original), true);
  assert.equal(original.includes(Buffer.from(GPS_MARKER)), true);
  await resetEvidence();
  await clearSelectedPhotos();
  await createQuizViaUi(frame, { name: 'exif-gps.jpg', mimeType: 'image/jpeg', buffer: original });
  await frame.getByText('Quiz prêt').waitFor({ timeout: 90000 });
  assert.equal(await game.evaluate(() => window.__p9r2SampleCalls), 1);
  assert.equal(aiPosts.length, 1);
  assert.equal(providerState.calls, providerCallsBefore + 1);
  assert.equal(providerState.lastImageMetadata.length, 1);
  const metadata = providerState.lastImageMetadata[0];
  assert.equal(metadata.mediaType, 'image/jpeg');
  assert.equal(metadata.jpegSignature, true);
  assert.equal(metadata.hasExif, false);
  assert.equal(metadata.hasGpsMarker, false);
  assert.ok(metadata.size > 0);
  assert.notEqual(metadata.sha256, createHash('sha256').update(original).digest('hex'));
  const completed = await state.sql`
    select count(*)::int as n from flamquiz.ai_generations
    where profile_id = ${guest.profile_id} and status = 'completed'
  `;
  assert.equal(completed[0].n, 1);
  const allocation = await state.sql`
    select debited_units, reserved_units from flamquiz.guest_ai_allocations
    where account_id = ${guest.owner_account_id}
  `;
  assert.deepEqual(allocation[0], { debited_units: 1, reserved_units: 0 });
  const usage = await state.sql`
    select debited_units, reserved_units from flamquiz.profile_ai_usage
    where profile_id = ${guest.profile_id}
  `;
  assert.deepEqual(usage[0], { debited_units: 1, reserved_units: 0 });
  assertCleanBrowser(entry);
});

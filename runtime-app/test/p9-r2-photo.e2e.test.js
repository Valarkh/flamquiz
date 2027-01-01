import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { savePhotoEvidence, watchTransmissions } from './p9-r2-evidence.js';

const ORIGIN = 'http://127.0.0.1:4173';
const FAMILY_ID = '11111111-1111-4111-8111-111111111111';
const PROFILE_ID = '22222222-2222-4222-8222-222222222222';
const USER_ID = '33333333-3333-4333-8333-333333333333';
const GPS_MARKER = 'P9R2_GPS_SECRET_48_8566_2_3522';

async function makeCanvasImage(page, type = 'image/png', width = 640, height = 400) {
  const dataUrl = await page.evaluate(({ type, width, height }) => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, width, height);
    context.fillStyle = '#000000';
    context.font = '28px sans-serif';
    context.fillText('Leçon synthétique P9-R2', 40, 80);
    context.fillText('1/2 + 1/4 = 3/4', 40, 140);
    return canvas.toDataURL(type, 0.85);
  }, { type, width, height });
  return Buffer.from(dataUrl.split(',')[1], 'base64');
}

function addExifGps(jpeg) {
  const payload = Buffer.concat([Buffer.from('Exif\0\0', 'binary'), Buffer.from(GPS_MARKER)]);
  const segment = Buffer.alloc(4 + payload.length);
  segment.writeUInt16BE(0xffe1, 0);
  segment.writeUInt16BE(payload.length + 2, 2);
  payload.copy(segment, 4);
  return Buffer.concat([jpeg.subarray(0, 2), segment, jpeg.subarray(2)]);
}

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

async function sanitizeInBrowser(page, input, type) {
  return await page.evaluate(async ({ base64, type }) => {
    const { sanitizeImage } = await import('/shared/image-sanitizer.js');
    const bytes = Uint8Array.from(atob(base64), character => character.charCodeAt(0));
    const original = new Blob([bytes], { type });
    const output = await sanitizeImage(original);
    const outputBytes = new Uint8Array(await output.arrayBuffer());
    let binary = '';
    for (let offset = 0; offset < outputBytes.length; offset += 0x8000) {
      binary += String.fromCharCode(...outputBytes.subarray(offset, offset + 0x8000));
    }
    const bitmap = await createImageBitmap(output);
    const dimensions = { width: bitmap.width, height: bitmap.height };
    bitmap.close();
    return {
      base64: btoa(binary),
      type: output.type,
      size: output.size,
      sameObject: output === original,
      dimensions
    };
  }, { base64: input.toString('base64'), type });
}

test('L2 module réel Chromium : JPEG, PNG, dimensions et suppression EXIF/GPS', async t => {
  const browser = await chromium.launch({ headless: true });
  t.after(() => browser.close());
  const page = await browser.newPage();
  await page.route('**/runtime-config.json', route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({
      schemaVersion: 1,
      api: { baseUrl: 'http://127.0.0.1:43229' },
      supabase: { url: 'http://localhost:54321', anonKey: 'sb_publishable_test_key' },
      ai: { provider: 'unconfigured' }
    })
  }));
  await page.goto(ORIGIN);

  for (const type of ['image/jpeg', 'image/png']) {
    await t.test(`L2 ${type} valide est réencodé en JPEG`, async () => {
      const input = await makeCanvasImage(page, type, 640, 400);
      const result = await sanitizeInBrowser(page, input, type);
      const output = Buffer.from(result.base64, 'base64');
      assert.equal(result.type, 'image/jpeg');
      assert.equal(result.sameObject, false);
      assert.ok(result.size > 0);
      assert.deepEqual(result.dimensions, { width: 640, height: 400 });
      assert.equal(output[0], 0xff);
      assert.equal(output[1], 0xd8);
      assert.equal(output[2], 0xff);
      assert.equal(output[output.length - 2], 0xff);
      assert.equal(output[output.length - 1], 0xd9);
    });
  }

  await t.test('L2 une grande image est limitée à 1600 px', async () => {
    const input = await makeCanvasImage(page, 'image/png', 2000, 1000);
    const result = await sanitizeInBrowser(page, input, 'image/png');
    assert.deepEqual(result.dimensions, { width: 1600, height: 800 });
  });

  await t.test('L2 une petite image n’est pas agrandie', async () => {
    const input = await makeCanvasImage(page, 'image/png', 320, 200);
    const result = await sanitizeInBrowser(page, input, 'image/png');
    assert.deepEqual(result.dimensions, { width: 320, height: 200 });
  });

  await t.test('L2 les marqueurs EXIF/GPS injectés sont absents des octets de sortie', async () => {
    const jpeg = await makeCanvasImage(page, 'image/jpeg', 800, 600);
    const input = addExifGps(jpeg);
    assert.equal(hasExifApp1(input), true);
    assert.equal(input.includes(Buffer.from(GPS_MARKER)), true);
    const result = await sanitizeInBrowser(page, input, 'image/jpeg');
    const output = Buffer.from(result.base64, 'base64');
    assert.equal(hasExifApp1(output), false);
    assert.equal(output.includes(Buffer.from(GPS_MARKER)), false);
    assert.equal(output.includes(Buffer.from('Exif\0\0', 'binary')), false);
    assert.notEqual(
      createHash('sha256').update(output).digest('hex'),
      createHash('sha256').update(input).digest('hex')
    );
  });
});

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

async function openFailureDiagnostics(t, page, details, error) {
  const artifactDir = process.env.E2E_ARTIFACT_DIR || '/tmp/p9r2-artifacts';
  mkdirSync(artifactDir, { recursive: true });
  const stem = t.name.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').slice(0, 80) || 'open-legacy-flow';
  const screenshot = join(artifactDir, `${stem}.png`);
  await page.screenshot({ path: screenshot, fullPage: true }).catch(() => {});
  const worker = await page.evaluate(() => ({
    controlled: Boolean(navigator.serviceWorker?.controller),
    controller: navigator.serviceWorker?.controller?.scriptURL || null
  })).catch(() => null);
  if (worker?.controller) worker.controller = diagnosticUrl(worker.controller);
  return {
    cause: error.message,
    pageErrors: details.pageErrors,
    aiPosts: details.aiPosts.map(diagnosticUrl),
    httpErrors: details.httpErrors,
    frames: page.frames().map(frame => diagnosticUrl(frame.url())),
    bodyText: await page.evaluate(() => (document.body?.innerText || '').slice(0, 3000)).catch(() => 'lecture impossible'),
    serviceWorker: worker,
    screenshot
  };
}

async function openNativeFlow(t, initScript = null) {
  const browser = await chromium.launch({ headless: true });
  t.after(() => browser.close());
  const page = await browser.newPage();
  const validPng = await makeCanvasImage(page);
  if (initScript) await page.addInitScript(initScript);
  const aiPosts = [];
  const pageErrors = [];
  const httpErrors = [];
  const transmissions = watchTransmissions(page);
  const details = { aiPosts, pageErrors, httpErrors };
  page.on('pageerror', error => pageErrors.push(error.message));
  page.on('response', response => {
    if (response.status() >= 400) {
      void httpErrorDescription(response).then(description => httpErrors.push(description));
    }
  });
  page.on('request', request => {
    if (request.method() === 'POST' && /\/profiles\/[0-9a-f-]+\/ai\/quiz$/.test(new URL(request.url()).pathname)) {
      aiPosts.push(request.url());
    }
  });
  await page.route('**/runtime-config.json', route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({
      schemaVersion: 1,
      api: { baseUrl: 'http://127.0.0.1:43229' },
      supabase: { url: 'http://localhost:54321', anonKey: 'sb_publishable_test_key' },
      ai: { provider: 'server' }
    })
  }));
  await page.route('**/auth/v1/token*', route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({
      access_token: 'test-access-token', token_type: 'bearer', expires_in: 3600,
      expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: 'test-refresh-token',
      user: {
        id: USER_ID, aud: 'authenticated', role: 'authenticated', email: 'parent@example.test',
        app_metadata: { provider: 'email', providers: ['email'] }, user_metadata: {}, identities: [],
        created_at: '2026-01-01T00:00:00.000Z'
      }
    })
  }));
  await page.route('**/devices/enroll', route => route.fulfill({
    status: 201, contentType: 'application/json', body: JSON.stringify({ ok: true, deviceId: 'device-p9-r2' })
  }));
  await page.route('**/family/snapshot', route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({
      ok: true,
      snapshot: {
        source: 'server', scope: { type: 'family', familyId: FAMILY_ID }, revision: 1, payloadHash: 'test',
        data: {
          familyId: FAMILY_ID,
          profiles: [{ profileId: PROFILE_ID, displayName: 'Lina', status: 'active', level: '6e', pinEnabled: false, pinRevision: 0 }]
        }
      }
    })
  }));
  await page.route(`**/profiles/${PROFILE_ID}/documents`, route => route.fulfill({
    status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, documents: [] })
  }));
  await page.route('**/profiles/*/snapshot**', route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({
      ok: true,
      snapshot: { source: 'server', scope: { type: 'profile', familyId: FAMILY_ID, profileId: PROFILE_ID }, revision: 0, data: {}, payloadHash: 'test' }
    })
  }));
  await page.route('**/profiles/*/ai/quota', route => route.fulfill({
    status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, quota: { kind: 'profile_period' } })
  }));
  await page.route('**/profiles/*/ai/quiz', route => route.fulfill({
    status: 500, contentType: 'application/json', body: JSON.stringify({ ok: false, code: 'UNEXPECTED_GENERATION' })
  }));
  await page.goto(ORIGIN);
  await page.locator('#auth-form input[name=email]').fill('parent@example.test');
  await page.locator('#auth-form input[name=password]').fill('test-password-123');
  await page.locator('#auth-submit').click();
  await page.getByRole('button', { name: 'Ouvrir Flam’Quiz' }).waitFor({ timeout: 30000 });
  await page.getByRole('button', { name: 'Ouvrir Flam’Quiz' }).click();
  await page.locator('[data-screen=child-space]').waitFor({ timeout: 30000 });
  try {
    await page.locator('[data-photo-creation] [data-photo-input]').waitFor({ timeout: 30000 });
  } catch (error) {
    const diagnostics = await openFailureDiagnostics(t, page, details, error);
    throw new Error(`formulaire photo natif indisponible — ${JSON.stringify(diagnostics)}`);
  }
  assert.equal(await page.locator('iframe.game-frame').count(), 0, 'la création photo native ne doit pas utiliser d’iframe');
  return { page, aiPosts, pageErrors, validPng, transmissions, submittedFiles: [] };
}

async function submitPhotos(flow, files) {
  flow.submittedFiles = files;
  await flow.page.locator('[data-photo-input]').setInputFiles(files);
  await flow.page.locator('[data-photo-state="invalid"]').waitFor({ timeout: 30000 });
  assert.equal(await flow.page.locator('[data-photo-generate]').isDisabled(), true);
  await flow.page.locator('[data-photo-generate]').dispatchEvent('click');
  await flow.page.getByText(/Une photo n’a pas pu être lue/).waitFor({ timeout: 30000 });
}

async function assertNoGeneration(flow, forbiddenText = null) {
  assert.deepEqual(flow.aiPosts, [], 'aucun POST de génération ne doit être émis');
  assert.deepEqual(flow.pageErrors, []);
  const pending = await flow.page.evaluate(() => Object.keys(localStorage).filter(key => key.startsWith('flamquiz.ai-pending.')));
  assert.deepEqual(pending, [], 'aucune intention IA ne doit être créée');
  for (const file of flow.submittedFiles) {
    for (const transmission of flow.transmissions) {
      assert.equal(transmission.body.includes(file.buffer), false, `l’original ${file.name} ne doit pas être transmis`);
    }
  }
  for (const transmission of flow.transmissions) {
    assert.equal(transmission.body.includes(Buffer.from(GPS_MARKER)), false, 'aucun marqueur EXIF/GPS ne doit être transmis');
  }
  const body = await flow.page.locator('body').innerText();
  if (forbiddenText) assert.ok(!body.includes(forbiddenText), 'le nom du fichier ne doit pas fuiter dans le message');
  assert.ok(!body.includes('createImageBitmap'));
  assert.ok(!body.includes('toBlob'));
}

test('L2 toBlob null : le vrai parcours natif n’émet ni intention ni API', async t => {
  const flow = await openNativeFlow(t, () => {
    HTMLCanvasElement.prototype.toBlob = function (callback) { callback(null); };
  });
  await submitPhotos(flow, [{ name: 'toblob-null.png', mimeType: 'image/png', buffer: flow.validPng }]);
  await assertNoGeneration(flow, 'toblob-null.png');
  await savePhotoEvidence(flow.page, 'native-toblob-null', { state: 'invalid', aiPosts: 0, pending: 0 });
});

test('L2 échec createImageBitmap : aucun original ni appel de génération', async t => {
  const flow = await openNativeFlow(t, () => {
    window.createImageBitmap = async () => { throw new DOMException('rejected', 'EncodingError'); };
  });
  await submitPhotos(flow, [{ name: 'decode-failure.png', mimeType: 'image/png', buffer: flow.validPng }]);
  await assertNoGeneration(flow, 'decode-failure.png');
  await savePhotoEvidence(flow.page, 'native-create-image-bitmap-rejected', { state: 'invalid', aiPosts: 0, pending: 0 });
});

test('L2 plusieurs photos avec une seule corrompue : aucun envoi partiel', async t => {
  const flow = await openNativeFlow(t);
  await submitPhotos(flow, [
    { name: 'valide.png', mimeType: 'image/png', buffer: flow.validPng },
    { name: 'corrompue.png', mimeType: 'image/png', buffer: Buffer.from('not an image') }
  ]);
  await assertNoGeneration(flow, 'corrompue.png');
  await savePhotoEvidence(flow.page, 'native-multiple-corrupted', { state: 'invalid', aiPosts: 0, pending: 0 });
});

test('L2 parcours natif — sélection multiple, aperçus et retrait sans génération', async t => {
  const flow = await openNativeFlow(t);
  const input = flow.page.locator('[data-photo-input]');
  assert.equal(await input.evaluate(element => element.multiple), true);
  for (const type of ['image/jpeg', 'image/png', 'image/webp']) {
    assert.ok((await input.getAttribute('accept')).split(',').includes(type));
  }
  assert.equal(await flow.page.locator('iframe.game-frame').count(), 0);
  const files = [
    { name: 'lecon-1.png', mimeType: 'image/png', buffer: flow.validPng },
    { name: 'lecon-2.png', mimeType: 'image/png', buffer: await makeCanvasImage(flow.page) }
  ];
  flow.submittedFiles = files;
  await input.setInputFiles(files);
  await flow.page.locator('[data-photo-state="ready"]').waitFor({ timeout: 30000 });
  assert.equal(await flow.page.locator('[data-photo-preview]').count(), 2);
  await flow.page.waitForFunction(() => {
    const images = [...document.querySelectorAll('[data-photo-preview] img')];
    return images.length === 2 && images.every(image => image.complete && image.naturalWidth > 0);
  });
  assert.equal(await flow.page.locator('[data-photo-generate]').isDisabled(), false);
  await savePhotoEvidence(flow.page, 'native-selection-multiple', { state: 'ready', previews: 2, aiPosts: 0 });

  await flow.page.getByRole('button', { name: 'Retirer la photo 1', exact: true }).click();
  await flow.page.locator('[data-photo-state="ready"]').waitFor({ timeout: 30000 });
  assert.equal(await flow.page.locator('[data-photo-preview]').count(), 1);
  await flow.page.getByRole('button', { name: 'Retirer la photo 1', exact: true }).click();
  await flow.page.locator('[data-photo-state="idle"]').waitFor({ timeout: 30000 });
  assert.equal(await flow.page.locator('[data-photo-preview]').count(), 0);
  assert.equal(await flow.page.locator('[data-photo-generate]').isDisabled(), true);
  await assertNoGeneration(flow);
});

test('L2 parcours natif — maximum trois photos, erreur de sélection et récupération par retrait', async t => {
  const flow = await openNativeFlow(t);
  const input = flow.page.locator('[data-photo-input]');
  const four = Array.from({ length: 4 }, (_, index) => ({ name: `lecon-${index + 1}.png`, mimeType: 'image/png', buffer: flow.validPng }));
  flow.submittedFiles = four;
  await input.setInputFiles(four);
  await flow.page.locator('[data-photo-state="invalid"]').waitFor({ timeout: 30000 });
  assert.equal(await flow.page.locator('[data-photo-preview]').count(), 0);
  assert.match(await flow.page.locator('[data-photo-status]').innerText(), /Trois photos maximum/);
  assert.equal(await flow.page.locator('[data-photo-generate]').isDisabled(), true);
  await assertNoGeneration(flow, 'lecon-4.png');

  const three = four.slice(0, 3);
  flow.submittedFiles = three;
  await input.setInputFiles(three);
  await flow.page.locator('[data-photo-state="ready"]').waitFor({ timeout: 30000 });
  assert.equal(await flow.page.locator('[data-photo-preview]').count(), 3);
  assert.equal(await flow.page.locator('[data-photo-generate]').isDisabled(), false);
  await savePhotoEvidence(flow.page, 'native-limit-three', { state: 'ready', previews: 3, aiPosts: 0 });

  const extra = { name: 'extra.png', mimeType: 'image/png', buffer: flow.validPng };
  flow.submittedFiles = [...three, extra];
  await input.setInputFiles([extra]);
  await flow.page.locator('[data-photo-state="invalid"]').waitFor({ timeout: 30000 });
  assert.equal(await flow.page.locator('[data-photo-preview]').count(), 3);
  assert.equal(await flow.page.locator('[data-photo-generate]').isDisabled(), true);
  await flow.page.getByRole('button', { name: 'Retirer la photo 1', exact: true }).click();
  await flow.page.locator('[data-photo-state="ready"]').waitFor({ timeout: 30000 });
  assert.equal(await flow.page.locator('[data-photo-preview]').count(), 2);
  assert.equal(await flow.page.locator('[data-photo-generate]').isDisabled(), false);
  await assertNoGeneration(flow, 'extra.png');
});

test('L2 parcours natif — type MIME invalide refusé sans transmission de l’original', async t => {
  const flow = await openNativeFlow(t);
  await submitPhotos(flow, [{ name: 'lecon.txt', mimeType: 'text/plain', buffer: flow.validPng }]);
  await assertNoGeneration(flow, 'lecon.txt');
});

test('L2 parcours natif — dimension source excessive refusée sans génération', async t => {
  const flow = await openNativeFlow(t);
  const oversized = await makeCanvasImage(flow.page, 'image/png', 12001, 10);
  await submitPhotos(flow, [{ name: 'dimension.png', mimeType: 'image/png', buffer: oversized }]);
  await assertNoGeneration(flow, 'dimension.png');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { savePhotoEvidence, watchTransmissions } from './p9-r2-evidence.js';

const ORIGIN = 'http://127.0.0.1:4173';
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
    context.fillText('Leçon synthétique P9-R2 legacy', 40, 80);
    context.fillText('1/2 + 1/4 = 3/4', 40, 140);
    return canvas.toDataURL(type, 0.85);
  }, { type, width, height });
  return Buffer.from(dataUrl.split(',')[1], 'base64');
}

async function openLegacyFlow(t, initScript = null) {
  const browser = await chromium.launch({ headless: true });
  t.after(() => browser.close());
  const page = await browser.newPage();
  const validPng = await makeCanvasImage(page);
  const aiPosts = [];
  const pageErrors = [];
  const transmissions = watchTransmissions(page);
  page.on('pageerror', error => pageErrors.push(error.message));
  page.on('request', request => {
    if (request.method() === 'POST' && /\/profiles\/[0-9a-f-]+\/ai\/quiz$/.test(new URL(request.url()).pathname)) {
      aiPosts.push(request.url());
    }
  });
  await page.addInitScript(() => {
    window.__p9r2SampleCalls = 0;
    window.__p9r2SamplePayloadCount = 0;
    const sample = {
      json(...args) {
        window.__p9r2SampleCalls += 1;
        window.__p9r2SamplePayloadCount += args.length;
        return Promise.reject(new Error('UNEXPECTED_GENERATION'));
      }
    };
    window.__FLAMQUIZ_COMPAT__ = { use: name => name === 'sample' ? sample : null };
  });
  if (initScript) await page.addInitScript(initScript);
  await page.goto(`${ORIGIN}/legacy/index.html`, { waitUntil: 'domcontentloaded' });
  const input = page.locator('label.creerq input[type=file]');
  await input.waitFor({ timeout: 30000 });
  assert.equal(await page.evaluate(() => window.parent === window), true, 'le legacy doit être standalone');
  assert.equal(await page.locator('iframe.game-frame').count(), 0);
  return { page, input, validPng, aiPosts, pageErrors, transmissions, submittedFiles: [] };
}

async function submitPhotos(flow, files) {
  flow.submittedFiles = files;
  await flow.input.setInputFiles(files);
  const generate = flow.page.getByRole('button', { name: 'Lancer la création', exact: true });
  await generate.waitFor({ state: 'visible', timeout: 30000 });
  assert.equal(await generate.isDisabled(), false);
  await generate.click();
  await flow.page.getByText(/Une photo n’a pas pu être lue/).waitFor({ timeout: 30000 });
}

async function assertNoGeneration(flow, forbiddenText = null) {
  assert.equal(await flow.page.evaluate(() => window.__p9r2SampleCalls), 0, 'sample.json ne doit pas être appelé');
  assert.equal(await flow.page.evaluate(() => window.__p9r2SamplePayloadCount), 0, 'aucun payload ne doit atteindre sample.json');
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

test('L2 legacy standalone — sélection multiple, aperçus et retrait sans génération', async t => {
  const flow = await openLegacyFlow(t);
  assert.equal(await flow.input.evaluate(element => element.multiple), true);
  assert.equal(await flow.input.getAttribute('accept'), 'image/*');
  const files = [
    { name: 'legacy-1.png', mimeType: 'image/png', buffer: flow.validPng },
    { name: 'legacy-2.png', mimeType: 'image/png', buffer: await makeCanvasImage(flow.page) }
  ];
  flow.submittedFiles = files;
  await flow.input.setInputFiles(files);
  await flow.page.waitForFunction(() => document.querySelectorAll('.ph-liste figure').length === 2);
  assert.match(await flow.page.locator('text=Photos choisies : 2/3').innerText(), /2\/3/);
  const generate = flow.page.getByRole('button', { name: 'Lancer la création', exact: true });
  assert.equal(await generate.isVisible(), true);
  assert.equal(await generate.isDisabled(), false);
  await flow.page.waitForFunction(() => {
    const images = [...document.querySelectorAll('.ph-liste figure img')];
    return images.length === 2 && images.every(image => image.complete && image.naturalWidth > 0);
  });
  await savePhotoEvidence(flow.page, 'legacy-selection-multiple', { previews: 2, sampleCalls: 0 });

  await flow.page.getByRole('button', { name: 'Retirer la photo 1', exact: true }).click();
  await flow.page.waitForFunction(() => document.querySelectorAll('.ph-liste figure').length === 1);
  await flow.page.getByRole('button', { name: 'Retirer la photo 1', exact: true }).click();
  await flow.page.waitForFunction(() => document.querySelectorAll('.ph-liste figure').length === 0);
  assert.equal(await generate.isHidden(), true);
  await assertNoGeneration(flow);
});

test('L2 legacy standalone — maximum trois photos puis retrait et nouvel ajout', async t => {
  const flow = await openLegacyFlow(t);
  const four = Array.from({ length: 4 }, (_, index) => ({ name: `legacy-${index + 1}.png`, mimeType: 'image/png', buffer: flow.validPng }));
  flow.submittedFiles = four;
  await flow.input.setInputFiles(four);
  await flow.page.waitForFunction(() => document.querySelectorAll('.ph-liste figure').length === 3);
  assert.match(await flow.page.locator('.ph-alerte').innerText(), /3 photos maximum/);
  assert.equal(await flow.page.locator('.ph-alerte').isVisible(), true);
  await savePhotoEvidence(flow.page, 'legacy-limit-three', { previews: 3, sampleCalls: 0 });

  await flow.page.getByRole('button', { name: 'Retirer la photo 1', exact: true }).click();
  await flow.page.waitForFunction(() => document.querySelectorAll('.ph-liste figure').length === 2);
  const extra = { name: 'legacy-extra.png', mimeType: 'image/png', buffer: flow.validPng };
  flow.submittedFiles = [...four, extra];
  await flow.input.setInputFiles([extra]);
  await flow.page.waitForFunction(() => document.querySelectorAll('.ph-liste figure').length === 3);
  assert.equal(await flow.page.locator('.ph-alerte').isHidden(), true);
  await assertNoGeneration(flow, 'legacy-extra.png');
});

test('L2 legacy standalone toBlob null — aucun sample.json, POST ou original transmis', async t => {
  const flow = await openLegacyFlow(t, () => {
    HTMLCanvasElement.prototype.toBlob = function (callback) { callback(null); };
  });
  await submitPhotos(flow, [{ name: 'legacy-toblob-null.png', mimeType: 'image/png', buffer: flow.validPng }]);
  await assertNoGeneration(flow, 'legacy-toblob-null.png');
  await savePhotoEvidence(flow.page, 'legacy-toblob-null', { sampleCalls: 0, aiPosts: 0, pending: 0 });
});

test('L2 legacy standalone createImageBitmap en échec — aucun original ni génération', async t => {
  const flow = await openLegacyFlow(t, () => {
    window.createImageBitmap = async () => { throw new DOMException('rejected', 'EncodingError'); };
  });
  await submitPhotos(flow, [{ name: 'legacy-decode-failure.png', mimeType: 'image/png', buffer: flow.validPng }]);
  await assertNoGeneration(flow, 'legacy-decode-failure.png');
  await savePhotoEvidence(flow.page, 'legacy-create-image-bitmap-rejected', { sampleCalls: 0, aiPosts: 0, pending: 0 });
});

test('L2 legacy standalone — plusieurs photos avec une corrompue : aucun envoi partiel', async t => {
  const flow = await openLegacyFlow(t);
  await submitPhotos(flow, [
    { name: 'legacy-valide.png', mimeType: 'image/png', buffer: flow.validPng },
    { name: 'legacy-corrompue.png', mimeType: 'image/png', buffer: Buffer.from('not an image') }
  ]);
  await assertNoGeneration(flow, 'legacy-corrompue.png');
  await savePhotoEvidence(flow.page, 'legacy-multiple-corrupted', { sampleCalls: 0, aiPosts: 0, pending: 0 });
});

test('L2 legacy standalone — type MIME invalide refusé sans transmission', async t => {
  const flow = await openLegacyFlow(t);
  await submitPhotos(flow, [{ name: 'legacy-lecon.txt', mimeType: 'text/plain', buffer: flow.validPng }]);
  await assertNoGeneration(flow, 'legacy-lecon.txt');
});

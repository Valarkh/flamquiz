import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { startV4, routeHtml, login, collection } from './v4-helper.mjs';

const delay = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

async function waitFor(check, message, timeout = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    const value = await check();
    if (value) return value;
    await delay(100);
  }
  throw new Error(`timeout: ${message}`);
}

async function openPage(context, server, errors, expectedText) {
  const page = context.pages()[0] || await context.newPage();
  page.on('pageerror', (error) => errors.push(error.message));
  await routeHtml(page);
  await page.goto(server.baseUrl);
  await page.waitForFunction((text) => window.__flamquizLocal && document.body.innerText.includes(text), expectedText);
  return page;
}

test('V4 — profils enfants, isolation IndexedDB et redémarrage Chromium', { timeout: 300000 }, async () => {
  const server = await startV4();
  const profileDirectory = await mkdtemp(join(tmpdir(), 'flamquiz-v4-chromium-'));
  let context;
  try {
    const backend = await login(server.baseUrl, 'Alice', 'alice-pin');
    const backendDocuments = await collection(backend);
    const historical = await backendDocuments.doc('q-historique-001').get();
    const leaQuiz = { ...historical, id: 'q-v4-browser-lea', title: 'Quiz Lea navigateur' };
    context = await chromium.launchPersistentContext(profileDirectory, { headless: true, reducedMotion: 'reduce' });
    const errors = [];
    let page = await openPage(context, server, errors, 'Quiz historique fictif');
    assert.equal(await page.evaluate(() => window.__flamquizLocal.storageMode()), 'indexeddb');
    const aliceSession = await page.evaluate(() => window.__flamquizLocal.session());
    assert.equal(aliceSession.profile.pseudonym, 'Alice');
    assert.equal(aliceSession.legacyProfileId, 'profile-alice');

    const created = await page.evaluate(async () => await window.__flamquizLocal.createProfile({
      pseudonym: 'Lea', secret: 'lea-secret-123', avatar: '🦊', className: '6e'
    }));
    assert.equal(created.profile.pseudonym, 'Lea');
    assert.equal('secret' in created, false);
    await page.evaluate(async () => await window.__flamquizLocal.switchProfile('Lea', 'lea-secret-123'));
    const leaId = await page.evaluate(() => window.__flamquizLocal.user.id());
    assert.notEqual(leaId, 'profile-alice');
    const leaDocuments = await page.evaluate(async () => {
      const runtime = window.__flamquizLocal;
      const target = runtime.db.collection(`data/users/${await runtime.user.id()}`);
      return await target.all();
    });
    assert.equal(leaDocuments.find((document) => document.id === 'etoiles').name, 'Lea');
    assert.equal(leaDocuments.some((document) => document.id === historical.id), false);
    await page.evaluate(async (value) => {
      const runtime = window.__flamquizLocal;
      const target = runtime.db.collection(`data/users/${await runtime.user.id()}`);
      await target.doc(value.id).set(value);
    }, leaQuiz);

    await page.evaluate(async () => await window.__flamquizLocal.switchProfile('Alice', 'alice-pin'));
    assert.equal(await page.evaluate(() => window.__flamquizLocal.user.id()), 'profile-alice');
    const aliceDocuments = await page.evaluate(async () => {
      const runtime = window.__flamquizLocal;
      const target = runtime.db.collection(`data/users/${await runtime.user.id()}`);
      return await target.all();
    });
    assert.ok(aliceDocuments.some((document) => document.id === historical.id));
    assert.equal(aliceDocuments.some((document) => document.id === leaQuiz.id), false);

    await page.evaluate(async () => await window.__flamquizLocal.switchProfile('Lea', 'lea-secret-123'));
    assert.equal(await page.evaluate(() => window.__flamquizLocal.user.id()), leaId);
    await context.close();
    context = null;
    context = await chromium.launchPersistentContext(profileDirectory, { headless: true, reducedMotion: 'reduce' });
    page = await openPage(context, server, errors, 'Flam’Quiz');
    await waitFor(async () => await page.evaluate(() => saved.some((document) => document.id === 'q-v4-browser-lea')), 'quiz Lea rechargé');
    assert.equal(await page.evaluate(() => window.__flamquizLocal.user.id()), leaId);
    const restoredLeaDocuments = await page.evaluate(async () => {
      const runtime = window.__flamquizLocal;
      const target = runtime.db.collection(`data/users/${await runtime.user.id()}`);
      return await target.all();
    });
    assert.ok(restoredLeaDocuments.some((document) => document.id === leaQuiz.id));
    assert.equal(restoredLeaDocuments.some((document) => document.id === historical.id), false);

    await page.evaluate(async () => await window.__flamquizLocal.logout());
    const logoutError = await page.evaluate(async () => {
      try {
        await window.__flamquizLocal.session();
        return null;
      } catch (error) {
        return { code: error.code };
      }
    });
    assert.equal(logoutError.code, 'unauthorized');
    await page.evaluate(async () => await window.__flamquizLocal.login('Alice', 'alice-pin'));
    assert.equal(await page.evaluate(() => window.__flamquizLocal.user.id()), 'profile-alice');
    assert.deepEqual(errors, []);
  } finally {
    await context?.close();
    await rm(profileDirectory, { recursive: true, force: true });
    await server.cleanup();
  }
});

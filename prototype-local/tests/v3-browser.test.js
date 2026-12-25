import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { startV3, routeHtml, login, collection, apiLogin, api } from './v3-helper.mjs';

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

async function clickByLabel(page, label) {
  await page.waitForFunction((expected) =>
    [...document.querySelectorAll('.hit')].some((button) => button.getAttribute('aria-label') === expected), label);
  await page.evaluate((expected) => {
    const button = [...document.querySelectorAll('.hit')].find((entry) => entry.getAttribute('aria-label') === expected);
    button?.click();
  }, label);
}

async function openPage(context, server, errors) {
  const page = context.pages()[0] || await context.newPage();
  page.on('pageerror', (error) => errors.push(error.message));
  await routeHtml(page);
  await page.goto(server.baseUrl);
  await page.waitForFunction(() => document.body.innerText.includes('Quiz historique fictif'));
  const tip = page.getByRole('button', { name: /J’ai compris/ });
  if (await tip.count()) await tip.first().click();
  return page;
}

test('V3 — IndexedDB, redémarrage Chromium, cache hors ligne et rejeu', { timeout: 300000 }, async () => {
  const server = await startV3();
  const profileDirectory = await mkdtemp(join(tmpdir(), 'flamquiz-v3-chromium-'));
  let context;
  try {
    context = await chromium.launchPersistentContext(profileDirectory, { headless: true, reducedMotion: 'reduce' });
    const errors = [];
    let page = await openPage(context, server, errors);
    assert.equal(await page.evaluate(() => window.__flamquizLocal.storageMode()), 'indexeddb');
    assert.equal(await page.evaluate(() => window.__flamquizLocal.isPersistent()), true);
    const backend = await login(server.baseUrl, 'alice', 'alice-pin');
    const backendCollection = await collection(backend);
    const historical = await backendCollection.doc('q-historique-001').get();
    const legacyDocument = { ...historical, id: 'q-v3-legacy-outbox', title: 'Outbox V2 migrée' };
    await page.evaluate((value) => {
      localStorage.setItem('flamquiz.v2.outbox.profile-alice', JSON.stringify([{
        key: 'doc-v2-legacy',
        document: value,
        createdAt: new Date().toISOString()
      }]));
    }, legacyDocument);
    await page.reload();
    await page.waitForFunction(() => document.body.innerText.includes('Quiz historique fictif'));
    await waitFor(async () => await page.evaluate(() => window.__flamquizLocal.outboxSize()) === 0, 'outbox V2 migrée');
    assert.deepEqual(await backendCollection.doc(legacyDocument.id).get(), legacyDocument);
    assert.equal(await page.evaluate(() => localStorage.getItem('flamquiz.v2.outbox.profile-alice')), null);
    const pending = { ...historical, id: 'q-v3-idb-pending', title: 'Quiz IndexedDB pendant' };

    await page.route('**/api/documents', async (route) => {
      if (route.request().method() === 'POST') await route.abort();
      else await route.continue();
    });
    const saved = await page.evaluate(async (value) => await store(value), pending);
    assert.equal(saved, false);
    await waitFor(async () => await page.evaluate(() => window.__flamquizLocal.outboxSize()) === 1, 'outbox IndexedDB persistée');
    const localExport = await page.evaluate(() => window.__flamquizLocal.exportLocal());
    assert.equal(localExport.outbox.length, 1);
    assert.ok(localExport.documents.some((document) => document.id === pending.id));

    await page.unroute('**/api/documents');
    await context.setOffline(true);
    const offlineDocument = await page.evaluate(async (id) => {
      const runtime = window.__flamquizLocal;
      const target = runtime.db.collection(`data/users/${await runtime.user.id()}`);
      return await target.doc(id).get();
    }, pending.id);
    assert.equal(offlineDocument.title, pending.title);
    await context.setOffline(false);

    await context.close();
    context = null;
    context = await chromium.launchPersistentContext(profileDirectory, { headless: true, reducedMotion: 'reduce' });
    page = await openPage(context, server, errors);
    await waitFor(async () => await page.evaluate(() => window.__flamquizLocal.outboxSize()) === 0, 'outbox IndexedDB rejouée après redémarrage');
    assert.deepEqual(await backendCollection.doc(pending.id).get(), pending);
    const adminCookie = await apiLogin(server.baseUrl, 'admin', 'admin-pin');
    let exported = await api(server.baseUrl, '/api/export', { cookie: adminCookie });
    assert.equal(exported.data.data.documentOperations.filter((entry) => entry.documentId === pending.id).length, 1);

    const lostResponse = { ...historical, id: 'q-v3-idb-lost-response', title: 'Réponse IndexedDB perdue' };
    await page.route('**/api/documents', async (route) => {
      if (route.request().method() !== 'POST') {
        await route.continue();
        return;
      }
      await route.fetch();
      await route.fulfill({
        status: 503,
        contentType: 'application/json',
        body: JSON.stringify({ ok: false, code: 'temporary_unavailable', retryable: true })
      });
    });
    assert.equal(await page.evaluate(async (value) => await store(value), lostResponse), false);
    await waitFor(async () => await page.evaluate(() => window.__flamquizLocal.outboxSize()) === 1, 'réponse perdue conservée');
    await page.unroute('**/api/documents');
    await page.reload();
    await page.waitForFunction(() => document.body.innerText.includes('Quiz historique fictif'));
    await waitFor(async () => await page.evaluate(() => window.__flamquizLocal.outboxSize()) === 0, 'réponse perdue rejouée dans Chromium');
    assert.deepEqual(await backendCollection.doc(lostResponse.id).get(), lostResponse);
    exported = await api(server.baseUrl, '/api/export', { cookie: adminCookie });
    assert.equal(exported.data.data.documentOperations.filter((entry) => entry.documentId === lostResponse.id).length, 1);

    const restoredExport = await page.evaluate(() => window.__flamquizLocal.exportLocal());
    assert.equal(restoredExport.outbox.length, 0);
    assert.ok(restoredExport.documents.some((document) => document.id === lostResponse.id));
    await page.evaluate(async (value) => await window.__flamquizLocal.restoreLocal(value), restoredExport);
    assert.equal(await page.evaluate(() => window.__flamquizLocal.outboxSize()), 0);
    assert.deepEqual(errors, []);
  } finally {
    await context?.close();
    await rm(profileDirectory, { recursive: true, force: true });
    await server.cleanup();
  }
});

test('V3 — quiz, résultats et progression dans Chromium', { timeout: 240000 }, async () => {
  const server = await startV3();
  let browser;
  let context;
  try {
    browser = await chromium.launch({ headless: true });
    context = await browser.newContext({ reducedMotion: 'reduce' });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await routeHtml(page);
    await page.goto(server.baseUrl);
    await page.waitForFunction(() => document.body.innerText.includes('Quiz historique fictif'));
    const tip = page.getByRole('button', { name: /J’ai compris/ });
    if (await tip.count()) await tip.first().click();
    const backend = await login(server.baseUrl, 'alice', 'alice-pin');
    const backendCollection = await collection(backend);
    const historical = await backendCollection.doc('q-historique-001').get();
    const initialStars = await backendCollection.doc('etoiles').get();

    await page.getByRole('button', { name: 'Quiz historique fictif' }).first().click();
    for (let index = 0; index < historical.questions.length; index += 1) {
      const question = historical.questions[index];
      await clickByLabel(page, question.choices[question.answer]);
      await clickByLabel(page, index + 1 < historical.questions.length ? 'Question suivante' : 'Voir le score');
    }
    await page.waitForSelector('.finscore');
    assert.equal(await page.locator('.finscore').innerText(), '2 / 2');
    await waitFor(async () => (await backendCollection.doc('etoiles').get()).log.length === initialStars.log.length + 1, 'résultat historique V3');
    const afterHistorical = await backendCollection.doc('etoiles').get();
    assert.ok(afterHistorical.total > initialStars.total);
    assert.equal(afterHistorical.unknownFutureField, 'conserver');

    await page.reload();
    await page.waitForFunction(() => document.body.innerText.includes('Quiz historique fictif'));
    assert.equal((await backendCollection.doc('etoiles').get()).log.length, afterHistorical.log.length);

    await page.evaluate(async () => {
      await create([new File(['fixture fictive'], 'fixture.txt', { type: 'text/plain' })], '6e');
    });
    await page.waitForFunction(() => document.body.innerText.includes('Quiz prêt'));
    const generated = await waitFor(async () => {
      const all = await backendCollection.all();
      return all.find((document) => document.title === 'Quiz fictif local') || null;
    }, 'nouveau quiz V3');
    assert.equal(generated.questions.length, 8);
    await page.getByRole('button', { name: 'Retour à l’accueil' }).first().click();
    const generatedButton = page.locator('button').filter({ hasText: 'Quiz fictif local' }).first();
    await generatedButton.waitFor({ timeout: 15000 });
    await generatedButton.click();
    for (let index = 0; index < generated.questions.length; index += 1) {
      const question = generated.questions[index];
      await clickByLabel(page, question.choices[question.answer]);
      await clickByLabel(page, index + 1 < generated.questions.length ? 'Question suivante' : 'Voir le score');
    }
    await page.waitForSelector('.finscore');
    assert.equal(await page.locator('.finscore').innerText(), '8 / 8');
    await waitFor(async () => (await backendCollection.doc(generated.id).get()).best === 8, 'best score V3');
    const afterGenerated = await backendCollection.doc('etoiles').get();
    assert.equal(afterGenerated.log.length, afterHistorical.log.length + 1);
    await page.reload();
    await page.waitForFunction(() => document.body.innerText.includes('Quiz fictif local'));
    assert.equal((await backendCollection.doc('etoiles').get()).log.length, afterGenerated.log.length);
    assert.equal((await backendCollection.doc(generated.id).get()).best, 8);
    assert.deepEqual(errors, []);
  } finally {
    await context?.close();
    await browser?.close();
    await server.cleanup();
  }
});

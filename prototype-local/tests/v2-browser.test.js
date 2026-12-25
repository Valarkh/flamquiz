import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { startV2, routeHtml, login, collection, apiLogin, api } from './v2-helper.mjs';

const delay = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

async function waitFor(check, message, timeout = 12000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    const value = await check();
    if (value) return value;
    await delay(100);
  }
  throw new Error(`timeout: ${message}`);
}

test('V2 — outbox et génération dans la copie HTML Chromium', { timeout: 180000 }, async () => {
  const server = await startV2();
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

    await page.evaluate(async () => {
      await create([new File(['fixture fictive'], 'fixture.txt', { type: 'text/plain' })], '6e');
    });
    await page.waitForFunction(() => document.body.innerText.includes('Quiz prêt'));
    const backend = await login(server.baseUrl, 'alice', 'alice-pin');
    const documents = await collection(backend);
    const generated = await waitFor(async () => {
      const all = await documents.all();
      return all.find((document) => document.title === 'Quiz fictif local') || null;
    }, 'quiz V2 généré');
    assert.equal(generated.questions.length, 8);
    await waitFor(async () => await page.evaluate(() => window.__flamquizLocal.outboxSize()) === 0, 'outbox initial vide');

    const document = await page.evaluate(async () => {
      const runtime = window.__flamquizLocal;
      const collection = runtime.db.collection(`data/users/${await runtime.user.id()}`);
      const historical = await collection.doc('q-historique-001').get();
      return { ...historical, id: 'q-browser-outbox', title: 'Outbox navigateur' };
    });
    await page.route('**/api/documents', async (route) => {
      if (route.request().method() === 'POST') await route.abort();
      else await route.continue();
    });
    const saved = await page.evaluate(async (value) => await store(value), document);
    assert.equal(saved, false);
    await page.waitForFunction(() => document.body.innerText.includes('La sauvegarde a échoué'));
    assert.equal(await page.evaluate(() => window.__flamquizLocal.outboxSize()), 1);
    await page.unroute('**/api/documents');

    await page.reload();
    await page.waitForFunction(() => document.body.innerText.includes('Quiz historique fictif'));
    await waitFor(async () => await page.evaluate(() => window.__flamquizLocal.outboxSize()) === 0, 'outbox rechargé');
    assert.deepEqual(await documents.doc(document.id).get(), document);
    const adminCookie = await apiLogin(server.baseUrl, 'admin', 'admin-pin');
    const exported = await api(server.baseUrl, '/api/export', { cookie: adminCookie });
    assert.equal(exported.data.data.documentOperations.filter((entry) => entry.documentId === document.id).length, 1);
    assert.deepEqual(errors, []);
  } finally {
    await context?.close();
    await browser?.close();
    await server.cleanup();
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { startV1, routeHtml, login, collection, api, apiLogin } from './v1-helper.mjs';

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

async function dismissTip(page) {
  const button = page.getByRole('button', { name: /J’ai compris/ });
  if (await button.count()) await button.first().click();
}

async function startCreation(page) {
  await page.evaluate(() => {
    window.__v1Creation = create([new File(['fixture fictive'], 'fixture.txt', { type: 'text/plain' })], '6e');
  });
}

async function finishCreation(page) {
  await page.evaluate(() => window.__v1Creation);
}

test('V1 — annulation et concurrence dans Chromium', { timeout: 240000 }, async (t) => {
  const server = await startV1();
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
    await dismissTip(page);
    const backend = await login(server.baseUrl, 'alice', 'alice-pin');
    const documents = await collection(backend);
    const cookie = await apiLogin(server.baseUrl, 'alice', 'alice-pin');

    await t.test('retour pendant génération : aucun quiz tardif ni quota bloqué', async () => {
      const beforeDocuments = (await documents.all()).length;
      const beforeQuota = await api(server.baseUrl, '/api/quota', { cookie });
      await page.route('**/api/generations', async (route) => {
        await delay(500);
        await route.continue().catch(() => {});
      });
      await startCreation(page);
      await page.waitForFunction(() => document.body.innerText.includes('Analyse de ta leçon'));
      await page.getByRole('button', { name: /Retour/ }).first().click();
      await finishCreation(page);
      await page.unroute('**/api/generations');
      await page.waitForFunction(() => document.body.innerText.includes('Créer un quiz'));
      await delay(700);
      assert.equal((await documents.all()).length, beforeDocuments);
      const afterQuota = await api(server.baseUrl, '/api/quota', { cookie });
      assert.equal(afterQuota.data.quota.used, beforeQuota.data.quota.used);
      assert.equal(afterQuota.data.quota.reserved, 0);
      assert.doesNotMatch(await page.locator('body').innerText(), /Quiz prêt/);

      await page.evaluate(() => window.__flamquizLocal.setScenario('valid'));
      await startCreation(page);
      await page.waitForFunction(() => document.body.innerText.includes('Quiz prêt'));
      await finishCreation(page);
      assert.equal((await documents.all()).filter((document) => document.title === 'Quiz fictif local').length, 1);
    });

    await t.test('annulation proche de l’échéance : pas de résultat tardif', async () => {
      await page.evaluate(() => home());
      const beforeDocuments = (await documents.all()).length;
      const beforeQuota = await api(server.baseUrl, '/api/quota', { cookie });
      await page.evaluate(() => window.__flamquizLocal.setScenario('timeout'));
      const request = page.waitForRequest('**/api/generations');
      await startCreation(page);
      await request;
      await delay(75);
      await page.getByRole('button', { name: /Retour/ }).first().click();
      await finishCreation(page);
      await page.waitForFunction(() => document.body.innerText.includes('Créer un quiz'));
      await delay(250);
      assert.equal((await documents.all()).length, beforeDocuments);
      const afterQuota = await api(server.baseUrl, '/api/quota', { cookie });
      assert.equal(afterQuota.data.quota.used, beforeQuota.data.quota.used);
      assert.equal(afterQuota.data.quota.reserved, 0);
      assert.doesNotMatch(await page.locator('body').innerText(), /Quiz prêt/);
      await page.evaluate(() => window.__flamquizLocal.setScenario('valid'));
    });

    await t.test('annulation après validation serveur mais avant réponse : compensation complète', async () => {
      await page.evaluate(() => home());
      const beforeDocuments = (await documents.all()).length;
      const beforeQuota = await api(server.baseUrl, '/api/quota', { cookie });
      let fetched = false;
      await page.route('**/api/generations', async (route) => {
        const response = await route.fetch();
        fetched = true;
        await delay(300);
        await route.fulfill({ response }).catch(() => {});
      });
      await page.evaluate(() => window.__flamquizLocal.setScenario('valid'));
      await startCreation(page);
      await waitFor(() => fetched, 'réponse serveur reçue');
      await page.getByRole('button', { name: /Retour/ }).first().click();
      await finishCreation(page);
      await page.unroute('**/api/generations');
      await delay(400);
      assert.equal((await documents.all()).length, beforeDocuments);
      const afterQuota = await api(server.baseUrl, '/api/quota', { cookie });
      assert.equal(afterQuota.data.quota.used, beforeQuota.data.quota.used);
      assert.equal(afterQuota.data.quota.reserved, 0);
      assert.doesNotMatch(await page.locator('body').innerText(), /Quiz prêt/);
    });

    await t.test('clics rapides : une seule génération logique', async () => {
      await page.evaluate(() => home());
      const beforeDocuments = (await documents.all()).length;
      const beforeTitleCount = (await documents.all()).filter((document) => document.title === 'Quiz fictif local').length;
      const beforeQuota = await api(server.baseUrl, '/api/quota', { cookie });
      await page.evaluate(() => {
        window.__v1Clicks = Array.from({ length: 5 }, () =>
          create([new File(['fixture fictive'], 'fixture.txt', { type: 'text/plain' })], '6e')
        );
      });
      await page.waitForFunction(() => document.body.innerText.includes('Quiz prêt'));
      await page.evaluate(() => Promise.all(window.__v1Clicks));
      const afterDocuments = await documents.all();
      assert.equal(afterDocuments.length, beforeDocuments + 1);
      assert.equal(afterDocuments.filter((document) => document.title === 'Quiz fictif local').length, beforeTitleCount + 1);
      const afterQuota = await api(server.baseUrl, '/api/quota', { cookie });
      assert.equal(afterQuota.data.quota.used, beforeQuota.data.quota.used + 1);
      assert.equal(afterQuota.data.quota.reserved, 0);
    });

    await t.test('requêtes simultanées avec même clé : un quiz et une consommation', async () => {
      const beforeQuota = await api(server.baseUrl, '/api/quota', { cookie });
      const beforeDocuments = (await documents.all()).length;
      const results = await page.evaluate(async () => {
        const settled = await Promise.allSettled(Array.from({ length: 5 }, () =>
          window.__flamquizLocal.sample.json('prompt', {
            images: ['fixture-1'], idempotencyKey: 'browser-simultaneous-key'
          })
        ));
        return settled.map((result) => result.status === 'fulfilled' ? result.value.id : result.reason.code);
      });
      const ids = results.filter((result) => typeof result === 'string' && result.startsWith('q'));
      assert.ok(ids.length > 0);
      assert.equal(new Set(ids).size, 1);
      const afterDocuments = await documents.all();
      assert.equal(afterDocuments.length, beforeDocuments + 1);
      assert.equal(afterDocuments.filter((document) => document.id === ids[0]).length, 1);
      const afterQuota = await api(server.baseUrl, '/api/quota', { cookie });
      assert.equal(afterQuota.data.quota.used, beforeQuota.data.quota.used + 1);
      assert.equal(afterQuota.data.quota.reserved, 0);
    });

    await t.test('aucune exception JavaScript inattendue', () => {
      assert.deepEqual(errors, []);
    });
  } finally {
    await context?.close();
    await browser?.close();
    await server.cleanup();
  }
});

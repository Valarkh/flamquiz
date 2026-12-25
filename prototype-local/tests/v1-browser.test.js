import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import {
  startV1,
  routeHtml,
  login,
  collection,
  api,
  apiLogin
} from './v1-helper.mjs';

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
  if (await button.count()) {
    await button.first().click();
    await page.waitForFunction(() => !document.querySelector('.tip'));
  }
}

async function clickByLabel(page, label) {
  await page.waitForFunction((expected) =>
    [...document.querySelectorAll('.hit')].some((button) => button.getAttribute('aria-label') === expected), label);
  await page.evaluate((expected) => {
    const button = [...document.querySelectorAll('.hit')].find((entry) => entry.getAttribute('aria-label') === expected);
    button?.click();
  }, label);
}

async function playQuiz(page, quiz) {
  await dismissTip(page);
  for (let index = 0; index < quiz.questions.length; index += 1) {
    const question = quiz.questions[index];
    await clickByLabel(page, question.choices[question.answer]);
    await clickByLabel(page, index + 1 < quiz.questions.length ? 'Question suivante' : 'Voir le score');
  }
  await page.waitForSelector('.finscore');
}

async function fakeCreation(page) {
  await dismissTip(page);
  await page.evaluate(async () => {
    await create([new File(['fixture fictive'], 'fixture.txt', { type: 'text/plain' })], '6e');
  });
}

test('V1 — copie HTML locale dans Chromium', { timeout: 300000 }, async (t) => {
  const server = await startV1();
  let browser;
  let aliceContext;
  let bobContext;
  try {
    browser = await chromium.launch({ headless: true });
    aliceContext = await browser.newContext({ reducedMotion: 'reduce' });
    bobContext = await browser.newContext({ reducedMotion: 'reduce' });
    await bobContext.addInitScript(() => {
      window.FLAMQUIZ_LOCAL_LOGIN = { login: 'bob', pin: 'bob-pin' };
    });
    let alicePage = await aliceContext.newPage();
    const bobPage = await bobContext.newPage();
    const pageErrors = [];
    alicePage.on('pageerror', (error) => pageErrors.push(error.message));
    bobPage.on('pageerror', (error) => pageErrors.push(error.message));
    await routeHtml(alicePage);
    await routeHtml(bobPage);
    await alicePage.goto(server.baseUrl);
    await bobPage.goto(server.baseUrl);
    await alicePage.waitForFunction(() => document.body.innerText.includes('Quiz historique fictif'));
    await bobPage.waitForFunction(() => document.body.innerText.includes('Quiz Bob fictif'));
    await dismissTip(alicePage);
    await dismissTip(bobPage);

    const aliceBackend = await login(server.baseUrl, 'alice', 'alice-pin');
    const bobBackend = await login(server.baseUrl, 'bob', 'bob-pin');
    const aliceCollection = await collection(aliceBackend);
    const bobCollection = await collection(bobBackend);
    const aliceCookie = await apiLogin(server.baseUrl, 'alice', 'alice-pin');

    await t.test('quiz historique joué, résultat, récompenses et rechargement', async () => {
      const before = await aliceCollection.doc('etoiles').get();
      const historical = await aliceCollection.doc('q-historique-001').get();
      await dismissTip(alicePage);
      await alicePage.getByRole('button', { name: /Quiz historique fictif/ }).first().click();
      await playQuiz(alicePage, historical);
      assert.equal(await alicePage.locator('.finscore').innerText(), '2 / 2');
      const after = await waitFor(async () => {
        const stars = await aliceCollection.doc('etoiles').get();
        return stars.log.length === before.log.length + 1 ? stars : null;
      }, 'résultat historique persisté');
      assert.ok(after.total > before.total);
      assert.equal(after.log.at(-1).p, 'profile-alice');
      assert.ok(after.badges.includes('q1'));
      assert.ok(after.badges.includes('p1'));
      assert.equal(after.unknownFutureField, 'conserver');
      assert.equal((await aliceCollection.doc('q-historique-001').get()).best, 2);
      const logLength = after.log.length;
      const total = after.total;
      await alicePage.reload();
      await alicePage.waitForFunction(() => document.body.innerText.includes('Quiz historique fictif'));
      const reloaded = await aliceCollection.doc('etoiles').get();
      assert.equal(reloaded.log.length, logLength);
      assert.equal(reloaded.total, total);
      await alicePage.evaluate(() => home());
      await alicePage.getByRole('button', { name: /Ma progression/ }).click();
      await alicePage.waitForFunction(() => document.body.innerText.includes('Mes statistiques'));
      assert.match(await alicePage.locator('body').innerText(), /Mes quiz/);
    });

    let generated;
    await t.test('nouveau quiz fictif, sauvegarde, redémarrage navigateur et rejeu', async () => {
      await alicePage.evaluate(() => home());
      await fakeCreation(alicePage);
      await alicePage.waitForFunction(() => document.body.innerText.includes('Quiz prêt'));
      generated = await waitFor(async () => {
        const documents = await aliceCollection.all();
        return documents.find((document) => document.title === 'Quiz fictif local') || null;
      }, 'quiz généré persisté');
      assert.equal(generated.questions.length, 8);
      assert.equal('__flamquizLocalServerQuiz' in generated, false);
      const storageState = await aliceContext.storageState();
      await alicePage.close();
      await aliceContext.close();
      aliceContext = await browser.newContext({ reducedMotion: 'reduce', storageState });
      alicePage = await aliceContext.newPage();
      alicePage.on('pageerror', (error) => pageErrors.push(error.message));
      await routeHtml(alicePage);
      await alicePage.goto(server.baseUrl);
      await alicePage.waitForFunction(() => document.body.innerText.includes('Quiz fictif local'));
      await dismissTip(alicePage);
      await alicePage.getByRole('button', { name: /Quiz fictif local/ }).first().click();
      const before = await aliceCollection.doc('etoiles').get();
      await playQuiz(alicePage, generated);
      assert.equal(await alicePage.locator('.finscore').innerText(), '8 / 8');
      const after = await waitFor(async () => {
        const stars = await aliceCollection.doc('etoiles').get();
        return stars.log.length === before.log.length + 1 ? stars : null;
      }, 'résultat du nouveau quiz persisté');
      assert.equal((await aliceCollection.doc(generated.id).get()).best, 8);
      assert.equal(after.log.at(-1).i, generated.id);
      await alicePage.reload();
      await alicePage.waitForFunction(() => document.body.innerText.includes('Quiz fictif local'));
      assert.equal((await aliceCollection.doc(generated.id).get()).best, 8);
    });

    await t.test('deux profils fictifs, données distinctes et accès refusés', async () => {
      assert.match(await bobPage.locator('body').innerText(), /Quiz Bob fictif/);
      assert.doesNotMatch(await bobPage.locator('body').innerText(), /Quiz historique fictif/);
      assert.doesNotMatch(await bobPage.locator('body').innerText(), /Quiz fictif local/);
      const crossPath = await bobPage.evaluate(async () => {
        try {
          await window.__flamquizLocal.db.collection('data/users/profile-alice').all();
          return 'allowed';
        } catch (error) {
          return error.code;
        }
      });
      assert.equal(crossPath, 'forbidden');
      const unauthenticated = await bobPage.evaluate(async () => {
        const response = await fetch('/api/documents', { credentials: 'omit' });
        return response.status;
      });
      assert.equal(unauthenticated, 401);
      const bobQuiz = await bobCollection.doc('q-bob-001').get();
      const aliceBefore = await aliceCollection.doc('etoiles').get();
      const bobBefore = await bobCollection.doc('etoiles').get();
      await dismissTip(bobPage);
      await bobPage.getByRole('button', { name: /Quiz Bob fictif/ }).first().click();
      await playQuiz(bobPage, bobQuiz);
      const bobAfter = await waitFor(async () => {
        const stars = await bobCollection.doc('etoiles').get();
        return stars.log.length === bobBefore.log.length + 1 ? stars : null;
      }, 'résultat Bob persisté');
      assert.equal(bobAfter.log.at(-1).p, 'profile-bob');
      assert.notDeepEqual(bobAfter.badges, aliceBefore.badges);
      const aliceAfter = await aliceCollection.doc('etoiles').get();
      assert.equal(aliceAfter.log.length, aliceBefore.log.length);
      assert.equal(aliceAfter.total, aliceBefore.total);
      assert.deepEqual(aliceAfter.done, aliceBefore.done);
    });

    await t.test('erreurs, annulation et reprise après indisponibilité', async () => {
      const quotaBefore = await api(server.baseUrl, '/api/quota', { cookie: aliceCookie });
      const documentsBefore = (await aliceCollection.all()).length;
      await alicePage.evaluate(() => window.__flamquizLocal.setScenario('timeout'));
      await fakeCreation(alicePage);
      await alicePage.waitForFunction(() => document.body.innerText.includes('Quiz non créé'));
      const quotaAfter = await api(server.baseUrl, '/api/quota', { cookie: aliceCookie });
      assert.equal(quotaAfter.data.quota.used, quotaBefore.data.quota.used);
      assert.equal(quotaAfter.data.quota.reserved, 0);
      assert.equal((await aliceCollection.all()).length, documentsBefore);

      await alicePage.evaluate(() => window.__flamquizLocal.setScenario('valid'));
      await alicePage.route('**/api/generations', (route) => route.abort());
      await fakeCreation(alicePage);
      await alicePage.waitForFunction(() => document.body.innerText.includes('Quiz non créé'));
      await alicePage.unroute('**/api/generations');
      assert.equal((await aliceCollection.all()).length, documentsBefore);
      await fakeCreation(alicePage);
      await alicePage.waitForFunction(() => document.body.innerText.includes('Quiz prêt'));

      const starsBefore = await aliceCollection.doc('etoiles').get();
      await alicePage.route('**/api/documents', (route) => route.abort());
      const saved = await alicePage.evaluate(async () => await store({ id: 'etoiles', total: 999, log: [] }));
      assert.equal(saved, false);
      await alicePage.waitForFunction(() => document.body.innerText.includes('La sauvegarde a échoué'));
      await alicePage.unroute('**/api/documents');
      assert.equal((await aliceCollection.doc('etoiles').get()).total, starsBefore.total);
      const retried = await alicePage.evaluate(async (document) => await store(document), starsBefore);
      assert.equal(retried, true);

      await alicePage.evaluate(() => window.__flamquizLocal.setScenario('cancelled'));
      const cancelled = await alicePage.evaluate(async () => {
        const controller = new AbortController();
        const pending = window.__flamquizLocal.sample.json('prompt', {
          images: ['fixture-1'], signal: controller.signal, idempotencyKey: 'browser-cancel'
        });
        setTimeout(() => controller.abort(), 5);
        try {
          await pending;
          return 'unexpected-success';
        } catch (error) {
          return error.code;
        }
      });
      assert.equal(cancelled, 'cancelled');
      await alicePage.evaluate(() => window.__flamquizLocal.setScenario('valid'));
      await waitFor(async () => {
        const quota = await api(server.baseUrl, '/api/quota', { cookie: aliceCookie });
        return quota.data.quota.reserved === 0;
      }, 'réservation annulée libérée');
    });

    await t.test('aucune exception JavaScript inattendue', () => {
      assert.deepEqual(pageErrors, []);
    });
  } finally {
    await aliceContext?.close();
    await bobContext?.close();
    await browser?.close();
    await server.cleanup();
  }
});

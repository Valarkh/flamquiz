import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { startV1, routeHtml, login, collection } from './v1-helper.mjs';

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

async function clickByLabel(page, label) {
  await page.waitForFunction((expected) =>
    [...document.querySelectorAll('.hit')].some((button) => button.getAttribute('aria-label') === expected), label);
  await page.evaluate((expected) => {
    const button = [...document.querySelectorAll('.hit')].find((entry) => entry.getAttribute('aria-label') === expected);
    button?.click();
  }, label);
}

test('V1 — redémarrage complet du processus Chromium', { timeout: 180000 }, async () => {
  const server = await startV1();
  let browser;
  let context;
  try {
    browser = await chromium.launch({ headless: true });
    context = await browser.newContext({ reducedMotion: 'reduce' });
    let page = await context.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await routeHtml(page);
    await page.goto(server.baseUrl);
    await page.waitForFunction(() => document.body.innerText.includes('Quiz historique fictif'));
    const tip = page.getByRole('button', { name: /J’ai compris/ });
    if (await tip.count()) await tip.first().click();
    const backend = await login(server.baseUrl, 'alice', 'alice-pin');
    const documents = await collection(backend);
    await page.evaluate(async () => {
      await create([new File(['fixture fictive'], 'fixture.txt', { type: 'text/plain' })], '6e');
    });
    await page.waitForFunction(() => document.body.innerText.includes('Quiz prêt'));
    const quiz = await waitFor(async () => {
      const all = await documents.all();
      return all.find((document) => document.title === 'Quiz fictif local') || null;
    }, 'quiz avant redémarrage');
    const storageState = await context.storageState();
    await context.close();
    await browser.close();
    browser = null;
    context = null;

    browser = await chromium.launch({ headless: true });
    context = await browser.newContext({ reducedMotion: 'reduce', storageState });
    page = await context.newPage();
    page.on('pageerror', (error) => errors.push(error.message));
    await routeHtml(page);
    await page.goto(server.baseUrl);
    await page.waitForFunction(() => document.body.innerText.includes('Quiz fictif local'));
    const tipAfter = page.getByRole('button', { name: /J’ai compris/ });
    if (await tipAfter.count()) await tipAfter.first().click();
    await page.getByRole('button', { name: /Quiz fictif local/ }).first().click();
    for (let index = 0; index < quiz.questions.length; index += 1) {
      const question = quiz.questions[index];
      await clickByLabel(page, question.choices[question.answer]);
      await clickByLabel(page, index + 1 < quiz.questions.length ? 'Question suivante' : 'Voir le score');
    }
    await page.waitForSelector('.finscore');
    assert.equal(await page.locator('.finscore').innerText(), '8 / 8');
    await waitFor(async () => (await documents.doc(quiz.id).get()).best === 8, 'score après redémarrage');
    const logLength = (await documents.doc('etoiles').get()).log.length;
    await page.reload();
    await page.waitForFunction(() => document.body.innerText.includes('Quiz fictif local'));
    assert.equal((await documents.doc('etoiles').get()).log.length, logLength);
    assert.deepEqual(errors, []);
  } finally {
    await context?.close();
    await browser?.close();
    await server.cleanup();
  }
});

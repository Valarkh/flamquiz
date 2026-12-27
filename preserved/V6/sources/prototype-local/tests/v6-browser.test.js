import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { startV6, routeHtml } from './v6-helper.mjs';

async function openPage(context, server, errors) {
  const page = context.pages()[0] || await context.newPage();
  page.on('pageerror', (error) => errors.push(error.message));
  await routeHtml(page);
  await page.goto(server.baseUrl);
  await page.waitForFunction(() => window.__flamquizLocal && document.body.innerText.includes('Quiz historique fictif'));
  return page;
}

async function documents(page) {
  return await page.evaluate(async () => {
    const runtime = window.__flamquizLocal;
    const target = runtime.db.collection(`data/users/${await runtime.user.id()}`);
    return await target.all();
  });
}

async function setDocument(page, document) {
  return await page.evaluate(async (value) => {
    const runtime = window.__flamquizLocal;
    const target = runtime.db.collection(`data/users/${await runtime.user.id()}`);
    await target.doc(value.id).set(value);
  }, document);
}

async function sync(page) {
  return await page.evaluate(async () => {
    const data = await window.__flamquizLocal.sync();
    return data.documents.map((document) => document.id);
  });
}

test('V6 — deux appareils Chromium indépendants, hors-ligne et redémarrage', { timeout: 300000 }, async () => {
  const server = await startV6();
  const directoryA = await mkdtemp(join(tmpdir(), 'flamquiz-v6-a-'));
  const directoryB = await mkdtemp(join(tmpdir(), 'flamquiz-v6-b-'));
  let contextA;
  let contextB;
  try {
    contextA = await chromium.launchPersistentContext(directoryA, { headless: true, reducedMotion: 'reduce' });
    contextB = await chromium.launchPersistentContext(directoryB, { headless: true, reducedMotion: 'reduce' });
    const errorsA = [];
    const errorsB = [];
    const pageA = await openPage(contextA, server, errorsA);
    let pageB = await openPage(contextB, server, errorsB);
    assert.equal(await pageA.evaluate(() => window.__flamquizLocal.storageMode()), 'indexeddb');
    assert.equal(await pageB.evaluate(() => window.__flamquizLocal.storageMode()), 'indexeddb');
    assert.equal(await pageA.evaluate(() => window.__flamquizLocal.user.id()), 'profile-alice');
    assert.equal(await pageB.evaluate(() => window.__flamquizLocal.user.id()), 'profile-alice');
    await sync(pageA);
    await sync(pageB);

    const historical = (await documents(pageA)).find((document) => document.id === 'q-historique-001');
    const quizA = { ...historical, id: 'q-v6-chromium-a', title: 'Quiz Chromium A', best: null };
    await setDocument(pageA, quizA);
    const localB = await pageB.evaluate(() => window.__flamquizLocal.exportLocal());
    assert.equal(localB.documents.some((document) => document.id === quizA.id), false);
    await sync(pageB);
    assert.ok((await documents(pageB)).some((document) => document.id === quizA.id));

    const quizB = { ...historical, id: 'q-v6-chromium-b', title: 'Quiz Chromium B', best: null };
    await setDocument(pageB, quizB);
    await sync(pageA);
    assert.ok((await documents(pageA)).some((document) => document.id === quizB.id));

    const offlineQuiz = { ...historical, id: 'q-v6-chromium-offline', title: 'Quiz Chromium hors ligne', best: null };
    await contextB.setOffline(true);
    const offlineResult = await pageB.evaluate(async (value) => {
      try {
        const runtime = window.__flamquizLocal;
        const target = runtime.db.collection(`data/users/${await runtime.user.id()}`);
        await target.doc(value.id).set(value);
        return { ok: true };
      } catch (error) {
        return { ok: false, code: error.code };
      }
    }, offlineQuiz);
    assert.equal(offlineResult.ok, false);
    assert.equal(offlineResult.code, 'temporary_unavailable');
    assert.equal(await pageB.evaluate(() => window.__flamquizLocal.outboxSize()), 1);
    await contextB.setOffline(false);
    await sync(pageB);
    assert.equal(await pageB.evaluate(() => window.__flamquizLocal.outboxSize()), 0);
    await sync(pageA);
    assert.ok((await documents(pageA)).some((document) => document.id === offlineQuiz.id));

    await contextB.close();
    contextB = await chromium.launchPersistentContext(directoryB, { headless: true, reducedMotion: 'reduce' });
    pageB = await openPage(contextB, server, errorsB);
    await sync(pageB);
    assert.ok((await documents(pageB)).some((document) => document.id === quizA.id));
    assert.ok((await documents(pageB)).some((document) => document.id === offlineQuiz.id));

    await pageB.evaluate(async () => await window.__flamquizLocal.logout());
    const loggedOut = await pageB.evaluate(async () => {
      try {
        await window.__flamquizLocal.sync();
        return null;
      } catch (error) {
        return { code: error.code };
      }
    });
    assert.equal(loggedOut.code, 'session_required');
    await pageB.evaluate(async () => await window.__flamquizLocal.login('Alice', 'alice-pin'));
    await sync(pageB);
    assert.ok((await documents(pageB)).some((document) => document.id === quizA.id));
    assert.deepEqual(errorsA, []);
    assert.deepEqual(errorsB, []);
  } finally {
    await contextA?.close();
    await contextB?.close();
    await rm(directoryA, { recursive: true, force: true });
    await rm(directoryB, { recursive: true, force: true });
    await server.cleanup();
  }
});

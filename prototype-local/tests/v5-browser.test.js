import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { startV5, routeHtml } from './v5-helper.mjs';

test('V5 — Chromium sépare les sessions parent et enfant et bloque le réseau externe', { timeout: 300000 }, async () => {
  const server = await startV5();
  const profileDirectory = await mkdtemp(join(tmpdir(), 'flamquiz-v5-chromium-'));
  let context;
  try {
    context = await chromium.launchPersistentContext(profileDirectory, { headless: true, reducedMotion: 'reduce' });
    const page = context.pages()[0] || await context.newPage();
    const errors = [];
    const externalRequests = [];
    const externalResponses = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('request', (request) => {
      const hostname = new URL(request.url()).hostname;
      if (!['127.0.0.1', 'localhost', '::1'].includes(hostname)) externalRequests.push(request.url());
    });
    page.on('response', (response) => {
      const hostname = new URL(response.url()).hostname;
      if (!['127.0.0.1', 'localhost', '::1'].includes(hostname)) externalResponses.push(response.status());
    });
    await routeHtml(page);
    await page.goto(server.baseUrl);
    await page.waitForFunction(() => Boolean(window.__flamquizLocal));
    await page.evaluate(async () => await window.__flamquizLocal.login('Alice', 'alice-pin'));
    assert.equal(await page.evaluate(() => window.__flamquizLocal.user.id()), 'profile-alice');

    const adultLogin = await page.evaluate(async () => {
      const response = await fetch('/api/v5/adults/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ login: 'parent', password: 'parent-test-password' })
      });
      return { status: response.status, body: await response.json() };
    });
    assert.equal(adultLogin.status, 200, JSON.stringify(adultLogin.body));
    const separated = await page.evaluate(async () => {
      const child = await fetch('/api/v4/session', { credentials: 'same-origin' });
      const parent = await fetch('/api/v5/adults/session', { credentials: 'same-origin' });
      return {
        childStatus: child.status,
        childBody: await child.json(),
        parentStatus: parent.status,
        parentBody: await parent.json()
      };
    });
    assert.equal(separated.childStatus, 403);
    assert.equal(separated.childBody.code, 'adult_session_active');
    assert.equal(separated.parentStatus, 200);
    assert.equal(separated.parentBody.adult.login, 'parent');

    await page.evaluate(async () => {
      await fetch('/api/v5/adults/logout', { method: 'POST', credentials: 'same-origin' });
    });
    const childAfterParentLogout = await page.evaluate(async () => {
      const response = await fetch('/api/v4/session', { credentials: 'same-origin' });
      return { status: response.status, body: await response.json() };
    });
    assert.equal(childAfterParentLogout.status, 200);
    assert.equal(childAfterParentLogout.body.profile.pseudonym, 'Alice');
    assert.equal(externalResponses.length, externalRequests.length);
    assert.ok(externalResponses.every((status) => status === 403));
    assert.deepEqual(errors, []);
  } finally {
    await context?.close();
    await rm(profileDirectory, { recursive: true, force: true });
    await server.cleanup();
  }
});

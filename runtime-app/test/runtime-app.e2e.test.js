import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { webcrypto } from 'node:crypto';
import { canonicalize } from '../../prototype-local/m153-quiz-completion/src/canonical.js';

const ORIGIN = 'http://127.0.0.1:4173';
const FAMILY_ID = '11111111-1111-4111-8111-111111111111';
const PROFILE_ID = '22222222-2222-4222-8222-222222222222';
const USER_ID = '33333333-3333-4333-8333-333333333333';

async function openBrowserPage(t) {
  const browser = await chromium.launch({ headless: true });
  t.after(() => browser.close());
  const page = await browser.newPage();
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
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
  return { page, pageErrors };
}

async function validFamilySnapshot(revision, displayName) {
  const value = {
    source: 'server',
    scope: { type: 'family', familyId: FAMILY_ID },
    revision,
    data: {
      familyId: FAMILY_ID,
      name: 'Famille L2',
      profiles: [{
        profileId: PROFILE_ID,
        displayName,
        status: 'active',
        createdAt: '2026-01-01T00:00:00.000Z',
        level: '6e',
        pinEnabled: false,
        pinRevision: 0
      }]
    },
    payloadHash: ''
  };
  const input = canonicalize({ scope: value.scope, revision, data: value.data });
  const digest = await webcrypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  value.payloadHash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
  return value;
}

async function waitForCachedFamilyRevision(page, revision) {
  await page.waitForFunction(expected => Object.keys(localStorage)
    .filter(key => key.startsWith('flamquiz.family-snapshot.v1.'))
    .some(key => {
      try { return JSON.parse(localStorage.getItem(key)).snapshot?.revision === expected; }
      catch { return false; }
    }), revision, { timeout: 30000 });
}

async function cachedFamilyRevision(page) {
  return await page.evaluate(() => {
    const key = Object.keys(localStorage).find(key => key.startsWith('flamquiz.family-snapshot.v1.'));
    return key ? JSON.parse(localStorage.getItem(key)).snapshot?.revision ?? null : null;
  });
}

test('browser app presents parent login and account creation without requiring provider setup', async t => {
  const { page, pageErrors } = await openBrowserPage(t);
  await page.goto(ORIGIN);
  await page.getByRole('heading', { name: 'Bienvenue !' }).waitFor();
  await page.getByRole('button', { name: 'Créer le compte parent' }).click();
  await page.getByRole('heading', { name: 'Créer le compte parent' }).waitFor();
  assert.deepEqual(pageErrors, []);
});

test('parent login opens the native home inside the selected child profile', async t => {
  const { page, pageErrors } = await openBrowserPage(t);
  await page.route('**/auth/v1/token*', route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({
      access_token: 'test-access-token',
      token_type: 'bearer',
      expires_in: 3600,
      expires_at: Math.floor(Date.now() / 1000) + 3600,
      refresh_token: 'test-refresh-token',
      user: {
        id: USER_ID,
        aud: 'authenticated',
        role: 'authenticated',
        email: 'parent@example.test',
        app_metadata: { provider: 'email', providers: ['email'] },
        user_metadata: {},
        identities: [],
        created_at: '2026-01-01T00:00:00.000Z'
      }
    })
  }));
  await page.route('**/devices/enroll', route => route.fulfill({
    status: 201, contentType: 'application/json', body: JSON.stringify({ ok: true, deviceId: 'device-e2e-1' })
  }));
  await page.route('**/family/snapshot', route => route.fulfill({
    status: 200, contentType: 'application/json',
    body: JSON.stringify({
      ok: true,
      snapshot: {
        source: 'server', scope: { type: 'family', familyId: FAMILY_ID }, revision: 1,
        data: { familyId: FAMILY_ID, profiles: [{ profileId: PROFILE_ID, displayName: 'Lina', status: 'active' }] },
        payloadHash: 'test'
      }
    })
  }));
  await page.route('**/profiles/' + PROFILE_ID + '/documents', route => route.fulfill({
    status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, documents: [] })
  }));

  await page.goto(ORIGIN);
  await page.getByLabel('Adresse e-mail').fill('parent@example.test');
  await page.getByLabel('Mot de passe').fill('test-password-123');
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await page.getByText('Lina').waitFor();
  await page.getByRole('button', { name: 'Ouvrir Flam’Quiz' }).click();
  await page.locator('.native-hero').waitFor();
  assert.match(await page.locator('[data-native-profile]').textContent(), /Lina/);
  assert.equal(await page.locator('iframe.game-frame').count(), 0);
  await page.locator('[data-photo-creation]').waitFor();
  assert.equal(await page.locator('[data-photo-input]').count(), 1);
  assert.equal(await page.locator('[data-photo-generate]').isDisabled(), true);
  assert.doesNotMatch(await page.locator('[data-photo-creation]').textContent(), /P9-R6-D-B/);
  assert.deepEqual(pageErrors, []);
});

test('M185 — une navigation pendant la réactualisation familiale préserve le cache et l’écran', async t => {
  const { page, pageErrors } = await openBrowserPage(t);
  await page.route('**/auth/v1/token*', route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({
      access_token: 'test-access-token',
      token_type: 'bearer',
      expires_in: 3600,
      expires_at: Math.floor(Date.now() / 1000) + 3600,
      refresh_token: 'test-refresh-token',
      user: {
        id: USER_ID,
        aud: 'authenticated',
        role: 'authenticated',
        email: 'parent@example.test',
        app_metadata: { provider: 'email', providers: ['email'] },
        user_metadata: {},
        identities: [],
        created_at: '2026-01-01T00:00:00.000Z'
      }
    })
  }));
  await page.route('**/devices/enroll', route => route.fulfill({
    status: 201, contentType: 'application/json', body: JSON.stringify({ ok: true, deviceId: 'device-e2e-m185' })
  }));
  let mode = 'online';
  let revision = 1;
  let releaseDelayed;
  let markDelayed;
  let snapshotRequests = 0;
  const delayedStarted = new Promise(resolve => { markDelayed = resolve; });
  await page.route('**/family/snapshot', async route => {
    snapshotRequests += 1;
    if (mode === 'failure') {
      await route.abort('failed');
      return;
    }
    if (mode === 'delayed') {
      markDelayed();
      await new Promise(resolve => { releaseDelayed = resolve; });
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        ok: true,
        snapshot: await validFamilySnapshot(revision, revision === 1 ? 'Lina' : 'Serveur'),
        access: { kind: 'adult', state: 'adult_finalized' }
      })
    });
  });

  await page.goto(ORIGIN);
  await page.getByLabel('Adresse e-mail').fill('parent@example.test');
  await page.getByLabel('Mot de passe').fill('test-password-123');
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await page.locator('#profile-form').waitFor();
  await waitForCachedFamilyRevision(page, 1);

  mode = 'failure';
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.locator('[data-family-offline]').waitFor();
  assert.equal(await cachedFamilyRevision(page), 1);

  mode = 'delayed';
  revision = 2;
  const requestsBeforeDelayed = snapshotRequests;
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await delayedStarted;
  await page.locator('#child-picker').click();
  await page.locator('[data-screen=profile-picker]').waitFor();
  releaseDelayed();
  await page.waitForTimeout(500);
  assert.equal(await cachedFamilyRevision(page), 1);
  assert.equal(await page.locator('[data-screen=profile-picker]').count(), 1);
  assert.equal(await page.locator('#profile-form').count(), 0);

  mode = 'online';
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await waitForCachedFamilyRevision(page, 2);
  assert.equal(snapshotRequests, requestsBeforeDelayed + 2);
  assert.equal(await page.locator('[data-screen=profile-picker]').count(), 1);
  assert.deepEqual(pageErrors, []);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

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
  await page.locator('[data-photo-creation-pending]').waitFor();
  assert.match(await page.locator('[data-photo-creation-pending]').textContent(), /P9-R6-D-B/);
  assert.deepEqual(pageErrors, []);
});

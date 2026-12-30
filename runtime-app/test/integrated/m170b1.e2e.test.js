import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { chromium } from 'playwright';
import { createDatabase } from '../../../backend/src/db.js';

const SUPABASE_URL = (process.env.SUPABASE_URL || process.env.API_URL || '').replace(/\/$/, '');
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SERVICE_ROLE_KEY || process.env.SECRET_KEY;
const DATABASE_URL = process.env.DATABASE_URL || process.env.DB_URL;
const MAILPIT_URL = (process.env.MAILPIT_URL || '').replace(/\/$/, '');
const API_BASE_URL = (process.env.API_BASE_URL || 'http://127.0.0.1:43229').replace(/\/$/, '');
const APP_ORIGIN = (process.env.APP_ORIGIN || 'http://127.0.0.1:4173').replace(/\/$/, '');
const AUTOCONFIRM = process.env.B1_AUTOCONFIRM === '1';
for (const [name, value] of Object.entries({ SUPABASE_URL, SERVICE_KEY, DATABASE_URL })) assert.ok(value, `${name} is required`);
for (const [name, value] of Object.entries({ SUPABASE_URL, DATABASE_URL, API_BASE_URL, APP_ORIGIN })) {
  assert.ok(['127.0.0.1', 'localhost', '::1'].includes(new URL(value).hostname), `${name} must be loopback`);
}
if (!AUTOCONFIRM) assert.ok(MAILPIT_URL && ['127.0.0.1', 'localhost', '::1'].includes(new URL(MAILPIT_URL).hostname), 'MAILPIT_URL must be loopback');

const state = { browser: null, sql: null, contexts: [] };
const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '::1']);
const PUBLIC_FONT_HOSTS = new Set(['fonts.googleapis.com', 'fonts.gstatic.com']);

async function authAdmin(path, body) {
  const response = await fetch(SUPABASE_URL + '/auth/v1' + path, {
    method: 'POST',
    headers: { apikey: SERVICE_KEY, authorization: `Bearer ${SERVICE_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify(body)
  });
  const payload = await response.json().catch(() => ({}));
  return { status: response.status, payload };
}

async function newAppContext(t, label) {
  const context = await state.browser.newContext();
  const page = await context.newPage();
  page.setDefaultTimeout(30000);
  const entry = { label, context, page, errors: [], violations: [] };
  page.on('pageerror', error => entry.errors.push(error.message));
  page.on('request', request => {
    try {
      const host = new URL(request.url()).hostname;
      if (!LOOPBACK_HOSTS.has(host) && !PUBLIC_FONT_HOSTS.has(host)) entry.violations.push(request.url());
    } catch { }
  });
  await page.route(url => PUBLIC_FONT_HOSTS.has(new URL(url).hostname), route => route.abort());
  state.contexts.push(entry);
  t.after(async () => {
    await context.close().catch(() => {});
  });
  return entry;
}

function assertClean(entry) {
  assert.deepEqual(entry.violations, []);
  assert.deepEqual(entry.errors, []);
}

async function startGuest(page, displayName) {
  await page.goto(APP_ORIGIN + '/', { waitUntil: 'domcontentloaded' });
  await page.locator('#guest-start').waitFor();
  await page.locator('#guest-start').click();
  await page.locator('#guest-bootstrap-form').waitFor({ timeout: 40000 });
  await page.locator('#guest-bootstrap-form input[name=displayName]').fill(displayName);
  await page.locator('#guest-bootstrap-form button[type=submit]').click();
  await page.locator('[data-screen=guest-space]').waitFor({ timeout: 40000 });
}

async function browserApi(page, path, method = 'GET', body = undefined) {
  return await page.evaluate(async ({ base, path, method, body }) => {
    let token = null;
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index);
      try {
        const value = JSON.parse(localStorage.getItem(key));
        token = value?.access_token || value?.currentSession?.access_token || token;
      } catch { }
    }
    const deviceId = localStorage.getItem('flamquiz.device-id.v1');
    const headers = { authorization: `Bearer ${token}` };
    if (deviceId) headers['x-device-id'] = deviceId;
    if (body !== undefined) headers['content-type'] = 'application/json';
    const response = await fetch(base + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    return { status: response.status, body: await response.json() };
  }, { base: API_BASE_URL, path, method, body });
}

async function mailLink(email) {
  const list = await (await fetch(`${MAILPIT_URL}/api/v1/messages`)).json();
  const row = (list.messages || []).find(message => (message.To || []).some(recipient => recipient.Address?.toLowerCase() === email.toLowerCase()));
  assert.ok(row, 'confirmation email not received');
  const detail = await (await fetch(`${MAILPIT_URL}/api/v1/message/${encodeURIComponent(row.ID)}`)).json();
  const match = String(detail.HTML || detail.Text || '').match(/href="([^"]+)"/) || String(detail.Text || '').match(/https?:\/\/[^\s]+/);
  assert.ok(match);
  return match[1].replace(/&amp;/g, '&').replace(/[)\],.]+$/, '');
}

async function guestRow(displayName) {
  const rows = await state.sql`
    select p.profile_id, p.family_id, p.level, f.owner_account_id
    from flamquiz.profiles p
    join flamquiz.families f on f.family_id = p.family_id
    where p.display_name = ${displayName}
  `;
  assert.equal(rows.length, 1);
  return rows[0];
}

test.before(async () => {
  state.sql = createDatabase(DATABASE_URL);
  state.browser = await chromium.launch({ headless: true });
});

test.after(async () => {
  for (const entry of state.contexts) await entry.context.close().catch(() => {});
  await state.browser?.close().catch(() => {});
  await state.sql?.end().catch(() => {});
});

test('M170-B1 Chromium+backend réel : invité, niveau, refus parental, reprise et conversion OTP', { skip: AUTOCONFIRM }, async t => {
  const entry = await newAppContext(t, 'guest-conversion');
  const page = entry.page;
  const displayName = `Invité Chromium ${randomUUID()}`;
  await startGuest(page, displayName);
  const guest = await guestRow(displayName);
  const initialCounts = await state.sql`
    select
      (select count(*)::int from flamquiz.profiles where family_id = ${guest.family_id}) as profiles,
      (select count(*)::int from flamquiz.parent_accounts where account_id = ${guest.owner_account_id}) as parents
  `;
  assert.deepEqual(initialCounts[0], { profiles: 1, parents: 0 });

  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.locator(`[data-screen=guest-space][data-profile-id="${guest.profile_id}"]`).waitFor({ timeout: 40000 });
  const afterReload = await state.sql`select count(*)::int as count from flamquiz.profiles where family_id = ${guest.family_id}`;
  assert.equal(afterReload[0].count, 1);

  await page.locator('#guest-level-form select[name=level]').selectOption('Seconde');
  await page.locator('#guest-level-form button[type=submit]').click();
  await page.waitForFunction(() => document.querySelector('#guest-level-form select')?.value === 'Seconde' && document.querySelector('[data-status]')?.textContent.includes('Niveau mis à jour'), undefined, { timeout: 40000 });
  const revisions = await state.sql`
    select
      (select revision from flamquiz.profile_aggregates where profile_id = ${guest.profile_id}) as profile_revision,
      (select revision from flamquiz.family_aggregates where family_id = ${guest.family_id}) as family_revision,
      (select level from flamquiz.profiles where profile_id = ${guest.profile_id}) as level
  `;
  assert.equal(Number(revisions[0].profile_revision), 1);
  assert.equal(Number(revisions[0].family_revision), 1);
  assert.equal(revisions[0].level, 'Seconde');
  assert.equal(await page.locator('#profile-form').count(), 0);
  assert.equal(await page.locator('#parent-gate').count(), 0);

  const parental = await browserApi(page, '/profiles', 'POST', { displayName: 'Profil interdit', baseRevision: 1 });
  assert.equal(parental.status, 403);
  const pin = await browserApi(page, `/profiles/${guest.profile_id}/pin/set`, 'POST', { pin: '1234' });
  assert.equal(pin.status, 403);

  await page.locator('#open-guest-game').click();
  await page.locator('[data-screen=child-space]').waitFor({ timeout: 40000 });
  await page.evaluate(profileId => {
    const host = document.querySelector('[data-game-host]');
    for (const selector of ['[data-native-content]', '.native-nav', '[data-native-game-bar]', '[data-paused-container]']) {
      document.querySelector(selector)?.remove();
    }
    const iframe = document.createElement('iframe');
    iframe.className = 'game-frame standalone-legacy';
    iframe.src = `/legacy/index.html?profileId=${encodeURIComponent(profileId)}`;
    iframe.referrerPolicy = 'no-referrer';
    host.replaceChildren(iframe);
    host.hidden = false;
  }, guest.profile_id);
  assert.equal(await page.locator('#pin-settings').count(), 0);
  assert.equal(await page.locator('#guest-conversion-game').count(), 1);
  const frame = page.frameLocator('iframe.game-frame');
  await frame.getByText('Mes révisions').waitFor({ timeout: 40000 });
  await page.locator('#switch-profile').click();
  await page.locator('[data-screen=guest-space]').waitFor({ timeout: 40000 });

  const existingEmail = `b1-ui-existing-${randomUUID()}@example.test`;
  const created = await authAdmin('/admin/users', { email: existingEmail, password: `B1-${randomUUID()}-Aa9!`, email_confirm: true });
  assert.ok([200, 201].includes(created.status));
  await page.locator('#guest-conversion').click();
  await page.locator('#guest-conversion-form input[name=email]').fill(existingEmail);
  await page.locator('#guest-conversion-form button[type=submit]').click();
  await page.waitForFunction(() => document.querySelector('[data-status]')?.textContent.includes('déjà utilisée'), undefined, { timeout: 40000 });
  const afterExisting = await state.sql`
    select
      (select kind from flamquiz.account_identities where account_id = ${guest.owner_account_id}) as kind,
      (select count(*)::int from flamquiz.parent_accounts where account_id = ${guest.owner_account_id}) as parents
  `;
  assert.deepEqual(afterExisting[0], { kind: 'guest', parents: 0 });

  const email = `b1-ui-conversion-${randomUUID()}@example.test`;
  const password = `B1-${randomUUID()}-Aa9!`;
  await page.locator('#guest-conversion-form input[name=email]').fill(email);
  await page.locator('#guest-conversion-form button[type=submit]').click();
  await page.locator('[data-screen=guest-conversion-pending]').waitFor({ timeout: 40000 });
  const intentId = await page.locator('[data-screen=guest-conversion-pending]').getAttribute('data-intent-id');
  assert.ok(intentId);
  const pending = await state.sql`select state from flamquiz.conversion_intents where intent_id = ${intentId}`;
  assert.equal(pending[0].state, 'adult_conversion_pending_email_confirmation');

  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.locator('[data-screen=guest-space]').waitFor({ timeout: 40000 });
  await page.locator('[data-conversion-pending]').waitFor();
  await page.locator('#guest-conversion').click();
  await page.locator(`[data-screen=guest-conversion-pending][data-intent-id="${intentId}"]`).waitFor({ timeout: 40000 });

  await page.goto(await mailLink(email), { waitUntil: 'domcontentloaded' });
  await page.locator('[data-screen=conversion-password]').waitFor({ timeout: 40000 });
  const beforePassword = await state.sql`select count(*)::int as count from flamquiz.parent_accounts where account_id = ${guest.owner_account_id}`;
  assert.equal(beforePassword[0].count, 0);
  await page.locator('#conversion-password-form input[name=password]').fill(password);
  await page.locator('#conversion-password-form input[name=confirmation]').fill(password);
  await page.locator('#conversion-password-form button[type=submit]').click();
  await page.locator('#profile-form').waitFor({ timeout: 40000 });

  const finalized = await state.sql`
    select
      (select kind from flamquiz.account_identities where account_id = ${guest.owner_account_id}) as kind,
      (select state from flamquiz.account_identities where account_id = ${guest.owner_account_id}) as state,
      (select count(*)::int from flamquiz.parent_accounts where account_id = ${guest.owner_account_id}) as parents,
      (select state from flamquiz.conversion_intents where intent_id = ${intentId}) as intent_state
  `;
  assert.deepEqual(finalized[0], { kind: 'adult', state: 'adult_finalized', parents: 1, intent_state: 'adult_finalized' });
  const oldSessions = await state.sql`
    select sd.status
    from flamquiz.session_devices sd
    join flamquiz.conversion_intents ci on ci.original_session_id = sd.session_id
    where ci.intent_id = ${intentId}
  `;
  assert.equal(oldSessions[0].status, 'revoked');
  const passwordPersisted = await page.evaluate(value => Object.values(localStorage).some(item => String(item).includes(value)), password);
  assert.equal(passwordPersisted, false);

  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.locator('#profile-form').waitFor({ timeout: 40000 });
  await page.locator('#profile-form input[name=displayName]').fill('Profil adulte ajouté');
  await page.locator('#profile-form button[type=submit]').click();
  await page.waitForFunction(() => document.querySelector('#profiles')?.textContent.includes('Profil adulte ajouté'), undefined, { timeout: 40000 });
  const profiles = await state.sql`select count(*)::int as count from flamquiz.profiles where family_id = ${guest.family_id}`;
  assert.equal(profiles[0].count, 2);
  assertClean(entry);
});

test('M170-B1 Chromium+backend réel : autoconfirmation sans preuve OTP reste invitée', { skip: !AUTOCONFIRM }, async t => {
  const entry = await newAppContext(t, 'guest-autoconfirm');
  const page = entry.page;
  const displayName = `Invité autoconfirm ${randomUUID()}`;
  await startGuest(page, displayName);
  const guest = await guestRow(displayName);
  const email = `b1-ui-autoconfirm-${randomUUID()}@example.test`;
  await page.locator('#guest-conversion').click();
  await page.locator('#guest-conversion-form input[name=email]').fill(email);
  await page.locator('#guest-conversion-form button[type=submit]').click();
  await page.locator('[data-screen=guest-conversion-pending]').waitFor({ timeout: 40000 });
  await page.locator('#conversion-refresh').click();
  await page.locator('[data-screen=guest-conversion-pending]').waitFor({ timeout: 40000 });
  assert.equal(await page.locator('[data-screen=conversion-password]').count(), 0);
  const parental = await browserApi(page, '/profiles', 'POST', { displayName: 'Toujours interdit', baseRevision: 0 });
  assert.equal(parental.status, 403);
  const rows = await state.sql`
    select
      (select kind from flamquiz.account_identities where account_id = ${guest.owner_account_id}) as kind,
      (select count(*)::int from flamquiz.parent_accounts where account_id = ${guest.owner_account_id}) as parents
  `;
  assert.deepEqual(rows[0], { kind: 'guest', parents: 0 });
  assertClean(entry);
});

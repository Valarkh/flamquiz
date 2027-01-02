import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { createRequire } from 'node:module';
import { createApp } from '../../backend/src/app.js';
import { createDatabase } from '../../backend/src/db.js';

const require = createRequire(new URL('../../backend/package.json', import.meta.url));
const { createClient } = require('@supabase/supabase-js');

const SUPABASE_URL = (process.env.SUPABASE_URL || process.env.API_URL || '').replace(/\/$/, '');
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SERVICE_ROLE_KEY || process.env.SECRET_KEY;
const PUBLISHABLE_KEY = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY || process.env.PUBLISHABLE_KEY || process.env.ANON_KEY;
const DATABASE_URL = process.env.DATABASE_URL || process.env.DB_URL;
const MAILPIT_URL = (process.env.MAILPIT_URL || '').replace(/\/$/, '');
const APP_ORIGIN = 'http://127.0.0.1:4173';
const PROMPT = 'Les images montrent une leçon. Crée 8 questions.';

for (const [name, value] of Object.entries({ SUPABASE_URL, SERVICE_KEY, PUBLISHABLE_KEY, DATABASE_URL, MAILPIT_URL })) {
  assert.ok(value, `${name} is required`);
}
for (const [name, value] of Object.entries({ SUPABASE_URL, DATABASE_URL, MAILPIT_URL })) {
  assert.ok(['127.0.0.1', 'localhost', '::1'].includes(new URL(value).hostname), `${name} must be loopback`);
}

const authOptions = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };
const newClient = () => createClient(SUPABASE_URL, PUBLISHABLE_KEY, authOptions);
const sql = createDatabase(DATABASE_URL);
let primary;

function jpegDataUrl() {
  const bytes = Buffer.alloc(24);
  bytes[0] = 0xff; bytes[1] = 0xd8; bytes[2] = 0xff; bytes[3] = 0xc0;
  bytes.writeUInt16BE(17, 4);
  bytes[6] = 8;
  bytes.writeUInt16BE(16, 7);
  bytes.writeUInt16BE(32, 9);
  bytes[11] = 3;
  return 'data:image/jpeg;base64,' + bytes.toString('base64');
}

function providerQuiz() {
  return {
    title: 'Les fractions B2',
    subject: 'Maths',
    questions: Array.from({ length: 8 }, (_, index) => ({
      q: `Question B2 ${index + 1} ?`,
      choices: ['choix A', 'choix B', 'choix C'],
      answer: 0,
      why: 'Explication courte',
      tip: 'Astuce courte'
    }))
  };
}

function makeProvider() {
  const state = { calls: 0, behavior: 'ok', holdPromise: null, releaseHold: null, hangReject: null, lastHadImage: false };
  const fetchImpl = async (url, options) => {
    state.calls += 1;
    state.lastHadImage = String(options.body).includes('data:image');
    if (state.behavior === 'hold') await state.holdPromise;
    if (state.behavior === 'hang') {
      return await new Promise((resolve, reject) => {
        state.hangReject = reject;
        options.signal.addEventListener('abort', () => reject(new Error('aborted')), { once: true });
      });
    }
    const behavior = state.behavior;
    if (behavior === '500') return { ok: false, status: 500, headers: { get: () => null } };
    if (behavior === 'unusable') {
      return { ok: true, status: 200, headers: { get: () => null }, json: async () => ({ choices: [{ message: { content: JSON.stringify({ title: 'Illisible', subject: 'Maths', questions: [] }) } }] }) };
    }
    return {
      ok: true,
      status: 200,
      headers: { get: () => null },
      json: async () => ({ choices: [{ message: { content: JSON.stringify(providerQuiz()) } }], usage: { prompt_tokens: 10, completion_tokens: 20 } })
    };
  };
  return { state, fetchImpl };
}

async function startApp(provider, maxConcurrent = 1) {
  const app = createApp({
    sql,
    supabaseUrl: SUPABASE_URL,
    serviceRoleKey: SERVICE_KEY,
    allowedOrigins: [APP_ORIGIN],
    fetchImpl: (url, options) => new URL(url).origin === new URL(SUPABASE_URL).origin
      ? globalThis.fetch(url, options)
      : provider.fetchImpl(url, options),
    aiConfig: {
      provider: 'openai', apiKey: 'test-provider-key-123456', model: 'test-vision-model',
      baseUrl: 'http://127.0.0.1:9/v1/chat/completions', timeoutMs: 1500, maxConcurrent
    }
  });
  app.server.listen(0, '127.0.0.1');
  await once(app.server, 'listening');
  return {
    app,
    base: `http://127.0.0.1:${app.server.address().port}`,
    async close() {
      if (app.server.listening) {
        app.server.close();
        await once(app.server, 'close');
      }
    }
  };
}

async function apiAt(base, path, token, deviceId, method = 'GET', body = undefined, signal = undefined) {
  const headers = { authorization: `Bearer ${token}` };
  if (deviceId) headers['x-device-id'] = deviceId;
  if (body !== undefined) headers['content-type'] = 'application/json';
  const response = await fetch(base + path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    signal
  });
  return { status: response.status, json: await response.json(), headers: response.headers };
}

function api(path, token, deviceId, method = 'GET', body = undefined, signal = undefined) {
  return apiAt(primary.base, path, token, deviceId, method, body, signal);
}

async function anonymous() {
  const client = newClient();
  const result = await client.auth.signInAnonymously();
  assert.ifError(result.error);
  assert.ok(result.data.session?.access_token);
  return { client, session: result.data.session, userId: result.data.user.id };
}

async function enroll(session) {
  const response = await api('/devices/enroll', session.access_token, null, 'POST', { name: 'Appareil B2 synthétique' });
  assert.equal(response.status, 201, JSON.stringify(response.json));
  return response.json.deviceId;
}

async function makeGuest(label) {
  const guest = await anonymous();
  const deviceId = await enroll(guest.session);
  const response = await api('/guest/bootstrap', guest.session.access_token, deviceId, 'POST', {
    displayName: `Invité B2 ${label} ${randomUUID()}`,
    level: '6e'
  });
  assert.equal(response.status, 201, JSON.stringify(response.json));
  return {
    userId: guest.userId,
    token: guest.session.access_token,
    refreshToken: guest.session.refresh_token,
    deviceId,
    familyId: response.json.family.family_id,
    profileId: response.json.profile.profile_id
  };
}

function generationBody(generationId, prompt = PROMPT) {
  return {
    prompt,
    images: [jpegDataUrl()],
    chapterId: 'fractions',
    generationId,
    availableUnits: 999,
    debitedUnits: -50,
    reservedUnits: 0
  };
}

async function generate(guest, generationId, { base = primary.base, token = guest.token, prompt = PROMPT, signal = undefined } = {}) {
  return apiAt(base, `/profiles/${guest.profileId}/ai/quiz`, token, guest.deviceId, 'POST', generationBody(generationId, prompt), signal);
}

async function generateOk(guest, generationId, options = {}) {
  const response = await generate(guest, generationId, options);
  assert.equal(response.status, 200, JSON.stringify(response.json));
  return response.json;
}

async function allocation(accountId) {
  const rows = await sql`select * from flamquiz.guest_ai_allocations where account_id = ${accountId}`;
  assert.equal(rows.length, 1);
  return rows[0];
}

async function quota(guest, token = guest.token) {
  const response = await api(`/profiles/${guest.profileId}/ai/quota`, token, guest.deviceId);
  assert.equal(response.status, 200, JSON.stringify(response.json));
  return response.json.quota;
}

async function waitFor(description, query, predicate, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  let last;
  while (Date.now() < deadline) {
    last = await query();
    if (predicate(last)) return last;
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  throw new Error(`timeout ${description}: ${JSON.stringify(last)}`);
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

async function callbackSession(link) {
  const response = await fetch(link, { redirect: 'manual' });
  assert.equal(response.status, 303);
  const target = new URL(response.headers.get('location'));
  const fragment = new URLSearchParams(target.hash.slice(1));
  return {
    accessToken: fragment.get('access_token'),
    refreshToken: fragment.get('refresh_token'),
    intentId: target.searchParams.get('intent')
  };
}

function resetProvider(provider) {
  if (provider.state.hangReject) provider.state.hangReject(new Error('released by test cleanup'));
  if (provider.state.releaseHold) provider.state.releaseHold();
  provider.state.calls = 0;
  provider.state.behavior = 'ok';
  provider.state.holdPromise = null;
  provider.state.releaseHold = null;
  provider.state.hangReject = null;
  provider.state.lastHadImage = false;
}

const provider = makeProvider();

test.before(async () => {
  primary = await startApp(provider);
});

test.after(async () => {
  resetProvider(provider);
  await primary?.close();
  await sql.end();
});

test('M170-B2 L3 — quota total, concurrence, récupération et transfert adulte réel', async t => {
  await t.test('1. trois publications maximum, idempotence et zéro débit sur erreur', async () => {
    resetProvider(provider);
    const guest = await makeGuest('total');
    assert.deepEqual(
      (({ granted_units, debited_units, reserved_units, state }) => ({ granted_units, debited_units, reserved_units, state }))(await allocation(guest.userId)),
      { granted_units: 3, debited_units: 0, reserved_units: 0, state: 'active' }
    );
    assert.equal((await quota(guest)).availableUnits, 3);
    assert.equal((await quota(guest)).periodKey, 'total');

    const first = await generateOk(guest, 'gen-b2-1');
    assert.equal(first.quota.availableUnits, 2);
    assert.equal(first.quota.debitedUnits, 1);
    const replay = await generateOk(guest, 'gen-b2-1');
    assert.equal(replay.duplicate, true);
    assert.equal(provider.state.calls, 1);
    assert.equal((await allocation(guest.userId)).debited_units, 1);

    const conflict = await generate(guest, 'gen-b2-1', { prompt: 'Contenu différent' });
    assert.equal(conflict.status, 409);
    assert.equal(conflict.json.code, 'AI_GENERATION_KEY_CONFLICT');
    assert.equal(provider.state.calls, 1);

    provider.state.behavior = 'unusable';
    const unusable = await generate(guest, 'gen-b2-2');
    assert.equal(unusable.status, 422);
    assert.equal(unusable.json.code, 'AI_SOURCE_UNUSABLE');
    assert.equal((await allocation(guest.userId)).debited_units, 1);
    assert.equal((await allocation(guest.userId)).reserved_units, 0);

    provider.state.behavior = '500';
    const failed = await generate(guest, 'gen-b2-3');
    assert.equal(failed.status, 502);
    assert.equal((await allocation(guest.userId)).debited_units, 1);
    assert.equal((await allocation(guest.userId)).reserved_units, 0);
    provider.state.behavior = 'ok';
    await generateOk(guest, 'gen-b2-3');
    assert.equal((await allocation(guest.userId)).debited_units, 2);
    assert.equal((await allocation(guest.userId)).reserved_units, 0);

    await generateOk(guest, 'gen-b2-4');
    assert.equal((await quota(guest)).availableUnits, 0);
    const callsBeforeRefusal = provider.state.calls;
    const refused = await generate(guest, 'gen-b2-5');
    assert.equal(refused.status, 429);
    assert.equal(refused.json.code, 'AI_QUOTA_EXCEEDED');
    assert.equal(refused.json.details.quotaType, 'guest_total');
    assert.equal(provider.state.calls, callsBeforeRefusal, 'no provider call beyond the total');
    const completed = await sql`select count(*)::int as n from flamquiz.ai_generations where profile_id = ${guest.profileId} and status = 'completed'`;
    assert.equal(completed[0].n, 3);
    const afterReplay = await generateOk(guest, 'gen-b2-4');
    assert.equal(afterReplay.duplicate, true);
    assert.equal(provider.state.calls, callsBeforeRefusal);
    assert.equal((await allocation(guest.userId)).debited_units, 3);
    assert.equal((await allocation(guest.userId)).reserved_units, 0);
    const documents = await api(`/profiles/${guest.profileId}/documents`, guest.token, guest.deviceId);
    assert.equal(documents.status, 200);
    assert.equal(documents.json.documents.length, 3, 'published quizzes remain available at zero credit');
  });

  await t.test('2. concurrence sur le dernier crédit : une seule réservation et un seul appel', async () => {
    resetProvider(provider);
    const guest = await makeGuest('last-credit');
    await generateOk(guest, 'gen-b2-last-1');
    await generateOk(guest, 'gen-b2-last-2');
    assert.equal((await allocation(guest.userId)).debited_units, 2);

    const concurrentProvider = makeProvider();
    let release;
    concurrentProvider.state.holdPromise = new Promise(resolve => { release = resolve; });
    concurrentProvider.state.releaseHold = release;
    concurrentProvider.state.behavior = 'hold';
    const dedicated = await startApp(concurrentProvider, 2);
    try {
      const first = generate(guest, 'gen-b2-last-a', { base: dedicated.base });
      const second = generate(guest, 'gen-b2-last-b', { base: dedicated.base });
      const early = await Promise.race([first, second]);
      assert.equal(early.status, 429, JSON.stringify(early.json));
      assert.equal(early.json.code, 'AI_QUOTA_EXCEEDED');
      await waitFor('unique provider call started', () => concurrentProvider.state.calls, count => count === 1);
      assert.equal(concurrentProvider.state.calls, 1);
      concurrentProvider.state.behavior = 'ok';
      release();
      const results = await Promise.all([first, second]);
      assert.deepEqual(results.map(result => result.status).sort((a, b) => a - b), [200, 429]);
      assert.equal(concurrentProvider.state.calls, 1);
      const row = await allocation(guest.userId);
      assert.equal(row.granted_units, 3);
      assert.equal(row.debited_units, 3);
      assert.equal(row.reserved_units, 0);
    } finally {
      concurrentProvider.state.behavior = 'ok';
      release();
      await dedicated.close();
    }
  });

  await t.test('3. issue incertaine : réservation conservée puis réconciliation et retry sur la même clé', async () => {
    resetProvider(provider);
    const guest = await makeGuest('unknown');
    provider.state.behavior = 'hang';
    const controller = new AbortController();
    const request = generate(guest, 'gen-b2-unknown', { signal: controller.signal });
    await waitFor('provider hang', () => provider.state.calls, calls => calls === 1);
    controller.abort();
    await assert.rejects(request);
    await waitFor('outcome_unknown', async () => (await sql`select status from flamquiz.ai_generations where profile_id = ${guest.profileId} and generation_id = 'gen-b2-unknown'`)[0]?.status, status => status === 'outcome_unknown');
    let row = await allocation(guest.userId);
    assert.equal(row.debited_units, 0);
    assert.equal(row.reserved_units, 1);
    assert.equal((await quota(guest)).generationInProgress, true);

    const reconciled = await primary.app.reconcileAiGenerations();
    assert.equal(reconciled.reconciled, 1);
    row = await allocation(guest.userId);
    assert.equal(row.debited_units, 0);
    assert.equal(row.reserved_units, 0);
    provider.state.behavior = 'ok';
    provider.state.hangReject = null;
    await generateOk(guest, 'gen-b2-unknown');
    row = await allocation(guest.userId);
    assert.equal(row.debited_units, 1);
    assert.equal(row.reserved_units, 0);
    assert.equal(provider.state.calls, 2, 'one aborted call and one explicit retry');
  });

  await t.test('4. conversion OTP : refus pendant une génération, transfert idempotent et solde courant distinct', async () => {
    resetProvider(provider);
    const guest = await makeGuest('conversion');
    await generateOk(guest, 'gen-b2-conversion-1');
    const email = `b2-conversion-${randomUUID()}@example.test`;
    const intentId = randomUUID();
    const started = await api('/account/conversion/start', guest.token, guest.deviceId, 'POST', { intentId, email });
    assert.equal(started.status, 200, JSON.stringify(started.json));
    const callback = await callbackSession(await mailLink(email));
    assert.equal(callback.intentId, intentId);

    provider.state.behavior = 'hang';
    const controller = new AbortController();
    const activeRequest = generate(guest, 'gen-b2-conversion-active', { signal: controller.signal });
    await waitFor('active provider call', () => provider.state.calls, calls => calls === 2);
    const refused = await api('/account/complete-registration', callback.accessToken, guest.deviceId, 'POST', { intentId });
    assert.equal(refused.status, 409, JSON.stringify(refused.json));
    assert.equal(refused.json.code, 'AI_GENERATION_IN_PROGRESS');
    assert.equal((await allocation(guest.userId)).state, 'active');
    controller.abort();
    await assert.rejects(activeRequest);
    await waitFor('active generation unknown', async () => (await sql`select status from flamquiz.ai_generations where profile_id = ${guest.profileId} and generation_id = 'gen-b2-conversion-active'`)[0]?.status, status => status === 'outcome_unknown');
    await primary.app.reconcileAiGenerations();
    provider.state.behavior = 'ok';
    provider.state.hangReject = null;

    const completed = await api('/account/complete-registration', callback.accessToken, guest.deviceId, 'POST', { intentId });
    assert.equal(completed.status, 200, JSON.stringify(completed.json));
    assert.equal(completed.json.duplicate, false);
    assert.equal(completed.json.aiCredit.availableUnits, 2);
    assert.equal(completed.json.aiCredit.debitedUnits, 1);
    assert.equal(completed.json.aiCredit.transfer.state, 'transferred');
    let row = await allocation(guest.userId);
    assert.equal(row.state, 'transferred');
    assert.equal(row.transfer_intent_id, intentId);
    assert.equal(row.transfer_debited_units, 1);
    assert.equal(row.debited_units, 1);

    const replay = await api('/account/complete-registration', callback.accessToken, guest.deviceId, 'POST', { intentId });
    assert.equal(replay.status, 200, JSON.stringify(replay.json));
    assert.equal(replay.json.duplicate, true);
    assert.equal(replay.json.aiCredit.availableUnits, 2);

    await generateOk(guest, 'gen-b2-conversion-2', { token: callback.accessToken });
    row = await allocation(guest.userId);
    assert.equal(row.debited_units, 2);
    assert.equal(row.reserved_units, 0);
    assert.equal((await quota(guest, callback.accessToken)).availableUnits, 1);

    const laterReplay = await api('/account/complete-registration', callback.accessToken, guest.deviceId, 'POST', { intentId });
    assert.equal(laterReplay.status, 200);
    assert.equal(laterReplay.json.aiCredit.availableUnits, 2, 'replay returns the original transfer snapshot');
    assert.equal(laterReplay.json.aiCredit.debitedUnits, 1);
    assert.equal((await quota(guest, callback.accessToken)).availableUnits, 1, 'quota read returns the current balance');

    const family = await api('/family/snapshot', callback.accessToken, guest.deviceId);
    const additional = await api('/profiles', callback.accessToken, guest.deviceId, 'POST', {
      displayName: 'Profil adulte distinct', baseRevision: family.json.snapshot.revision
    });
    assert.equal(additional.status, 201, JSON.stringify(additional.json));
    const otherQuota = await api(`/profiles/${additional.json.profile.profile_id}/ai/quota`, callback.accessToken, guest.deviceId);
    assert.equal(otherQuota.status, 200);
    assert.equal(otherQuota.json.quota.kind, 'profile_period');
    assert.equal((await sql`select count(*)::int as n from flamquiz.guest_ai_allocations where account_id = ${guest.userId}`)[0].n, 1);
  });

  await t.test('5. backfill paresseux : historique existant sans nouveau crédit', async () => {
    resetProvider(provider);
    const guest = await makeGuest('backfill');
    await generateOk(guest, 'gen-b2-backfill-1');
    await sql`delete from flamquiz.guest_ai_allocations where account_id = ${guest.userId}`;
    let current = await quota(guest);
    assert.equal(current.grantedUnits, 3);
    assert.equal(current.debitedUnits, 1);
    assert.equal(current.availableUnits, 2);

    for (let index = 2; index <= 4; index += 1) {
      await sql`
        insert into flamquiz.ai_generations(family_id, profile_id, generation_id, request_hash, status, quiz_id, quota_debited)
        values (${guest.familyId}, ${guest.profileId}, ${`gen-b2-legacy-${index}`}, ${'a'.repeat(64)}, 'completed', ${`ai-legacy-${index}`}, true)
      `;
    }
    await sql`delete from flamquiz.guest_ai_allocations where account_id = ${guest.userId}`;
    current = await quota(guest);
    assert.equal(current.grantedUnits, 4, 'legacy overage is absorbed for accounting only');
    assert.equal(current.debitedUnits, 4);
    assert.equal(current.availableUnits, 0);
  });

  await t.test('6. GET quota en lecture seule, autorisations et méthodes refusées', async () => {
    resetProvider(provider);
    const guest = await makeGuest('read-only');
    const other = await makeGuest('other-reader');
    const path = `/profiles/${guest.profileId}/ai/quota`;
    const snapshot = async () => ({
      allocations: await sql`
        select granted_units, debited_units, reserved_units, state
        from flamquiz.guest_ai_allocations where account_id = ${guest.userId}
      `,
      usage: await sql`
        select debited_units, reserved_units from flamquiz.profile_ai_usage
        where family_id = ${guest.familyId} and profile_id = ${guest.profileId}
      `,
      generations: await sql`
        select generation_id, status, quota_debited from flamquiz.ai_generations
        where family_id = ${guest.familyId} and profile_id = ${guest.profileId}
        order by generation_id
      `
    });

    const before = await snapshot();
    const anonymousResponse = await api(path, '', guest.deviceId);
    assert.equal(anonymousResponse.status, 401);
    const crossProfile = await api(path, other.token, other.deviceId);
    assert.equal(crossProfile.status, 403);
    assert.equal(crossProfile.json.code, 'PROFILE_FORBIDDEN');

    for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
      const response = await api(path, guest.token, guest.deviceId, method, {});
      assert.equal(response.status, 405);
      assert.equal(response.json.code, 'METHOD_NOT_ALLOWED');
      assert.equal(response.headers.get('allow'), 'GET');
    }
    const generationMethod = await api(`/profiles/${guest.profileId}/ai/quiz`, guest.token, guest.deviceId, 'GET');
    assert.equal(generationMethod.status, 405);
    assert.equal(generationMethod.json.code, 'METHOD_NOT_ALLOWED');
    assert.equal(generationMethod.headers.get('allow'), 'POST');

    const first = await quota(guest);
    const second = await quota(guest);
    assert.deepEqual(second, first);
    assert.equal(first.availableUnits, 3);
    assert.equal(provider.state.calls, 0);
    assert.deepEqual(await snapshot(), before);

    await sql`delete from flamquiz.guest_ai_allocations where account_id = ${guest.userId}`;
    const beforeLegacyRead = await snapshot();
    const legacy = await quota(guest);
    assert.equal(legacy.grantedUnits, 3);
    assert.equal(legacy.debitedUnits, 0);
    assert.equal(legacy.availableUnits, 3);
    assert.deepEqual(await snapshot(), beforeLegacyRead);
    assert.equal((await sql`select count(*)::int as n from flamquiz.guest_ai_allocations where account_id = ${guest.userId}`)[0].n, 0);

    const generated = await generateOk(guest, 'gen-b2-read-only-backfill');
    assert.equal(provider.state.calls, 1);
    assert.equal(generated.quota.availableUnits, 2);
    assert.equal((await allocation(guest.userId)).debited_units, 1);
    assert.equal((await allocation(guest.userId)).reserved_units, 0);
  });
});

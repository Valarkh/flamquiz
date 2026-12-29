import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { once } from 'node:events';
import { createApp } from '../../backend/src/app.js';
import { createDatabase } from '../../backend/src/db.js';

const require = createRequire(new URL('../../backend/package.json', import.meta.url));
const { createClient } = require('@supabase/supabase-js');

const SUPABASE_URL = (process.env.SUPABASE_URL || process.env.API_URL || '').replace(/\/$/, '');
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SERVICE_ROLE_KEY || process.env.SECRET_KEY;
const PUBLISHABLE_KEY = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY || process.env.PUBLISHABLE_KEY || process.env.ANON_KEY;
const DATABASE_URL = process.env.DATABASE_URL || process.env.DB_URL;
const EVIDENCE_DIR = process.env.P9_R4_EVIDENCE_DIR || '/tmp';

for (const [name, value] of Object.entries({ SUPABASE_URL, SERVICE_KEY, PUBLISHABLE_KEY, DATABASE_URL })) {
  assert.ok(value, `${name} is required`);
}
for (const [name, value] of Object.entries({ SUPABASE_URL, DATABASE_URL })) {
  assert.ok(['127.0.0.1', 'localhost', '::1'].includes(new URL(value).hostname), `${name} must be loopback`);
}

const sql = createDatabase(DATABASE_URL);
const evidence = {
  kind: 'P9-R4 investigation baseline; not a target specification',
  registry: {},
  direct: {},
  authorization: {},
  restored: {},
  provider: {}
};
let primary;
let providerCalls = 0;

function providerQuiz() {
  return {
    title: 'Investigation P9-R4 synthétique',
    subject: 'Maths',
    questions: Array.from({ length: 8 }, (_, index) => ({
      q: `Question synthétique ${index + 1} ?`,
      choices: ['choix A', 'choix B', 'choix C'],
      answer: 0,
      why: 'Explication synthétique',
      tip: 'Astuce synthétique'
    }))
  };
}

const providerFetch = async () => {
  providerCalls += 1;
  return {
    ok: true,
    status: 200,
    headers: { get: () => null },
    json: async () => ({
      choices: [{ message: { content: JSON.stringify(providerQuiz()) } }],
      usage: { prompt_tokens: 10, completion_tokens: 20 }
    })
  };
};

async function startApp() {
  const app = createApp({
    sql,
    supabaseUrl: SUPABASE_URL,
    serviceRoleKey: SERVICE_KEY,
    allowedOrigins: [],
    fetchImpl: (url, options) => new URL(url).origin === new URL(SUPABASE_URL).origin
      ? globalThis.fetch(url, options)
      : providerFetch(url, options),
    aiConfig: {
      provider: 'openai',
      apiKey: 'p9r4-synthetic-provider-key',
      model: 'p9r4-synthetic-model',
      baseUrl: 'http://127.0.0.1:9/v1/chat/completions',
      timeoutMs: 1500,
      maxConcurrent: 1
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

async function api(path, token, deviceId, method = 'GET', body = undefined) {
  const headers = {};
  if (token) headers.authorization = `Bearer ${token}`;
  if (deviceId) headers['x-device-id'] = deviceId;
  if (body !== undefined) headers['content-type'] = 'application/json';
  const response = await fetch(primary.base + path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  return { status: response.status, json: await response.json().catch(() => ({})) };
}

async function anonymous() {
  const client = createClient(SUPABASE_URL, PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
  });
  const result = await client.auth.signInAnonymously();
  assert.ifError(result.error);
  assert.ok(result.data.session?.access_token);
  return { session: result.data.session, userId: result.data.user.id };
}

async function enroll(session) {
  const response = await api('/devices/enroll', session.access_token, null, 'POST', { name: 'Appareil P9-R4 synthétique' });
  assert.equal(response.status, 201);
  return response.json.deviceId;
}

async function bootstrap(session, deviceId, label) {
  return api('/guest/bootstrap', session.access_token, deviceId, 'POST', {
    displayName: `Investigation ${label} ${randomUUID()}`,
    level: '6e'
  });
}

async function makeGuest(label) {
  const identity = await anonymous();
  const deviceId = await enroll(identity.session);
  const response = await bootstrap(identity.session, deviceId, label);
  assert.equal(response.status, 201);
  return {
    userId: identity.userId,
    token: identity.session.access_token,
    deviceId,
    familyId: response.json.family.family_id,
    profileId: response.json.profile.profile_id
  };
}

function jpegDataUrl() {
  const bytes = Buffer.alloc(26);
  bytes[0] = 0xff; bytes[1] = 0xd8; bytes[2] = 0xff; bytes[3] = 0xc0;
  bytes.writeUInt16BE(17, 4);
  bytes[6] = 8;
  bytes.writeUInt16BE(16, 7);
  bytes.writeUInt16BE(32, 9);
  bytes[11] = 3;
  bytes[24] = 0xff; bytes[25] = 0xd9;
  return 'data:image/jpeg;base64,' + bytes.toString('base64');
}

async function registrySnapshot() {
  const tables = await sql`
    select table_name from information_schema.tables
    where table_schema = 'flamquiz'
      and table_name ~ '(privacy|consent|purpose|notice|legal)'
    order by table_name
  `;
  const columns = await sql`
    select table_name, column_name from information_schema.columns
    where table_schema = 'flamquiz'
      and column_name ~ '(privacy|consent|purpose|notice|legal|parental_authority|majority)'
    order by table_name, column_name
  `;
  return {
    tables: tables.map(row => row.table_name),
    columns: columns.map(row => `${row.table_name}.${row.column_name}`)
  };
}

function resultFact(response) {
  return { status: response.status, code: response.json?.code || null, duplicate: response.json?.duplicate === true };
}

test.before(async () => {
  primary = await startApp();
});

test.after(async () => {
  await primary?.close();
  await sql.end();
  mkdirSync(EVIDENCE_DIR, { recursive: true });
  writeFileSync(`${EVIDENCE_DIR}/p9-r4-backend-evidence.json`, JSON.stringify(evidence, null, 2) + '\n', { mode: 0o600 });
});

test('P9-R4 L3 — investigation des gates avant authentification sur backend réel', async t => {
  let guestA;

  await t.test('Constat baseline : registre absent et bootstrap direct sans parcours UI', async () => {
    evidence.registry.before = await registrySnapshot();
    assert.deepEqual(evidence.registry.before, { tables: [], columns: [] });

    const unauthenticated = await api('/devices/enroll', null, null, 'POST', { name: 'Sans session' });
    assert.equal(unauthenticated.status, 401);
    assert.equal(unauthenticated.json.code, 'SESSION_INVALID');
    evidence.direct.unauthenticatedEnroll = resultFact(unauthenticated);

    const identity = await anonymous();
    const deviceId = await enroll(identity.session);
    const created = await bootstrap(identity.session, deviceId, 'direct');
    assert.equal(created.status, 201);
    const replay = await bootstrap(identity.session, deviceId, 'direct');
    assert.equal(replay.status, 200);
    assert.equal(replay.json.duplicate, true);

    guestA = {
      userId: identity.userId,
      token: identity.session.access_token,
      deviceId,
      familyId: created.json.family.family_id,
      profileId: created.json.profile.profile_id
    };
    const rows = await sql`
      select
        (select count(*)::int from flamquiz.families where owner_account_id = ${guestA.userId}) as families,
        (select count(*)::int from flamquiz.profiles p join flamquiz.families f on f.family_id = p.family_id where f.owner_account_id = ${guestA.userId}) as profiles,
        (select count(*)::int from flamquiz.devices where guest_account_id = ${guestA.userId}) as devices,
        (select count(*)::int from flamquiz.guest_ai_allocations where account_id = ${guestA.userId}) as allocations
    `;
    assert.deepEqual(rows[0], { families: 1, profiles: 1, devices: 1, allocations: 1 });
    evidence.direct.anonymousIdentityCreated = true;
    evidence.direct.enroll = { status: 201 };
    evidence.direct.bootstrap = resultFact(created);
    evidence.direct.bootstrapReplay = resultFact(replay);
    evidence.direct.mutations = rows[0];
    evidence.direct.providerCallsAfterBootstrap = providerCalls;
    assert.equal(providerCalls, 0);
  });

  await t.test('Les contrôles Auth, appareil, famille et rôle existant restent autoritaires', async () => {
    const noDevice = await api('/family/snapshot', guestA.token, null);
    assert.equal(noDevice.status, 401);
    assert.equal(noDevice.json.code, 'DEVICE_REQUIRED');

    const wrongDevice = await api('/family/snapshot', guestA.token, randomUUID());
    assert.equal(wrongDevice.status, 401);
    assert.equal(wrongDevice.json.code, 'SESSION_INVALID');

    const guestB = await makeGuest('etranger');
    const crossProfile = await api(`/profiles/${guestA.profileId}/snapshot`, guestB.token, guestB.deviceId);
    assert.equal(crossProfile.status, 403);
    assert.equal(crossProfile.json.code, 'PROFILE_FORBIDDEN');

    const parentManagement = await api('/profiles', guestA.token, guestA.deviceId, 'POST', {
      displayName: 'Profil parental interdit',
      baseRevision: 0,
      level: '6e'
    });
    assert.equal(parentManagement.status, 403);
    assert.equal(parentManagement.json.code, 'ADULT_REQUIRED');

    evidence.authorization = {
      noDevice: resultFact(noDevice),
      wrongDevice: resultFact(wrongDevice),
      crossProfile: resultFact(crossProfile),
      guestParentManagement: resultFact(parentManagement)
    };
  });

  await t.test('Appel IA direct et session restaurée sans preuve de finalité dans le contrat actuel', async () => {
    const generationId = `p9r4-${randomUUID()}`;
    const before = providerCalls;
    const generated = await api(`/profiles/${guestA.profileId}/ai/quiz`, guestA.token, guestA.deviceId, 'POST', {
      prompt: 'Leçon synthétique : crée 8 questions.',
      images: [jpegDataUrl()],
      chapterId: 'investigation-p9-r4',
      generationId
    });
    assert.equal(generated.status, 200);
    assert.equal(generated.json.generation.status, 'completed');
    assert.equal(providerCalls - before, 1);

    const generationRows = await sql`
      select status from flamquiz.ai_generations
      where profile_id = ${guestA.profileId} and generation_id = ${generationId}
    `;
    assert.equal(generationRows.length, 1);
    assert.equal(generationRows[0].status, 'completed');
    const allocation = await sql`
      select debited_units, reserved_units from flamquiz.guest_ai_allocations
      where account_id = ${guestA.userId}
    `;
    assert.deepEqual(allocation[0], { debited_units: 1, reserved_units: 0 });

    const restored = await api('/family/snapshot', guestA.token, guestA.deviceId);
    assert.equal(restored.status, 200);
    assert.equal(restored.json.access.kind, 'guest');
    evidence.registry.after = await registrySnapshot();
    assert.deepEqual(evidence.registry.after, { tables: [], columns: [] });

    evidence.provider = {
      callsForDirectGeneration: providerCalls - before,
      generationStatus: generationRows[0].status,
      debitedUnits: allocation[0].debited_units,
      reservedUnits: allocation[0].reserved_units,
      requestContainedPurposeOrNoticeProof: false
    };
    evidence.restored.snapshot = resultFact(restored);
    evidence.restored.access = restored.json.access;
  });
});

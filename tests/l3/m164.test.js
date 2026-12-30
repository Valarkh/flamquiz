// M164 — preuves L3 réelles du store de session de quiz contre Supabase Auth + PostgreSQL locaux (CI Docker).
// Chaîne réelle : client runtime + backend + GoTrue + PostgreSQL. Seul le storage local est en mémoire (déclaré).
// Vérifie : persistance du document session-quiz, synchronisation inter-appareils, attribution au profil,
// fraîcheur (une session ancienne n'écrase pas une récente), clear non-ressuscitant, CAS, isolation
// inter-familles, et l'absence de toute tentative/récompense créée par la session.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createApp } from '../../backend/src/app.js';
import { createDatabase } from '../../backend/src/db.js';
import { parseRuntimeConfig, createFlamQuizRuntime, createQuizSessionStore, QUIZ_SESSION_DOCUMENT_ID } from '../../runtime/src/index.js';

const require = createRequire(new URL('../../backend/package.json', import.meta.url));
const { createClient } = require('@supabase/supabase-js');

function envValue(...names) {
  for (const name of names) {
    const raw = process.env[name];
    if (raw) return raw.trim().replace(/^['"]|['"]$/g, '');
  }
  return '';
}

const SUPABASE_URL = envValue('SUPABASE_URL', 'API_URL').replace(/\/$/, '');
const SERVICE_KEY = envValue('SUPABASE_SERVICE_ROLE_KEY', 'SERVICE_ROLE_KEY', 'SECRET_KEY');
const ANON_KEY = envValue('SUPABASE_ANON_KEY', 'SUPABASE_PUBLISHABLE_KEY', 'ANON_KEY');
const DATABASE_URL = envValue('DATABASE_URL', 'DB_URL');
const PEPPER = process.env.PIN_PEPPER || 'm160-local-test-pepper-0123456789';
const PARENT_PASSWORD = 'parent-pass-123';

assert.ok(SUPABASE_URL, 'SUPABASE_URL/API_URL manquant');
assert.ok(SERVICE_KEY, 'clé service manquante');
assert.ok(ANON_KEY, 'clé anon/publishable manquante');
assert.ok(DATABASE_URL, 'DATABASE_URL/DB_URL manquant');
for (const [name, value] of [['SUPABASE_URL', SUPABASE_URL], ['DATABASE_URL', DATABASE_URL]]) {
  assert.ok(/127\.0\.0\.1|localhost|::1/.test(value), `${name} doit être loopback`);
}

async function authAdmin(path, body) {
  const response = await fetch(SUPABASE_URL + '/auth/v1' + path, {
    method: 'POST',
    headers: { apikey: SERVICE_KEY, authorization: `Bearer ${SERVICE_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify(body)
  });
  const payload = await response.json().catch(() => ({}));
  return { status: response.status, payload };
}

async function createParent(email) {
  const created = await authAdmin('/admin/users', { email, password: PARENT_PASSWORD, email_confirm: true });
  assert.ok([200, 201].includes(created.status), `création ${email}: ${JSON.stringify(created.payload)}`);
}

const sql = createDatabase(DATABASE_URL);
let server;
let baseUrl;

test.before(async () => {
  const app = createApp({ sql, supabaseUrl: SUPABASE_URL, serviceRoleKey: SERVICE_KEY, pinPepper: PEPPER, allowedOrigins: [] });
  server = app.server;
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  await new Promise(resolve => server.close(resolve));
  await sql.end();
});

function memoryStorage() {
  const map = new Map();
  return {
    getItem: key => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => { map.set(key, String(value)); },
    removeItem: key => { map.delete(key); }
  };
}

function memoryDeviceStorage() {
  let deviceId = null;
  return {
    get: async () => deviceId,
    set: async value => { deviceId = value ?? null; }
  };
}

function memoryKeyValueStorage() {
  const map = new Map();
  return {
    async get(key) { return map.has(key) ? map.get(key) : null; },
    async set(key, value) { if (value === null || value === undefined) map.delete(key); else map.set(key, value); }
  };
}

function makeRuntime({ storage, deviceStorage, fetchImpl = globalThis.fetch }) {
  const config = parseRuntimeConfig({
    schemaVersion: 1,
    api: { baseUrl },
    supabase: { url: SUPABASE_URL, anonKey: ANON_KEY }
  });
  return createFlamQuizRuntime({
    config,
    deviceStorage,
    fetchImpl,
    createSupabaseClient: (url, key, options) => createClient(url, key, {
      ...options,
      auth: { ...options.auth, storage, autoRefreshToken: false, detectSessionInUrl: false }
    })
  });
}

function quizState(profileId, overrides = {}) {
  return {
    sessionVersion: 1,
    status: 'active',
    quizId: 'quiz-42',
    title: 'Quiz démo',
    profileId,
    questionIndex: 1,
    score: 1,
    answers: [0, null, null],
    quiz: {
      title: 'Quiz démo',
      questions: [
        { q: 'Q1 ?', choices: ['a', 'b'], answer: 0 },
        { q: 'Q2 ?', choices: ['a', 'b'], answer: 1 },
        { q: 'Q3 ?', choices: ['a', 'b'], answer: 0 }
      ]
    },
    ...overrides
  };
}

async function remoteSession(runtime, profileId) {
  const docs = await runtime.getProfileDocuments(profileId);
  return (docs.documents || []).find(document => document.id === QUIZ_SESSION_DOCUMENT_ID) || null;
}

test('L3 session de quiz : persistance réelle, sync inter-appareils, attribution, fraîcheur, CAS, clear, isolation', async () => {
  const suffix = Date.now();
  const email1 = `m164-p1-${suffix}@example.test`;
  await createParent(email1);

  const runtime1 = makeRuntime({ storage: memoryStorage(), deviceStorage: memoryDeviceStorage() });
  await runtime1.signIn(email1, PARENT_PASSWORD);
  await runtime1.enrollDevice('l3-m164-appareil-1');
  const family = await runtime1.createFamily('Famille M164');
  const familyId = family.family.family_id;
  const profileA = await runtime1.createProfile('Alice', family.snapshot.revision);
  const profileIdA = profileA.profile.profile_id;
  const familyAfterA = await runtime1.getFamilySnapshot();
  const profileB = await runtime1.createProfile('Bob', familyAfterA.snapshot.revision);
  const profileIdB = profileB.profile.profile_id;

  // 1. Sauvegarde réelle : le document session-quiz est persisté pour le bon profil.
  const storageA1 = memoryKeyValueStorage();
  const storeA1 = createQuizSessionStore({ runtime: runtime1, profileId: profileIdA, storage: storageA1 });
  await storeA1.pause(quizState(profileIdA));
  const remote = await remoteSession(runtime1, profileIdA);
  assert.ok(remote, 'document session-quiz présent côté serveur');
  assert.equal(remote.payload.profileId, profileIdA, 'attribution au profil d’origine');
  assert.equal(remote.payload.questionIndex, 1);
  assert.deepEqual(remote.payload.answers, [0, null, null]);
  assert.equal(remote.payload.status, 'active');

  // 2. Second appareil (autre storage local) : la reprise vient du serveur.
  const storeA2 = createQuizSessionStore({ runtime: runtime1, profileId: profileIdA, storage: memoryKeyValueStorage() });
  const resumed = await storeA2.resume();
  assert.equal(resumed.questionIndex, 1, 'session restaurée sur un second appareil');
  assert.equal(resumed.profileId, profileIdA);
  assert.deepEqual(resumed.answers, [0, null, null]);

  // 3. Attribution : un document au payload d’un autre profil est refusé.
  const docsB = await runtime1.getProfileDocuments(profileIdB);
  const revisionB = (docsB.documents || []).find(document => document.id === QUIZ_SESSION_DOCUMENT_ID)?.revision || 0;
  await runtime1.putProfileDocument(profileIdB, QUIZ_SESSION_DOCUMENT_ID, { ...quizState(profileIdA), id: QUIZ_SESSION_DOCUMENT_ID }, revisionB);
  const storeB = createQuizSessionStore({ runtime: runtime1, profileId: profileIdB, storage: memoryKeyValueStorage() });
  await assert.rejects(() => storeB.resume(), error => error.code === 'QUIZ_SESSION_FOREIGN_PROFILE');

  // 4. Fraîcheur : une session distante plus récente n’est pas écrasée par une copie ancienne.
  const current = await remoteSession(runtime1, profileIdA);
  await runtime1.putProfileDocument(profileIdA, QUIZ_SESSION_DOCUMENT_ID, {
    ...quizState(profileIdA, { quizId: 'session-recente', updatedAt: '2099-01-01T00:00:00.000Z' }),
    id: QUIZ_SESSION_DOCUMENT_ID
  }, current.revision);
  const storeLate = createQuizSessionStore({ runtime: runtime1, profileId: profileIdA, storage: memoryKeyValueStorage() });
  const kept = await storeLate.pause(quizState(profileIdA, { quizId: 'ancienne-copie' }));
  assert.equal(kept.quizId, 'session-recente', 'la session distante plus récente est conservée');
  const afterLate = await remoteSession(runtime1, profileIdA);
  assert.equal(afterLate.payload.quizId, 'session-recente', 'aucune écriture destructive côté serveur');

  // 5. CAS réel : une écriture sur une révision obsolète est refusée par le backend.
  await assert.rejects(
    () => runtime1.putProfileDocument(profileIdA, QUIZ_SESSION_DOCUMENT_ID, { ...quizState(profileIdA), id: QUIZ_SESSION_DOCUMENT_ID }, current.revision),
    error => error?.code === 'DOCUMENT_REVISION_CONFLICT' || error?.status === 409
  );

  // 6. Clear respecte d'abord une session distante strictement plus récente.
  const storeClearStale = createQuizSessionStore({ runtime: runtime1, profileId: profileIdA, storage: memoryKeyValueStorage() });
  const preservedByClear = await storeClearStale.clear();
  assert.equal(preservedByClear.quizId, 'session-recente', 'un clear local ne détruit pas une session distante plus récente');
  assert.equal((await storeClearStale.resume()).quizId, 'session-recente');

  // Une session distante plus ancienne peut ensuite être effacée par une intention locale plus récente.
  const beforeClear = await remoteSession(runtime1, profileIdA);
  await runtime1.putProfileDocument(profileIdA, QUIZ_SESSION_DOCUMENT_ID, {
    ...beforeClear.payload,
    updatedAt: '2000-01-01T00:00:00.000Z'
  }, beforeClear.revision);
  const storeClear = createQuizSessionStore({ runtime: runtime1, profileId: profileIdA, storage: memoryKeyValueStorage() });
  await storeClear.clear();
  assert.equal(await storeClear.resume(), null, 'session plus ancienne supprimée : resume null');
  const cleared = await remoteSession(runtime1, profileIdA);
  assert.equal(cleared.payload.status, 'cleared');

  // 7. Isolation inter-familles : un autre parent ne lit pas la session d’Alice.
  const email2 = `m164-p2-${suffix}@example.test`;
  await createParent(email2);
  const runtime2 = makeRuntime({ storage: memoryStorage(), deviceStorage: memoryDeviceStorage() });
  await runtime2.signIn(email2, PARENT_PASSWORD);
  await runtime2.enrollDevice('l3-m164-appareil-2');
  await runtime2.createFamily('Famille M164 bis');
  await assert.rejects(
    () => runtime2.getProfileDocuments(profileIdA),
    error => error?.status === 403
  );

  // 8. Aucune tentative ni récompense créée par le cycle de session.
  const attempts = await sql`select count(*)::int as n from flamquiz.attempts where family_id = ${familyId}`;
  assert.equal(attempts[0].n, 0, 'aucune tentative serveur créée par pause/resume/clear');
  const rewards = await sql`select count(*)::int as n from flamquiz.reward_events where family_id = ${familyId}`;
  assert.equal(rewards[0].n, 0, 'aucune récompense créée par la session');
});

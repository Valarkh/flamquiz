// M163 — preuves L3 réelles du pont M136/M138 (claude-compat) contre Supabase Auth + PostgreSQL locaux (CI Docker).
// Chaîne réelle : client runtime + pont claude-compat + backend + GoTrue + PostgreSQL.
// Adaptations d'environnement Node DÉCLARÉES (non présentées comme des proofs navigateur) :
//   - stockage de session Auth en mémoire (pas de localStorage dans Node) ;
//   - deviceStorage en mémoire ;
//   - store local M153 SIMULÉ (createLocalStore mémoire) à la place d'IndexedDB.
// Le quiz photo est semé par INSERT SQL direct : la publication photo est interdite au client (403),
// ce seed est le contour documenté pour ce test, pas une fonctionnalité produit.
// Aucune donnée réelle, aucun secret affiché, URLs loopback uniquement.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createApp } from '../../backend/src/app.js';
import { createDatabase } from '../../backend/src/db.js';
import { parseRuntimeConfig, createFlamQuizRuntime, createClaudeCompatibility } from '../../runtime/src/index.js';
import { createLocalStore } from '../../prototype-local/m153-quiz-completion/src/simulated-adapters.js';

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

test('L3 pont M136/M138 : complétion serveur réelle, étoiles, idempotence, reprise hors ligne, refus inter-familles', async () => {
  const suffix = Date.now();
  const email1 = `m163-p1-${suffix}@example.test`;
  await createParent(email1);

  const storage1 = memoryStorage();
  const deviceBox1 = memoryDeviceStorage();
  const recordedCompletions = [];
  const recordingFetch = async (url, options = {}) => {
    if (String(url).includes('/completions') && options.method === 'POST') {
      recordedCompletions.push(JSON.parse(String(options.body)));
    }
    return fetch(url, options);
  };
  const runtime1 = makeRuntime({ storage: storage1, deviceStorage: deviceBox1, fetchImpl: recordingFetch });
  await runtime1.signIn(email1, PARENT_PASSWORD);
  const enrolled = await runtime1.enrollDevice('l3-m163-appareil-1');
  assert.ok(enrolled.deviceId, 'appareil enrôlé auprès du vrai backend');
  const family = await runtime1.createFamily('Famille M163');
  const familyId = family.family.family_id;
  const profile = await runtime1.createProfile('Alice', family.snapshot.revision);
  const profileId = profile.profile.profile_id;

  // Quiz photo immuable semé en SQL (contour documenté, publication photo interdite au client).
  // Format identique à normalizeQuiz (backend/src/quizzes.js) : points: 1 par question.
  const serverQuestions = [
    { id: 'q1', points: 1, choices: [{ id: 'q1-c1' }, { id: 'q1-c2' }, { id: 'q1-c3' }], correctChoiceId: 'q1-c2' },
    { id: 'q2', points: 1, choices: [{ id: 'q2-c1' }, { id: 'q2-c2' }], correctChoiceId: 'q2-c1' }
  ];
  await sql`
    insert into flamquiz.quiz_versions(
      family_id, profile_id, quiz_id, quiz_version, title, subject, level, quiz_type,
      chapter_id, questions, reward
    ) values (
      ${familyId}, ${profileId}, 'quiz-photo-l3', 'v1', 'Quiz photo L3', 'Maths', '6e', 'photo',
      'maths', ${sql.json(serverQuestions)}::jsonb, ${sql.json({ bonus: false, thresholds: [] })}::jsonb
    )`;

  // Pont réel + store local SIMULÉ (déclaré en tête de fichier).
  const localStore = createLocalStore();
  const compat = createClaudeCompatibility({ runtime: runtime1, familyId, profileId, createLocalStore: () => localStore });
  const quiz = {
    quizId: 'quiz-photo-l3', quizVersion: 'v1',
    title: 'Quiz photo L3', subject: 'Maths', level: '6e', chapitre: 'maths',
    questions: [
      { q: 'Combien font 2+2 ?', choices: ['3', '4', '5'], answer: 1, choiceIds: ['q1-c1', 'q1-c2', 'q1-c3'], why: '2+2=4' },
      { q: 'Combien font 3+3 ?', choices: ['6', '5'], answer: 0, choiceIds: ['q2-c1', 'q2-c2'], why: '3+3=6' }
    ]
  };

  // Tentative A : 1 bonne réponse sur 2 → 50 %, 1 étoile de participation, pas de record (premier score).
  const resultA = await compat.completeQuiz(quiz, [1, 1]);
  assert.equal(resultA.remoteStatus, 'confirmed', JSON.stringify(resultA.sync ?? resultA.syncError));
  assert.equal(resultA.localDurable, true, 'enregistrement local durable');
  assert.ok(resultA.outcome, 'outcome calculé par le serveur attendu');
  assert.equal(resultA.outcome.percent, 50);
  assert.equal(resultA.outcome.earnedPoints, 1);
  assert.equal(resultA.outcome.maxScore, 2);
  assert.equal(resultA.outcome.stars, 1);
  assert.equal(resultA.outcome.newRecord, false, 'un premier score ne bat aucun record');

  // Preuves PostgreSQL réelles : tentative, reçu durable, reward event.
  const attempts = await sql`
    select attempt_id, operation_id, outcome from flamquiz.attempts
    where family_id = ${familyId} and profile_id = ${profileId}`;
  assert.equal(attempts.length, 1);
  assert.equal(attempts[0].attempt_id, resultA.attemptId);
  assert.equal(attempts[0].operation_id, resultA.operationId);
  assert.equal(Number(attempts[0].outcome.percent), 50);
  const receipts = await sql`
    select operation_id from flamquiz.receipts
    where family_id = ${familyId} and profile_id = ${profileId} and operation_id = ${resultA.operationId}`;
  assert.equal(receipts.length, 1, 'reçu durable côté serveur');
  const rewardsA = await sql`
    select stars, new_record from flamquiz.reward_events
    where family_id = ${familyId} and profile_id = ${profileId} and attempt_id = ${resultA.attemptId}`;
  assert.equal(rewardsA.length, 1);
  assert.equal(Number(rewardsA[0].stars), 1);

  // Projection lue par le jeu historique (format m153) : starsTotal = somme des étoiles.
  const snapshot = await runtime1.getProfileSnapshot(profileId, 'm153');
  assert.ok(snapshot.snapshot.data.history.some(entry => entry.attemptId === resultA.attemptId));
  assert.ok(snapshot.snapshot.data.rewardEvents.some(entry => entry.attemptId === resultA.attemptId));
  assert.equal(Number(snapshot.snapshot.data.projection.starsTotal), 1);

  // Idempotence : le même POST rejoué ne crée ni tentative ni reward supplémentaires.
  assert.ok(recordedCompletions.length >= 1, 'POST de complétion capturé');
  const replay = await runtime1.completeQuiz(profileId, recordedCompletions[0]);
  assert.equal(replay.duplicate === true || replay.duplicateAttempt === true, true, JSON.stringify(replay));
  const attemptsAfterReplay = await sql`
    select count(*)::int as n from flamquiz.attempts
    where family_id = ${familyId} and profile_id = ${profileId}`;
  assert.equal(attemptsAfterReplay[0].n, 1);

  // Tentative B depuis un SECOND appareil simulé (nouveau store local) : 100 %.
  // Le meilleur score précédent (1 point) est battu → newRecord vrai côté serveur.
  // Mais la récompense quotidienne de ce quiz a déjà été accordée (tentative A) :
  // aucune étoile supplémentaire (règle métier, cf. backend/test/rewards.test.js).
  // Le cas « record un jour ultérieur → 3 étoiles » est couvert en L1 unitaire ;
  // il n'est pas simulé ici car flamquiz.reward_events est immuable (trigger vérifié en CI :
  // toute tentative d'UPDATE est refusée) — protection conservée, pas de contournement.
  const localStore2 = createLocalStore();
  const compat2 = createClaudeCompatibility({ runtime: runtime1, familyId, profileId, createLocalStore: () => localStore2 });
  const resultB = await compat2.completeQuiz(quiz, [1, 0]);
  assert.equal(resultB.remoteStatus, 'confirmed', JSON.stringify(resultB.sync ?? resultB.syncError));
  assert.equal(resultB.outcome.percent, 100);
  assert.equal(resultB.outcome.earnedPoints, 2);
  assert.equal(resultB.outcome.maxScore, 2);
  assert.equal(resultB.outcome.newRecord, true, 'le score précédent est battu, détecté par le serveur');
  assert.equal(resultB.outcome.stars, 0, 'récompense quotidienne déjà accordée pour ce quiz');
  const rewardsB = await sql`
    select stars, record_bonus, new_record from flamquiz.reward_events
    where family_id = ${familyId} and profile_id = ${profileId} and attempt_id = ${resultB.attemptId}`;
  assert.equal(rewardsB.length, 1);
  assert.equal(Number(rewardsB[0].stars), 0);
  assert.equal(rewardsB[0].record_bonus, false);
  assert.equal(rewardsB[0].new_record, true);
  const snapshotB = await runtime1.getProfileSnapshot(profileId, 'm153');
  assert.equal(Number(snapshotB.snapshot.data.projection.starsTotal), 1, 'aucun cumul d’étoiles le même jour');

  // Perte réseau : complétion enregistrée localement, en attente, aucune écriture serveur.
  const offlineRuntime = makeRuntime({
    storage: storage1,
    deviceStorage: deviceBox1,
    fetchImpl: async () => { throw new TypeError('fetch failed'); }
  });
  const compatOffline = createClaudeCompatibility({ runtime: offlineRuntime, familyId, profileId, createLocalStore: () => localStore2 });
  const offlineResult = await compatOffline.completeQuiz(quiz, [0, 0]);
  assert.equal(offlineResult.remoteStatus, 'pending');
  assert.equal(offlineResult.syncError, 'NETWORK_UNAVAILABLE');
  assert.equal(offlineResult.localDurable, true);
  const attemptsDuringOutage = await sql`
    select count(*)::int as n from flamquiz.attempts
    where family_id = ${familyId} and profile_id = ${profileId}`;
  assert.equal(attemptsDuringOutage[0].n, 2, 'aucune écriture serveur pendant la coupure');

  // « Rechargement » : nouveau pont, vrai runtime, même store local → opération rejouée et confirmée.
  const compatResume = createClaudeCompatibility({ runtime: runtime1, familyId, profileId, createLocalStore: () => localStore2 });
  await compatResume.syncPendingCompletions();
  const attemptsAfterResume = await sql`
    select attempt_id from flamquiz.attempts
    where family_id = ${familyId} and profile_id = ${profileId}`;
  assert.equal(attemptsAfterResume.length, 3);
  assert.ok(
    attemptsAfterResume.some(row => row.attempt_id === offlineResult.attemptId),
    'tentative hors ligne rejouée et confirmée après reconnexion'
  );
  const snapshot2 = await runtime1.getProfileSnapshot(profileId, 'm153');
  assert.ok(snapshot2.snapshot.data.history.some(entry => entry.attemptId === offlineResult.attemptId));

  // Refus inter-familles : la famille 2 ne peut ni lire ni compléter le profil d'Alice.
  const email2 = `m163-p2-${suffix}@example.test`;
  await createParent(email2);
  const runtime2 = makeRuntime({ storage: memoryStorage(), deviceStorage: memoryDeviceStorage() });
  await runtime2.signIn(email2, PARENT_PASSWORD);
  await runtime2.enrollDevice('l3-m163-appareil-2');
  const family2 = await runtime2.createFamily('Famille M163 bis');
  await assert.rejects(
    () => runtime2.getProfileSnapshot(profileId, 'm153'),
    error => error?.status === 403
  );
  const compatForeign = createClaudeCompatibility({
    runtime: runtime2,
    familyId: family2.family.family_id,
    profileId,
    createLocalStore: () => createLocalStore()
  });
  await assert.rejects(
    () => compatForeign.completeQuiz(quiz, [1, 0]),
    error => error?.status === 403 || error?.code === 'PROFILE_FORBIDDEN'
  );
  const foreignAttempts = await sql`
    select count(*)::int as n from flamquiz.attempts where family_id = ${family2.family.family_id}`;
  assert.equal(foreignAttempts[0].n, 0, 'aucune tentative écrite pour la famille étrangère');
});

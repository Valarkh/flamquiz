// M168 — preuves L3 réelles : registre durable des générations IA (idempotence, reprise,
// récupération après perte de réponse, réconciliation, quotas, isolation inter-familles,
// confidentialité). Chaîne réelle : runtime + api-client + backend HTTP + GoTrue + PostgreSQL.
// Seul le FOURNISSEUR IA est simulé, uniquement à sa frontière réseau (fetchImpl injecté) :
// aucun appel fournisseur réel, aucun secret réel. Le stockage local du runtime est en mémoire
// (déclaré). Les états orphelins de réconciliation sont injectés en SQL (déclaré).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { canonicalize } from '../../prototype-local/m153-quiz-completion/src/canonical.js';
import { createRequire } from 'node:module';
import { createApp } from '../../backend/src/app.js';
import { hashGenerationRequest } from '../../backend/src/ai-generations.js';
import { parseImages } from '../../backend/src/ai.js';
import { createClaudeCompatibility } from '../../runtime/src/claude-compat.js';
import { createHashPort } from '../../prototype-local/m153-quiz-completion/src/simulated-adapters.js';
import { createDatabase } from '../../backend/src/db.js';
import { PROFILE_DELETION_CONFIRMATION } from '../../backend/src/profile-deletion.js';
import { parseRuntimeConfig, createFlamQuizRuntime } from '../../runtime/src/index.js';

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

assert.ok(SUPABASE_URL && SERVICE_KEY && ANON_KEY && DATABASE_URL, 'environnement L3 incomplet');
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

// Image JPEG avec de vrais magic bytes et dimensions (SOF0) pour la validation serveur.
function jpegDataUrl(width = 32, height = 16) {
  const bytes = Buffer.alloc(24);
  bytes[0] = 0xff; bytes[1] = 0xd8; bytes[2] = 0xff; bytes[3] = 0xc0;
  bytes.writeUInt16BE(17, 4);
  bytes[6] = 8;
  bytes.writeUInt16BE(height, 7);
  bytes.writeUInt16BE(width, 9);
  bytes[11] = 3;
  return 'data:image/jpeg;base64,' + bytes.toString('base64');
}

const PROMPT = 'Les images montrent une leçon. Crée de 1 à 8 questions selon le contenu exploitable.';

function providerQuiz(overrides = {}, count = 8) {
  return {
    title: 'Les fractions',
    subject: 'Maths',
    questions: Array.from({ length: count }, (_, index) => ({
      q: `Question ${index + 1} ?`,
      choices: ['choix A', 'choix B', 'choix C'],
      answer: 0,
      why: 'Explication courte',
      tip: 'Astuce courte',
      ...overrides
    }))
  };
}

// Fournisseur simulé UNIQUEMENT à la frontière réseau HTTP. Comportement pilotable par test.
function makeProvider() {
  const state = { calls: 0, behavior: 'ok', questionCount: 8, lastBody: null, hangReject: null, handler: null };
  const fetchImpl = async (url, options) => {
    state.calls += 1;
    state.lastBody = JSON.parse(options.body);
    if (state.handler) return state.handler(url, options);
    if (state.behavior === 'hang') {
      return await new Promise((resolve, reject) => {
        state.hangReject = reject;
        // Comme un vrai fetch : la promise est rejetée quand le signal est aborté.
        options.signal.addEventListener('abort', () => reject(new Error('aborted')), { once: true });
      });
    }
    if (state.behavior === '429') {
      return { ok: false, status: 429, headers: { get: name => (name === 'retry-after' ? '120' : null) } };
    }
    if (state.behavior === '500') {
      return { ok: false, status: 500, headers: { get: () => null } };
    }
    if (state.behavior === 'unusable') {
      return { ok: true, status: 200, headers: { get: () => null }, json: async () => ({ choices: [{ message: { content: JSON.stringify({ title: 'Illisible', subject: 'Maths', questions: [] }) } }] }) };
    }
    if (state.behavior === 'badjson') {
      return { ok: true, status: 200, headers: { get: () => null }, json: async () => ({ choices: [{ message: { content: 'pas du json' } }] }) };
    }
    return {
      ok: true, status: 200, headers: { get: () => null },
      json: async () => ({ choices: [{ message: { content: JSON.stringify(providerQuiz({}, state.questionCount)) } }], usage: { prompt_tokens: 10, completion_tokens: 20 } })
    };
  };
  return { state, fetchImpl };
}

const sql = createDatabase(DATABASE_URL);
let server;
let baseUrl;
let provider;
let app;

test.before(async () => {
  provider = makeProvider();
  app = createApp({
    sql,
    supabaseUrl: SUPABASE_URL,
    serviceRoleKey: SERVICE_KEY,
    pinPepper: PEPPER,
    allowedOrigins: [],
    fetchImpl: provider.fetchImpl,
    aiConfig: { provider: 'openai', apiKey: 'test-provider-key-123456', model: 'test-vision-model', baseUrl: 'http://127.0.0.1:9/v1/chat/completions', timeoutMs: 1500 }
  });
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
  return { get: async () => deviceId, set: async value => { deviceId = value ?? null; } };
}

function makeRuntime() {
  const config = parseRuntimeConfig({
    schemaVersion: 1,
    api: { baseUrl },
    supabase: { url: SUPABASE_URL, anonKey: ANON_KEY },
    ai: { provider: 'server' }
  });
  return createFlamQuizRuntime({
    config,
    deviceStorage: memoryDeviceStorage(),
    createSupabaseClient: (url, key, options) => createClient(url, key, {
      ...options,
      auth: { ...options.auth, storage: memoryStorage(), autoRefreshToken: false, detectSessionInUrl: false }
    })
  });
}

async function makeFamily(label) {
  const suffix = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
  const email = `m168-${label}-${suffix}@example.test`;
  await createParent(email);
  const runtime = makeRuntime();
  await runtime.signIn(email, PARENT_PASSWORD);
  await runtime.enrollDevice(`l3-m168-${label}-${suffix}`);
  const family = await runtime.createFamily(`Famille M168 ${label}`);
  const profile = await runtime.createProfile('Enfant ' + label, family.snapshot.revision);
  return { runtime, familyId: family.family.family_id, profileId: profile.profile.profile_id };
}

async function generationRow(familyId, profileId, generationId) {
  const rows = await sql`
    select status, quiz_id, quiz_version, document_id, quota_debited, provider_code, retryable,
      retry_after_seconds, input_tokens, output_tokens, request_hash, hash_version, question_count,
      document_content_hash, image_count
    from flamquiz.ai_generations
    where family_id = ${familyId} and profile_id = ${profileId} and generation_id = ${generationId}
  `;
  return rows[0] || null;
}

async function usageRow(familyId, profileId) {
  const rows = await sql`
    select debited_units, reserved_units from flamquiz.profile_ai_usage
    where family_id = ${familyId} and profile_id = ${profileId}
  `;
  return rows[0] || null;
}

test('L3 M168 — publication, idempotence, concurrence, reprise, récupération, quotas, isolation, confidentialité', async (t) => {
  const callsBefore = () => provider.state.calls;

  await t.test('1. photo valide : publication atomique + document affichable + débit quota unique', async () => {
    const { runtime, familyId, profileId } = await makeFamily('p1');
    const before = callsBefore();
    const result = await runtime.generateQuiz({
      profileId, prompt: PROMPT, images: [jpegDataUrl()], level: '6e', chapterId: 'fractions', generationId: 'gen-l3-1'
    });
    assert.equal(result.quiz.quizId.startsWith('ai-'), true);
    assert.ok(result.quiz.quizVersion);
    assert.equal(result.documentRevision, 1, 'document affichable persisté par le serveur');
    assert.equal(result.generation.status, 'completed');
    assert.equal(result.quiz.questions.length, 8);
    assert.equal(callsBefore() - before, 1, 'exactement un appel fournisseur');
    // Le fournisseur a bien reçu les images côté serveur (frontière réseau simulée).
    assert.equal(provider.state.lastBody.messages[1].content[1].image_url.url.startsWith('data:image/jpeg;base64,'), true);
    const row = await generationRow(familyId, profileId, 'gen-l3-1');
    assert.equal(row.status, 'completed');
    assert.equal(row.quota_debited, true);
    assert.equal(row.quiz_id, result.quiz.quizId);
    assert.equal(row.document_id, result.quiz.quizId);
    assert.equal(row.input_tokens, 10);
    assert.equal(row.output_tokens, 20);
    assert.match(row.request_hash, /^[a-f0-9]{64}$/);
    assert.ok(!row.request_hash.includes(PROMPT), 'aucun prompt en clair dans le registre');
    const usage = await usageRow(familyId, profileId);
    assert.equal(usage.debited_units, 1);
    assert.equal(usage.reserved_units, 0, 'réservation consommée par le débit');
    const versions = await sql`select count(*)::int as n from flamquiz.quiz_versions where family_id = ${familyId} and profile_id = ${profileId} and quiz_id = ${result.quiz.quizId}`;
    assert.equal(versions[0].n, 1, 'une seule version immuable');
    const docs = await sql`select payload from flamquiz.profile_documents where family_id = ${familyId} and profile_id = ${profileId} and document_id = ${result.quiz.quizId}`;
    assert.equal(docs[0].payload.questions.length, 8, 'textes des questions persistés pour la récupération');
    assert.ok(docs[0].payload.questions[0].choices.length >= 3);
    assert.ok(!JSON.stringify(docs[0].payload).includes('data:image'), 'aucune image dans le document');
    // Cohérence choiceIds <-> correctChoiceId après mélange serveur.
    const version = await sql`select questions from flamquiz.quiz_versions where family_id = ${familyId} and profile_id = ${profileId} and quiz_id = ${result.quiz.quizId}`;
    for (const [index, question] of result.quiz.questions.entries()) {
      const published = version[0].questions[index];
      assert.equal(question.choiceIds[question.answer], published.correctChoiceId, 'bonne réponse cohérente après mélange');
    }
  });

  await t.test('2. même clé + même contenu : résultat restitué, zéro nouvel appel, zéro double débit', async () => {
    const { runtime, familyId, profileId } = await makeFamily('p2');
    const first = await runtime.generateQuiz({ profileId, prompt: PROMPT, images: [jpegDataUrl()], generationId: 'gen-l3-2' });
    const before = callsBefore();
    const second = await runtime.generateQuiz({ profileId, prompt: PROMPT, images: [jpegDataUrl()], generationId: 'gen-l3-2' });
    assert.equal(callsBefore(), before, 'aucun nouvel appel fournisseur');
    assert.equal(second.duplicate, true);
    assert.equal(second.quiz.quizId, first.quiz.quizId, 'même quiz restitué');
    const usage = await usageRow(familyId, profileId);
    assert.equal(usage.debited_units, 1, 'quota débité une seule fois');
    const versions = await sql`select count(*)::int as n from flamquiz.quiz_versions where family_id = ${familyId} and profile_id = ${profileId}`;
    assert.equal(versions[0].n, 1, 'une seule publication');
  });

  await t.test('3. même clé + contenu différent : conflit, zéro appel fournisseur', async () => {
    const { runtime, profileId } = await makeFamily('p3');
    await runtime.generateQuiz({ profileId, prompt: PROMPT, images: [jpegDataUrl()], generationId: 'gen-l3-3' });
    const before = callsBefore();
    await assert.rejects(
      runtime.generateQuiz({ profileId, prompt: 'UN AUTRE PROMPT DIFFERENT', images: [jpegDataUrl()], generationId: 'gen-l3-3' }),
      error => error.code === 'AI_GENERATION_KEY_CONFLICT' && error.status === 409
    );
    assert.equal(callsBefore(), before, 'aucun appel fournisseur sur conflit de clé');
  });

  await t.test('4. concurrence : deux requêtes simultanées même clé → un seul appel, une seule publication', async () => {
    const { runtime, familyId, profileId } = await makeFamily('p4');
    const before = callsBefore();
    const results = await Promise.allSettled([
      runtime.generateQuiz({ profileId, prompt: PROMPT, images: [jpegDataUrl()], generationId: 'gen-l3-4' }),
      runtime.generateQuiz({ profileId, prompt: PROMPT, images: [jpegDataUrl()], generationId: 'gen-l3-4' })
    ]);
    assert.equal(callsBefore() - before, 1, 'un seul appel fournisseur malgré la concurrence');
    const fulfilled = results.filter(result => result.status === 'fulfilled');
    assert.ok(fulfilled.length >= 1, 'au moins une requête aboutit');
    const row = await generationRow(familyId, profileId, 'gen-l3-4');
    assert.equal(row.status, 'completed');
    const usage = await usageRow(familyId, profileId);
    assert.equal(usage.debited_units, 1, 'un seul débit de quota');
    const versions = await sql`select count(*)::int as n from flamquiz.quiz_versions where family_id = ${familyId} and profile_id = ${profileId}`;
    assert.equal(versions[0].n, 1, 'une seule publication');
  });

  await t.test('5. source inutilisable : 422 explicite, aucun débit, aucun quiz publié', async () => {
    const { runtime, familyId, profileId } = await makeFamily('p5');
    provider.state.behavior = 'unusable';
    const before = callsBefore();
    await assert.rejects(
      runtime.generateQuiz({ profileId, prompt: PROMPT, images: [jpegDataUrl()], generationId: 'gen-l3-5' }),
      error => error.code === 'AI_SOURCE_UNUSABLE' && error.status === 422
    );
    provider.state.behavior = 'ok';
    assert.equal(callsBefore() - before, 1);
    const row = await generationRow(familyId, profileId, 'gen-l3-5');
    assert.equal(row.status, 'unusable_source');
    assert.equal(row.quota_debited, false);
    const usage = await usageRow(familyId, profileId);
    assert.equal(usage.debited_units, 0, 'une source illisible ne consomme pas le quota');
    assert.equal(usage.reserved_units, 0, 'slot libéré');
    const versions = await sql`select count(*)::int as n from flamquiz.quiz_versions where family_id = ${familyId} and profile_id = ${profileId}`;
    assert.equal(versions[0].n, 0, 'rien publié');
  });

  await t.test('6. 429 fournisseur : failed_retryable + Retry-After borné, puis reprise explicite même clé', async () => {
    const { runtime, familyId, profileId } = await makeFamily('p6');
    provider.state.behavior = '429';
    await assert.rejects(
      runtime.generateQuiz({ profileId, prompt: PROMPT, images: [jpegDataUrl()], generationId: 'gen-l3-6' }),
      error => error.code === 'AI_PROVIDER_RATE_LIMITED' && error.status === 429 && error.retryable === true
        && error.details.retryAfterSeconds === 120
    );
    let row = await generationRow(familyId, profileId, 'gen-l3-6');
    assert.equal(row.status, 'failed_retryable');
    assert.equal(row.retry_after_seconds, 120);
    let usage = await usageRow(familyId, profileId);
    assert.equal(usage.debited_units, 0, 'erreur technique non débitée');
    assert.equal(usage.reserved_units, 0, 'slot libéré');
    // Reprise EXPLICITE sur la même clé, fournisseur rétabli.
    provider.state.behavior = 'ok';
    const before = callsBefore();
    const result = await runtime.generateQuiz({ profileId, prompt: PROMPT, images: [jpegDataUrl()], generationId: 'gen-l3-6' });
    assert.equal(callsBefore() - before, 1, 'un seul nouvel appel pour la reprise explicite');
    assert.equal(result.generation.status, 'completed');
    row = await generationRow(familyId, profileId, 'gen-l3-6');
    assert.equal(row.status, 'completed');
    usage = await usageRow(familyId, profileId);
    assert.equal(usage.debited_units, 1, 'débité une seule fois après reprise');
  });

  await t.test('7. 5xx et timeout : classés failed_retryable, non débités, zéro retry automatique', async () => {
    const { runtime, familyId, profileId } = await makeFamily('p7');
    provider.state.behavior = '500';
    let before = callsBefore();
    await assert.rejects(
      runtime.generateQuiz({ profileId, prompt: PROMPT, images: [jpegDataUrl()], generationId: 'gen-l3-7a' }),
      error => error.code === 'AI_PROVIDER_UNAVAILABLE' && error.retryable === true
    );
    assert.equal(callsBefore() - before, 1, 'zéro retry automatique sur 5xx');
    let row = await generationRow(familyId, profileId, 'gen-l3-7a');
    assert.equal(row.status, 'failed_retryable');
    provider.state.behavior = 'hang';
    before = callsBefore();
    await assert.rejects(
      runtime.generateQuiz({ profileId, prompt: PROMPT, images: [jpegDataUrl()], generationId: 'gen-l3-7b' }),
      error => error.code === 'AI_PROVIDER_TIMEOUT' && error.status === 504
    );
    provider.state.behavior = 'ok';
    if (provider.state.hangReject) provider.state.hangReject(new Error('released'));
    assert.equal(callsBefore() - before, 1, 'zéro retry automatique sur timeout');
    row = await generationRow(familyId, profileId, 'gen-l3-7b');
    assert.equal(row.status, 'failed_retryable');
    const usage = await usageRow(familyId, profileId);
    assert.equal(usage.debited_units, 0, 'aucun débit sur erreurs techniques');
    assert.equal(usage.reserved_units, 0, 'slots libérés');
  });

  await t.test('8. perte de réponse : récupération GET scopée + re-POST restitué sans nouvel appel', async () => {
    const { runtime, familyId, profileId } = await makeFamily('p8');
    const created = await runtime.generateQuiz({ profileId, prompt: PROMPT, images: [jpegDataUrl()], generationId: 'gen-l3-8' });
    const before = callsBefore();
    // Le client a « perdu » la réponse : il interroge l'état par generationId.
    const recovered = await runtime.getAiGeneration(profileId, 'gen-l3-8');
    assert.equal(recovered.generation.status, 'completed');
    assert.equal(recovered.quiz.quizId, created.quiz.quizId);
    assert.equal(recovered.quiz.questions.length, 8, 'quiz complet reconstruit (textes inclus)');
    assert.equal(recovered.quiz.questions[0].why, 'Explication courte');
    // Nouveau POST avec la même clé : restitution, pas de nouvel appel fournisseur.
    const again = await runtime.generateQuiz({ profileId, prompt: PROMPT, images: [jpegDataUrl()], generationId: 'gen-l3-8' });
    assert.equal(again.duplicate, true);
    assert.equal(again.documentRevision, created.documentRevision, 'le rejeu duplicate restitue la révision durable du résultat');
    assert.equal(again.generation.documentRevision, created.documentRevision);
    assert.equal(callsBefore(), before, 'aucun nouvel appel fournisseur après perte de réponse');
    // Une modification du document après finalisation ne doit pas être restituée comme
    // le résultat original de cette génération.
    await sql`
      update flamquiz.profile_documents
      set revision = revision + 1,
          payload = jsonb_set(payload, '{questions,0,q}', '"Texte altéré"')
      where family_id = ${familyId} and profile_id = ${profileId}
        and document_id = ${created.quiz.quizId}
    `;
    await assert.rejects(
      runtime.getAiGeneration(profileId, 'gen-l3-8'),
      error => error.code === 'AI_GENERATION_RESULT_UNAVAILABLE' && error.status === 409
    );
    const usage = await usageRow(familyId, profileId);
    assert.equal(usage.debited_units, 1);
  });

  await t.test('8a. sauvegarde best legacy conserve la version IA et sa récupération', async () => {
    const { runtime, familyId, profileId } = await makeFamily('p8best');
    const created = await runtime.generateQuiz({
      profileId, prompt: PROMPT, images: [jpegDataUrl()], generationId: 'gen-l3-8best'
    });
    const compat = createClaudeCompatibility({ runtime, familyId, profileId, hashPort: createHashPort() });
    const documents = compat.use('db').collection('data/users/' + familyId);
    await documents.doc(created.quiz.quizId).set({
      ...created.quiz, generationId: created.generation.generationId, best: 5,
      documentRevision: created.documentRevision, generationStatus: 'completed'
    });
    compat.dispose();
    const recovered = await runtime.getAiGeneration(profileId, 'gen-l3-8best');
    assert.equal(recovered.quiz.generationId, 'gen-l3-8best');
    assert.equal(recovered.quiz.quizVersion, created.quiz.quizVersion);
    assert.equal(recovered.quiz.quizType, 'photo');
    assert.equal(recovered.quiz.createdAt, created.quiz.createdAt);
    const versions = await sql`
      select count(*)::int as n from flamquiz.quiz_versions
      where family_id = ${familyId} and profile_id = ${profileId}
        and quiz_id = ${created.quiz.quizId}
    `;
    assert.equal(versions[0].n, 1, 'la sauvegarde de best ne republie pas une version');
  });

  await t.test('8a.1. le serveur refuse une sauvegarde IA legacy incomplète ou altérée avant écriture', async () => {
    const { runtime, familyId, profileId } = await makeFamily('p8bestguard');
    const created = await runtime.generateQuiz({
      profileId, prompt: PROMPT, images: [jpegDataUrl()], generationId: 'gen-l3-8bestguard'
    });
    const original = structuredClone(created.quiz);
    const mutations = [
      quiz => { quiz.questions = []; },
      quiz => { delete quiz.quizType; },
      quiz => { delete quiz.createdAt; },
      quiz => { quiz.questions[0].q = 'Question modifiée'; }
    ];
    for (const mutate of mutations) {
      const altered = structuredClone(original);
      mutate(altered);
      altered.best = 6;
      await assert.rejects(
        runtime.putProfileDocument(profileId, original.quizId, altered, 1),
        error => error.code === 'AI_GENERATION_RESULT_UNAVAILABLE' && error.status === 409
      );
    }
    const stored = await sql`
      select revision, payload from flamquiz.profile_documents
      where family_id = ${familyId} and profile_id = ${profileId}
        and document_id = ${original.quizId}
    `;
    assert.equal(Number(stored[0].revision), 1, 'aucune mutation invalide ne doit avancer la révision');
    assert.deepEqual(stored[0].payload, original, 'le document publié reste intact');
    // Le meilleur score reste calculé par le serveur à partir d'une tentative réelle.
    // Six réponses correctes sur huit doivent donc autoriser best=6, sans faire confiance
    // à une valeur arbitraire envoyée par le client.
    const beforeAttempt = await runtime.getProfileSnapshot(profileId, 'm153');
    const answers = original.questions.map((question, index) => ({
      questionId: 'q' + (index + 1),
      choiceId: question.choiceIds[index < 6
        ? question.answer
        : (question.answer + 1) % question.choiceIds.length]
    }));
    await runtime.completeQuiz(profileId, {
      operationId: 'm168-bestguard-operation',
      attemptId: 'm168-bestguard-attempt',
      quizId: original.quizId,
      quizVersion: original.quizVersion,
      answers,
      baseRevision: beforeAttempt.snapshot.revision
    });
    const valid = { ...original, best: 6 };
    await runtime.putProfileDocument(profileId, original.quizId, valid, 1);
    const recovered = await runtime.getAiGeneration(profileId, 'gen-l3-8bestguard');
    assert.equal(recovered.quiz.best, 6, 'une mise à jour best seule reflète le score confirmé par le serveur');
  });

  await t.test('8b. hash recalculé après altération du contenu à révision constante reste refusé', async () => {
    const { runtime, familyId, profileId } = await makeFamily('p8b');
    const args = { profileId, prompt: PROMPT, images: [jpegDataUrl()], generationId: 'gen-l3-8b' };
    const created = await runtime.generateQuiz(args);
    const docs = await sql`
      select payload, revision from flamquiz.profile_documents
      where family_id = ${familyId} and profile_id = ${profileId}
        and document_id = ${created.quiz.quizId}
    `;
    const tampered = structuredClone(docs[0].payload);
    tampered.title = 'Titre altéré';
    tampered.questions[0].q = 'Question altérée';
    const recomputedHash = createHash('sha256').update(canonicalize(tampered), 'utf8').digest('hex');
    await sql`
      update flamquiz.profile_documents
      set payload = ${tampered}, payload_hash = ${recomputedHash}
      where family_id = ${familyId} and profile_id = ${profileId}
        and document_id = ${created.quiz.quizId}
    `;
    const afterMutation = await sql`
      select revision from flamquiz.profile_documents
      where family_id = ${familyId} and profile_id = ${profileId}
        and document_id = ${created.quiz.quizId}
    `;
    assert.equal(Number(afterMutation[0].revision), Number(docs[0].revision), 'la révision reste identique');
    await assert.rejects(
      runtime.getAiGeneration(profileId, args.generationId),
      error => error.code === 'AI_GENERATION_RESULT_UNAVAILABLE' && error.status === 409
    );
    const providerCalls = provider.state.calls;
    await assert.rejects(
      runtime.generateQuiz(args),
      error => error.code === 'AI_GENERATION_RESULT_UNAVAILABLE' && error.status === 409
    );
    assert.equal(provider.state.calls, providerCalls, 'le duplicate refusé ne rappelle jamais le fournisseur');
  });

  await t.test('9. réconciliation après crash : orphelins running → failed_retryable, reprise sûre', async () => {
    const { runtime, familyId, profileId } = await makeFamily('p9');
    // État orphelin injecté en SQL (déclaré) : simule un crash pendant l'appel fournisseur.
    await sql`
      insert into flamquiz.profile_ai_usage(family_id, profile_id, period_key, reserved_units)
      values (${familyId}, ${profileId}, 'all', 1)
      on conflict (family_id, profile_id, period_key) do update set reserved_units = flamquiz.profile_ai_usage.reserved_units + 1
    `;
    await sql`
      insert into flamquiz.ai_generations(family_id, profile_id, generation_id, request_hash, status, quiz_id)
      values (${familyId}, ${profileId}, 'gen-l3-9', ${'a'.repeat(64)}, 'running', 'ai-orphan-9')
    `;
    const reconciled = await app.reconcileAiGenerations();
    assert.ok(reconciled.reconciled >= 1);
    const row = await generationRow(familyId, profileId, 'gen-l3-9');
    assert.equal(row.status, 'failed_retryable', 'orphelin réconcilié, jamais relancé aveuglément');
    const afterUsage = await usageRow(familyId, profileId);
    assert.equal(afterUsage.reserved_units, 0, 'réservation orpheline libérée à la réconciliation');
  });

  await t.test('10. isolation inter-familles : aucune récupération croisée', async () => {
    const familyA = await makeFamily('isoA');
    const familyB = await makeFamily('isoB');
    const created = await familyA.runtime.generateQuiz({
      profileId: familyA.profileId, prompt: PROMPT, images: [jpegDataUrl()], generationId: 'gen-l3-iso'
    });
    // La famille B ne peut pas lire la génération de A (même generationId).
    await assert.rejects(
      familyB.runtime.getAiGeneration(familyB.profileId, 'gen-l3-iso'),
      error => error.code === 'AI_GENERATION_NOT_FOUND' && error.status === 404
    );
    // Les documents de B ne contiennent pas le quiz de A.
    const docsB = await familyB.runtime.getProfileDocuments(familyB.profileId);
    assert.ok(!docsB.documents.some(doc => doc.id === created.quiz.quizId), 'aucun quiz de A chez B');
    const docsA = await familyA.runtime.getProfileDocuments(familyA.profileId);
    assert.ok(docsA.documents.some(doc => doc.id === created.quiz.quizId), 'le quiz de A est bien chez A');
  });

  await t.test('11. quota configuré : blocage à la limite, zéro appel fournisseur, quiz existants jouables', async () => {
    // Application dédiée avec quotaLimit = 1 pour ce scénario.
    const limitedProvider = makeProvider();
    const limitedApp = createApp({
      sql, supabaseUrl: SUPABASE_URL, serviceRoleKey: SERVICE_KEY, pinPepper: PEPPER, allowedOrigins: [],
      fetchImpl: limitedProvider.fetchImpl,
      aiConfig: { provider: 'openai', apiKey: 'test-provider-key-123456', model: 'test-vision-model', baseUrl: 'http://127.0.0.1:9/', quotaLimit: 1 }
    });
    await new Promise(resolve => limitedApp.server.listen(0, '127.0.0.1', resolve));
    const limitedBase = `http://127.0.0.1:${limitedApp.server.address().port}`;
    try {
      const suffix = `${Date.now()}`;
      const email = `m168-quota-${suffix}@example.test`;
      await createParent(email);
      const config = parseRuntimeConfig({ schemaVersion: 1, api: { baseUrl: limitedBase }, supabase: { url: SUPABASE_URL, anonKey: ANON_KEY }, ai: { provider: 'server' } });
      const runtime = createFlamQuizRuntime({
        config,
        deviceStorage: memoryDeviceStorage(),
        createSupabaseClient: (url, key, options) => createClient(url, key, {
          ...options, auth: { ...options.auth, storage: memoryStorage(), autoRefreshToken: false, detectSessionInUrl: false }
        })
      });
      await runtime.signIn(email, PARENT_PASSWORD);
      await runtime.enrollDevice(`l3-m168-quota-${suffix}`);
      const family = await runtime.createFamily('Famille quota');
      const profile = await runtime.createProfile('Enfant quota', family.snapshot.revision);
      const profileId = profile.profile.profile_id;
      const familyId = family.family.family_id;
      await runtime.generateQuiz({ profileId, prompt: PROMPT, images: [jpegDataUrl()], generationId: 'gen-l3-quota-1' });
      const before = limitedProvider.state.calls;
      await assert.rejects(
        runtime.generateQuiz({ profileId, prompt: PROMPT, images: [jpegDataUrl()], generationId: 'gen-l3-quota-2' }),
        error => error.code === 'AI_QUOTA_EXCEEDED' && error.status === 429
      );
      assert.equal(limitedProvider.state.calls, before, 'aucun appel fournisseur au-delà du quota');
      const usage = await usageRow(familyId, profileId);
      assert.equal(usage.debited_units, 1);
      // Les quiz déjà publiés restent accessibles sans quota.
      const docs = await runtime.getProfileDocuments(profileId);
      assert.equal(docs.documents.length, 1, 'le quiz existant reste disponible');
    } finally {
      await new Promise(resolve => limitedApp.server.close(resolve));
    }
  });

  await t.test('12. validation des entrées : images falsifiées refusées AVANT toute écriture registre', async () => {
    const { runtime, familyId, profileId } = await makeFamily('p12');
    const pngHeader = Buffer.alloc(24);
    pngHeader.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
    const disguised = 'data:image/jpeg;base64,' + pngHeader.toString('base64');
    const before = callsBefore();
    await assert.rejects(
      runtime.generateQuiz({ profileId, prompt: PROMPT, images: [disguised], generationId: 'gen-l3-12' }),
      error => error.code === 'AI_IMAGE_INVALID' && error.status === 400
    );
    assert.equal(callsBefore(), before, 'aucun appel fournisseur sur entrée invalide');
    const row = await generationRow(familyId, profileId, 'gen-l3-12');
    assert.equal(row, null, 'aucune trace registre pour une requête invalide');
    await assert.rejects(
      runtime.generateQuiz({ profileId, prompt: '', images: [jpegDataUrl()], generationId: 'gen-l3-12b' }),
      error => error.code === 'AI_PROMPT_INVALID'
    );
  });

  await t.test('13. confidentialité : ni prompt, ni image, ni empreinte dans les réponses API', async () => {
    const { runtime, profileId } = await makeFamily('p13');
    const result = await runtime.generateQuiz({ profileId, prompt: PROMPT, images: [jpegDataUrl()], generationId: 'gen-l3-13' });
    const serialized = JSON.stringify(result);
    assert.ok(!serialized.includes(PROMPT), 'pas de prompt dans la réponse');
    assert.ok(!serialized.includes('data:image'), 'pas d’image dans la réponse');
    assert.ok(!/request_hash/.test(serialized), 'pas d’empreinte dans la réponse');
    const recovered = await runtime.getAiGeneration(profileId, 'gen-l3-13');
    assert.ok(!/request_hash/.test(JSON.stringify(recovered)), 'pas d’empreinte dans la récupération');
    assert.ok(!JSON.stringify(recovered).includes('data:image'));
  });
});

test('L3 M171 — questions adaptatives conservées dans toute la chaîne réelle', async t => {
  try {
    await t.test('1, 2, 4, 5, 7 et 8 questions : publication, document, reprise et idempotence', async () => {
      for (const count of [1, 2, 4, 5, 7, 8]) {
        provider.state.behavior = 'ok';
        provider.state.questionCount = count;
        const { runtime, familyId, profileId } = await makeFamily(`m171-${count}`);
        const generationId = `gen-m171-${count}`;
        const request = { profileId, prompt: 'Produis seulement les questions justifiées par cette leçon.', images: [jpegDataUrl()], generationId };
        const created = await runtime.generateQuiz(request);
        assert.equal(created.quiz.questions.length, count, `réponse ${count}`);
        const docs = await sql`select payload from flamquiz.profile_documents where family_id = ${familyId} and profile_id = ${profileId} and document_id = ${created.quiz.quizId}`;
        assert.equal(docs.length, 1);
        assert.equal(docs[0].payload.questions.length, count, `document ${count}`);
        const versions = await sql`select questions from flamquiz.quiz_versions where family_id = ${familyId} and profile_id = ${profileId} and quiz_id = ${created.quiz.quizId}`;
        assert.equal(versions.length, 1);
        assert.equal(versions[0].questions.length, count, `version ${count}`);
        const recovered = await runtime.getAiGeneration(profileId, generationId);
        assert.equal(recovered.quiz.questions.length, count, `reprise ${count}`);
        const callsBefore = provider.state.calls;
        const duplicate = await runtime.generateQuiz(request);
        assert.equal(duplicate.duplicate, true);
        assert.equal(provider.state.calls, callsBefore, `aucun nouvel appel ${count}`);
        const usage = await usageRow(familyId, profileId);
        assert.equal(usage.debited_units, 1, `un seul débit ${count}`);
        assert.equal(usage.reserved_units, 0);

        if (count === 2) {
          const answers = versions[0].questions.map(question => ({ questionId: question.id, choiceId: question.correctChoiceId }));
          const completion = { operationId: 'op-m171-short', attemptId: 'attempt-m171-short', quizId: created.quiz.quizId, quizVersion: created.quiz.quizVersion, baseRevision: 0, answers };
          const completed = await runtime.completeQuiz(profileId, completion);
          assert.equal(completed.outcome.earnedPoints, 2);
          assert.equal(completed.outcome.maxScore, 2);
          assert.equal(completed.outcome.percent, 100);
          const replay = await runtime.completeQuiz(profileId, completion);
          assert.equal(replay.duplicate, true);
          const attempts = await sql`select count(*)::int as n from flamquiz.attempts where family_id = ${familyId} and profile_id = ${profileId} and quiz_id = ${created.quiz.quizId}`;
          assert.equal(attempts[0].n, 1, 'une seule tentative pour le quiz court');
        }
      }
    });

    await t.test('0 question et 9 questions : aucun quiz publié et aucun débit indu', async () => {
      provider.state.behavior = 'ok';
      provider.state.questionCount = 0;
      const empty = await makeFamily('m171-empty');
      await assert.rejects(
        empty.runtime.generateQuiz({ profileId: empty.profileId, prompt: 'Source sans contenu exploitable', images: [jpegDataUrl()], generationId: 'gen-m171-empty' }),
        error => error.code === 'AI_SOURCE_UNUSABLE' && error.status === 422
      );
      const emptyRow = await generationRow(empty.familyId, empty.profileId, 'gen-m171-empty');
      assert.equal(emptyRow.status, 'unusable_source');
      assert.equal(emptyRow.quota_debited, false);
      const emptyUsage = await usageRow(empty.familyId, empty.profileId);
      assert.equal(emptyUsage.debited_units, 0);
      assert.equal(emptyUsage.reserved_units, 0);
      const emptyVersions = await sql`select count(*)::int as n from flamquiz.quiz_versions where family_id = ${empty.familyId} and profile_id = ${empty.profileId}`;
      assert.equal(emptyVersions[0].n, 0);

      provider.state.questionCount = 9;
      const nine = await makeFamily('m171-nine');
      await assert.rejects(
        nine.runtime.generateQuiz({ profileId: nine.profileId, prompt: 'Neuf questions interdites', images: [jpegDataUrl()], generationId: 'gen-m171-nine' }),
        error => error.code === 'AI_QUIZ_INVALID'
      );
      const nineRow = await generationRow(nine.familyId, nine.profileId, 'gen-m171-nine');
      assert.equal(nineRow.status, 'failed_final');
      assert.equal(nineRow.provider_code, 'AI_QUIZ_INVALID');
      assert.equal(nineRow.quota_debited, false);
      const nineUsage = await usageRow(nine.familyId, nine.profileId);
      assert.equal(nineUsage.debited_units, 0);
      assert.equal(nineUsage.reserved_units, 0);
      const nineVersions = await sql`select count(*)::int as n from flamquiz.quiz_versions where family_id = ${nine.familyId} and profile_id = ${nine.profileId}`;
      assert.equal(nineVersions[0].n, 0);
    });

    await t.test('5xx, timeout et réponse perdue : reprise du nombre réel sans double débit', async () => {
      provider.state.behavior = '500';
      provider.state.questionCount = 3;
      const { runtime, familyId, profileId } = await makeFamily('m171-retry');
      const request = { profileId, prompt: 'Reprise adaptative', images: [jpegDataUrl()], generationId: 'gen-m171-retry' };
      await assert.rejects(runtime.generateQuiz(request), error => error.code === 'AI_PROVIDER_UNAVAILABLE');
      const failed = await generationRow(familyId, profileId, 'gen-m171-retry');
      assert.equal(failed.status, 'failed_retryable');
      assert.equal((await usageRow(familyId, profileId)).debited_units, 0);

      provider.state.behavior = 'hang';
      provider.state.questionCount = 6;
      const interruptedRequest = { ...request, generationId: 'gen-m171-interrupted' };
      await assert.rejects(runtime.generateQuiz(interruptedRequest), error => error.code === 'AI_PROVIDER_TIMEOUT' && error.status === 504);
      const interrupted = await generationRow(familyId, profileId, 'gen-m171-interrupted');
      assert.equal(interrupted.status, 'failed_retryable');
      assert.equal(interrupted.quota_debited, false);
      assert.equal((await usageRow(familyId, profileId)).debited_units, 0);
      assert.equal((await usageRow(familyId, profileId)).reserved_units, 0);

      provider.state.behavior = 'ok';
      provider.state.questionCount = 4;
      const created = await runtime.generateQuiz(request);
      assert.equal(created.quiz.questions.length, 4);
      const recovered = await runtime.getAiGeneration(profileId, 'gen-m171-retry');
      assert.equal(recovered.quiz.questions.length, 4, 'réponse perdue reconstruite avec le nombre réel');
      const callsBefore = provider.state.calls;
      const duplicate = await runtime.generateQuiz(request);
      assert.equal(duplicate.duplicate, true);
      assert.equal(provider.state.calls, callsBefore);
      const usage = await usageRow(familyId, profileId);
      assert.equal(usage.debited_units, 1);
      assert.equal(usage.reserved_units, 0);
    });
  } finally {
    provider.state.behavior = 'ok';
    provider.state.questionCount = 8;
  }
});

test('L3 M198 — champ hérité refusé et anciennes intentions v1 préservées', async t => {
  try {
    await t.test('expectedQuestionCount est refusé avant registre, réservation et fournisseur', async () => {
      const { runtime, familyId, profileId } = await makeFamily('m198-field');
      const session = await runtime.getSession();
      const deviceId = await runtime.getDeviceId();
      for (const [index, expectedQuestionCount] of [8, null].entries()) {
        const generationId = `gen-m198-field-${index}`;
        const callsBefore = provider.state.calls;
        const response = await fetch(`${baseUrl}/profiles/${profileId}/ai/quiz`, {
          method: 'POST',
          headers: {
            authorization: `Bearer ${session.access_token}`,
            'content-type': 'application/json',
            'x-device-id': deviceId
          },
          body: JSON.stringify({ prompt: PROMPT, images: [jpegDataUrl()], generationId, expectedQuestionCount })
        });
        const payload = await response.json();
        assert.equal(response.status, 400);
        assert.equal(payload.code, 'AI_QUESTION_COUNT_INVALID');
        assert.equal(provider.state.calls, callsBefore);
        assert.equal(await generationRow(familyId, profileId, generationId), null);
        const usage = await usageRow(familyId, profileId);
        assert.equal(!usage || usage.debited_units === 0 && usage.reserved_units === 0, true);
      }
    });

    await t.test('ancien completed v1 restitué à l’identique sans nouvel appel ni débit', async () => {
      const { runtime, familyId, profileId } = await makeFamily('m198-old-completed');
      provider.state.behavior = 'ok';
      provider.state.questionCount = 8;
      const generationId = 'gen-m198-old-completed';
      const request = { profileId, prompt: PROMPT, images: [jpegDataUrl()], generationId };
      const created = await runtime.generateQuiz(request);
      assert.equal(created.quiz.questions.length, 8);
      const current = await generationRow(familyId, profileId, generationId);
      assert.equal(current.hash_version, 2);
      assert.equal(current.question_count, 8);
      const profile = await sql`select level from flamquiz.profiles where family_id = ${familyId} and profile_id = ${profileId}`;
      const legacyHash = hashGenerationRequest({
        prompt: PROMPT,
        images: parseImages(request.images),
        level: profile[0].level,
        expectedQuestionCount: 8,
        hashVersion: 1
      });
      await sql`update flamquiz.ai_generations set request_hash = ${legacyHash}, hash_version = 1
        where family_id = ${familyId} and profile_id = ${profileId} and generation_id = ${generationId}`;
      const legacyRow = await generationRow(familyId, profileId, generationId);
      const callsBefore = provider.state.calls;
      const recovered = await runtime.getAiGeneration(profileId, generationId);
      assert.equal(canonicalize(recovered.quiz), canonicalize(created.quiz));
      assert.equal(provider.state.calls, callsBefore);
      assert.equal((await usageRow(familyId, profileId)).debited_units, 1);
      await assert.rejects(
        runtime.generateQuiz(request),
        error => error.code === 'AI_GENERATION_KEY_CONFLICT' && error.status === 409
      );
      assert.equal(provider.state.calls, callsBefore);
      const unchanged = await generationRow(familyId, profileId, generationId);
      assert.equal(unchanged.request_hash, legacyHash);
      assert.equal(unchanged.hash_version, 1);
      assert.equal(unchanged.document_content_hash, legacyRow.document_content_hash);
      assert.equal((await usageRow(familyId, profileId)).debited_units, 1);
      const recoveredAgain = await runtime.getAiGeneration(profileId, generationId);
      assert.equal(canonicalize(recoveredAgain.quiz), canonicalize(created.quiz));
      assert.equal(provider.state.calls, callsBefore);
    });

    await t.test('ancien échec v1 exige une nouvelle intention v2 explicitée et idempotente', async () => {
      const { runtime, familyId, profileId } = await makeFamily('m198-old-failed');
      const generationId = 'gen-m198-old-failed';
      const request = { profileId, prompt: PROMPT, images: [jpegDataUrl()], generationId };
      provider.state.behavior = '500';
      await assert.rejects(runtime.generateQuiz(request), error => error.code === 'AI_PROVIDER_UNAVAILABLE');
      const profile = await sql`select level from flamquiz.profiles where family_id = ${familyId} and profile_id = ${profileId}`;
      const level = profile[0].level;
      const legacyHash = hashGenerationRequest({
        prompt: PROMPT,
        images: parseImages(request.images),
        level,
        expectedQuestionCount: 8,
        hashVersion: 1
      });
      await sql`update flamquiz.ai_generations set request_hash = ${legacyHash}, hash_version = 1
        where family_id = ${familyId} and profile_id = ${profileId} and generation_id = ${generationId}`;
      provider.state.behavior = 'ok';
      provider.state.questionCount = 4;
      const callsBefore = provider.state.calls;
      await assert.rejects(
        runtime.generateQuiz(request),
        error => error.code === 'AI_GENERATION_KEY_CONFLICT' && error.status === 409
      );
      assert.equal(provider.state.calls, callsBefore);
      assert.equal((await generationRow(familyId, profileId, generationId)).status, 'failed_retryable');
      assert.equal((await usageRow(familyId, profileId)).debited_units, 0);
      const newGenerationId = 'gen-m198-new-explicit';
      const created = await runtime.generateQuiz({ ...request, generationId: newGenerationId });
      assert.equal(created.quiz.questions.length, 4);
      assert.equal(provider.state.calls, callsBefore + 1);
      const newRow = await generationRow(familyId, profileId, newGenerationId);
      assert.equal(newRow.hash_version, 2);
      assert.equal(newRow.question_count, 4);
      assert.equal(newRow.status, 'completed');
      assert.equal((await usageRow(familyId, profileId)).debited_units, 1);
      const oldRow = await generationRow(familyId, profileId, generationId);
      assert.equal(oldRow.hash_version, 1);
      assert.equal(oldRow.status, 'failed_retryable');
      assert.equal(oldRow.quota_debited, false);
      const duplicate = await runtime.generateQuiz({ ...request, generationId: newGenerationId });
      assert.equal(duplicate.duplicate, true);
      assert.equal(provider.state.calls, callsBefore + 1);
      assert.equal((await usageRow(familyId, profileId)).debited_units, 1);
    });
  } finally {
    provider.state.behavior = 'ok';
    provider.state.questionCount = 8;
  }
});

test('L3 AI hardening — refus combinés sans fuite ni débit, puis quiz adaptatif idempotent', async t => {
  const secret = 'l3-provider-secret-must-not-leak';
  const { runtime, familyId, profileId } = await makeFamily('ai-hardening');
  const request = generationId => ({
    profileId,
    prompt: 'Produis seulement les questions justifiées par cette leçon.',
    images: [jpegDataUrl()],
    generationId
  });
  const jsonResponse = (payload, status = 200) => new Response(
    typeof payload === 'string' ? payload : JSON.stringify(payload),
    { status, headers: { 'content-type': 'application/json' } }
  );
  const envelope = (value, finishReason = 'stop') => ({
    choices: [{ finish_reason: finishReason, message: { content: JSON.stringify(value) } }]
  });
  const assertRefusal = async (generationId, expectedStatus, expectedCode) => {
    const row = await generationRow(familyId, profileId, generationId);
    assert.equal(row.status, expectedStatus);
    assert.equal(row.provider_code, expectedCode);
    assert.equal(row.quota_debited, false);
    const usage = await usageRow(familyId, profileId);
    assert.equal(usage.debited_units, 0);
    assert.equal(usage.reserved_units, 0);
    const versions = await sql`select count(*)::int as n from flamquiz.quiz_versions where family_id = ${familyId} and profile_id = ${profileId}`;
    assert.equal(versions[0].n, 0);
  };

  try {
    await t.test('base64 non canonique refusé avant registre et avant provider', async () => {
      const before = provider.state.calls;
      const generationId = 'gen-hardening-image';
      await assert.rejects(runtime.generateQuiz({
        ...request(generationId), images: [jpegDataUrl() + '=']
      }), error => error.code === 'AI_IMAGE_INVALID' && error.status === 400);
      assert.equal(provider.state.calls, before);
      assert.equal(await generationRow(familyId, profileId, generationId), null);
      const usage = await usageRow(familyId, profileId);
      assert.equal(usage?.debited_units ?? 0, 0);
      assert.equal(usage?.reserved_units ?? 0, 0);
    });

    await t.test('champ trop long refusé sans publication ni débit', async () => {
      const generationId = 'gen-hardening-long';
      provider.state.handler = async () => jsonResponse(envelope({ ...providerQuiz({}, 3), title: 'T'.repeat(121) }));
      await assert.rejects(runtime.generateQuiz(request(generationId)), error =>
        error.code === 'AI_QUIZ_INVALID' && error.retryable === false);
      await assertRefusal(generationId, 'failed_final', 'AI_QUIZ_INVALID');
    });

    await t.test('sortie tronquée refusée malgré un JSON valide', async () => {
      const generationId = 'gen-hardening-truncated';
      provider.state.handler = async () => jsonResponse(envelope(providerQuiz({}, 3), 'length'));
      await assert.rejects(runtime.generateQuiz(request(generationId)), error =>
        error.code === 'AI_RESPONSE_INVALID' && error.retryable === false);
      await assertRefusal(generationId, 'failed_final', 'AI_RESPONSE_INVALID');
    });

    await t.test('enveloppe null refusée comme réponse invalide non réessayable', async () => {
      const generationId = 'gen-hardening-shape';
      provider.state.handler = async () => jsonResponse(null);
      await assert.rejects(runtime.generateQuiz(request(generationId)), error =>
        error.code === 'AI_RESPONSE_INVALID' && error.retryable === false);
      await assertRefusal(generationId, 'failed_final', 'AI_RESPONSE_INVALID');
    });

    await t.test('réponse provider au-delà de 1 Mio refusée sans débit', async () => {
      const generationId = 'gen-hardening-size';
      provider.state.handler = async () => jsonResponse({
        ...envelope(providerQuiz({}, 3)),
        extra: 'x'.repeat(1024 * 1024)
      });
      await assert.rejects(runtime.generateQuiz(request(generationId)), error =>
        error.code === 'AI_RESPONSE_INVALID' && error.retryable === false);
      await assertRefusal(generationId, 'failed_final', 'AI_RESPONSE_INVALID');
    });

    await t.test('erreur HTTP provider assainie, réessayable et non débitée', async () => {
      const generationId = 'gen-hardening-http';
      provider.state.handler = async () => jsonResponse({ error: secret }, 500);
      await assert.rejects(runtime.generateQuiz(request(generationId)), error => {
        assert.equal(error.code, 'AI_PROVIDER_UNAVAILABLE');
        assert.equal(error.retryable, true);
        const exposed = Object.getOwnPropertyNames(error).map(name => {
          const value = error[name];
          return typeof value === 'string' ? value : JSON.stringify(value);
        }).join('\n');
        assert.ok(!exposed.includes(secret));
        assert.ok(!exposed.includes('test-provider-key-123456'));
        return true;
      });
      await assertRefusal(generationId, 'failed_retryable', 'AI_PROVIDER_UNAVAILABLE');
    });

    await t.test('quiz de trois questions publié puis restitué avec un seul débit', async () => {
      provider.state.handler = async () => jsonResponse(envelope(providerQuiz({}, 3)));
      const validRequest = request('gen-hardening-valid');
      const created = await runtime.generateQuiz(validRequest);
      assert.equal(created.quiz.questions.length, 3);
      assert.equal(created.generation.status, 'completed');
      const docs = await sql`select payload from flamquiz.profile_documents where family_id = ${familyId} and profile_id = ${profileId} and document_id = ${created.quiz.quizId}`;
      assert.equal(docs[0].payload.questions.length, 3);
      const versions = await sql`select questions from flamquiz.quiz_versions where family_id = ${familyId} and profile_id = ${profileId} and quiz_id = ${created.quiz.quizId}`;
      assert.equal(versions[0].questions.length, 3);
      let usage = await usageRow(familyId, profileId);
      assert.equal(usage.debited_units, 1);
      assert.equal(usage.reserved_units, 0);
      const before = provider.state.calls;
      const duplicate = await runtime.generateQuiz(validRequest);
      assert.equal(duplicate.duplicate, true);
      assert.equal(provider.state.calls, before);
      usage = await usageRow(familyId, profileId);
      assert.equal(usage.debited_units, 1);
      assert.equal(usage.reserved_units, 0);
    });
  } finally {
    provider.state.handler = null;
    provider.state.behavior = 'ok';
    provider.state.questionCount = 8;
  }
});

test('L3 M190 — génération, retry et suppression parentale partagent les mêmes verrous et quotas', async () => {
  const label = 'm190-delete';
  const displayName = `Enfant ${label}`;
  const { runtime, familyId, profileId } = await makeFamily(label);
  const familyBefore = await runtime.getFamilySnapshot();
  const sibling = await runtime.createProfile('Frère M190', familyBefore.snapshot.revision, '6e');
  const siblingId = sibling.profile.profile_id;
  await runtime.putProfileDocument(siblingId, 'note-sibling', { id: 'note-sibling', text: 'À conserver' }, 0);
  const deviceId = await runtime.getDeviceId();
  const generationId = `gen-m190-${randomUUID()}`;
  const request = {
    profileId,
    prompt: PROMPT,
    images: [jpegDataUrl()],
    level: '6e',
    chapterId: 'm190',
    generationId
  };
  let releaseProvider;
  provider.state.handler = () => new Promise(resolve => {
    releaseProvider = () => resolve(new Response(JSON.stringify({
      choices: [{ message: { content: JSON.stringify(providerQuiz()) } }],
      usage: { prompt_tokens: 10, completion_tokens: 20 }
    }), { status: 200, headers: { 'content-type': 'application/json' } }));
  });
  const observed = runtime.generateQuiz(request).then(value => ({ value }), error => ({ error }));
  try {
    let row;
    for (let attempt = 0; attempt < 100; attempt += 1) {
      row = await generationRow(familyId, profileId, generationId);
      if (row?.status === 'running' && typeof releaseProvider === 'function') break;
      await new Promise(resolve => setTimeout(resolve, 10));
    }
    assert.equal(row?.status, 'running');
    assert.equal(typeof releaseProvider, 'function');
    const deletion = {
      deletionId: randomUUID(),
      displayName,
      confirmation: PROFILE_DELETION_CONFIRMATION,
      reauthPassword: PARENT_PASSWORD,
      baseRevision: familyBefore.snapshot.revision + 1
    };
    await assert.rejects(() => runtime.deleteProfile(profileId, deletion), error =>
      error.code === 'PROFILE_OPERATION_IN_PROGRESS' && error.status === 409);

    const callsBeforeResolution = provider.state.calls;
    releaseProvider();
    const { value: created, error } = await observed;
    assert.ifError(error);
    assert.equal(created.generation.status, 'completed');
    assert.equal(created.quiz.questions.length, 8);
    assert.equal(provider.state.calls, callsBeforeResolution);
    const duplicate = await runtime.generateQuiz(request);
    assert.equal(duplicate.duplicate, true);
    assert.equal(provider.state.calls, callsBeforeResolution);
    const usage = await usageRow(familyId, profileId);
    assert.equal(usage.debited_units, 1);
    assert.equal(usage.reserved_units, 0);

    const deleted = await runtime.deleteProfile(profileId, deletion);
    assert.equal(deleted.status, 'deleted');
    assert.equal(deleted.duplicate, false);
    const callsAfterDeletion = provider.state.calls;
    await assert.rejects(() => runtime.generateQuiz(request), error =>
      error.code === 'PROFILE_DELETED' && error.status === 410);
    await assert.rejects(() => runtime.generateQuiz({ ...request, generationId: `gen-m190-late-${randomUUID()}` }), error =>
      error.code === 'PROFILE_DELETED' && error.status === 410);
    await assert.rejects(() => runtime.getAiGeneration(profileId, generationId), error =>
      error.code === 'PROFILE_DELETED' && error.status === 410);
    assert.equal(provider.state.calls, callsAfterDeletion);

    const repeated = await runtime.deleteProfile(profileId, deletion);
    assert.equal(repeated.status, 'already_deleted');
    assert.equal(repeated.duplicate, true);
    await assert.rejects(() => runtime.deleteProfile(profileId, { ...deletion, deletionId: randomUUID() }), error =>
      error.code === 'PROFILE_ALREADY_DELETED' && error.status === 409);
    for (const table of ['profiles', 'profile_aggregates', 'profile_documents', 'quiz_versions', 'ai_generations', 'profile_ai_usage', 'attempts', 'reward_events', 'operations', 'receipts']) {
      const rows = await sql.unsafe(`select count(*)::int as n from flamquiz.${table} where family_id = $1 and profile_id = $2`, [familyId, profileId]);
      assert.equal(rows[0].n, 0, table);
    }
    const siblingDocuments = await runtime.getProfileDocuments(siblingId);
    assert.ok(siblingDocuments.documents.some(document => document.id === 'note-sibling'));
    const familyAfter = await runtime.getFamilySnapshot();
    assert.deepEqual(familyAfter.snapshot.data.profiles.map(profile => profile.profileId), [siblingId]);
    assert.equal(await runtime.getDeviceId(), deviceId);
  } finally {
    releaseProvider?.();
    provider.state.handler = null;
    provider.state.behavior = 'ok';
    provider.state.questionCount = 8;
  }
});

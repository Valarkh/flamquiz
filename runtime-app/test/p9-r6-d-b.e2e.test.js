import assert from 'node:assert/strict';
import test from 'node:test';
import http from 'node:http';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { build } from 'vite';
import { canonicalize } from '../../prototype-local/m153-quiz-completion/src/canonical.js';

const ACCOUNT = '11111111-1111-4111-8111-111111111111';
const SESSION = '22222222-2222-4222-8222-222222222222';
const DEVICE = '33333333-3333-4333-8333-333333333333';
const FAMILY = '44444444-4444-4444-8444-444444444444';
const PROFILE = '55555555-5555-4555-8555-555555555555';
const OTHER_PROFILE = '66666666-6666-4666-8666-666666666666';
const IMAGE = 'data:image/jpeg;base64,/9j/2Q==';

async function bundleBrowserModules() {
  const result = await build({
    configFile: false,
    logLevel: 'silent',
    build: {
      write: false,
      lib: {
        entry: fileURLToPath(new URL('./fixtures/p9-r6-c-browser-entry.js', import.meta.url)),
        name: 'P9R6C',
        formats: ['iife'],
        fileName: () => 'p9-r6-d-b.js'
      }
    }
  });
  const outputs = Array.isArray(result) ? result : [result];
  const code = outputs.flatMap(output => output.output || []).find(output => output.type === 'chunk')?.code;
  assert.ok(code);
  return code;
}

function quiz(generationId) {
  return {
    quizId: `ai-${generationId}`,
    quizVersion: 'v1',
    title: 'Les fractions',
    subject: 'Maths',
    level: '6e',
    chapterId: 'fractions',
    questions: Array.from({ length: 8 }, (_, index) => ({
      q: `Question ${index + 1}`,
      choices: ['A', 'B', 'C'],
      choiceIds: [`q${index + 1}-c1`, `q${index + 1}-c2`, `q${index + 1}-c3`],
      answer: 0,
      why: 'Parce que',
      tip: 'Astuce'
    }))
  };
}

async function startFixtureServer(code) {
  const state = {
    decision: 'granted',
    dropNextResponse: false,
    providerCalls: 0,
    calls: [],
    generations: new Map(),
    quotas: new Map()
  };
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url || '/', 'http://127.0.0.1');
    if (url.pathname === '/') {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      res.end('<!doctype html><html><body><script src="/bundle.js"></script></body></html>');
      return;
    }
    if (url.pathname === '/bundle.js') {
      res.writeHead(200, { 'content-type': 'text/javascript; charset=utf-8' });
      res.end(code);
      return;
    }
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const body = chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {};
    const call = { path: url.pathname, method: req.method, body, headers: req.headers };
    state.calls.push(call);
    const send = (status, value) => {
      res.writeHead(status, { 'content-type': 'application/json' });
      res.end(JSON.stringify(value));
    };
    if (url.pathname === '/p9/preflight' || url.pathname === '/p9/signup/preflight') {
      const signup = url.pathname === '/p9/signup/preflight';
      const operationType = signup ? 'auth.user.create.intent' : body.operationType;
      const content = signup ? { event: 'signup-intent' } : body.content;
      const claims = signup ? {} : JSON.parse(Buffer.from((req.headers.authorization || '').split('.')[1], 'base64url').toString('utf8'));
      const subject = signup ? { preIdentityIntentId: body.operationId } : {
        accountId: claims.sub,
        sessionId: claims.session_id,
        ...(req.headers['x-device-id'] ? { deviceId: req.headers['x-device-id'] } : {}),
        familyId: FAMILY,
        ...(body.profileId ? { profileId: body.profileId } : {})
      };
      const decision = {
        authority: 'server',
        operationId: signup ? `${body.operationId}:intent` : body.operationId,
        operationType,
        subject,
        ruleId: `p9-${operationType}`,
        ruleVersion: body.ruleVersion,
        requiredRuleVersion: null,
        contentHash: createHash('sha256').update(canonicalize(content), 'utf8').digest('hex'),
        state: state.decision,
        allowed: state.decision === 'granted' || state.decision === 'not_required',
        reasonCode: `SYNTHETIC_${state.decision}`
      };
      send(200, { ok: true, decision });
      return;
    }
    const generationMatch = /^\/profiles\/([0-9a-f-]{36})\/ai\/quiz\/([A-Za-z0-9._:-]{1,128})$/.exec(url.pathname);
    if (req.method === 'GET' && generationMatch) {
      const key = `${generationMatch[1]}:${generationMatch[2]}`;
      const existing = state.generations.get(key);
      if (!existing) {
        send(404, { ok: false, code: 'AI_GENERATION_NOT_FOUND', message: 'generation not found' });
        return;
      }
      send(200, { ok: true, generation: existing.generation, quiz: existing.quiz });
      return;
    }
    const quotaMatch = /^\/profiles\/([0-9a-f-]{36})\/ai\/quota$/.exec(url.pathname);
    if (req.method === 'GET' && quotaMatch) {
      const quota = state.quotas.get(quotaMatch[1]) || { debitedUnits: 0, reservedUnits: 0, availableUnits: 10 };
      send(200, { ok: true, quota });
      return;
    }
    const startMatch = /^\/profiles\/([0-9a-f-]{36})\/ai\/quiz$/.exec(url.pathname);
    if (req.method === 'POST' && startMatch) {
      const profileId = startMatch[1];
      const key = `${profileId}:${body.generationId}`;
      const fingerprint = createHash('sha256').update(canonicalize(body)).digest('hex');
      const existing = state.generations.get(key);
      if (existing) {
        if (existing.fingerprint !== fingerprint) {
          send(409, { ok: false, code: 'AI_GENERATION_KEY_CONFLICT', message: 'generation conflict' });
          return;
        }
        if (state.dropNextResponse) {
          res.destroy();
          return;
        }
        send(200, {
          ok: true,
          quiz: existing.quiz,
          generation: existing.generation,
          duplicate: true,
          quota: state.quotas.get(profileId)
        });
        return;
      }
      state.providerCalls += 1;
      const generatedQuiz = quiz(body.generationId);
      const generation = { generationId: body.generationId, status: 'completed', retryable: false };
      state.generations.set(key, { fingerprint, quiz: generatedQuiz, generation });
      const current = state.quotas.get(profileId) || { debitedUnits: 0, reservedUnits: 0, availableUnits: 10 };
      const quota = {
        debitedUnits: current.debitedUnits + 1,
        reservedUnits: 0,
        availableUnits: current.availableUnits - 1
      };
      state.quotas.set(profileId, quota);
      if (state.dropNextResponse) {
        res.destroy();
        return;
      }
      send(200, { ok: true, quiz: generatedQuiz, generation, documentRevision: 1, duplicate: false, quota });
      return;
    }
    send(200, { ok: true });
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  return { server, state, origin: `http://127.0.0.1:${server.address().port}` };
}

async function installHelpers(page, origin) {
  await page.evaluate(({ origin, ACCOUNT, SESSION, DEVICE, IMAGE }) => {
    const encode = value => btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    window.__token = () => `${encode({ alg: 'none' })}.${encode({ sub: ACCOUNT, session_id: SESSION })}.synthetic`;
    window.__session = () => ({
      access_token: window.__token(),
      refresh_token: 'synthetic-refresh',
      user: { id: ACCOUNT, is_anonymous: false }
    });
    window.__config = () => P9R6C.parseRuntimeConfig({
      schemaVersion: 1,
      api: { baseUrl: origin },
      supabase: { url: origin, anonKey: 'sb_publishable_test_key-123456789' },
      ai: { provider: 'server' },
      p9: {
        enabled: true,
        ruleVersions: {
          'auth.user.create.intent': 1,
          'auth.user.create': 1,
          'auth.session.restore': 1,
          'auth.session.refresh': 1,
          'device.enroll': 1,
          'guest.bootstrap': 1,
          'account.adult.provision': 1,
          'account.conversion.start': 1,
          'account.conversion.status': 1,
          'account.conversion.complete': 1,
          'family.create': 1,
          'family.read': 1,
          'profile.create': 1,
          'profile.level.change': 1,
          'profile.read': 1,
          'documents.read': 1,
          'documents.write': 1,
          'quiz.session.resume': 1,
          'quiz.completion.replay': 1,
          'ai.generation.start': 1,
          'ai.generation.read': 1,
          'ai.quota.read': 1
        }
      }
    });
    window.__makeRuntime = () => {
      const currentSession = window.__session();
      const client = { auth: {
        async getSession() { return { data: { session: currentSession }, error: null }; },
        async signInAnonymously() { return { data: { session: currentSession, user: currentSession.user }, error: null }; },
        async signUp() { return { data: { session: null, user: null }, error: null }; },
        async signInWithPassword() { return { data: { session: currentSession, user: currentSession.user }, error: null }; },
        async refreshSession() { return { data: { session: currentSession, user: currentSession.user }, error: null }; },
        async setSession() { return { data: { session: currentSession, user: currentSession.user }, error: null }; },
        async signOut() { return { data: {}, error: null }; },
        onAuthStateChange() { return { data: { subscription: { unsubscribe() {} } } }; }
      } };
      const runtime = P9R6C.createFlamQuizRuntime({
        config: window.__config(),
        createSupabaseClient: () => client,
        deviceStorage: { get: async () => DEVICE, set: async () => {} },
        p9Options: { storage: sessionStorage }
      });
      window.__runtime = runtime;
    };
    window.__input = (profileId, generationId) => ({
      profileId,
      prompt: 'Une leçon de fractions',
      images: [IMAGE],
      level: '6e',
      chapterId: 'fractions',
      ...(generationId ? { generationId } : {})
    });
  }, { origin, ACCOUNT, SESSION, DEVICE, IMAGE });
}

test('P9-R6-D-B L2 Chromium AI generation, recovery, refusal and profile isolation', { timeout: 120000 }, async t => {
  const code = await bundleBrowserModules();
  const fixture = await startFixtureServer(code);
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  t.after(async () => {
    await context.close();
    await browser.close();
    await new Promise(resolve => fixture.server.close(resolve));
  });
  const page = await context.newPage();
  await page.goto(fixture.origin);
  await installHelpers(page, fixture.origin);
  await page.evaluate(() => window.__makeRuntime());

  await t.test('génération autorisée, quota, résultat et rejeu idempotent', async () => {
    const created = await page.evaluate(async ({ PROFILE }) => {
      return await window.__runtime.generateQuiz(window.__input(PROFILE, null));
    }, { PROFILE });
    assert.equal(created.generation.status, 'completed');
    assert.match(created.generation.generationId, /^gen-/);
    assert.equal(created.quiz.questions.length, 8);
    const generationId = created.generation.generationId;
    const quota = await page.evaluate(async ({ PROFILE }) => window.__runtime.getAiQuota(PROFILE), { PROFILE });
    assert.equal(quota.debitedUnits, 1);
    const recovered = await page.evaluate(async ({ PROFILE, generationId }) => {
      return await window.__runtime.getAiGeneration(PROFILE, generationId);
    }, { PROFILE, generationId });
    assert.equal(recovered.quiz.quizId, created.quiz.quizId);
    const replay = await page.evaluate(async ({ PROFILE, generationId }) => {
      return await window.__runtime.generateQuiz(window.__input(PROFILE, generationId));
    }, { PROFILE, generationId });
    assert.equal(replay.duplicate, true);
    assert.equal(fixture.state.providerCalls, 1);
  });

  await t.test('refus P9 avant toute génération', async () => {
    fixture.state.decision = 'denied';
    const before = fixture.state.providerCalls;
    const error = await page.evaluate(async ({ PROFILE }) => {
      try {
        await window.__runtime.generateQuiz(window.__input(PROFILE, 'gen-r6db-denied'));
        return null;
      } catch (value) {
        return { code: value.code, state: value.state };
      }
    }, { PROFILE });
    assert.equal(error.code, 'P9_AUTHORIZATION_DENIED');
    assert.equal(error.state, 'denied');
    assert.equal(fixture.state.providerCalls, before);
    assert.equal(fixture.state.calls.some(call => call.body.generationId === 'gen-r6db-denied' && call.path.endsWith('/ai/quiz')), false);
    fixture.state.decision = 'granted';
  });

  await t.test('réponse perdue puis reprise sans second appel', async () => {
    fixture.state.dropNextResponse = true;
    const lost = await page.evaluate(async ({ PROFILE }) => {
      try {
        await window.__runtime.generateQuiz(window.__input(PROFILE, 'gen-r6db-network'));
        return null;
      } catch (value) {
        return { code: value.code, retryable: value.retryable };
      }
    }, { PROFILE });
    assert.equal(lost.code, 'NETWORK_UNAVAILABLE');
    assert.equal(lost.retryable, true);
    assert.equal(fixture.state.providerCalls, 2);
    fixture.state.dropNextResponse = false;
    const replay = await page.evaluate(async ({ PROFILE }) => {
      return await window.__runtime.generateQuiz(window.__input(PROFILE, 'gen-r6db-network'));
    }, { PROFILE });
    assert.equal(replay.duplicate, true);
    assert.equal(fixture.state.providerCalls, 2);
  });

  await t.test('changement de profil et isolation du résultat', async () => {
    const other = await page.evaluate(async ({ OTHER_PROFILE }) => {
      return await window.__runtime.generateQuiz(window.__input(OTHER_PROFILE, 'gen-r6db-network'));
    }, { OTHER_PROFILE });
    assert.equal(other.generation.status, 'completed');
    assert.equal(fixture.state.providerCalls, 3);
    const starts = fixture.state.calls.filter(call => call.path === '/p9/preflight' && call.body.operationType === 'ai.generation.start' && call.body.content.generationId === 'gen-r6db-network');
    assert.notEqual(starts[0].body.operationId, starts.at(-1).body.operationId);
    assert.equal(starts[0].body.profileId, PROFILE);
    assert.equal(starts.at(-1).body.profileId, OTHER_PROFILE);
    const isolated = await page.evaluate(async ({ OTHER_PROFILE }) => {
      try {
        await window.__runtime.getAiGeneration(OTHER_PROFILE, 'gen-r6db-denied');
        return null;
      } catch (value) {
        return { code: value.code, status: value.status };
      }
    }, { OTHER_PROFILE });
    assert.equal(isolated.code, 'AI_GENERATION_NOT_FOUND');
    assert.equal(isolated.status, 404);
  });
});

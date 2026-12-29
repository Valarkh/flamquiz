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
const OTP_SESSION = '66666666-6666-4666-8666-666666666666';
const DEVICE = '33333333-3333-4333-8333-333333333333';
const FAMILY = '44444444-4444-4444-8444-444444444444';
const INTENT = '88888888-8888-4888-8888-888888888888';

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
        fileName: () => 'p9-r6-d-a.js'
      }
    }
  });
  const outputs = Array.isArray(result) ? result : [result];
  const code = outputs.flatMap(output => output.output || []).find(output => output.type === 'chunk')?.code;
  assert.ok(code);
  return code;
}

async function startFixtureServer(code) {
  const state = { decision: 'granted', startOutcome: 'accepted', ready: false, calls: [] };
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
    state.calls.push({ path: url.pathname, method: req.method, body, headers: req.headers });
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
    if (url.pathname === '/account/conversion/start') {
      if (state.startOutcome === 'unknown') {
        send(502, {
          ok: false,
          code: 'AUTH_CONVERSION_OUTCOME_UNKNOWN',
          message: 'Synthetic uncertain outcome',
          retryable: true,
          details: { intentId: body.intentId, externalCallState: 'unknown', reconciliationRequired: true }
        });
        return;
      }
      send(200, {
        ok: true,
        intentId: body.intentId,
        state: 'adult_conversion_pending_email_confirmation',
        externalCallState: 'accepted',
        duplicate: state.startOutcome === 'reconciled',
        emailConfirmationRequired: true,
        reconciliationRequired: false
      });
      return;
    }
    if (url.pathname === '/account/conversion/status') {
      send(200, {
        ok: true,
        intentId: url.searchParams.get('intent'),
        state: 'adult_conversion_pending_email_confirmation',
        externalCallState: 'accepted',
        readyForFinalization: state.ready,
        access: { kind: 'guest', state: 'adult_conversion_pending_email_confirmation' }
      });
      return;
    }
    if (url.pathname === '/account/complete-registration') {
      send(200, {
        ok: true,
        duplicate: false,
        access: { kind: 'adult', state: 'adult_finalized' },
        snapshot: { revision: 0 }
      });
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
  await page.evaluate(({ origin, ACCOUNT, SESSION, OTP_SESSION, DEVICE, FAMILY, INTENT }) => {
    const encode = value => btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    window.__token = (sessionId = SESSION) => `${encode({ alg: 'none' })}.${encode({ sub: ACCOUNT, session_id: sessionId })}.synthetic`;
    window.__session = (sessionId = SESSION, anonymous = true) => ({
      access_token: window.__token(sessionId),
      refresh_token: 'synthetic-refresh',
      user: { id: ACCOUNT, is_anonymous: anonymous }
    });
    window.__config = () => P9R6C.parseRuntimeConfig({
      schemaVersion: 1,
      api: { baseUrl: origin },
      supabase: { url: origin, anonKey: 'sb_publishable_test_key-123456789' },
      ai: { provider: 'unconfigured' },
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
      let currentSession = window.__session();
      const device = DEVICE;
      const client = { auth: {
        async getSession() { return { data: { session: currentSession }, error: null }; },
        async signInAnonymously() { return { data: { session: currentSession, user: currentSession.user }, error: null }; },
        async signUp() { return { data: { session: null, user: null }, error: null }; },
        async signInWithPassword() { return { data: { session: currentSession }, error: null }; },
        async refreshSession() { return { data: { session: currentSession }, error: null }; },
        async setSession(input) {
          currentSession = { ...currentSession, access_token: input.access_token, refresh_token: input.refresh_token };
          return { data: { session: currentSession }, error: null };
        },
        async signOut() { currentSession = null; return { data: {}, error: null }; },
        onAuthStateChange() { return { data: { subscription: { unsubscribe() {} } } }; }
      } };
      const runtime = P9R6C.createFlamQuizRuntime({
        config: window.__config(),
        createSupabaseClient: () => client,
        deviceStorage: { get: async () => device, set: async () => {} },
        p9Options: { storage: sessionStorage }
      });
      window.__runtimeHarness = {
        runtime,
        setSession(value) { currentSession = value; },
        get session() { return currentSession; }
      };
      return window.__runtimeHarness;
    };
    window.__intentId = INTENT;
    window.__otpSession = OTP_SESSION;
  }, { origin, ACCOUNT, SESSION, OTP_SESSION, DEVICE, FAMILY, INTENT });
}

test('P9-R6-D-A L2 Chromium conversion refusal, uncertain result and OTP return', { timeout: 120000 }, async t => {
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

  await t.test('refus P9 avant le démarrage de conversion', async () => {
    fixture.state.decision = 'denied';
    fixture.state.calls.length = 0;
    const result = await page.evaluate(async () => {
      try {
        await window.__runtimeHarness.runtime.startGuestConversion('Parent@Example.TEST', window.__intentId);
        return null;
      } catch (error) {
        return { code: error.code, state: error.state };
      }
    });
    assert.equal(result.code, 'P9_AUTHORIZATION_DENIED');
    assert.equal(result.state, 'denied');
    assert.equal(fixture.state.calls.some(call => call.path === '/account/conversion/start'), false);
  });

  await t.test('résultat incertain, rejeu idempotent et retour de session OTP', async () => {
    fixture.state.decision = 'granted';
    fixture.state.startOutcome = 'unknown';
    fixture.state.calls.length = 0;
    const uncertain = await page.evaluate(async () => {
      try {
        await window.__runtimeHarness.runtime.startGuestConversion('Parent@Example.TEST', window.__intentId);
        return null;
      } catch (error) {
        return { code: error.code, details: error.details, retryable: error.retryable };
      }
    });
    assert.equal(uncertain.code, 'AUTH_CONVERSION_OUTCOME_UNKNOWN');
    assert.equal(uncertain.details.reconciliationRequired, true);
    assert.equal(uncertain.retryable, true);
    const firstStart = fixture.state.calls.find(call => call.path === '/account/conversion/start');
    const startPreflight = fixture.state.calls.find(call => call.path === '/p9/preflight' && call.body.operationType === 'account.conversion.start');
    assert.equal(startPreflight.body.content.email, 'parent@example.test');
    assert.equal(startPreflight.body.content.resend, false);

    fixture.state.startOutcome = 'reconciled';
    const reconciled = await page.evaluate(async () => {
      return await window.__runtimeHarness.runtime.startGuestConversion('Parent@Example.TEST', window.__intentId);
    });
    assert.equal(reconciled.duplicate, true);
    assert.equal(reconciled.externalCallState, 'accepted');
    const starts = fixture.state.calls.filter(call => call.path === '/account/conversion/start');
    assert.equal(starts.length, 2);
    assert.equal(starts[1].headers['x-p9-operation-id'], firstStart.headers['x-p9-operation-id']);

    fixture.state.ready = true;
    const status = await page.evaluate(async () => {
      return await window.__runtimeHarness.runtime.getConversionStatus(window.__intentId);
    });
    assert.equal(status.readyForFinalization, true);
    const statusCall = fixture.state.calls.find(call => call.path === '/account/conversion/status');
    assert.equal(statusCall.headers['x-device-id'], undefined);

    await page.evaluate(() => {
      window.__runtimeHarness.setSession(window.__session(window.__otpSession, false));
    });
    const completed = await page.evaluate(async () => {
      return await window.__runtimeHarness.runtime.completeRegistration(window.__intentId);
    });
    assert.equal(completed.access.kind, 'adult');
    const completePreflight = fixture.state.calls.find(call => call.path === '/p9/preflight' && call.body.operationType === 'account.conversion.complete');
    assert.equal(completePreflight.headers['x-device-id'], undefined);
    assert.equal(completePreflight.body.content.deviceId, DEVICE);
    const completeCall = fixture.state.calls.find(call => call.path === '/account/complete-registration');
    assert.equal(completeCall.headers['x-device-id'], DEVICE);
    assert.equal(completeCall.headers['x-p9-operation-type'], 'account.conversion.complete');
  });
});

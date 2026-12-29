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
        fileName: () => 'p9-r6-c.js'
      }
    }
  });
  const outputs = Array.isArray(result) ? result : [result];
  const code = outputs.flatMap(output => output.output || []).find(output => output.type === 'chunk')?.code;
  assert.ok(code, 'browser test bundle was not produced');
  return code;
}

async function startFixtureServer(code) {
  const state = { decision: 'granted', calls: [] };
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
    state.calls.push({ path: url.pathname, method: req.method, operationType: body.operationType || null });
    if (url.pathname === '/p9/signup/preflight' || url.pathname === '/p9/preflight') {
      const signup = url.pathname === '/p9/signup/preflight';
      const operationType = signup ? 'auth.user.create.intent' : body.operationType;
      const content = signup ? { event: 'signup-intent' } : body.content;
      const operationId = signup ? `${body.operationId}:intent` : body.operationId;
      const authorization = req.headers.authorization || '';
      const claims = signup ? {} : JSON.parse(Buffer.from(authorization.split('.')[1], 'base64url').toString('utf8'));
      const subject = signup ? { preIdentityIntentId: body.operationId } : {
        accountId: claims.sub,
        sessionId: claims.session_id,
        ...(req.headers['x-device-id'] ? { deviceId: req.headers['x-device-id'] } : {}),
        familyId: FAMILY,
        ...(body.profileId ? { profileId: body.profileId } : {})
      };
      const current = typeof state.decision === 'function' ? await state.decision(body, state.calls) : state.decision;
      const decision = {
        authority: 'server',
        operationId,
        operationType,
        subject,
        ruleId: `p9-${operationType}`,
        ruleVersion: body.ruleVersion,
        requiredRuleVersion: current === 'stale' ? body.ruleVersion + 1 : null,
        contentHash: createHash('sha256').update(canonicalize(content), 'utf8').digest('hex'),
        state: current,
        allowed: current === 'granted' || current === 'not_required',
        reasonCode: `SYNTHETIC_${current}`
      };
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ ok: true, decision }));
      return;
    }
    res.writeHead(200, { 'content-type': 'application/json' });
    if (url.pathname === '/family/snapshot') res.end(JSON.stringify({ ok: true, snapshot: { revision: 0 } }));
    else if (url.pathname === '/devices/enroll') res.end(JSON.stringify({ ok: true, deviceId: DEVICE }));
    else if (url.pathname === '/sessions/logout' || url.pathname === '/sessions/revoke-all') res.end(JSON.stringify({ ok: true, revoked: true }));
    else res.end(JSON.stringify({ ok: true }));
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  return { server, state, origin: `http://127.0.0.1:${server.address().port}` };
}

async function installHelpers(page, origin) {
  await page.evaluate(({ origin, ACCOUNT, SESSION, DEVICE, FAMILY, PROFILE }) => {
    const encode = value => btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    window.__token = (accountId = ACCOUNT, sessionId = SESSION) => `${encode({ alg: 'none' })}.${encode({ sub: accountId, session_id: sessionId })}.synthetic`;
    window.__session = () => ({
      access_token: window.__token(),
      refresh_token: 'synthetic-refresh',
      user: { id: ACCOUNT, is_anonymous: true }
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
    window.__makeRuntime = (deviceId = DEVICE) => {
      let currentSession = window.__session();
      let device = deviceId;
      window.__authCalls = [];
      const client = { auth: {
        async getSession() { return { data: { session: currentSession }, error: null }; },
        async signInAnonymously(input) {
          window.__authCalls.push({ type: 'anonymous', input });
          currentSession = window.__session();
          return { data: { session: currentSession, user: currentSession.user }, error: null };
        },
        async signUp(input) {
          window.__authCalls.push({ type: 'signup', input });
          return { data: { session: null, user: null }, error: null };
        },
        async signInWithPassword() { return { data: { session: currentSession }, error: null }; },
        async refreshSession() {
          window.__authCalls.push({ type: 'refresh' });
          return { data: { session: currentSession }, error: null };
        },
        async setSession(input) {
          currentSession = { ...currentSession, access_token: input.access_token, refresh_token: input.refresh_token };
          return { data: { session: currentSession }, error: null };
        },
        async signOut() {
          window.__authCalls.push({ type: 'signOut' });
          currentSession = null;
          return { data: {}, error: null };
        },
        onAuthStateChange() { return { data: { subscription: { unsubscribe() {} } } }; }
      } };
      const runtime = P9R6C.createFlamQuizRuntime({
        config: window.__config(),
        createSupabaseClient: () => client,
        deviceStorage: { get: async () => device, set: async value => { device = value; } },
        p9Options: { storage: sessionStorage }
      });
      window.__runtimeHarness = {
        runtime,
        get device() { return device; },
        get session() { return currentSession; }
      };
      return window.__runtimeHarness;
    };
  }, { origin, ACCOUNT, SESSION, DEVICE, FAMILY, PROFILE });
}

async function installOutboxHelper(page, origin) {
  await page.evaluate(({ origin, ACCOUNT, SESSION, DEVICE, FAMILY, PROFILE }) => {
    window.__createOutbox = suffix => {
      const hash = {
        async sha256(value) {
          const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
          return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
        }
      };
      const scope = { installationId: DEVICE, familyId: FAMILY, profileId: PROFILE };
      let serverState = P9R6C.emptyServerState(scope);
      const store = {
        async transaction(_scope, callback) {
          const draft = structuredClone(serverState);
          const result = await callback({ state: draft });
          serverState = draft;
          return result;
        },
        async read(_scope, callback) {
          return await callback({ state: structuredClone(serverState) });
        }
      };
      const principal = {
        accountId: ACCOUNT,
        sessionId: SESSION,
        deviceId: DEVICE,
        familyId: FAMILY,
        profileId: PROFILE
      };
      let applyCount = 0;
      let idCounter = 0;
      const service = new P9R6C.QuizCompletionServer({
        authorization: { authorize: async () => principal },
        catalog: {
          getQuiz: async ({ quizId }) => ({
            id: quizId,
            version: 'v1',
            familyId: FAMILY,
            profileId: PROFILE,
            chapterId: 'chapter-l2',
            questions: [{ id: 'q1', points: 1, choices: [{ id: 'c1' }, { id: 'c2' }], correctChoiceId: 'c1' }],
            reward: { thresholds: [] }
          })
        },
        store,
        hash,
        clock: { now: () => new Date().toISOString() },
        ids: { create: prefix => `${prefix}-${++idCounter}` }
      });
      const apply = service.apply.bind(service);
      service.apply = async input => {
        applyCount += 1;
        return await apply(input);
      };
      const gate = P9R6C.createP9RuntimeGate({
        config: window.__config(),
        deviceStorage: { get: async () => DEVICE },
        storage: sessionStorage
      });
      const session = window.__session();
      gate.attachRuntime({
        getSession: async () => session,
        getCompletionOperationStatus: async (_profileId, input) => {
          const operation = serverState.operations[input.operationId];
          if (!operation) return { status: 'not_found' };
          if (operation.status === 'applied') {
            return {
              status: 'completed',
              receipt: serverState.receipts[input.operationId],
              snapshot: await P9R6C.createSnapshot(hash, serverState, principal)
            };
          }
          return { status: 'conflict', code: operation.conflictCode || 'OPERATION_ID_CONFLICT', snapshot: await P9R6C.createSnapshot(hash, serverState, principal) };
        }
      });
      const localStore = new P9R6C.IndexedDBLocalStore({ scope });
      let loseResponse = false;
      const server = {
        restore: input => service.restore(input),
        send: async input => {
          const entry = await localStore.read(scope, tx => {
            const found = tx.state.outbox.find(candidate => candidate.operationId === input.operationId);
            return found ? structuredClone(found) : null;
          });
          try {
            return await gate.beforeCompletionSend({ input, metadata: entry?.p9, entry }, async () => {
              const result = await service.apply(input);
              if (loseResponse) throw new Error('synthetic response loss');
              return result;
            });
          } catch (error) {
            if (error?.name === 'P9RuntimeError') {
              throw new P9R6C.M153Error(error.code, error.message, { retryable: error.retryable === true });
            }
            throw error;
          }
        }
      };
      const core = new P9R6C.OfflineQuizCompletionCore({ store: localStore, server, hash, scope });
      return {
        async complete(stamp = true) {
          const operationId = `op-${suffix}-${crypto.randomUUID()}`;
          const attemptId = `attempt-${suffix}-${crypto.randomUUID()}`;
          await core.completeOffline({
            operationId,
            attemptId,
            quizId: `quiz-${suffix}`,
            quizVersion: 'v1',
            answers: [{ questionId: 'q1', choiceId: 'c1' }],
            familyId: FAMILY,
            profileId: PROFILE
          });
          if (stamp) {
            const entry = await localStore.read(scope, tx => structuredClone(tx.state.outbox.find(candidate => candidate.operationId === operationId)));
            const metadata = await gate.stampCompletion(entry);
            await localStore.transaction(scope, tx => {
              tx.state.outbox.find(candidate => candidate.operationId === operationId).p9 = metadata;
            });
          }
          return operationId;
        },
        async sync() {
          await gate.restoreSession(session);
          return await core.synchronize({ sessionToken: session.access_token });
        },
        setLoseResponse(value) { loseResponse = value; },
        async inspect() {
          const local = await localStore.read(scope, tx => structuredClone(tx.state));
          return {
            outbox: local.outbox.length,
            receipts: Object.keys(local.receipts).length,
            history: serverState.history.length,
            applyCount,
            metadata: local.outbox.map(entry => entry.p9 || null)
          };
        },
        close: () => localStore.close()
      };
    };
  }, { origin, ACCOUNT, SESSION, DEVICE, FAMILY, PROFILE });
}

test('P9-R6-C L2 Chromium, IndexedDB et BroadcastChannel réels', { timeout: 120000 }, async t => {
  const code = await bundleBrowserModules();
  const fixture = await startFixtureServer(code);
  const browser = await chromium.launch({ headless: true });
  t.after(async () => {
    await browser.close();
    await new Promise(resolve => fixture.server.close(resolve));
  });

  async function withContext(callback) {
    const context = await browser.newContext();
    try {
      return await callback(context);
    } finally {
      await context.close();
    }
  }

  async function newPage(context) {
    const page = await context.newPage();
    await page.goto(fixture.origin);
    await installHelpers(page, fixture.origin);
    return page;
  }

  await t.test('first boot not_configured ne crée ni identité ni device', async () => {
    fixture.state.decision = 'not_configured';
    fixture.state.calls.length = 0;
    await withContext(async context => {
      const page = await newPage(context);
      const result = await page.evaluate(async () => {
        const harness = window.__makeRuntime(null);
        let code = null;
        try { await harness.runtime.signInAnonymously(); } catch (error) { code = error.code; }
        return { code, authCalls: window.__authCalls.length, device: harness.device };
      });
      assert.equal(result.code, 'P9_NOT_CONFIGURED');
      assert.equal(result.authCalls, 0);
      assert.equal(result.device, null);
      assert.deepEqual(fixture.state.calls.map(call => call.path), ['/p9/signup/preflight']);
    });
  });

  await t.test('session restaurée et refresh expiré sont préflightés', async () => {
    await withContext(async context => {
      const page = await newPage(context);
      fixture.state.decision = 'granted';
      fixture.state.calls.length = 0;
      const restored = await page.evaluate(async () => {
        const harness = window.__makeRuntime();
        const result = await harness.runtime.getFamilySnapshot();
        return { revision: result.snapshot.revision, calls: window.__authCalls.length };
      });
      assert.equal(restored.revision, 0);
      assert.equal(fixture.state.calls[0].path, '/p9/preflight');
      assert.equal(fixture.state.calls.at(-1).path, '/family/snapshot');
      fixture.state.decision = 'denied';
      fixture.state.calls.length = 0;
      const refused = await page.evaluate(async () => {
        let code = null;
        try { await window.__runtimeHarness.runtime.auth.refreshSession(); } catch (error) { code = error.code; }
        return { code, authCalls: window.__authCalls };
      });
      assert.equal(refused.code, 'P9_AUTHORIZATION_DENIED');
      assert.equal(refused.authCalls.some(call => call.type === 'refresh'), false);
    });
  });

  await t.test('deux onglets réels ne prennent jamais BroadcastChannel pour une autorité', async () => {
    fixture.state.decision = 'granted';
    fixture.state.calls.length = 0;
    await withContext(async context => {
      const first = await newPage(context);
      const second = await newPage(context);
      await first.evaluate(({ ACCOUNT, SESSION, FAMILY }) => {
        window.__channel = new BroadcastChannel('p9-r6-c-l2-tabs');
        window.__gate = P9R6C.createP9RuntimeGate({ config: window.__config(), channel: window.__channel });
        window.__operation = id => ({
          operationId: id,
          operationType: 'family.read',
          ruleVersion: 1,
          subject: { accountId: ACCOUNT, sessionId: SESSION, familyId: FAMILY },
          content: { method: 'GET', path: '/family/snapshot' }
        });
        window.__context = { token: window.__token(), expectedSubject: { accountId: ACCOUNT, sessionId: SESSION } };
      }, { ACCOUNT, SESSION, FAMILY });
      await second.evaluate(({ ACCOUNT, SESSION, FAMILY }) => {
        window.__channel = new BroadcastChannel('p9-r6-c-l2-tabs');
        window.__gate = P9R6C.createP9RuntimeGate({ config: window.__config(), channel: window.__channel });
        window.__operation = id => ({
          operationId: id,
          operationType: 'family.read',
          ruleVersion: 1,
          subject: { accountId: ACCOUNT, sessionId: SESSION, familyId: FAMILY },
          content: { method: 'GET', path: '/family/snapshot' }
        });
        window.__context = { token: window.__token(), expectedSubject: { accountId: ACCOUNT, sessionId: SESSION } };
      }, { ACCOUNT, SESSION, FAMILY });
      await first.evaluate(() => window.__gate.authorize(window.__operation('tab-l2-1'), window.__context));
      await first.evaluate(() => window.__channel.postMessage({ type: 'granted', allowed: true }));
      fixture.state.decision = 'withdrawn';
      const refused = await second.evaluate(async () => {
        try {
          await window.__gate.authorize(window.__operation('tab-l2-2'), window.__context);
          return null;
        } catch (error) { return error.state; }
      });
      assert.equal(refused, 'withdrawn');
      const epoch = await second.evaluate(() => window.__gate.epoch);
      await first.evaluate(() => window.__gate.invalidate());
      await second.waitForFunction(previous => window.__gate.epoch > previous, epoch);
      fixture.state.decision = 'granted';
      await second.evaluate(() => window.__gate.authorize(window.__operation('tab-l2-2'), window.__context));
      assert.equal(fixture.state.calls.filter(call => call.path === '/p9/preflight').length, 3);
    });
  });

  await t.test('outbox IndexedDB survive au offline puis ne rejoue qu’une fois après perte de réponse', async () => {
    fixture.state.decision = 'granted';
    fixture.state.calls.length = 0;
    await withContext(async context => {
      const page = await newPage(context);
      await installOutboxHelper(page, fixture.origin);
      await page.evaluate(() => { window.__outbox = window.__createOutbox('offline'); });
      await page.evaluate(() => window.__outbox.complete());
      await context.setOffline(true);
      const offline = await page.evaluate(async () => {
        try { await window.__outbox.sync(); } catch {}
        return await window.__outbox.inspect();
      });
      assert.equal(offline.outbox, 1);
      assert.equal(offline.applyCount, 0);
      await context.setOffline(false);
      await page.evaluate(() => { window.__outbox.setLoseResponse(true); });
      await page.evaluate(async () => {
        try { await window.__outbox.sync(); } catch {}
      });
      const lost = await page.evaluate(() => window.__outbox.inspect());
      assert.equal(lost.outbox, 1);
      assert.equal(lost.history, 1);
      assert.equal(lost.applyCount, 1);
      await page.evaluate(() => { window.__outbox.setLoseResponse(false); });
      await page.evaluate(() => window.__outbox.sync());
      const reconciled = await page.evaluate(() => window.__outbox.inspect());
      assert.equal(reconciled.outbox, 0);
      assert.equal(reconciled.receipts, 1);
      assert.equal(reconciled.history, 1);
      assert.equal(reconciled.applyCount, 1);
      await page.evaluate(() => window.__outbox.close());
    });
  });

  await t.test('entrée legacy sans métadonnées reste dans IndexedDB sans envoi', async () => {
    fixture.state.decision = 'granted';
    await withContext(async context => {
      const page = await newPage(context);
      await installOutboxHelper(page, fixture.origin);
      await page.evaluate(() => { window.__outbox = window.__createOutbox('legacy'); });
      await page.evaluate(() => window.__outbox.complete(false));
      const result = await page.evaluate(async () => {
        let code = null;
        try { await window.__outbox.sync(); } catch (error) { code = error.code; }
        return { code, state: await window.__outbox.inspect() };
      });
      assert.equal(result.code, 'P9_METADATA_REQUIRED');
      assert.equal(result.state.outbox, 1);
      assert.equal(result.state.applyCount, 0);
      assert.equal(result.state.history, 0);
      assert.deepEqual(result.state.metadata, [null]);
      await page.evaluate(() => window.__outbox.close());
    });
  });
});

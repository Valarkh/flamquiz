import assert from "node:assert/strict";
import test from "node:test";
import { createHash, randomUUID } from "node:crypto";
import { parseRuntimeConfig } from "../src/config.js";
import { createFlamQuizRuntime } from "../src/runtime.js";
import { createP9RuntimeGate, P9RuntimeError } from "../src/p9-gate.js";
import { canonicalize, hashCanonical } from "../../prototype-local/m153-quiz-completion/src/canonical.js";

const ACCOUNT = "11111111-1111-4111-8111-111111111111";
const SESSION = "22222222-2222-4222-8222-222222222222";
const DEVICE = "33333333-3333-4333-8333-333333333333";
const FAMILY = "44444444-4444-4444-8444-444444444444";
const PROFILE = "55555555-5555-4555-8555-555555555555";
const OTHER_ACCOUNT = "66666666-6666-4666-8666-666666666666";
const OTHER_SESSION = "77777777-7777-4777-8777-777777777777";
const OTHER_PROFILE = "88888888-8888-4888-8888-888888888888";
const OTHER_DEVICE = "99999999-9999-4999-8999-999999999999";

const nodeHashPort = {
  async sha256(value) {
    return createHash("sha256").update(value, "utf8").digest("hex");
  }
};

function token(accountId = ACCOUNT, sessionId = SESSION) {
  const encode = value => Buffer.from(JSON.stringify(value)).toString("base64url");
  return `${encode({ alg: "none", typ: "JWT" })}.${encode({ sub: accountId, session_id: sessionId })}.synthetic`;
}

function session(overrides = {}) {
  return {
    access_token: token(),
    refresh_token: "synthetic-refresh",
    user: { id: ACCOUNT, is_anonymous: true },
    ...overrides
  };
}

function config(ruleVersions = {}, aiProvider = "unconfigured") {
  return parseRuntimeConfig({
    schemaVersion: 1,
    api: { baseUrl: "https://api.example.test" },
    supabase: { url: "https://project.supabase.co", anonKey: "sb_publishable_test_key-123456789" },
    ai: { provider: aiProvider },
    p9: {
      enabled: true,
      ruleVersions: {
        "auth.user.create.intent": 1,
        "auth.user.create": 1,
        "auth.session.restore": 1,
        "auth.session.refresh": 1,
        "device.enroll": 1,
        "guest.bootstrap": 1,
        "account.adult.provision": 1,
        "account.conversion.start": 1,
        "account.conversion.status": 1,
        "account.conversion.complete": 1,
        "family.create": 1,
        "family.read": 1,
        "profile.create": 1,
        "profile.level.change": 1,
        "profile.read": 1,
        "documents.read": 1,
        "documents.write": 1,
        "quiz.session.resume": 1,
        "quiz.completion.replay": 1,
        "ai.generation.start": 1,
        "ai.generation.read": 1,
        "ai.quota.read": 1,
        ...ruleVersions
      }
    }
  });
}

function memoryStorage() {
  const map = new Map();
  return {
    map,
    getItem(key) { return map.has(key) ? map.get(key) : null; },
    setItem(key, value) { map.set(key, String(value)); },
    removeItem(key) { map.delete(key); }
  };
}

function json(value, status = 200) {
  return new Response(JSON.stringify(value), {
    status,
    headers: { "content-type": "application/json" }
  });
}

function createServer({ state = "granted", mutateDecision = null, onCall = null } = {}) {
  const calls = [];
  async function fetchImpl(url, init = {}) {
    const path = new URL(url).pathname;
    const body = init.body ? JSON.parse(init.body) : null;
    const call = { path, body, headers: new Headers(init.headers), init };
    calls.push(call);
    if (onCall) await onCall(call, calls);
    if (path === "/p9/signup/preflight" || path === "/p9/preflight") {
      const signup = path === "/p9/signup/preflight";
      const operationType = signup ? "auth.user.create.intent" : body.operationType;
      const content = signup ? { event: "signup-intent" } : body.content;
      const operationId = signup ? `${body.operationId}:intent` : body.operationId;
      const ruleVersion = body.ruleVersion;
      const currentState = typeof state === "function" ? await state(call, calls) : state;
      if (currentState instanceof Error) throw currentState;
      const claims = signup ? {} : JSON.parse(Buffer.from(call.headers.get("authorization")?.split(".")[1] || "", "base64url").toString("utf8"));
      const subject = signup ? { preIdentityIntentId: body.operationId } : {
        accountId: claims.sub,
        sessionId: claims.session_id,
        ...(call.headers.get("x-device-id") ? { deviceId: call.headers.get("x-device-id") } : {}),
        familyId: FAMILY,
        ...(body.profileId ? { profileId: body.profileId } : {})
      };
      const decision = {
        authority: "server",
        operationId,
        operationType,
        subject,
        ruleId: `p9-${operationType}`,
        ruleVersion,
        requiredRuleVersion: currentState === "stale" ? ruleVersion + 1 : null,
        contentHash: createHash("sha256").update(canonicalize(content), "utf8").digest("hex"),
        state: currentState,
        allowed: currentState === "granted" || currentState === "not_required",
        reasonCode: `SYNTHETIC_${currentState}`
      };
      if (mutateDecision) mutateDecision(decision, call);
      return json({ ok: true, decision });
    }
    if (path === "/auth/v1/token") {
      const refreshed = session({ access_token: token(ACCOUNT, OTHER_SESSION), refresh_token: "synthetic-refresh-2" });
      return json(refreshed);
    }
    if (path === "/family/snapshot") return json({ ok: true, snapshot: { revision: 0 } });
    if (path === "/devices/enroll") return json({ ok: true, deviceId: DEVICE }, 201);
    if (path === "/sessions/logout" || path === "/sessions/revoke-all") return json({ ok: true, revoked: true });
    return json({ ok: true });
  }
  return { fetchImpl, calls };
}

function createRuntimeHarness({ server, initialSession = session(), deviceId = DEVICE, storage = memoryStorage(), aiProvider = "unconfigured" } = {}) {
  let currentSession = initialSession;
  let device = deviceId;
  let authOptions;
  const authCalls = [];
  const client = { auth: {
    async getSession() { return { data: { session: currentSession }, error: null }; },
    async signInAnonymously(input) {
      authCalls.push({ type: "anonymous", input });
      currentSession = session();
      return { data: { session: currentSession, user: currentSession.user }, error: null };
    },
    async signUp(input) {
      authCalls.push({ type: "signup", input });
      return { data: { session: null, user: null }, error: null };
    },
    async signInWithPassword() { return { data: { session: currentSession }, error: null }; },
    async refreshSession() {
      authCalls.push({ type: "refresh" });
      currentSession = session({ access_token: token(ACCOUNT, OTHER_SESSION) });
      return { data: { session: currentSession }, error: null };
    },
    async setSession(input) {
      currentSession = session({ access_token: input.access_token, refresh_token: input.refresh_token });
      return { data: { session: currentSession }, error: null };
    },
    async signOut() {
      authCalls.push({ type: "signOut" });
      currentSession = null;
      return { data: {}, error: null };
    },
    onAuthStateChange() { return { data: { subscription: { unsubscribe() {} } } }; }
  } };
  const runtime = createFlamQuizRuntime({
    config: config({}, aiProvider),
    createSupabaseClient: (_url, _key, options) => { authOptions = options; return client; },
    deviceStorage: {
      async get() { return device; },
      async set(value) { device = value; }
    },
    fetchImpl: server.fetchImpl,
    p9Options: { storage, hashPort: nodeHashPort }
  });
  return {
    runtime,
    authCalls,
    authOptions,
    storage,
    get device() { return device; },
    set device(value) { device = value; },
    get session() { return currentSession; },
    set session(value) { currentSession = value; }
  };
}

test("P9-R6-C L1 configuration is explicit, versioned and contains no enabling default", () => {
  const base = {
    schemaVersion: 1,
    api: { baseUrl: "https://api.example.test" },
    supabase: { url: "https://project.supabase.co", anonKey: "sb_publishable_test_key-123456789" },
    ai: { provider: "unconfigured" }
  };
  assert.equal(parseRuntimeConfig(base).p9, undefined);
  assert.throws(() => parseRuntimeConfig({ ...base, p9: { enabled: true, ruleVersions: { "family.read": 0 } } }), /rule version/);
  assert.throws(() => parseRuntimeConfig({ ...base, p9: { enabled: false, ruleVersions: {} } }), /enabled/);
  const parsed = config();
  assert.equal(Object.isFrozen(parsed.p9), true);
  assert.equal(Object.isFrozen(parsed.p9.ruleVersions), true);
});

test("P9-R6-C L1 not_configured restores no session and causes no Auth, device or family mutation", async () => {
  const server = createServer({ state: "not_configured" });
  const harness = createRuntimeHarness({ server, deviceId: null });
  await assert.rejects(harness.runtime.getFamilySnapshot(), error => error.code === "P9_NOT_CONFIGURED");
  assert.deepEqual(server.calls.map(call => call.path), ["/p9/preflight"]);
  assert.equal(harness.authCalls.length, 0);
  assert.equal(harness.device, null);
  assert.equal(harness.authOptions.auth.autoRefreshToken, false);
  assert.equal(harness.authOptions.auth.persistSession, true);
});

test("P9-R6-C L1 restored session is preflighted before family read and device use", async () => {
  const server = createServer();
  const harness = createRuntimeHarness({ server });
  const result = await harness.runtime.getFamilySnapshot();
  assert.equal(result.snapshot.revision, 0);
  const paths = server.calls.map(call => call.path);
  assert.equal(paths[0], "/p9/preflight");
  assert.equal(paths.at(-1), "/family/snapshot");
  assert.equal(paths.includes("/devices/enroll"), false);
  const familyPreflight = server.calls.find(call => call.path === "/p9/preflight" && call.body.operationType === "family.read");
  assert.equal(familyPreflight.body.content.path, "/family/snapshot");
  const actual = server.calls.at(-1);
  assert.equal(actual.headers.get("x-p9-operation-type"), "family.read");
  assert.match(actual.headers.get("x-p9-content-hash"), /^[a-f0-9]{64}$/);
});

test("P9-R6-C L1 refresh is manual, preflighted and followed by restoration of the new session", async () => {
  const server = createServer();
  const harness = createRuntimeHarness({ server });
  const refreshed = await harness.runtime.auth.refreshSession();
  assert.equal(refreshed.session.user.id, ACCOUNT);
  assert.equal(harness.session.access_token, refreshed.session.access_token);
  assert.equal(harness.authCalls.some(call => call.type === "anonymous"), false);
  assert.equal(server.calls.filter(call => call.path === "/auth/v1/token").length, 1);
  const types = server.calls.filter(call => call.path === "/p9/preflight").map(call => call.body.operationType);
  assert.deepEqual(types, ["auth.session.refresh", "auth.session.restore"]);
  assert.equal(harness.authOptions.auth.autoRefreshToken, false);
});

test("P9-R6-C L1 refused or uncertain refresh never falls back to anonymous signup", async () => {
  for (const state of ["denied", "unknown"]) {
    const server = createServer({ state });
    const harness = createRuntimeHarness({ server });
    await assert.rejects(harness.runtime.auth.refreshSession(), error => error.state === state);
    assert.deepEqual(harness.authCalls, []);
  }
  const server = createServer({
    state: call => call.body.operationType === "auth.session.restore" ? "unknown" : "granted"
  });
  const harness = createRuntimeHarness({ server });
  await assert.rejects(harness.runtime.auth.refreshSession(), error => error.code === "P9_AUTHORIZATION_UNKNOWN");
  assert.deepEqual(harness.authCalls, []);
  assert.equal(harness.session.access_token, token());
  assert.equal(server.calls.filter(call => call.path === "/auth/v1/token").length, 1);
});

test("P9-R6-C L1 signup preflight refusal creates no Auth identity and success carries only intent metadata", async () => {
  const refusedServer = createServer({ state: "not_configured" });
  const refused = createRuntimeHarness({ server: refusedServer });
  await assert.rejects(refused.runtime.signInAnonymously(), error => error.code === "P9_NOT_CONFIGURED");
  assert.equal(refused.authCalls.length, 0);
  assert.deepEqual(refusedServer.calls.map(call => call.path), ["/p9/signup/preflight"]);

  const server = createServer();
  const harness = createRuntimeHarness({ server });
  await harness.runtime.signInAnonymously();
  assert.equal(harness.authCalls.length, 1);
  const metadata = harness.authCalls[0].input.options.data;
  assert.match(metadata.p9_operation_id, /^[0-9a-f-]{36}$/);
  assert.equal(metadata.p9_rule_version, 1);
  assert.equal(Object.hasOwn(metadata, "allowed"), false);
  assert.equal(Object.hasOwn(metadata, "decision"), false);
  assert.equal(harness.storage.map.size, 0);
});

test("P9-R6-C L1 a retry reuses the same signup intent after an uncertain preflight", async () => {
  let fail = true;
  const server = createServer({
    state: () => {
      if (fail) return new Error("synthetic network loss");
      return "granted";
    }
  });
  const harness = createRuntimeHarness({ server });
  await assert.rejects(harness.runtime.signInAnonymously(), error => error.retryable === true);
  const first = JSON.parse(harness.storage.getItem("flamquiz.p9.signup-intent.v1"));
  fail = false;
  await harness.runtime.signInAnonymously();
  const metadata = harness.authCalls[0].input.options.data;
  assert.equal(metadata.p9_operation_id, first.operationId);
  assert.equal(server.calls.filter(call => call.path === "/p9/signup/preflight").length, 2);
});

test("P9-R6-C L1 forged hash, scope and allowed markers are rejected before the API call", async () => {
  for (const mutation of [
    decision => { decision.contentHash = "0".repeat(64); },
    decision => { decision.subject.accountId = OTHER_ACCOUNT; },
    decision => { decision.allowed = true; decision.state = "denied"; }
  ]) {
    const server = createServer({ mutateDecision: mutation });
    const harness = createRuntimeHarness({ server });
    await assert.rejects(harness.runtime.getFamilySnapshot());
    assert.equal(server.calls.some(call => call.path === "/family/snapshot"), false);
  }
});

test("P9-R6-C L1 simulated tabs never treat BroadcastChannel as authority", async () => {
  const listeners = new Set();
  const channel = {
    addEventListener(type, callback) { if (type === "message") listeners.add(callback); },
    removeEventListener(type, callback) { listeners.delete(callback); },
    postMessage(data) { for (const callback of listeners) callback({ data }); }
  };
  let currentState = "granted";
  const server = createServer({ state: () => currentState });
  const first = createP9RuntimeGate({ config: config(), fetchImpl: server.fetchImpl, channel, hashPort: nodeHashPort });
  const second = createP9RuntimeGate({ config: config(), fetchImpl: server.fetchImpl, channel, hashPort: nodeHashPort });
  const operation = id => ({
    operationId: id,
    operationType: "family.read",
    ruleVersion: 1,
    subject: { accountId: ACCOUNT, sessionId: SESSION, familyId: FAMILY },
    content: { method: "GET", path: "/family/snapshot" }
  });
  const context = { token: token(), expectedSubject: { accountId: ACCOUNT, sessionId: SESSION } };
  await first.authorize(operation("tab-operation-1"), context);
  const before = second.epoch;
  channel.postMessage({ type: "granted", allowed: true, operationId: "tab-operation-2" });
  assert.equal(second.epoch, before);
  currentState = "withdrawn";
  await assert.rejects(second.authorize(operation("tab-operation-2"), context), error => error.state === "withdrawn");
  first.invalidate();
  assert.equal(second.epoch, before + 1);
  currentState = "granted";
  await second.authorize(operation("tab-operation-2"), context);
  assert.equal(server.calls.filter(call => call.path === "/p9/preflight").length, 3);
  first.close();
  second.close();
});

test("P9-R6-C L1 logout and revocation remain available under not_configured", async () => {
  for (const method of ["signOut", "revokeAllDevices"]) {
    const server = createServer({ state: "not_configured" });
    const harness = createRuntimeHarness({ server });
    const result = await harness.runtime[method]();
    if (method === "signOut") assert.equal(result, undefined);
    else assert.equal(result.revoked, true);
    assert.equal(server.calls.some(call => call.path === "/p9/preflight"), false);
    assert.equal(server.calls.at(-1).path, method === "signOut" ? "/sessions/logout" : "/sessions/revoke-all");
    assert.equal(harness.authCalls.at(-1).type, "signOut");
    assert.equal(harness.device, null);
  }
});

async function completionFixture(gate) {
  const business = {
    familyId: FAMILY,
    profileId: PROFILE,
    attemptId: "attempt-p9-1",
    quizId: "quiz-p9-1",
    quizVersion: "version-1",
    answers: [{ questionId: "q1", choiceId: "c1" }]
  };
  const entry = {
    operationId: "operation-p9-1",
    attemptId: business.attemptId,
    business,
    payloadHash: await hashCanonical(nodeHashPort, business),
    operationFingerprint: await hashCanonical(nodeHashPort, { operationId: "operation-p9-1", business }),
    status: "pending",
    sequence: 1
  };
  const metadata = await gate.stampCompletion(entry);
  entry.p9 = metadata;
  const input = {
    operationId: entry.operationId,
    attemptId: entry.attemptId,
    familyId: FAMILY,
    profileId: PROFILE,
    quizId: business.quizId,
    quizVersion: business.quizVersion,
    answers: business.answers,
    baseRevision: 0,
    sessionToken: token()
  };
  return { entry, input, business };
}

function outboxHarness(server, statusReader) {
  const gate = createP9RuntimeGate({
    config: config(),
    fetchImpl: server.fetchImpl,
    deviceStorage: { get: async () => DEVICE },
    storage: memoryStorage(),
    hashPort: nodeHashPort
  });
  const calls = [];
  const runtime = {
    async getSession() { return session(); },
    async getCompletionOperationStatus(profileId, input, options) {
      calls.push({ type: "status", profileId, input, options });
      return statusReader(input, calls);
    }
  };
  gate.attachRuntime(runtime);
  return { gate, calls };
}

test("P9-R6-C L1 legacy outbox without metadata is preserved and never sent", async () => {
  const server = createServer();
  const { gate, calls } = outboxHarness(server, () => ({ status: "not_found" }));
  const { entry, input } = await completionFixture(gate);
  delete entry.p9;
  const before = JSON.stringify(entry);
  let sent = false;
  await assert.rejects(gate.beforeCompletionSend({ input, metadata: entry.p9, entry }, async () => { sent = true; }), error => error.code === "P9_METADATA_REQUIRED");
  assert.equal(sent, false);
  assert.equal(calls.length, 0);
  assert.equal(JSON.stringify(entry), before);
});

test("P9-R6-C L1 outbox reads status then reevaluates before the only send", async () => {
  const order = [];
  const server = createServer({ onCall: call => {
    if (call.path === "/p9/preflight") order.push("preflight");
  } });
  const gate = createP9RuntimeGate({
    config: config(), fetchImpl: server.fetchImpl,
    deviceStorage: { get: async () => DEVICE }, storage: memoryStorage(), hashPort: nodeHashPort
  });
  gate.attachRuntime({
    getSession: async () => session(),
    getCompletionOperationStatus: async () => { order.push("status"); return { status: "not_found" }; }
  });
  const { entry, input } = await completionFixture(gate);
  const result = await gate.beforeCompletionSend({ input, metadata: entry.p9, entry }, async () => {
    order.push("send");
    return { ok: true, receipt: {}, snapshot: {} };
  });
  assert.equal(result.ok, true);
  assert.deepEqual(order, ["preflight", "status", "preflight", "send"]);
});

test("P9-R6-C L1 completed status applies the durable receipt without a second POST", async () => {
  const server = createServer();
  const { gate, calls } = outboxHarness(server, input => ({
    status: "completed",
    receipt: {
      operationId: input.operationId,
      attemptId: input.attemptId,
      familyId: FAMILY,
      profileId: PROFILE,
      payloadHash: input.expectedPayloadHash,
      operationFingerprint: input.expectedOperationFingerprint
    },
    snapshot: { revision: 1 }
  }));
  const { entry, input } = await completionFixture(gate);
  let sent = false;
  const result = await gate.beforeCompletionSend({ input, metadata: entry.p9, entry }, async () => { sent = true; });
  assert.equal(sent, false);
  assert.equal(result.duplicate, true);
  assert.equal(result.receipt.operationId, input.operationId);
  assert.equal(calls.length, 1);
  assert.equal(server.calls.filter(call => call.path === "/p9/preflight").length, 2);
});

test("P9-R6-C L1 uncertain status and stale reevaluation preserve the outbox without send", async () => {
  for (const scenario of ["network", "stale"]) {
    let preflights = 0;
    const server = createServer({
      state: () => {
        preflights += 1;
        return scenario === "stale" && preflights === 2 ? "stale" : "granted";
      }
    });
    const { gate } = outboxHarness(server, () => {
      if (scenario === "network") throw new Error("synthetic status loss");
      return { status: "not_found" };
    });
    const { entry, input } = await completionFixture(gate);
    const before = JSON.stringify(entry);
    let sent = false;
    await assert.rejects(gate.beforeCompletionSend({ input, metadata: entry.p9, entry }, async () => { sent = true; }), error => {
      return scenario === "network" ? error.code === "P9_RECONCILING" : error.code === "P9_RULE_VERSION_CHANGED";
    });
    assert.equal(sent, false);
    assert.equal(JSON.stringify(entry), before);
  }
});

test("P9-R6-C L1 receipt scope or fingerprint mismatch remains reconciling", async () => {
  const server = createServer();
  const { gate } = outboxHarness(server, input => ({
    status: "completed",
    receipt: {
      operationId: input.operationId,
      attemptId: input.attemptId,
      familyId: FAMILY,
      profileId: PROFILE,
      payloadHash: "0".repeat(64),
      operationFingerprint: input.expectedOperationFingerprint
    },
    snapshot: { revision: 1 }
  }));
  const { entry, input } = await completionFixture(gate);
  let sent = false;
  await assert.rejects(gate.beforeCompletionSend({ input, metadata: entry.p9, entry }, async () => { sent = true; }), error => error.code === "P9_RECONCILING");
  assert.equal(sent, false);
});

test("P9-R6-D-A L1 conversion and family operations use dedicated server content and scopes", async () => {
  const server = createServer();
  const harness = createRuntimeHarness({ server });
  const intentId = "88888888-8888-4888-8888-888888888888";
  await harness.runtime.provisionAdult();
  await harness.runtime.createFamily("Famille");
  await harness.runtime.createProfile("Enfant", 0);
  await harness.runtime.setProfileLevel(PROFILE, "Seconde", 0);
  await harness.runtime.startGuestConversion("Parent@Example.TEST", intentId);
  await harness.runtime.getConversionStatus(intentId);
  harness.session = session({ access_token: token(ACCOUNT, OTHER_SESSION) });
  await harness.runtime.completeRegistration(intentId);
  const preflights = server.calls.filter(call => call.path === "/p9/preflight");
  const byType = type => preflights.find(call => call.body.operationType === type);
  assert.deepEqual(byType("account.adult.provision").body.content, {});
  assert.deepEqual(byType("family.create").body.content, { name: "Famille" });
  assert.deepEqual(byType("profile.create").body.content, { displayName: "Enfant", level: "6e", baseRevision: 0 });
  assert.deepEqual(byType("profile.level.change").body.content, { profileId: PROFILE, level: "Seconde", baseRevision: 0 });
  assert.deepEqual(byType("account.conversion.start").body.content, {
    intentId,
    email: "parent@example.test",
    resend: false
  });
  assert.deepEqual(byType("account.conversion.status").body.content, { intentId });
  const complete = byType("account.conversion.complete");
  assert.deepEqual(complete.body.content, { intentId, deviceId: DEVICE });
  assert.equal(complete.headers.has("x-device-id"), false);
  const actualComplete = server.calls.find(call => call.path === "/account/complete-registration");
  assert.equal(actualComplete.headers.get("x-device-id"), DEVICE);
  assert.equal(actualComplete.headers.get("x-p9-operation-type"), "account.conversion.complete");
});

test("P9-R6-D-B L1 AI descriptors hash image bytes and isolate replay scopes", async () => {
  const server = createServer();
  const harness = createRuntimeHarness({ server, aiProvider: "server" });
  const bytes = Buffer.from([0xff, 0xd8, 0xff, 0xd9]);
  const input = {
    profileId: PROFILE,
    prompt: "Une leçon de fractions",
    images: [`data:image/jpeg;base64,${bytes.toString("base64")}`],
    level: "6e",
    chapterId: "fractions",
    generationId: "gen-p9-l1"
  };
  await harness.runtime.generateQuiz(input);
  await harness.runtime.generateQuiz(input);
  await harness.runtime.getAiGeneration(PROFILE, input.generationId);
  await harness.runtime.getAiQuota(PROFILE);
  await harness.runtime.generateQuiz({ ...input, profileId: OTHER_PROFILE });
  harness.device = OTHER_DEVICE;
  await harness.runtime.generateQuiz(input);
  const preflights = server.calls.filter(call => call.path === "/p9/preflight");
  const starts = preflights.filter(call => call.body.operationType === "ai.generation.start");
  assert.equal(starts.length, 4);
  assert.deepEqual(starts[0].body.content, {
    generationId: input.generationId,
    prompt: input.prompt,
    images: [{
      mediaType: "image/jpeg",
      bytes: bytes.length,
      sha256: createHash("sha256").update(bytes).digest("hex")
    }],
    level: "6e",
    chapterId: "fractions"
  });
  assert.equal(starts[0].body.operationId, starts[1].body.operationId);
  assert.notEqual(starts[0].body.operationId, starts[2].body.operationId);
  assert.notEqual(starts[0].body.operationId, starts[3].body.operationId);
  assert.equal(starts[0].body.profileId, PROFILE);
  assert.equal(starts[2].body.profileId, OTHER_PROFILE);
  assert.equal(starts[0].headers.get("x-device-id"), DEVICE);
  assert.equal(starts[3].headers.get("x-device-id"), OTHER_DEVICE);
  const read = preflights.find(call => call.body.operationType === "ai.generation.read");
  assert.deepEqual(read.body.content, { method: "GET", generationId: input.generationId });
  assert.equal(read.body.profileId, PROFILE);
  assert.ok(preflights.some(call => call.body.operationType === "ai.quota.read"));
  const actual = server.calls.find(call => call.path === `/profiles/${PROFILE}/ai/quiz`);
  assert.equal(actual.headers.get("x-p9-operation-type"), "ai.generation.start");
  assert.equal(actual.headers.get("x-p9-operation-id"), starts[0].body.operationId);
  assert.match(actual.headers.get("x-p9-content-hash"), /^[a-f0-9]{64}$/);
});

test("P9-R6-D-B L1 refused or malformed AI decisions never reach generation routes", async () => {
  const input = {
    profileId: PROFILE,
    prompt: "Leçon",
    images: [`data:image/jpeg;base64,${Buffer.from([0xff, 0xd8, 0xff, 0xd9]).toString("base64")}`],
    generationId: "gen-p9-refused"
  };
  for (const scenario of [
    { state: "not_configured", code: "P9_NOT_CONFIGURED" },
    { state: "denied", code: "P9_AUTHORIZATION_DENIED" },
    { state: "granted", code: "P9_OPERATION_CONFLICT", mutate: decision => { decision.contentHash = "0".repeat(64); } },
    { state: "granted", code: "P9_OPERATION_CONFLICT_SCOPE", mutate: decision => { decision.subject.profileId = OTHER_PROFILE; } }
  ]) {
    const server = createServer({ state: scenario.state, mutateDecision: scenario.mutate });
    const harness = createRuntimeHarness({ server, aiProvider: "server" });
    await assert.rejects(harness.runtime.generateQuiz(input), error => error.code === scenario.code);
    assert.equal(server.calls.some(call => call.path === `/profiles/${PROFILE}/ai/quiz`), false);
  }
});

import test from "node:test";
import assert from "node:assert/strict";
import { parseRuntimeConfig } from "../src/config.js";
import { createApiClient, RuntimeApiError } from "../src/api-client.js";
import { createSupabaseAuth } from "../src/supabase-auth.js";
import { createFlamQuizRuntime } from "../src/runtime.js";
import { createClaudeCompatibility } from "../src/claude-compat.js";
import { QuizCompletionServer } from "../../prototype-local/m153-quiz-completion/src/server-service.js";
import {
  createAuthorizationPort, createClock, createHashPort, createIdPort,
  createLocalStore, createQuizCatalog, createServerStore
} from "../../prototype-local/m153-quiz-completion/src/simulated-adapters.js";
const testLocalStorage = new Map();
Object.defineProperty(globalThis, "localStorage", {
  configurable: true,
  value: {
    getItem: key => testLocalStorage.get(key) ?? null,
    setItem: (key, value) => testLocalStorage.set(key, String(value)),
    removeItem: key => testLocalStorage.delete(key)
  }
});
test.beforeEach(() => testLocalStorage.clear());

function makeValidGeneratedQuiz(count = 8) {
  return {
    id: "quiz-1", quizId: "quiz-1", quizVersion: "v1", title: "Quiz",
    questions: Array.from({ length: count }, (_value, index) => ({
      q: "Question " + (index + 1) + " ?", choices: ["Réponse A", "Réponse B", "Réponse C"],
      answer: 1, why: "Explication.", tip: "Indice."
    }))
  };
}

const configInput = {
  schemaVersion: 1,
  api: { baseUrl: "https://api.example.test" },
  supabase: { url: "https://project.supabase.co", anonKey: "sb_publishable_test_key-123456789" },
  ai: { provider: "unconfigured" }
};

test("runtime config accepts public Supabase configuration and freezes it", () => {
  const config = parseRuntimeConfig(configInput);
  assert.equal(config.api.baseUrl, "https://api.example.test");
  assert.equal(config.ai.provider, "unconfigured");
  assert.equal(Object.isFrozen(config), true);
  assert.equal(Object.isFrozen(config.supabase), true);
});

test("runtime config rejects service-role secrets recursively", () => {
  assert.throws(() => parseRuntimeConfig({ ...configInput, backend: { service_role: "secret" } }), /forbidden/);
  assert.throws(() => parseRuntimeConfig({ ...configInput, supabase: { ...configInput.supabase, serviceRoleKey: "secret" } }), /forbidden/);
});

test("runtime config rejects service-role JWTs even when the role is base64 encoded", () => {
  const payload = Buffer.from(JSON.stringify({ role: "service_role" })).toString("base64url");
  const token = "eyJhbGciOiJIUzI1NiJ9." + payload + ".signature";
  assert.throws(() => parseRuntimeConfig({ ...configInput, supabase: { ...configInput.supabase, anonKey: token } }), /anon role/);
});

test("runtime config rejects non-HTTPS remote endpoints and embedded credentials", () => {
  assert.throws(() => parseRuntimeConfig({ ...configInput, api: { baseUrl: "http://api.example.test" } }), /HTTPS/);
  assert.throws(() => parseRuntimeConfig({ ...configInput, supabase: { ...configInput.supabase, url: "https://user:pass@project.supabase.co" } }), /credentials/);
});

test("runtime config allows local HTTP endpoints only for local development", () => {
  const config = parseRuntimeConfig({
    ...configInput, api: { baseUrl: "http://127.0.0.1:54321" },
    supabase: { ...configInput.supabase, url: "http://localhost:54321" }
  });
  assert.equal(config.api.baseUrl, "http://127.0.0.1:54321");
});

test("runtime config rejects unsupported AI providers rather than silently selecting one", () => {
  assert.throws(() => parseRuntimeConfig({ ...configInput, ai: { provider: "openai" } }), /server-side/);
});

test("API client sends bearer and enrolled device headers for protected requests", async () => {
  let captured;
  const api = createApiClient({
    baseUrl: "https://api.example.test",
    getAccessToken: async () => "jwt.test.token",
    getDeviceId: async () => "device-uuid",
    fetchImpl: async (url, init) => {
      captured = { url: String(url), init };
      return new Response(JSON.stringify({ ok: true, snapshot: { revision: 3 } }), { status: 200 });
    }
  });
  const result = await api.request("/family/snapshot");
  assert.equal(result.snapshot.revision, 3);
  assert.equal(captured.init.headers.get("authorization"), "Bearer jwt.test.token");
  assert.equal(captured.init.headers.get("x-device-id"), "device-uuid");
  assert.equal(captured.init.credentials, "omit");
  assert.equal(captured.init.cache, "no-store");
});

test("API client omits device header only for the enrollment endpoint", async () => {
  let headers;
  const api = createApiClient({
    baseUrl: "https://api.example.test",
    getAccessToken: async () => "jwt",
    getDeviceId: async () => null,
    fetchImpl: async (_url, init) => { headers = init.headers; return new Response('{"ok":true,"deviceId":"d"}'); }
  });
  const result = await api.request("/devices/enroll", { method: "POST", body: { name: "Phone" }, requireDevice: false });
  assert.equal(result.deviceId, "d");
  assert.equal(headers.has("x-device-id"), false);
});

test("API client refuses protected requests before parent sign-in", async () => {
  const api = createApiClient({
    baseUrl: "https://api.example.test", getAccessToken: async () => null,
    getDeviceId: async () => "d", fetchImpl: async () => { throw new Error("must not fetch"); }
  });
  await assert.rejects(api.request("/family/snapshot"), error => error.code === "SESSION_REQUIRED");
});

test("API errors are typed and never include bearer credentials", async () => {
  const api = createApiClient({
    baseUrl: "https://api.example.test", getAccessToken: async () => "secret-token",
    getDeviceId: async () => "d",
    fetchImpl: async () => new Response(JSON.stringify({ ok: false, code: "FAMILY_NOT_FOUND", message: "family not found", retryable: false }), { status: 403 })
  });
  await assert.rejects(api.request("/family/snapshot"), error => {
    assert.ok(error instanceof RuntimeApiError);
    assert.equal(error.code, "FAMILY_NOT_FOUND");
    assert.equal(error.message.includes("secret-token"), false);
    return true;
  });
});

test("API client converts network failures into retryable typed errors", async () => {
  const api = createApiClient({
    baseUrl: "https://api.example.test", getAccessToken: async () => "jwt",
    getDeviceId: async () => "d", fetchImpl: async () => { throw new Error("socket reset"); }
  });
  await assert.rejects(api.request("/family/snapshot"), error => error.code === "NETWORK_UNAVAILABLE" && error.retryable);
});

test("API client validates relative API paths", async () => {
  const api = createApiClient({
    baseUrl: "https://api.example.test", getAccessToken: async () => "jwt",
    getDeviceId: async () => "d", fetchImpl: async () => new Response('{"ok":true}')
  });
  await assert.rejects(api.request("//evil.example/path"), /absolute-path relative/);
});

test("Supabase auth wrapper persists sessions and delegates password auth", async () => {
  const calls = [];
  const client = { auth: {
    signUp: async input => { calls.push(["signUp", input]); return { data: { user: { id: "u" }, session: null }, error: null }; },
    signInWithPassword: async input => { calls.push(["signIn", input]); return { data: { user: { id: "u" }, session: { access_token: "jwt" } }, error: null }; },
    signOut: async () => ({ data: {}, error: null }),
    getSession: async () => ({ data: { session: { access_token: "jwt", user: { id: "u" } } }, error: null }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } })
  }};
  let options;
  const auth = createSupabaseAuth({
    createClient: (_url, _key, opts) => { options = opts; return client; },
    config: { url: "https://project.supabase.co", anonKey: "sb_publishable_test_key" }
  });
  await auth.signIn(" parent@example.test ", "long-enough-password");
  assert.equal(calls[0][1].email, "parent@example.test");
  assert.equal(options.auth.persistSession, true);
  assert.equal(options.auth.autoRefreshToken, true);
  assert.equal((await auth.getSession()).access_token, "jwt");
});

test("Supabase auth wrapper refuses weak passwords before provider calls", async () => {
  let called = false;
  const auth = createSupabaseAuth({
    createClient: () => ({ auth: { signUp: async () => { called = true; return { data: {}, error: null }; } } }),
    config: { url: "https://project.supabase.co", anonKey: "sb_publishable_test_key" }
  });
  await assert.rejects(auth.signUp("parent@example.test", ""), /password is required/);
  assert.equal(called, false);
});

test("runtime enrolls device without device header and then requires it for family creation", async () => {
  let session = { access_token: "jwt", user: { id: "parent-id" } };
  const requests = [];
  const client = { auth: {
    signUp: async () => ({ data: {}, error: null }),
    signInWithPassword: async () => ({ data: {}, error: null }),
    signOut: async () => ({ data: {}, error: null }),
    getSession: async () => ({ data: { session }, error: null }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } })
  }};
  let device = null;
  const runtime = createFlamQuizRuntime({
    config: parseRuntimeConfig(configInput),
    createSupabaseClient: () => client,
    deviceStorage: { get: async () => device, set: async value => { device = value; } },
    fetchImpl: async (url, init) => {
      requests.push({ path: new URL(url).pathname, headers: init.headers });
      if (new URL(url).pathname === "/devices/enroll") return new Response('{"ok":true,"deviceId":"device-1"}', { status: 201 });
      return new Response('{"ok":true,"family":{"family_id":"f-1"}}', { status: 201 });
    }
  });
  await runtime.enrollDevice("Android");
  await runtime.createFamily("Famille");
  assert.equal(device, "device-1");
  assert.equal(requests[0].headers.has("x-device-id"), false);
  assert.equal(requests[1].headers.get("x-device-id"), "device-1");
});

test("runtime reads the catalogue through the enrolled profile route", async () => {
  const session = { access_token: "jwt", user: { id: "parent-id" } };
  const client = { auth: {
    getSession: async () => ({ data: { session }, error: null }),
    signOut: async () => ({ data: {}, error: null }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } })
  }};
  const requests = [];
  const runtime = createFlamQuizRuntime({
    config: parseRuntimeConfig(configInput),
    createSupabaseClient: () => client,
    deviceStorage: { get: async () => "device-1", set: async () => {} },
    fetchImpl: async (url, init) => {
      requests.push({ url: String(url), method: init.method || "GET", headers: init.headers });
      return new Response(JSON.stringify({ ok: true, catalogue: { profileId: "profile-1", level: "6e", contentAvailability: "referenced", lessons: [] } }), { status: 200 });
    }
  });
  const result = await runtime.getProfileCatalogue("profile-1");
  assert.equal(result.catalogue.profileId, "profile-1");
  assert.equal(requests.length, 1);
  assert.equal(new URL(requests[0].url).pathname, "/profiles/profile-1/catalogue");
  assert.equal(requests[0].method, "GET");
  assert.equal(requests[0].headers.get("authorization"), "Bearer jwt");
  assert.equal(requests[0].headers.get("x-device-id"), "device-1");
});


test("runtime generation preserves duplicate revisions, supports short quizzes and refuses the legacy field", async () => {
  const session = { access_token: "jwt", user: { id: "parent-id" } };
  const client = { auth: {
    getSession: async () => ({ data: { session }, error: null }),
    signOut: async () => ({ data: {}, error: null }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } })
  }};
  const bodies = [];
  const runtime = createFlamQuizRuntime({
    config: parseRuntimeConfig({ ...configInput, ai: { provider: "server" } }),
    createSupabaseClient: () => client,
    deviceStorage: { get: async () => "device-1", set: async () => {} },
    fetchImpl: async (_url, init) => {
      bodies.push(JSON.parse(init.body));
      return new Response(JSON.stringify({
        ok: true, quiz: makeValidGeneratedQuiz(2),
        generation: {
          generationId: "gen-1", status: "completed", quizId: "quiz-1",
          quizVersion: "v1", documentRevision: 3
        },
        duplicate: true
      }), { status: 200 });
    }
  });
  const result = await runtime.generateQuiz({
    profileId: "profile-1", prompt: "Leçon", images: [], generationId: "gen-1"
  });
  assert.equal(result.documentRevision, 3);
  assert.equal(result.generation.documentRevision, 3);
  assert.equal(result.quiz.questions.length, 2);
  assert.equal(result.duplicate, true);
  assert.equal(Object.hasOwn(bodies[0], "expectedQuestionCount"), false);
  await runtime.generateQuiz({ profileId: "profile-1", prompt: "Leçon", images: [], generationId: "gen-1" });
  assert.equal(Object.hasOwn(bodies[1], "expectedQuestionCount"), false);
  await assert.rejects(
    runtime.generateQuiz({ profileId: "profile-1", prompt: "Leçon", images: [], generationId: "gen-legacy", expectedQuestionCount: 8 }),
    error => error.code === "AI_QUESTION_COUNT_INVALID" && error.status === 400
  );
  assert.equal(bodies.length, 2);
});

test("M179 runtime revision refuse les images et omet le champ images vide dans la requête", async () => {
  const session = { access_token: "jwt", user: { id: "parent-id" } };
  const client = { auth: {
    getSession: async () => ({ data: { session }, error: null }),
    signOut: async () => ({ data: {}, error: null }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } })
  }};
  const bodies = [];
  const runtime = createFlamQuizRuntime({
    config: parseRuntimeConfig({ ...configInput, ai: { provider: "server" } }),
    createSupabaseClient: () => client,
    deviceStorage: { get: async () => "device-1", set: async () => {} },
    fetchImpl: async (_url, init) => {
      bodies.push(JSON.parse(init.body));
      return new Response(JSON.stringify({
        ok: true, quiz: makeValidGeneratedQuiz(),
        generation: { generationId: "gen-revision", status: "completed", quizId: "quiz-1", quizVersion: "v1", documentRevision: 1 },
        documentRevision: 1
      }), { status: 200 });
    }
  });
  const revisionOf = { quizId: "catalogue-m179", quizVersion: "v1" };
  await assert.rejects(() => runtime.generateQuiz({
    profileId: "profile-1", prompt: "Révision", images: ["data:image/png;base64,AA=="], revisionOf
  }), error => error.code === "AI_REVISION_SOURCE_INVALID");
  assert.equal(bodies.length, 0);
  await runtime.generateQuiz({ profileId: "profile-1", prompt: "Révision", images: [], revisionOf });
  assert.equal(bodies.length, 1);
  assert.equal(Object.hasOwn(bodies[0], "images"), false);
  assert.deepEqual(bodies[0].revisionOf, revisionOf);
});

test("runtime does not call protected API without an authenticated session", async () => {
  const client = { auth: {
    signUp: async () => ({ data: {}, error: null }),
    signInWithPassword: async () => ({ data: {}, error: null }),
    signOut: async () => ({ data: {}, error: null }),
    getSession: async () => ({ data: { session: null }, error: null }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } })
  }};
  let fetched = false;
  const runtime = createFlamQuizRuntime({
    config: parseRuntimeConfig(configInput), createSupabaseClient: () => client,
    deviceStorage: { get: async () => null, set: async () => {} },
    fetchImpl: async () => { fetched = true; return new Response("{}"); }
  });
  await assert.rejects(runtime.createFamily("Family"), error => error.code === "SESSION_REQUIRED");
  assert.equal(fetched, false);
});


test("Supabase auth wrapper delegates password recovery and password reset", async () => {
  const calls = [];
  const client = { auth: {
    resetPasswordForEmail: async (...args) => { calls.push(["recovery", ...args]); return { data: {}, error: null }; },
    updateUser: async (...args) => { calls.push(["update", ...args]); return { data: { user: { id: "u" } }, error: null }; }
  }};
  const auth = createSupabaseAuth({
    createClient: () => client,
    config: { url: "https://project.supabase.co", anonKey: "sb_publishable_test_key" }
  });
  await auth.resetPassword(" parent@example.test ", "https://app.example.test/reset");
  await auth.updatePassword("a-new-password");
  assert.deepEqual(calls, [
    ["recovery", "parent@example.test", { redirectTo: "https://app.example.test/reset" }],
    ["update", { password: "a-new-password" }]
  ]);
});


test("legacy compatibility adapter scopes documents to one family and profile", async () => {
  const calls = [];
  let remote = [{ id: "quiz-1", revision: 4, payload: { id: "quiz-1", title: "Initial" } }];
  const runtime = {
    generateQuiz: async input => { calls.push(["generate", input]); return makeValidGeneratedQuiz(); },
    getProfileDocuments: async profileId => {
      calls.push(["list", profileId]);
      return { documents: remote };
    },
    putProfileDocument: async (profileId, id, data, baseRevision) => {
      calls.push(["put", profileId, id, data, baseRevision]);
      return { document: { id, revision: baseRevision + 1 } };
    }
  };
  const compat = createClaudeCompatibility({ runtime, familyId: "family-1", profileId: "profile-1" });
  assert.equal(await (await compat.use("user")).id(), "family-1");
  const db = compat.use("db");
  const collection = db.collection("data/users/family-1");
  await collection.doc("quiz-1").set({ id: "quiz-1", title: "Updated" });
  assert.deepEqual(calls.at(-1), ["put", "profile-1", "quiz-1", { id: "quiz-1", title: "Updated" }, 4]);
  const quiz = await (await compat.use("sample")).json("make 8 questions", { images: [] });
  assert.equal(quiz.title, "Quiz");
  assert.throws(() => db.collection("data/users/family-2"), /FAMILY_SCOPE_MISMATCH/);
});

test("legacy compatibility adapter emits snapshots and surfaces remote document conflicts", async () => {
  let remote = [{ id: "quiz-2", revision: 7, payload: { id: "quiz-2", title: "Remote" } }];
  const runtime = {
    generateQuiz: async () => makeValidGeneratedQuiz(),
    getProfileDocuments: async () => ({ documents: remote }),
    putProfileDocument: async () => {
      const error = new Error("conflict");
      error.code = "DOCUMENT_REVISION_CONFLICT";
      throw error;
    }
  };
  const compat = createClaudeCompatibility({ runtime, familyId: "family-1", profileId: "profile-1", pollIntervalMs: 100000 });
  const collection = (await compat.use("db")).collection("data/users/family-1");
  const snapshot = await new Promise((resolve, reject) => {
    const stop = collection.onSnapshot(value => { stop(); resolve(value); }, reject);
  });
  assert.equal(snapshot.docs[0].id, "quiz-2");
  await assert.rejects(collection.doc("quiz-2").set({ id: "quiz-2", title: "Local" }), error => {
    assert.equal(error.code, "DOCUMENT_REVISION_CONFLICT");
    assert.deepEqual(error.remoteDocument, { id: "quiz-2", title: "Remote" });
    return true;
  });
});


test("legacy compatibility adapter converts browser image blobs and sends active profile scope", async () => {
  let input;
  const runtime = {
    generateQuiz: async value => { input = value; return makeValidGeneratedQuiz(); },
    getProfileDocuments: async () => ({ documents: [] }),
    putProfileDocument: async () => ({ document: { revision: 1 } })
  };
  const compat = createClaudeCompatibility({ runtime, familyId: "family-1", profileId: "profile-9" });
  const image = new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])], { type: "image/jpeg" });
  await compat.use("sample").json("Créer un quiz", { images: [image] });
  assert.equal(input.profileId, "profile-9");
  assert.match(input.images[0], /^data:image\/jpeg;base64,/);
});


test("compatibility completion is durable locally before sync and replays after connectivity returns", async () => {
  const familyId = "family-1";
  const profileId = "profile-1";
  const deviceId = "device-1";
  const sessionToken = "session-token";
  const hash = createHashPort();
  const scope = { familyId, profileId };
  const server = new QuizCompletionServer({
    authorization: createAuthorizationPort([{
      sessionToken, status: "active", accountId: "account-1", familyId,
      profileIds: [profileId], sessionId: "session-1", deviceId
    }]),
    catalog: createQuizCatalog([{
      id: "quiz-1", version: "v1", familyId, profileId, chapterId: "fractions",
      questions: [{
        id: "q1", points: 1,
        choices: [{ id: "q1-c1" }, { id: "q1-c2" }],
        correctChoiceId: "q1-c1"
      }],
      reward: { thresholds: [{ minPercent: 0, stars: 2 }] }
    }]),
    store: createServerStore(),
    hash,
    clock: createClock(),
    ids: createIdPort()
  });
  const localStore = createLocalStore();
  let online = false;
  let publishCalls = 0;
  const runtime = {
    generateQuiz: async () => ({}),
    getDeviceId: async () => deviceId,
    getSession: async () => ({ access_token: sessionToken }),
    publishQuizVersion: async (_profile, body) => {
      publishCalls++;
      return { quiz: { quizId: body.quizId, quizVersion: "v1" } };
    },
    getProfileSnapshot: async () => {
      if (!online) {
        const error = new Error("offline");
        error.code = "NETWORK_UNAVAILABLE";
        error.retryable = true;
        throw error;
      }
      return { snapshot: await server.restore({ sessionToken, profileId }) };
    },
    completeQuiz: async (_profile, input) => await server.apply(input)
  };
  const compat = createClaudeCompatibility({
    runtime, familyId, profileId,
    createLocalStore: () => localStore,
    hashPort: hash
  });
  const quiz = {
    id: "quiz-1", quizId: "quiz-1", quizVersion: "v1", chapitre: "Fractions",
    questions: [{
      choices: ["1", "1/2"], answer: 1,
      choiceIds: ["q1-c2", "q1-c1"]
    }]
  };

  const queued = await compat.completeQuiz(quiz, [1]);
  assert.equal(queued.localDurable, true);
  assert.equal(queued.remoteStatus, "pending");
  assert.equal(queued.outcome, null);
  const pendingState = await localStore.inspect({ installationId: deviceId, familyId, profileId });
  assert.equal(pendingState.outbox.length, 1);
  const operationId = pendingState.outbox[0].operationId;
  const attemptId = pendingState.outbox[0].attemptId;

  online = true;
  const synchronized = await compat.syncPendingCompletions();
  assert.deepEqual(synchronized.acknowledged, [operationId]);
  const finalState = await localStore.inspect({ installationId: deviceId, familyId, profileId });
  assert.equal(finalState.outbox.length, 0);
  assert.ok(finalState.receipts[operationId]);
  assert.equal(finalState.receipts[operationId].attemptId, attemptId);
  assert.equal(finalState.cache.revision, 1);
  assert.equal(finalState.cache.data.history[0].earnedPoints, 1,
    "shuffled display order must still submit the server-owned correct choice id");
  assert.equal(publishCalls, 0, "server-issued quiz versions must not be republished by the client");
  compat.dispose();
});


test("runtime annule une mutation PIN/conversion invalidée avant son envoi réseau", async () => {
  const session = { access_token: "jwt", user: { id: "parent-id" } };
  const client = { auth: {
    getSession: async () => ({ data: { session }, error: null }),
    signOut: async () => ({ data: {}, error: null }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } })
  }};
  let active = true;
  const operations = [
    runtime => runtime.setProfilePin("profile-1", { mode: "child" }, { isCurrent: () => active }),
    runtime => runtime.verifyProfilePin("profile-1", "1234", { isCurrent: () => active }),
    runtime => runtime.removeProfilePin("profile-1", { mode: "parent" }, { isCurrent: () => active }),
    runtime => runtime.startGuestConversion("parent@example.test", "11111111-1111-4111-8111-111111111111", { isCurrent: () => active }),
    runtime => runtime.getConversionStatus("11111111-1111-4111-8111-111111111111", { isCurrent: () => active }),
    runtime => runtime.completeRegistration("11111111-1111-4111-8111-111111111111", { isCurrent: () => active })
  ];
  for (const operation of operations) {
    let releaseDevice;
    let markDeviceRead;
    const deviceGate = new Promise(resolve => { releaseDevice = resolve; });
    const deviceRead = new Promise(resolve => { markDeviceRead = resolve; });
    active = true;
    let fetches = 0;
    const runtime = createFlamQuizRuntime({
      config: parseRuntimeConfig(configInput),
      createSupabaseClient: () => client,
      deviceStorage: { get: async () => { markDeviceRead(); await deviceGate; return "device-1"; }, set: async () => {} },
      fetchImpl: async () => { fetches += 1; return new Response('{"ok":true}', { status: 200 }); }
    });
    const pending = operation(runtime);
    await deviceRead;
    active = false;
    releaseDevice();
    const result = await pending;
    assert.equal(result.cancelled, true);
    assert.equal(fetches, 0, "une opération invalidée avant l'envoi ne doit pas atteindre l'API");
  }
});

test("runtime curateur transmet session, device, filtres et confirmations sur les routes dédiées", async () => {
  const session = { access_token: "jwt", user: { id: "curator-id" } };
  const client = { auth: {
    getSession: async () => ({ data: { session }, error: null }),
    signOut: async () => ({ data: {}, error: null }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } })
  }};
  const requests = [];
  const runtime = createFlamQuizRuntime({
    config: parseRuntimeConfig(configInput),
    createSupabaseClient: () => client,
    deviceStorage: { get: async () => "device-1", set: async () => {} },
    fetchImpl: async (url, init) => {
      requests.push({ url: String(url), method: init.method || "GET", body: init.body, headers: init.headers });
      return new Response(JSON.stringify({ ok: true, contributions: [], events: [], duplicate: true }), { status: 200 });
    }
  });
  await runtime.getCuratorContributions({ status: "pending", lessonId: "", from: null, to: "2026-12-30" });
  await runtime.reviewCuratorQuestion("11111111-1111-4111-8111-111111111111", { sourceQuestionId: "q1", decision: "rejected" });
  await runtime.publishCuratorContribution("11111111-1111-4111-8111-111111111111", "PUBLIER");
  await runtime.getCuratorAudit({ quizId: "catalogue-1", limit: 25 });
  assert.equal(new URL(requests[0].url).pathname, "/curator/contributions");
  assert.equal(new URL(requests[0].url).searchParams.get("status"), "pending");
  assert.equal(new URL(requests[0].url).searchParams.has("lessonId"), false);
  assert.equal(new URL(requests[0].url).searchParams.get("to"), "2026-12-30");
  assert.equal(new URL(requests[1].url).pathname, "/curator/contributions/11111111-1111-4111-8111-111111111111/reviews");
  assert.equal(requests[1].method, "POST");
  assert.deepEqual(JSON.parse(requests[1].body), { sourceQuestionId: "q1", decision: "rejected" });
  assert.deepEqual(JSON.parse(requests[2].body), { confirmation: "PUBLIER" });
  assert.equal(new URL(requests[3].url).searchParams.get("quizId"), "catalogue-1");
  assert.equal(new URL(requests[3].url).searchParams.get("limit"), "25");
  for (const request of requests) {
    assert.equal(request.headers.get("authorization"), "Bearer jwt");
    assert.equal(request.headers.get("x-device-id"), "device-1");
  }
});

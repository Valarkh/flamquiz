import test from "node:test";
import assert from "node:assert/strict";
import { createQuizSessionStore, QUIZ_SESSION_DOCUMENT_ID } from "../src/quiz-session.js";

const PROFILE_A = "22222222-2222-4222-8222-222222222222";
const KEY = `flamquiz.quiz-session.v1.${PROFILE_A}`;

function iso(offsetMs) {
  return new Date(Date.now() + offsetMs).toISOString();
}

function deferred() {
  let resolve;
  const promise = new Promise(resolvePromise => { resolve = resolvePromise; });
  return { promise, resolve };
}

function memoryStorage(initial = null) {
  const map = new Map();
  if (initial) map.set(KEY, JSON.stringify(initial));
  return {
    map,
    async get(key) { return map.has(key) ? map.get(key) : null; },
    async set(key, value) { if (value === null || value === undefined) map.delete(key); else map.set(key, value); }
  };
}

function active(overrides = {}) {
  return {
    id: QUIZ_SESSION_DOCUMENT_ID,
    profileId: PROFILE_A,
    quizId: "quiz-concurrency",
    status: "active",
    questionIndex: 0,
    updatedAt: iso(-5000),
    ...overrides
  };
}

function cleared(overrides = {}) {
  return {
    id: QUIZ_SESSION_DOCUMENT_ID,
    profileId: PROFILE_A,
    status: "cleared",
    clearedAt: iso(-1000),
    updatedAt: iso(-1000),
    ...overrides
  };
}

function makeHarness({ remote = null, local = null, onPut = null } = {}) {
  let revision = remote ? 1 : 0;
  let documents = remote ? [{ id: QUIZ_SESSION_DOCUMENT_ID, revision, payload: structuredClone(remote) }] : [];
  const calls = [];
  const runtime = {
    calls,
    get documents() { return documents; },
    get revision() { return revision; },
    injectRemote(payload) {
      revision += 1;
      documents = [{ id: QUIZ_SESSION_DOCUMENT_ID, revision, payload: structuredClone(payload) }];
      return revision;
    },
    async getProfileDocuments(profileId) {
      calls.push({ method: "get", profileId });
      return { documents: structuredClone(documents) };
    },
    async putProfileDocument(profileId, documentId, payload, baseRevision) {
      const call = { method: "put", profileId, documentId, payload: structuredClone(payload), baseRevision, attempt: calls.filter(candidate => candidate.method === "put").length + 1 };
      calls.push(call);
      if (onPut) await onPut(call, runtime);
      const existing = documents.find(document => document.id === documentId);
      if (existing && existing.revision !== baseRevision) {
        const error = new Error("conflit CAS");
        error.code = "DOCUMENT_REVISION_CONFLICT";
        throw error;
      }
      revision += 1;
      const document = { id: documentId, revision, payload: structuredClone(payload) };
      documents = [...documents.filter(candidate => candidate.id !== documentId), document];
      return { document: structuredClone(document) };
    }
  };
  return { runtime, storage: memoryStorage(local), calls };
}

function remoteDocument(runtime) {
  return runtime.documents.find(document => document.id === QUIZ_SESSION_DOCUMENT_ID);
}

async function runClearResumeInterleaving() {
  const activePutStarted = deferred();
  const clearPutStarted = deferred();
  const allowActivePut = deferred();
  const allowClearPut = deferred();
  let clearAttempts = 0;
  const harness = makeHarness({
    remote: active({ questionIndex: 0, updatedAt: iso(-5000) }),
    local: active({ questionIndex: 1, updatedAt: iso(-1000) }),
    onPut: async call => {
      if (call.payload.status === "active") {
        activePutStarted.resolve();
        await allowActivePut.promise;
      }
      if (call.payload.status === "cleared") {
        clearAttempts += 1;
        if (clearAttempts === 1) {
          clearPutStarted.resolve();
          await allowClearPut.promise;
        }
      }
    }
  });
  const oldStore = createQuizSessionStore({ runtime: harness.runtime, profileId: PROFILE_A, storage: harness.storage });
  const newStore = createQuizSessionStore({ runtime: harness.runtime, profileId: PROFILE_A, storage: harness.storage });
  const resumePromise = newStore.resume();
  await activePutStarted.promise;
  const clearPromise = oldStore.clear();
  await clearPutStarted.promise;
  allowActivePut.resolve();
  await resumePromise;
  allowClearPut.resolve();
  await clearPromise;
  assert.equal(remoteDocument(harness.runtime).payload.status, "cleared");
  assert.equal(await newStore.resume(), null);
  assert.equal(await harness.storage.get(KEY), null);
  assert.ok(clearAttempts >= 2, "le conflit CAS initial est relu puis retenté");
}

test("L1 concurrence : cinq entrelacements clear/resume aboutissent à cleared sans résurrection", async () => {
  for (let iteration = 0; iteration < 5; iteration += 1) await runClearResumeInterleaving();
});

test("L1 concurrence : clear ne remplace pas une session distante active plus récente après conflit", async () => {
  const harness = makeHarness({
    remote: active({ questionIndex: 0, updatedAt: iso(-5000) }),
    local: active({ questionIndex: 1, updatedAt: iso(-2000) }),
    onPut: (call, runtime) => {
      if (call.payload.status === "cleared" && call.attempt === 1) {
        runtime.injectRemote(active({ questionIndex: 99, updatedAt: iso(60000) }));
      }
    }
  });
  const store = createQuizSessionStore({ runtime: harness.runtime, profileId: PROFILE_A, storage: harness.storage });
  const result = await store.clear();
  assert.equal(result.status, "active");
  assert.equal(result.questionIndex, 99);
  assert.equal(remoteDocument(harness.runtime).payload.questionIndex, 99);
  assert.equal(harness.calls.filter(call => call.method === "put").length, 1, "aucune écriture du cleared obsolète après relecture");
  assert.equal(JSON.parse(await harness.storage.get(KEY)).questionIndex, 99);
});

test("L1 concurrence : un conflit CAS persistant est remonté après des retries bornés", async () => {
  const harness = makeHarness({
    remote: active(),
    onPut: () => {
      const error = new Error("conflit persistant");
      error.code = "DOCUMENT_REVISION_CONFLICT";
      throw error;
    }
  });
  const store = createQuizSessionStore({ runtime: harness.runtime, profileId: PROFILE_A, storage: harness.storage });
  await assert.rejects(() => store.clear(), error => error.code === "DOCUMENT_REVISION_CONFLICT");
  assert.equal(harness.calls.filter(call => call.method === "put").length, 3);
  assert.equal(JSON.parse(await harness.storage.get(KEY)).status, "cleared", "le marqueur local reste disponible pour une reprise ultérieure");
});

test("L1 concurrence : resume retente la propagation cleared puis purge seulement après succès", async () => {
  const harness = makeHarness({
    remote: active({ updatedAt: iso(-5000) }),
    local: cleared({ updatedAt: iso(-1000), clearedAt: iso(-1000) }),
    onPut: call => {
      if (call.attempt <= 2) {
        const error = new Error("conflit avant retry");
        error.code = "DOCUMENT_REVISION_CONFLICT";
        throw error;
      }
    }
  });
  const store = createQuizSessionStore({ runtime: harness.runtime, profileId: PROFILE_A, storage: harness.storage });
  assert.equal(await store.resume(), null);
  assert.equal(harness.calls.filter(call => call.method === "put").length, 3);
  assert.equal(remoteDocument(harness.runtime).payload.status, "cleared");
  assert.equal(await harness.storage.get(KEY), null);
});

test("L1 concurrence : resume actif relit un distant plus récent au lieu d'ignorer le conflit", async () => {
  const harness = makeHarness({
    remote: active({ questionIndex: 0, updatedAt: iso(-5000) }),
    local: active({ questionIndex: 1, updatedAt: iso(-1000) }),
    onPut: (call, runtime) => {
      if (call.attempt === 1) runtime.injectRemote(active({ questionIndex: 2, updatedAt: iso(60000) }));
    }
  });
  const store = createQuizSessionStore({ runtime: harness.runtime, profileId: PROFILE_A, storage: harness.storage });
  const result = await store.resume();
  assert.equal(result.questionIndex, 2);
  assert.equal(remoteDocument(harness.runtime).payload.questionIndex, 2);
  assert.equal(JSON.parse(await harness.storage.get(KEY)).questionIndex, 2);
  assert.equal(harness.calls.filter(call => call.method === "put").length, 1);
});

test("L1 concurrence : une coupure pendant cleared conserve le marqueur pour le retry", async () => {
  let offline = true;
  const harness = makeHarness({
    remote: active({ updatedAt: iso(-5000) }),
    local: cleared({ updatedAt: iso(-1000), clearedAt: iso(-1000) }),
    onPut: () => {
      if (offline) {
        const error = new Error("réseau coupé");
        error.code = "NETWORK_UNAVAILABLE";
        throw error;
      }
    }
  });
  const store = createQuizSessionStore({ runtime: harness.runtime, profileId: PROFILE_A, storage: harness.storage });
  assert.equal(await store.resume(), null);
  assert.equal(JSON.parse(await harness.storage.get(KEY)).status, "cleared", "le marqueur local n'est pas purgé sans confirmation distante");
  offline = false;
  assert.equal(await store.resume(), null);
  assert.equal(remoteDocument(harness.runtime).payload.status, "cleared");
  assert.equal(await harness.storage.get(KEY), null);
});

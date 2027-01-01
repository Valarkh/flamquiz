// M164 — L1 : store de session de quiz (persistance, fraîcheur, isolation, hors ligne, courses).
import test from "node:test";
import assert from "node:assert/strict";
import { createQuizSessionStore, QUIZ_SESSION_DOCUMENT_ID } from "../src/quiz-session.js";
import { writeLocalProfileDeletion } from "../src/profile-deletion.js";

const PROFILE_A = "22222222-2222-4222-8222-222222222222";
const PROFILE_B = "44444444-4444-4444-8444-444444444444";

function memoryStorage() {
  const map = new Map();
  return {
    map,
    async get(key) { return map.has(key) ? map.get(key) : null; },
    async set(key, value) { if (value === null || value === undefined) map.delete(key); else map.set(key, value); }
  };
}

function makeRuntime({ documents = [], offline = false } = {}) {
  const calls = [];
  let docs = documents.map(document => ({ ...document }));
  let revision = docs.reduce((max, document) => Math.max(max, document.revision || 0), 0);
  const runtime = {
    calls,
    get documents() { return docs; },
    setOffline(value) { offline = value; },
    async getProfileDocuments(profileId) {
      calls.push({ method: "getProfileDocuments", profileId });
      if (offline) { const error = new Error("offline"); error.code = "NETWORK_UNAVAILABLE"; throw error; }
      return { documents: docs };
    },
    async putProfileDocument(profileId, documentId, payload, baseRevision) {
      calls.push({ method: "putProfileDocument", profileId, documentId, payload, baseRevision });
      if (offline) { const error = new Error("offline"); error.code = "NETWORK_UNAVAILABLE"; throw error; }
      const existing = docs.find(document => document.id === documentId);
      if (existing && existing.revision !== baseRevision) {
        const error = new Error("conflit");
        error.code = "DOCUMENT_REVISION_CONFLICT";
        throw error;
      }
      revision += 1;
      const document = { id: documentId, revision, payload };
      docs = [...docs.filter(candidate => candidate.id !== documentId), document];
      return { document };
    }
  };
  return runtime;
}

function quizState(overrides = {}) {
  return {
    sessionVersion: 1,
    status: "active",
    quizId: "quiz-42",
    title: "Quiz démo",
    questionIndex: 1,
    score: 1,
    answers: [0, null, null],
    quiz: { title: "Quiz démo", questions: [{ q: "Q1 ?", choices: ["a", "b"], answer: 0 }, { q: "Q2 ?", choices: ["a", "b"], answer: 1 }, { q: "Q3 ?", choices: ["a", "b"], answer: 0 }] },
    ...overrides
  };
}

test("L1 store : pause écrit la copie locale puis le document profil, attributed au profil d'origine", async () => {
  const runtime = makeRuntime();
  const storage = memoryStorage();
  const store = createQuizSessionStore({ runtime, profileId: PROFILE_A, storage });
  const captured = await store.pause(quizState());
  assert.equal(captured.profileId, PROFILE_A);
  assert.equal(captured.status, "active");
  assert.ok(captured.updatedAt);

  const local = JSON.parse(await storage.get(`flamquiz.quiz-session.v1.${PROFILE_A}`));
  assert.equal(local.quizId, "quiz-42");
  const puts = runtime.calls.filter(call => call.method === "putProfileDocument");
  assert.equal(puts.length, 1);
  assert.equal(puts[0].profileId, PROFILE_A);
  assert.equal(puts[0].documentId, QUIZ_SESSION_DOCUMENT_ID);
  assert.equal(puts[0].payload.profileId, PROFILE_A);
  assert.equal(runtime.documents[0].payload.questionIndex, 1);
});


test("L1 store : pause refuse un state d'un autre profil avant toute écriture locale ou distante", async () => {
  const runtime = makeRuntime();
  const storage = memoryStorage();
  const store = createQuizSessionStore({ runtime, profileId: PROFILE_A, storage });
  await assert.rejects(
    () => store.pause(quizState({ profileId: PROFILE_B })),
    error => error?.code === "QUIZ_SESSION_FOREIGN_PROFILE"
  );
  assert.equal(await storage.get(`flamquiz.quiz-session.v1.${PROFILE_A}`), null);
  assert.equal(runtime.calls.filter(call => call.method === "putProfileDocument").length, 0);
});

test("L1 store : resume choisit la copie la plus récente et resynchronise le local vers le serveur", async () => {
  const runtime = makeRuntime({
    documents: [{ id: QUIZ_SESSION_DOCUMENT_ID, revision: 3, payload: { id: QUIZ_SESSION_DOCUMENT_ID, profileId: PROFILE_A, quizId: "vieux", status: "active", updatedAt: "2026-12-28T10:00:00.000Z" } }]
  });
  const storage = memoryStorage();
  await storage.set(`flamquiz.quiz-session.v1.${PROFILE_A}`, JSON.stringify({
    id: QUIZ_SESSION_DOCUMENT_ID, profileId: PROFILE_A, quizId: "recent", status: "active", updatedAt: "2026-12-28T12:00:00.000Z"
  }));
  const store = createQuizSessionStore({ runtime, profileId: PROFILE_A, storage });
  const resumed = await store.resume();
  assert.equal(resumed.quizId, "recent", "la copie locale plus récente fait foi");
  const puts = runtime.calls.filter(call => call.method === "putProfileDocument");
  assert.equal(puts.length, 1, "le local plus récent est repoussé vers le serveur");
  assert.equal(puts[0].payload.quizId, "recent");
  assert.equal(puts[0].baseRevision, 3, "CAS sur la révision distante lue");
});

test("L1 store : une session distante plus récente n'est jamais écrasée par une copie ancienne", async () => {
  const runtime = makeRuntime({
    documents: [{ id: QUIZ_SESSION_DOCUMENT_ID, revision: 5, payload: { id: QUIZ_SESSION_DOCUMENT_ID, profileId: PROFILE_A, quizId: "recent-serveur", status: "active", updatedAt: "2099-01-01T00:00:00.000Z" } }]
  });
  const storage = memoryStorage();
  const store = createQuizSessionStore({ runtime, profileId: PROFILE_A, storage });
  const result = await store.pause(quizState({ quizId: "ancien-local" }));
  assert.equal(result.quizId, "recent-serveur", "le distant plus récent est conservé");
  assert.equal(runtime.calls.filter(call => call.method === "putProfileDocument").length, 0, "aucune écriture destructive");
});

test("L1 store : une session d'un autre profil est refusée (local et distant)", async () => {
  const runtime = makeRuntime({
    documents: [{ id: QUIZ_SESSION_DOCUMENT_ID, revision: 1, payload: { id: QUIZ_SESSION_DOCUMENT_ID, profileId: PROFILE_A, quizId: "quiz-42", status: "active", updatedAt: "2026-12-28T10:00:00.000Z" } }]
  });
  const store = createQuizSessionStore({ runtime, profileId: PROFILE_B, storage: memoryStorage() });
  await assert.rejects(() => store.resume(), error => error.code === "QUIZ_SESSION_FOREIGN_PROFILE");

  const localStorage = memoryStorage();
  await localStorage.set(`flamquiz.quiz-session.v1.${PROFILE_B}`, JSON.stringify({ id: QUIZ_SESSION_DOCUMENT_ID, profileId: PROFILE_A, quizId: "quiz-42" }));
  const offlineRuntime = makeRuntime({ offline: true });
  const storeLocal = createQuizSessionStore({ runtime: offlineRuntime, profileId: PROFILE_B, storage: localStorage });
  await assert.rejects(() => storeLocal.resume(), error => error.code === "QUIZ_SESSION_FOREIGN_PROFILE");
});


test("L1 store : clear préserve dès la première lecture une session distante strictement plus récente", async () => {
  const remote = {
    id: QUIZ_SESSION_DOCUMENT_ID,
    profileId: PROFILE_A,
    quizId: "session-distante-recente",
    status: "active",
    updatedAt: "2099-01-01T00:00:00.000Z"
  };
  const runtime = makeRuntime({
    documents: [{ id: QUIZ_SESSION_DOCUMENT_ID, revision: 7, payload: remote }]
  });
  const storage = memoryStorage();
  const store = createQuizSessionStore({ runtime, profileId: PROFILE_A, storage });
  const result = await store.clear();
  assert.equal(result.quizId, "session-distante-recente");
  assert.equal(result.status, "active");
  assert.equal(runtime.calls.filter(call => call.method === "putProfileDocument").length, 0,
    "le clear local ne remplace pas un document distant plus récent");
  assert.equal(JSON.parse(await storage.get(`flamquiz.quiz-session.v1.${PROFILE_A}`)).quizId, "session-distante-recente");
});

test("L1 store : une session supprimée ne ressuscite pas après synchronisation", async () => {
  const runtime = makeRuntime();
  const storage = memoryStorage();
  const store = createQuizSessionStore({ runtime, profileId: PROFILE_A, storage });
  await store.pause(quizState());
  await store.clear();
  assert.equal(await store.resume(), null, "après clear, plus rien à reprendre");

  // Vieille copie locale active + marqueur cleared plus récent (distant ou local) → null et purge.
  const storage2 = memoryStorage();
  await storage2.set(`flamquiz.quiz-session.v1.${PROFILE_A}`, JSON.stringify({
    id: QUIZ_SESSION_DOCUMENT_ID, profileId: PROFILE_A, quizId: "quiz-42", status: "active", updatedAt: "2026-12-28T10:00:00.000Z"
  }));
  const runtime2 = makeRuntime({
    documents: [{ id: QUIZ_SESSION_DOCUMENT_ID, revision: 2, payload: { id: QUIZ_SESSION_DOCUMENT_ID, profileId: PROFILE_A, status: "cleared", clearedAt: "2026-12-28T11:00:00.000Z", updatedAt: "2026-12-28T11:00:00.000Z" } }]
  });
  const store2 = createQuizSessionStore({ runtime: runtime2, profileId: PROFILE_A, storage: storage2 });
  assert.equal(await store2.resume(), null, "le cleared distant plus récent l'emporte sur la vieille copie active");
  assert.equal(await storage2.get(`flamquiz.quiz-session.v1.${PROFILE_A}`), null, "copie locale purgée");
});

test("L1 store : hors ligne, la copie locale fait foi et le clear local empêche la résurrection", async () => {
  const runtime = makeRuntime({ offline: true });
  const storage = memoryStorage();
  const store = createQuizSessionStore({ runtime, profileId: PROFILE_A, storage });
  const captured = await store.pause(quizState({ questionIndex: 2 }));
  assert.equal(captured.questionIndex, 2);
  const resumed = await store.resume();
  assert.equal(resumed.questionIndex, 2, "reprise hors ligne depuis la copie locale");
  await store.clear();
  assert.equal(await store.resume(), null, "clear hors ligne : pas de résurrection au rechargement");
});

test("L1 store : les écritures concurrentes sont sérialisées, la dernière session gagne", async () => {
  const runtime = makeRuntime();
  const storage = memoryStorage();
  const store = createQuizSessionStore({ runtime, profileId: PROFILE_A, storage });
  await Promise.all([
    store.pause(quizState({ questionIndex: 0, updatedAt: "2026-12-28T10:00:00.000Z" })),
    store.pause(quizState({ questionIndex: 1, updatedAt: "2026-12-28T10:00:01.000Z" })),
    store.pause(quizState({ questionIndex: 2, updatedAt: "2026-12-28T10:00:02.000Z" }))
  ]);
  const puts = runtime.calls.filter(call => call.method === "putProfileDocument");
  assert.equal(puts.length, 3, "chaque pause est sérialisée (pas de course CAS)");
  assert.deepEqual(puts.map(call => call.payload.questionIndex), [0, 1, 2], "ordre de la file préservé");
  const resumed = await store.resume();
  assert.equal(resumed.questionIndex, 2, "la session la plus récente est conservée");
});

test("L1 store : pause/resume/clear ne déclenchent aucune complétion ni récompense", async () => {
  const runtime = makeRuntime();
  const store = createQuizSessionStore({ runtime, profileId: PROFILE_A, storage: memoryStorage() });
  await store.pause(quizState());
  await store.resume();
  await store.clear();
  const methods = runtime.calls.map(call => call.method);
  assert.equal(methods.some(method => /completion|attempt|reward/i.test(method)), false, "aucune tentative serveur créée par la session");
});

const FAMILY_A = "11111111-1111-4111-8111-111111111111";
const DELETION = {
  deletionId: "55555555-5555-4555-8555-555555555555",
  familyId: FAMILY_A,
  profileId: PROFILE_A,
  familyRevision: 4,
  deletedAt: "2027-01-01T00:00:00.000Z"
};

function deletionStorage() {
  const values = new Map();
  return {
    get length() { return values.size; },
    key: index => [...values.keys()][index] ?? null,
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => { values.set(key, String(value)); },
    removeItem: key => { values.delete(key); }
  };
}

test("M190 L1 store : un tombstone refuse pause, resume et clear avant toute écriture", async () => {
  const runtime = makeRuntime();
  const storage = memoryStorage();
  const deletions = deletionStorage();
  const callbacks = [];
  assert.equal(writeLocalProfileDeletion(deletions, DELETION), true);
  const store = createQuizSessionStore({
    runtime,
    profileId: PROFILE_A,
    storage,
    familyId: FAMILY_A,
    deletionStorage: deletions,
    onProfileDeleted: profileId => { callbacks.push(profileId); }
  });
  await assert.rejects(() => store.pause(quizState()), error => error.code === "PROFILE_DELETED");
  await assert.rejects(() => store.resume(), error => error.code === "PROFILE_DELETED");
  await assert.rejects(() => store.clear(), error => error.code === "PROFILE_DELETED");
  assert.equal(await storage.get(`flamquiz.quiz-session.v1.${PROFILE_A}`), null);
  assert.equal(runtime.calls.length, 0);
  assert.deepEqual(callbacks, [PROFILE_A, PROFILE_A, PROFILE_A]);
});

test("M190 L1 store : une réponse distante tardive ne réécrit pas la session après suppression", async () => {
  const storage = memoryStorage();
  const deletions = deletionStorage();
  let releaseRead;
  let puts = 0;
  const runtime = {
    async getProfileDocuments() {
      return await new Promise(resolve => { releaseRead = resolve; });
    },
    async putProfileDocument() { puts += 1; throw new Error("unexpected put"); }
  };
  const callbacks = [];
  const store = createQuizSessionStore({
    runtime,
    profileId: PROFILE_A,
    storage,
    familyId: FAMILY_A,
    deletionStorage: deletions,
    onProfileDeleted: profileId => { callbacks.push(profileId); }
  });
  const resuming = store.resume();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(typeof releaseRead, "function");
  writeLocalProfileDeletion(deletions, DELETION);
  releaseRead({ documents: [{ id: QUIZ_SESSION_DOCUMENT_ID, revision: 8, payload: quizState({ updatedAt: "2099-01-01T00:00:00.000Z" }) }] });
  await assert.rejects(() => resuming, error => error.code === "PROFILE_DELETED");
  assert.equal(await storage.get(`flamquiz.quiz-session.v1.${PROFILE_A}`), null);
  assert.equal(puts, 0);
  assert.deepEqual(callbacks, [PROFILE_A]);
});

test("M190 L1 store : un succès CAS tardif est refusé et le callback peut purger la copie antérieure", async () => {
  const storage = memoryStorage();
  const deletions = deletionStorage();
  let releasePut;
  const runtime = {
    async getProfileDocuments() { return { documents: [] }; },
    async putProfileDocument(profileId, documentId, payload, baseRevision) {
      return await new Promise(resolve => { releasePut = () => resolve({ document: { id: documentId, revision: 1, payload } }); });
    }
  };
  const key = `flamquiz.quiz-session.v1.${PROFILE_A}`;
  const store = createQuizSessionStore({
    runtime,
    profileId: PROFILE_A,
    storage,
    familyId: FAMILY_A,
    deletionStorage: deletions,
    onProfileDeleted: async () => { await storage.set(key, null); }
  });
  const pausing = store.pause(quizState());
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(typeof releasePut, "function");
  assert.ok(await storage.get(key));
  writeLocalProfileDeletion(deletions, DELETION);
  releasePut();
  await assert.rejects(() => pausing, error => error.code === "PROFILE_DELETED");
  assert.equal(await storage.get(key), null);
});

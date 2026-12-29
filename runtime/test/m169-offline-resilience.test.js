// M169 — L1 complémentaire : transition coupure → reconnexion du store de session.
// Couvre ce que les tests M164 ne couvraient pas : des pauses faites HORS LIGNE puis la
// resynchronisation au retour réseau, et la protection CAS quand une session distante plus
// récente existe déjà (autre appareil) au moment de la reconnexion. Aucun test existant modifié.
import test from "node:test";
import assert from "node:assert/strict";
import { createQuizSessionStore, QUIZ_SESSION_DOCUMENT_ID } from "../src/quiz-session.js";

const PROFILE_A = "22222222-2222-4222-8222-222222222222";

function memoryStorage() {
  const map = new Map();
  return {
    map,
    async get(key) { return map.has(key) ? map.get(key) : null; },
    async set(key, value) { if (value === null || value === undefined) map.delete(key); else map.set(key, value); }
  };
}

// Runtime factice avec bascule offline et journal des écritures DISTANTES RÉUSSIES.
function makeRuntime({ documents = [] } = {}) {
  let docs = documents.map(document => ({ ...document }));
  let revision = docs.reduce((max, document) => Math.max(max, document.revision || 0), 0);
  let offline = false;
  const successfulPuts = [];
  return {
    get documents() { return docs; },
    get successfulPuts() { return successfulPuts; },
    setOffline(value) { offline = value; },
    // Injection directe d'une écriture "autre appareil" (simulation déclarée du second appareil).
    injectRemote(payload) {
      revision += 1;
      docs = [...docs.filter(candidate => candidate.id !== QUIZ_SESSION_DOCUMENT_ID),
        { id: QUIZ_SESSION_DOCUMENT_ID, revision, payload }];
    },
    async getProfileDocuments() {
      if (offline) { const error = new Error("offline"); error.code = "NETWORK_UNAVAILABLE"; throw error; }
      return { documents: docs };
    },
    async putProfileDocument(profileId, documentId, payload, baseRevision) {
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
      successfulPuts.push({ payload, revision });
      return { document };
    }
  };
}

function quizState(overrides = {}) {
  return {
    sessionVersion: 1,
    status: "active",
    quizId: "quiz-m169",
    title: "Quiz M169",
    questionIndex: 0,
    score: 0,
    answers: [null, null, null],
    quiz: { title: "Quiz M169", questions: [
      { q: "Q1 ?", choices: ["a", "b"], answer: 0 },
      { q: "Q2 ?", choices: ["a", "b"], answer: 1 },
      { q: "Q3 ?", choices: ["a", "b"], answer: 0 }
    ] },
    ...overrides
  };
}

test("M169 L1 : pauses hors ligne resynchronisées au retour réseau, sans doublon ni perte", async () => {
  const runtime = makeRuntime();
  const storage = memoryStorage();
  const store = createQuizSessionStore({ runtime, profileId: PROFILE_A, storage });

  await store.pause(quizState({ questionIndex: 0, updatedAt: "2026-12-29T10:00:00.000Z" }));
  assert.equal(runtime.successfulPuts.length, 1, "une écriture distante en ligne");

  runtime.setOffline(true);
  await store.pause(quizState({ questionIndex: 1, score: 1, answers: [0, null, null], updatedAt: "2026-12-29T10:01:00.000Z" }));
  await store.pause(quizState({ questionIndex: 2, score: 2, answers: [0, 1, null], updatedAt: "2026-12-29T10:02:00.000Z" }));
  assert.equal(runtime.successfulPuts.length, 1, "aucune écriture distante ne réussit pendant la coupure");
  const localOffline = JSON.parse(await storage.get(`flamquiz.quiz-session.v1.${PROFILE_A}`));
  assert.equal(localOffline.questionIndex, 2, "copie locale à jour pendant la coupure");
  assert.equal(localOffline.profileId, PROFILE_A, "profil d'origine conservé hors ligne");

  runtime.setOffline(false);
  const resumed = await store.resume();
  assert.equal(resumed.questionIndex, 2, "reprise depuis la copie locale la plus récente");
  const remote = runtime.documents.find(document => document.id === QUIZ_SESSION_DOCUMENT_ID);
  assert.equal(remote.payload.questionIndex, 2, "snapshot resynchronisé au retour réseau");
  assert.equal(remote.payload.profileId, PROFILE_A, "resynchronisation scopée au bon profil");
  assert.equal(runtime.successfulPuts.length, 2, "une seule écriture de resynchronisation (pas de doublon)");
});

test("M169 L1 : une session distante plus récente n'est jamais écrasée par une copie locale obsolète à la reconnexion", async () => {
  const runtime = makeRuntime();
  const storage = memoryStorage();
  const store = createQuizSessionStore({ runtime, profileId: PROFILE_A, storage });

  await store.pause(quizState({ questionIndex: 0, updatedAt: "2026-12-29T10:00:00.000Z" }));
  runtime.setOffline(true);
  await store.pause(quizState({ questionIndex: 1, score: 1, answers: [0, null, null], updatedAt: "2026-12-29T10:01:00.000Z" }));

  // Pendant la coupure, un second appareil écrit une session PLUS RÉCENTE (injection déclarée).
  runtime.injectRemote(quizState({
    questionIndex: 2, score: 2, answers: [0, 1, null],
    profileId: PROFILE_A, status: "active",
    pausedAt: "2026-12-29T10:03:00.000Z", updatedAt: "2026-12-29T10:03:00.000Z"
  }));

  runtime.setOffline(false);
  const resumed = await store.resume();
  assert.equal(resumed.questionIndex, 2, "la copie distante plus récente fait foi");
  assert.equal(resumed.updatedAt, "2026-12-29T10:03:00.000Z");
  const putsAfterReconnect = runtime.successfulPuts.length;
  assert.equal(putsAfterReconnect, 1, "la copie locale obsolète n'a pas été repoussée vers le serveur");

  // Une pause avec un état PLUS ANCIEN que le distant ne l'écrase pas non plus.
  const result = await store.pause(quizState({ questionIndex: 0, updatedAt: "2026-12-29T09:59:00.000Z" }));
  assert.equal(result.questionIndex, 2, "pause obsolète : le distant plus récent est retourné, pas écrasé");
  const remote = runtime.documents.find(document => document.id === QUIZ_SESSION_DOCUMENT_ID);
  assert.equal(remote.payload.questionIndex, 2, "document distant intact après pause obsolète");
  assert.equal(remote.payload.updatedAt, "2026-12-29T10:03:00.000Z");
});

test("M169 L1 : une session cleared distante ne ressuscite pas à la reconnexion, même avec une copie locale active", async () => {
  const runtime = makeRuntime();
  const storage = memoryStorage();
  const store = createQuizSessionStore({ runtime, profileId: PROFILE_A, storage });

  await store.pause(quizState({ questionIndex: 1, score: 1, answers: [0, null, null], updatedAt: "2026-12-29T10:00:00.000Z" }));
  runtime.setOffline(true);
  // Un autre appareil termine le quiz pendant la coupure (injection déclarée).
  runtime.injectRemote({
    id: QUIZ_SESSION_DOCUMENT_ID, profileId: PROFILE_A, status: "cleared",
    clearedAt: "2026-12-29T10:05:00.000Z", updatedAt: "2026-12-29T10:05:00.000Z"
  });
  runtime.setOffline(false);

  const resumed = await store.resume();
  assert.equal(resumed, null, "session cleared distante : aucune reprise proposée");
  const local = await storage.get(`flamquiz.quiz-session.v1.${PROFILE_A}`);
  assert.equal(local, null, "copie locale active purgée pour éviter toute résurrection");
});

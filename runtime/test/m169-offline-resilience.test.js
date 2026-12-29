// M169 — L1 complémentaire : transition coupure → reconnexion du store de session.
//
// Note de déterminisme : pause() horodate chaque capture avec l'horloge réelle (protection
// anti-forge de l'iframe, à préserver) avec une résolution d'une milliseconde. Les tests
// attendent donc quelques millisecondes entre les captures (tick) et utilisent des
// horodatages RELATIFS à Date.now() pour les injections « autre appareil » — jamais des
// dates en dur qui dépendraient de l'heure d'exécution.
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

// Laisse l'horloge réelle avancer d'au moins une milliseconde entre deux captures.
function tick() {
  return new Promise(resolve => setTimeout(resolve, 5));
}

function iso(offsetMs) {
  return new Date(Date.now() + offsetMs).toISOString();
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

  await store.pause(quizState({ questionIndex: 0 }));
  assert.equal(runtime.successfulPuts.length, 1, "une écriture distante en ligne");

  runtime.setOffline(true);
  await tick();
  await store.pause(quizState({ questionIndex: 1, score: 1, answers: [0, null, null] }));
  await tick();
  await store.pause(quizState({ questionIndex: 2, score: 2, answers: [0, 1, null] }));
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

  await store.pause(quizState({ questionIndex: 0 }));
  runtime.setOffline(true);
  await tick();
  await store.pause(quizState({ questionIndex: 1, score: 1, answers: [0, null, null] }));

  // Pendant la coupure, un second appareil écrit une session PLUS RÉCENTE (injection déclarée,
  // horodatage relatif garanti postérieur à la copie locale).
  runtime.injectRemote(quizState({
    questionIndex: 2, score: 2, answers: [0, 1, null],
    profileId: PROFILE_A, status: "active",
    pausedAt: iso(60000), updatedAt: iso(60000)
  }));

  runtime.setOffline(false);
  const resumed = await store.resume();
  assert.equal(resumed.questionIndex, 2, "la copie distante plus récente fait foi");
  const putsAfterReconnect = runtime.successfulPuts.length;
  assert.equal(putsAfterReconnect, 1, "la copie locale obsolète n'a pas été repoussée vers le serveur");

  // Une pause dont l'horodatage réel est antérieur au distant injecté ne l'écrase pas non plus.
  const result = await store.pause(quizState({ questionIndex: 0 }));
  assert.equal(result.questionIndex, 2, "pause plus ancienne que le distant : le distant est retourné, pas écrasé");
  const remote = runtime.documents.find(document => document.id === QUIZ_SESSION_DOCUMENT_ID);
  assert.equal(remote.payload.questionIndex, 2, "document distant intact après pause obsolète");
});

test("M169 L1 : resume() propage un marqueur cleared local vers le serveur (fin hors ligne)", async () => {
  const runtime = makeRuntime();
  const storage = memoryStorage();
  const store = createQuizSessionStore({ runtime, profileId: PROFILE_A, storage });

  await store.pause(quizState({ questionIndex: 1, score: 1, answers: [0, null, null] }));
  runtime.setOffline(true);
  await tick();
  await store.clear();
  assert.equal(runtime.successfulPuts.length, 1, "le cleared n'a pas pu être poussé pendant la coupure");
  const remoteBefore = runtime.documents.find(document => document.id === QUIZ_SESSION_DOCUMENT_ID);
  assert.equal(remoteBefore.payload.status, "active", "le distant est resté active pendant la coupure");

  runtime.setOffline(false);
  const resumed = await store.resume();
  assert.equal(resumed, null, "aucune reprise proposée pour une session terminée");
  const remote = runtime.documents.find(document => document.id === QUIZ_SESSION_DOCUMENT_ID);
  assert.equal(remote.payload.status, "cleared", "le marqueur cleared a été propagé au serveur");
  assert.equal(remote.payload.profileId, PROFILE_A, "propagation scopée au bon profil");
  assert.equal(runtime.successfulPuts.length, 2, "une seule écriture de propagation");
  assert.equal(await storage.get(`flamquiz.quiz-session.v1.${PROFILE_A}`), null, "copie locale purgée après propagation");
});

test("M169 L1 : un marqueur cleared local n'écrase jamais une session distante active plus récente", async () => {
  const runtime = makeRuntime();
  const storage = memoryStorage();
  const store = createQuizSessionStore({ runtime, profileId: PROFILE_A, storage });

  await store.pause(quizState({ questionIndex: 1, score: 1, answers: [0, null, null] }));
  runtime.setOffline(true);
  await tick();
  await store.clear();
  // Un second appareil a pendant ce temps DEMARRÉ une nouvelle session plus récente.
  runtime.injectRemote(quizState({
    questionIndex: 0, score: 0, answers: [null, null, null],
    profileId: PROFILE_A, status: "active",
    pausedAt: iso(60000), updatedAt: iso(60000)
  }));

  runtime.setOffline(false);
  const resumed = await store.resume();
  assert.equal(resumed.status, "active", "la session active distante plus récente fait foi");
  assert.equal(resumed.questionIndex, 0);
  const remote = runtime.documents.find(document => document.id === QUIZ_SESSION_DOCUMENT_ID);
  assert.equal(remote.payload.status, "active", "le vieux cleared local n'a pas écrasé la session distante");
  assert.equal(runtime.successfulPuts.length, 1, "aucune écriture parasite du cleared obsolète");
});

test("M169 L1 : une session cleared distante ne ressuscite pas à la reconnexion, même avec une copie locale active", async () => {
  const runtime = makeRuntime();
  const storage = memoryStorage();
  const store = createQuizSessionStore({ runtime, profileId: PROFILE_A, storage });

  await store.pause(quizState({ questionIndex: 1, score: 1, answers: [0, null, null] }));
  runtime.setOffline(true);
  // Un autre appareil termine le quiz pendant la coupure (injection déclarée).
  runtime.injectRemote({
    id: QUIZ_SESSION_DOCUMENT_ID, profileId: PROFILE_A, status: "cleared",
    clearedAt: iso(60000), updatedAt: iso(60000)
  });
  runtime.setOffline(false);

  const resumed = await store.resume();
  assert.equal(resumed, null, "session cleared distante : aucune reprise proposée");
  const local = await storage.get(`flamquiz.quiz-session.v1.${PROFILE_A}`);
  assert.equal(local, null, "copie locale active purgée pour éviter toute résurrection");
});


test("M169 L1 : pause() retente trois conflits CAS successifs avant de réussir", async () => {
  const base = makeRuntime();
  let attempts = 0;
  const runtime = {
    get documents() { return base.documents; },
    get successfulPuts() { return base.successfulPuts; },
    getProfileDocuments: base.getProfileDocuments.bind(base),
    async putProfileDocument(...args) {
      attempts += 1;
      if (attempts <= 2) {
        const error = new Error("conflit CAS transitoire");
        error.code = "DOCUMENT_REVISION_CONFLICT";
        throw error;
      }
      return await base.putProfileDocument(...args);
    }
  };
  const store = createQuizSessionStore({ runtime, profileId: PROFILE_A, storage: memoryStorage() });
  const result = await store.pause(quizState({ questionIndex: 1, score: 1, answers: [0, null, null] }));
  assert.equal(attempts, 3, "trois tentatives CAS bornées");
  assert.equal(base.successfulPuts.length, 1, "une seule écriture distante réussie");
  assert.equal(result.questionIndex, 1, "la capture gagnante est retournée");
});

test("M169 L1 : pause() échoue proprement après trois conflits CAS", async () => {
  const base = makeRuntime();
  let attempts = 0;
  const runtime = {
    get documents() { return base.documents; },
    get successfulPuts() { return base.successfulPuts; },
    getProfileDocuments: base.getProfileDocuments.bind(base),
    async putProfileDocument() {
      attempts += 1;
      const error = new Error("conflit CAS persistant");
      error.code = "DOCUMENT_REVISION_CONFLICT";
      throw error;
    }
  };
  const store = createQuizSessionStore({ runtime, profileId: PROFILE_A, storage: memoryStorage() });
  await assert.rejects(
    store.pause(quizState()),
    error => error.code === "DOCUMENT_REVISION_CONFLICT"
  );
  assert.equal(attempts, 3, "aucune boucle infinie en cas de contention persistante");
});


test("M169 L1 : pause() relit un snapshot concurrent plus récent après conflit CAS", async () => {
  const base = makeRuntime();
  let first = true;
  const runtime = {
    get documents() { return base.documents; },
    get successfulPuts() { return base.successfulPuts; },
    getProfileDocuments: base.getProfileDocuments.bind(base),
    async putProfileDocument(profileId, documentId, payload, baseRevision) {
      if (first) {
        first = false;
        base.injectRemote(quizState({
          questionIndex: 2, score: 2, answers: [0, 1, null],
          profileId: PROFILE_A, status: "active",
          pausedAt: iso(60000), updatedAt: iso(60000)
        }));
        const error = new Error("conflit CAS concurrent");
        error.code = "DOCUMENT_REVISION_CONFLICT";
        throw error;
      }
      return await base.putProfileDocument(profileId, documentId, payload, baseRevision);
    }
  };
  const storage = memoryStorage();
  const store = createQuizSessionStore({ runtime, profileId: PROFILE_A, storage });
  const result = await store.pause(quizState({ questionIndex: 0 }));
  assert.equal(result.questionIndex, 2, "le snapshot distant plus récent gagne au retry");
  assert.equal(base.successfulPuts.length, 0, "aucune écriture ne remplace le distant plus récent");
  const local = JSON.parse(await storage.get(`flamquiz.quiz-session.v1.${PROFILE_A}`));
  assert.equal(local.questionIndex, 2, "la copie locale est réalignée sur le snapshot gagnant");
});


test("M169 L1 : clear() ne remplace pas une session distante active déjà plus récente", async () => {
  const runtime = makeRuntime();
  const storage = memoryStorage();
  const store = createQuizSessionStore({ runtime, profileId: PROFILE_A, storage });

  await store.pause(quizState({ questionIndex: 1, score: 1, answers: [0, null, null] }));
  // Un autre appareil a déjà publié une nouvelle session avant que clear() soit appelé.
  const newer = quizState({
    questionIndex: 0, score: 0, answers: [null, null, null],
    profileId: PROFILE_A, status: "active",
    pausedAt: iso(60000), updatedAt: iso(60000)
  });
  runtime.injectRemote(newer);

  const result = await store.clear();
  assert.equal(result.status, "active", "la session distante plus récente fait foi");
  assert.equal(result.questionIndex, 0);
  const remote = runtime.documents.find(document => document.id === QUIZ_SESSION_DOCUMENT_ID);
  assert.equal(remote.payload.status, "active", "clear() ne détruit pas la nouvelle session distante");
  assert.equal(remote.payload.questionIndex, 0);
  assert.equal(runtime.successfulPuts.length, 1, "aucune écriture cleared destructive n'est envoyée");
  const local = JSON.parse(await storage.get(`flamquiz.quiz-session.v1.${PROFILE_A}`));
  assert.equal(local.status, "active", "le stockage local est réaligné sur le snapshot gagnant");
  assert.equal(local.questionIndex, 0);
});

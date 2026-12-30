// M164 — L1 : contrat de session iframe-parent (validation, isolation, versionnage).
import test from "node:test";
import assert from "node:assert/strict";
import {
  SESSION_PROTOCOL_VERSION, SESSION_START_VERSION, SESSION_MESSAGE_TYPES, createSessionMessage, sessionMessageType,
  isValidSessionState, isValidQuizForStart, parseSessionMessage, acceptParentSessionMessage, acceptGameSessionMessage,
  sessionStamp, isClearedSession
} from "../src/session-protocol.js";

const PROFILE_A = "22222222-2222-4222-8222-222222222222";
const PROFILE_B = "44444444-4444-4444-8444-444444444444";
const ORIGIN = "http://127.0.0.1:4173";

function validState(overrides = {}) {
  return {
    sessionVersion: SESSION_PROTOCOL_VERSION,
    status: "active",
    profileId: PROFILE_A,
    updatedAt: "2026-12-28T15:00:00.000Z",
    questionIndex: 1,
    score: 1,
    answers: [0, null, null],
    quiz: {
      title: "Quiz démo",
      questions: [
        { q: "Q1 ?", choices: ["a", "b"], answer: 0 },
        { q: "Q2 ?", choices: ["a", "b"], answer: 1 },
        { q: "Q3 ?", choices: ["a", "b"], answer: 0 }
      ]
    },
    ...overrides
  };
}

test("L1 protocole : messages versionnés bien formés et types inconnus refusés", () => {
  const message = createSessionMessage(SESSION_MESSAGE_TYPES.STATE, PROFILE_A, { state: validState() });
  assert.equal(message.v, 1);
  assert.equal(message.type, sessionMessageType("state"));
  const parsed = parseSessionMessage(message);
  assert.equal(parsed.type, "state");
  assert.equal(parsed.profileId, PROFILE_A);
  assert.equal(parsed.state.questionIndex, 1);

  assert.equal(parseSessionMessage(null), null);
  assert.equal(parseSessionMessage({ v: 2, type: "flamquiz:session:state", profileId: PROFILE_A }), null, "version future refusée");
  assert.equal(parseSessionMessage({ v: 1, type: "flamquiz:session:inconnu", profileId: PROFILE_A }), null);
  assert.equal(parseSessionMessage({ v: 1, type: "autre:state", profileId: PROFILE_A }), null);
  assert.equal(parseSessionMessage({ v: 1, type: "flamquiz:session:state", profileId: "" }), null);
  assert.throws(() => createSessionMessage("inconnu", PROFILE_A), TypeError);
});

test("L1 protocole : états de session invalides refusés (trous, score impossible, quiz incomplet)", () => {
  assert.equal(isValidSessionState(validState()), true);
  assert.equal(isValidSessionState(validState({ sessionVersion: 2 })), false);
  assert.equal(isValidSessionState(validState({ status: "inconnu" })), false);
  assert.equal(isValidSessionState(validState({ questionIndex: -1 })), false);
  assert.equal(isValidSessionState(validState({ questionIndex: 3 })), false, "index hors quiz");
  assert.equal(isValidSessionState(validState({ score: 2 })), false, "score supérieur aux réponses données");
  assert.equal(isValidSessionState(validState({ answers: [0, null] })), false, "réponses incomplètes");
  assert.equal(isValidSessionState(validState({ answers: [0, 9, null] })), false, "réponse négative ou non entière refusée");
  assert.equal(isValidSessionState(validState({ updatedAt: "2026-02-31T15:00:00.000Z" })), false, "date calendaire impossible refusée");
  assert.equal(isValidSessionState(validState({ updatedAt: "2026-13-01T15:00:00.000Z" })), false, "mois impossible refusé");
  assert.equal(isValidSessionState(validState({ updatedAt: "2026-12-28T25:00:00.000Z" })), false, "heure impossible refusée");
  assert.equal(isValidSessionState(validState({ updatedAt: "2026-12-28T15:00:00" })), false, "fuseau explicite obligatoire");
  assert.equal(isValidSessionState(validState({ answers: [0, null, 0] })), false, "réponse future après la question courante refusée");
  assert.equal(isValidSessionState(validState({ answers: [1, null, null], score: 1 })), false, "score incohérent avec le corrigé refusé");
  assert.equal(isValidSessionState(validState({ quiz: { title: "Quiz", questions: [] } })), false);
  assert.equal(isValidSessionState(validState({ quiz: { title: "Quiz", questions: [{ q: "Q ?", choices: ["a"], answer: 0 }] } })), false);
  assert.equal(isValidSessionState(validState({ profileId: "" })), false);
  assert.equal(isValidSessionState(null), false);
});

test("L1 protocole : un state dont le profil ne correspond pas au message est refusé", () => {
  const message = createSessionMessage(SESSION_MESSAGE_TYPES.STATE, PROFILE_A, { state: validState({ profileId: PROFILE_B }) });
  assert.equal(parseSessionMessage(message), null, "aucune réattribution via le state");
});

test("L1 protocole : le parent n'accepte que son iframe, son origine et le profil actif", () => {
  const iframeWindow = { name: "iframe" };
  const otherWindow = { name: "autre" };
  const data = createSessionMessage(SESSION_MESSAGE_TYPES.STATE, PROFILE_A, { state: validState() });
  const base = { iframeWindow, origin: ORIGIN, activeProfileId: PROFILE_A };

  assert.ok(acceptParentSessionMessage({ origin: ORIGIN, source: iframeWindow, data }, base), "message légitime accepté");
  assert.equal(acceptParentSessionMessage({ origin: ORIGIN, source: otherWindow, data }, base), null, "autre source refusée");
  assert.equal(acceptParentSessionMessage({ origin: "https://evil.example", source: iframeWindow, data }, base), null, "autre origine refusée");
  assert.equal(acceptParentSessionMessage({ origin: ORIGIN, source: iframeWindow, data }, { ...base, activeProfileId: PROFILE_B }), null, "autre profil actif refusé");
  assert.equal(acceptParentSessionMessage({ origin: ORIGIN, source: iframeWindow, data }, { ...base, activeProfileId: null }), null, "aucun profil actif refusé");

  const foreign = createSessionMessage(SESSION_MESSAGE_TYPES.STATE, PROFILE_B, { state: validState({ profileId: PROFILE_B }) });
  assert.equal(acceptParentSessionMessage({ origin: ORIGIN, source: iframeWindow, data: foreign }, base), null, "message d'un autre profil refusé");
});

test("L1 protocole : l'iframe n'accepte que son parent, son origine et son profil", () => {
  const parentWindow = { name: "parent" };
  const data = createSessionMessage(SESSION_MESSAGE_TYPES.RESUME, PROFILE_A, { state: validState() });
  const base = { parentWindow, origin: ORIGIN, profileId: PROFILE_A };

  assert.ok(acceptGameSessionMessage({ origin: ORIGIN, source: parentWindow, data }, base));
  assert.equal(acceptGameSessionMessage({ origin: ORIGIN, source: { name: "autre" }, data }, base), null);
  assert.equal(acceptGameSessionMessage({ origin: "https://evil.example", source: parentWindow, data }, base), null);
  assert.equal(acceptGameSessionMessage({ origin: ORIGIN, source: parentWindow, data }, { ...base, profileId: PROFILE_B }), null, "reprise pour un autre profil refusée");
});

test("L1 protocole : fin et abandon sont typés, une session cleared est reconnue", () => {
  const finished = parseSessionMessage(createSessionMessage(SESSION_MESSAGE_TYPES.END, PROFILE_A, { outcome: "finished" }));
  assert.equal(finished.outcome, "finished");
  const abandoned = parseSessionMessage(createSessionMessage(SESSION_MESSAGE_TYPES.END, PROFILE_A, { outcome: "abandoned" }));
  assert.equal(abandoned.outcome, "abandoned");
  assert.equal(parseSessionMessage(createSessionMessage(SESSION_MESSAGE_TYPES.END, PROFILE_A, { outcome: "autre" })), null);

  assert.equal(isClearedSession({ status: "cleared", clearedAt: "2026-12-28T15:00:00.000Z" }), true);
  assert.equal(isClearedSession({ status: "active" }), false);
  assert.equal(sessionStamp({ updatedAt: "2026-12-28T15:00:00.000Z" }), "2026-12-28T15:00:00.000Z");
  assert.equal(sessionStamp({ pausedAt: "2026-12-28T14:00:00.000Z" }), "2026-12-28T14:00:00.000Z", "format historique accepté");
  assert.equal(sessionStamp({ updatedAt: "2026-02-31T15:00:00.000Z" }), "", "date impossible refusée");
  assert.equal(sessionStamp({ updatedAt: "2026-12-28T25:00:00.000Z" }), "", "heure impossible refusée");
  assert.equal(sessionStamp({ updatedAt: "2026-12-28T15:00:00" }), "", "fuseau manquant refusé");
  assert.equal(sessionStamp(null), "");
});

function validStartQuiz(count = 1) {
  return {
    id: "quiz-native",
    quizId: "quiz-native",
    quizVersion: "v1",
    title: "Quiz natif",
    subject: "Maths",
    level: "6e",
    questions: Array.from({ length: count }, (_, index) => ({
      q: `Question ${index + 1} ?`,
      choices: ["Alpha", "Beta", "Gamma"],
      answer: 1,
      why: "Explication suffisante.",
      tip: "Astuce.",
      choiceIds: [`q${index + 1}-a`, `q${index + 1}-b`, `q${index + 1}-c`]
    }))
  };
}

function startMessage(quiz = validStartQuiz(), startId = "start-1") {
  return createSessionMessage(SESSION_MESSAGE_TYPES.START, PROFILE_A, {
    startVersion: SESSION_START_VERSION,
    startId,
    quiz
  });
}

test("L1 START : longueurs jouables 1, 4 et 8 et identifiants de choix conservés", () => {
  for (const count of [1, 4, 8]) {
    const quiz = validStartQuiz(count);
    assert.equal(isValidQuizForStart(quiz), true);
    const parsed = parseSessionMessage(startMessage(quiz, `start-${count}`));
    assert.equal(parsed.type, "start");
    assert.equal(parsed.startId, `start-${count}`);
    assert.equal(parsed.quiz.questions.length, count);
    assert.deepEqual(parsed.quiz.questions[0].choiceIds, quiz.questions[0].choiceIds);
  }
});

test("L1 START : quiz, questions, métadonnées et choix invalides refusés", () => {
  const invalid = [
    null,
    { ...validStartQuiz(), title: "" },
    { ...validStartQuiz(), quizVersion: "mauvaise version" },
    { ...validStartQuiz(), questions: [] },
    { ...validStartQuiz(51) },
    { ...validStartQuiz(), questions: [{ q: "", choices: ["a", "b"], answer: 0, why: "Pourquoi." }] },
    { ...validStartQuiz(), questions: [{ q: "Q ?", choices: ["a"], answer: 0, why: "Pourquoi." }] },
    { ...validStartQuiz(), questions: [{ q: "Q ?", choices: ["a", "b"], answer: 2, why: "Pourquoi." }] },
    { ...validStartQuiz(), questions: [{ q: "Q ?", choices: ["a", "b"], answer: 0 }] },
    { ...validStartQuiz(), questions: [{ q: "Q ?", choices: ["a", " A ", "b"], answer: 0, why: "Pourquoi." }] },
    { ...validStartQuiz(), questions: [{ q: "Q ?", choices: ["1", "1.0", "b"], answer: 0, why: "Pourquoi." }] },
    { ...validStartQuiz(), questions: [{ q: "Q ?", choices: ["a", "b"], answer: 0, why: "Pourquoi.", choiceIds: ["unique"] }] },
    { ...validStartQuiz(), questions: [{ q: "Q ?", choices: ["a", "b"], answer: 0, why: "Pourquoi.", choiceIds: ["same", "same"] }] }
  ];
  for (const quiz of invalid) assert.equal(isValidQuizForStart(quiz), false);
  assert.equal(parseSessionMessage(startMessage(validStartQuiz(), "bad id")), null);
  const wrongVersion = startMessage();
  wrongVersion.startVersion = 2;
  assert.equal(parseSessionMessage(wrongVersion), null);
  const foreign = validStartQuiz();
  foreign.profileId = PROFILE_B;
  assert.equal(parseSessionMessage(startMessage(foreign)), null);
});

test("L1 START : origine, source, profil, rejeu et message inattendu refusés", () => {
  const parentWindow = { name: "parent" };
  const data = startMessage();
  const base = { parentWindow, origin: ORIGIN, profileId: PROFILE_A };
  assert.ok(acceptGameSessionMessage({ origin: ORIGIN, source: parentWindow, data }, base));
  assert.equal(acceptGameSessionMessage({ origin: "https://evil.example", source: parentWindow, data }, base), null);
  assert.equal(acceptGameSessionMessage({ origin: ORIGIN, source: { name: "other" }, data }, base), null);
  assert.equal(acceptGameSessionMessage({ origin: ORIGIN, source: parentWindow, data }, { ...base, profileId: PROFILE_B }), null);
  assert.equal(acceptGameSessionMessage({ origin: ORIGIN, source: parentWindow, data }, { ...base, gameActive: true }), null);
  assert.equal(acceptGameSessionMessage({ origin: ORIGIN, source: parentWindow, data }, { ...base, lastStartId: "start-1" }), null);
  assert.ok(acceptGameSessionMessage({ origin: ORIGIN, source: parentWindow, data }, { ...base, lastStartId: "start-0" }));
  const resume = createSessionMessage(SESSION_MESSAGE_TYPES.RESUME, PROFILE_A, { state: validState() });
  assert.equal(acceptGameSessionMessage({ origin: ORIGIN, source: parentWindow, data: resume }, { ...base, gameActive: true }), null);
});

test("L1 protocole natif : disponibilité HELLO et retour HOME strictement typés", () => {
  const hello = createSessionMessage(SESSION_MESSAGE_TYPES.HELLO, PROFILE_A, { ready: false });
  assert.equal(parseSessionMessage(hello).ready, false);
  assert.equal(parseSessionMessage(createSessionMessage(SESSION_MESSAGE_TYPES.HELLO, PROFILE_A, { ready: "oui" })), null);
  assert.equal(parseSessionMessage(createSessionMessage(SESSION_MESSAGE_TYPES.HOME, PROFILE_A)).type, "home");
});

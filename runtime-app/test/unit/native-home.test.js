import test from "node:test";
import assert from "node:assert/strict";
import {
  CERTIFIED_PROGRESSION_PREFIX,
  NATIVE_QUIZ_CACHE_PREFIX,
  validateCertifiedProgression,
  readCertifiedProjection,
  writeCertifiedProjection,
  normalizeQuizDocuments,
  groupQuizzesBySubject,
  readNativeQuizCache,
  writeNativeQuizCache
} from "../../src/native-home.js";

const PROFILE_A = "22222222-2222-4222-8222-222222222222";
const PROFILE_B = "44444444-4444-4444-8444-444444444444";

function memoryStorage() {
  const values = new Map();
  return {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: key => values.delete(key),
    values
  };
}

function progression() {
  return {
    schemaVersion: 1,
    metrics: { quiz: 3, days: 2, stars: 7 },
    badges: ["q1", "p1"],
    flame: { currentStreak: 4, lostDays: 0, activeToday: true, lastActivityDay: "2026-12-29" },
    currentProgress: { explored: 2, mastered: 1 }
  };
}

function quiz(count = 1) {
  return {
    id: "quiz-42",
    quizId: "quiz-42",
    quizVersion: "v1",
    title: "Quiz démo",
    subject: "Maths",
    level: "6e",
    best: null,
    questions: Array.from({ length: count }, (_, index) => ({
      q: `Question ${index + 1} ?`,
      choices: ["3", "4", "5"],
      answer: 1,
      why: "La bonne réponse est 4.",
      tip: "Compte.",
      choiceIds: [`q${index + 1}-a`, `q${index + 1}-b`, `q${index + 1}-c`]
    }))
  };
}

test("progression native : validation défensive et valeurs certifiées", () => {
  const validated = validateCertifiedProgression(progression());
  assert.deepEqual(validated.view, {
    stars: 7,
    badges: ["q1", "p1"],
    badgeCount: 2,
    currentStreak: 4,
    explored: 2,
    mastered: 1,
    quiz: 3,
    days: 2
  });
  const invalid = [
    null,
    { ...progression(), schemaVersion: 2 },
    { ...progression(), metrics: { stars: -1 } },
    { ...progression(), badges: ["q1", "q1"] },
    { ...progression(), flame: { currentStreak: "4" } },
    { ...progression(), currentProgress: { explored: "2", mastered: 1 } }
  ];
  for (const value of invalid) assert.equal(validateCertifiedProgression(value), null);
});

test("progression native : cache certifié, fraîcheur et refus de remplacement périmé", () => {
  const storage = memoryStorage();
  assert.equal(readCertifiedProjection(storage, PROFILE_A), null);
  assert.equal(writeCertifiedProjection(storage, PROFILE_A, progression(), { at: 100, revision: 2, payloadHash: "b" }), true);
  assert.equal(readCertifiedProjection(storage, PROFILE_A).view.stars, 7);
  assert.equal(writeCertifiedProjection(storage, PROFILE_A, { ...progression(), metrics: { stars: 999 } }, { at: 200, revision: 1, payloadHash: "a" }), false);
  assert.equal(readCertifiedProjection(storage, PROFILE_A).view.stars, 7);
  assert.equal(writeCertifiedProjection(storage, PROFILE_A, progression(), { at: 200, revision: 2, payloadHash: "c" }), false);
  storage.setItem(CERTIFIED_PROGRESSION_PREFIX + PROFILE_A, "{invalid");
  assert.equal(readCertifiedProjection(storage, PROFILE_A), null);
});

test("quiz natifs : documents réels validés, isolation et regroupement par matière", () => {
  const valid = quiz(4);
  const response = {
    documents: [
      { id: "etoiles", revision: 1, payload: { id: "etoiles", total: 999, badges: ["forged"] } },
      { id: "session-quiz", revision: 1, payload: { id: "session-quiz", status: "active" } },
      { id: "quiz-42", revision: 2, payload: { ...valid, profileId: PROFILE_A } },
      { id: "quiz-foreign", revision: 1, payload: { ...quiz(), id: "quiz-foreign", profileId: PROFILE_B } },
      { id: "quiz-invalid", revision: 1, payload: { ...quiz(), id: "quiz-invalid", questions: [] } },
      { id: "quiz-mismatch", revision: 1, payload: { ...quiz(), id: "another-id" } }
    ]
  };
  const normalized = normalizeQuizDocuments(response, PROFILE_A);
  assert.equal(normalized.quizzes.length, 1);
  assert.equal(normalized.invalidCount, 3);
  assert.deepEqual(normalized.quizzes[0].questions[0].choiceIds, valid.questions[0].choiceIds);
  assert.equal(JSON.stringify(normalized).includes("999"), false);
  assert.deepEqual(groupQuizzesBySubject(normalized.quizzes).map(([subject]) => subject), ["Maths"]);
  assert.throws(() => normalizeQuizDocuments({ documents: null }, PROFILE_A), TypeError);
});

test("quiz natifs : cache hors ligne validé et aucune donnée d’un autre profil", () => {
  const storage = memoryStorage();
  const quizzes = [quiz(1), { ...quiz(8), id: "quiz-8", quizId: "quiz-8", subject: "Français" }];
  assert.equal(writeNativeQuizCache(storage, PROFILE_A, quizzes, 100), true);
  assert.equal(readNativeQuizCache(storage, PROFILE_A).quizzes.length, 2);
  assert.equal(readNativeQuizCache(storage, PROFILE_B), null);
  assert.equal(writeNativeQuizCache(storage, PROFILE_A, [{ ...quiz(), profileId: PROFILE_B }], 200), false);
  storage.setItem(NATIVE_QUIZ_CACHE_PREFIX + PROFILE_A, JSON.stringify({ at: 300, quizzes: [{ id: "etoiles", total: 999 }] }));
  assert.equal(readNativeQuizCache(storage, PROFILE_A), null);
});

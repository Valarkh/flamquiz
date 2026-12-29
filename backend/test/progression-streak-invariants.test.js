import test from "node:test";
import assert from "node:assert/strict";
import { buildProgressionProjection } from "../src/progression.js";

const catalogue = [
  { lessonId: "6e.maths.nombres.calcul", subjectId: "Maths", chapterId: "Nombres", title: "Calcul" }
];

function attempt(attemptId, createdAt, overrides = {}) {
  return {
    attemptId,
    quizId: "quiz-" + attemptId,
    quizType: "photo",
    createdAt,
    outcome: { earnedPoints: 4, maxScore: 8 },
    stars: 0,
    newRecord: false,
    ...overrides
  };
}

test("multiple completions on one Paris pedagogical day advance the flame only once", () => {
  const projection = buildProgressionProjection({
    attempts: [
      attempt("a", "2026-03-10T08:00:00Z"),
      attempt("b", "2026-03-10T10:00:00Z", { quizType: "training" }),
      attempt("c", "2026-03-10T15:00:00Z", { quizType: "revision" }),
      attempt("d", "2026-03-10T22:30:00Z", { quizType: "bonus", outcome: { earnedPoints: 4, maxScore: 8 } })
    ],
    lessonCatalogue: catalogue,
    now: "2026-03-10T23:00:00Z"
  });
  assert.equal(projection.flame.currentStreak, 1);
  assert.equal(projection.flame.lostDays, 0);
  assert.equal(projection.flame.activeToday, true);
  assert.equal(projection.metrics.days, 1);
  assert.equal(projection.metrics.rev, 1);
});

test("same-day attempt input order cannot change the resulting flame projection", () => {
  const sameDay = [
    attempt("photo", "2026-03-10T12:00:00Z"),
    attempt("training", "2026-03-10T12:00:00Z", { quizType: "training" }),
    attempt("revision", "2026-03-10T12:00:00Z", { quizType: "revision" }),
    attempt("bonus", "2026-03-10T12:00:00Z", { quizType: "bonus", outcome: { earnedPoints: 4, maxScore: 8 } })
  ];
  const project = attempts => buildProgressionProjection({
    attempts,
    lessonCatalogue: catalogue,
    now: "2026-03-10T13:00:00Z"
  });
  const expected = project(sameDay);
  for (const permutation of [
    [...sameDay].reverse(),
    [sameDay[2], sameDay[0], sameDay[3], sameDay[1]],
    [sameDay[3], sameDay[1], sameDay[0], sameDay[2]]
  ]) {
    assert.deepEqual(project(permutation).flame, expected.flame);
    assert.deepEqual(project(permutation).metrics, expected.metrics);
  }
});

test("a missed full Paris day reduces the flame by exactly one, independent of UTC duration", () => {
  const projection = buildProgressionProjection({
    attempts: [
      attempt("day1", "2026-03-27T23:30:00Z"),
      attempt("day2", "2026-03-29T22:30:00Z")
    ],
    lessonCatalogue: catalogue,
    now: "2026-03-29T23:00:00Z"
  });
  assert.equal(projection.flame.currentStreak, 1);
  assert.equal(projection.flame.lostDays, 1);
  assert.equal(projection.flame.activeToday, true);
});

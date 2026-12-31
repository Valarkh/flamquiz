import test from "node:test";
import assert from "node:assert/strict";
import { buildProgressionProjection } from "../src/progression.js";

const catalogue = [{ lessonId: "6e.maths.nombres.calcul", subjectId: "Maths", chapterId: "Nombres", title: "Calcul" }];
function attempt(id, date, overrides = {}) {
  return { attemptId: id, quizId: "quiz-" + id, quizType: "photo", createdAt: date, outcome: { earnedPoints: 4, maxScore: 8 }, stars: 0, newRecord: false, ...overrides };
}

test("multiple completions on one Paris day do not create a daily series", () => {
  const p = buildProgressionProjection({ attempts: [attempt("a", "2026-03-10T08:00:00Z"), attempt("b", "2026-03-10T10:00:00Z", { quizType: "training" }), attempt("c", "2026-03-10T15:00:00Z", { quizType: "revision" }), attempt("d", "2026-03-10T22:30:00Z", { quizType: "bonus", outcome: { earnedPoints: 4, maxScore: 8 } })], lessonCatalogue: catalogue, now: "2026-03-10T22:45:00Z" });
  assert.equal(p.flame.currentStreak, 0);
  assert.equal(p.flame.lostDays, 0);
  assert.equal(p.flame.activeToday, true);
  assert.equal(p.metrics.days, 1);
  assert.equal(p.metrics.rev, 1);
});
test("same-day input order cannot change activity projection", () => {
  const a = [attempt("photo", "2026-03-10T12:00:00Z"), attempt("training", "2026-03-10T12:00:00Z", { quizType: "training" }), attempt("revision", "2026-03-10T12:00:00Z", { quizType: "revision" }), attempt("bonus", "2026-03-10T12:00:00Z", { quizType: "bonus", outcome: { earnedPoints: 4, maxScore: 8 } })];
  const project = x => buildProgressionProjection({ attempts: x, lessonCatalogue: catalogue, now: "2026-03-10T13:00:00Z" });
  const expected = project(a);
  for (const order of [[...a].reverse(), [a[2], a[0], a[3], a[1]], [a[3], a[1], a[0], a[2]]]) {
    assert.deepEqual(project(order).flame, expected.flame);
    assert.deepEqual(project(order).metrics, expected.metrics);
  }
});
test("a missed full Paris day causes no reward loss", () => {
  const p = buildProgressionProjection({ attempts: [attempt("day1", "2026-03-27T23:30:00Z"), attempt("day2", "2026-03-29T22:30:00Z")], lessonCatalogue: catalogue, now: "2026-03-29T23:00:00Z" });
  assert.equal(p.flame.currentStreak, 0);
  assert.equal(p.flame.lostDays, 0);
  assert.equal(p.flame.activeToday, true);
  assert.equal(p.flame.lastActivityDay, "2026-03-30");
});

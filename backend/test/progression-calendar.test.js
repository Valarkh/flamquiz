import test from "node:test";
import assert from "node:assert/strict";
import { buildProgressionProjection } from "../src/progression.js";

const catalogue = [];
function attempt(attemptId, createdAt, overrides = {}) {
  return { attemptId, quizId: "quiz-calendar", quizType: "photo", createdAt,
    outcome: { earnedPoints: 1, maxScore: 2 }, stars: 0, newRecord: false, ...overrides };
}

test("Paris spring DST transition follows local calendar days, not 24-hour durations", () => {
  const p = buildProgressionProjection({ attempts: [attempt("before", "2026-03-29T00:30:00Z"), attempt("after", "2026-03-29T22:30:00Z")], lessonCatalogue: catalogue, now: "2026-03-29T23:00:00Z" });
  assert.equal(p.metrics.days, 2); assert.equal(p.flame.currentStreak, 0); assert.equal(p.flame.lostDays, 0); assert.equal(p.flame.lastActivityDay, "2026-03-30");
});

test("Paris autumn DST transition follows local calendar days, not 24-hour durations", () => {
  const p = buildProgressionProjection({ attempts: [attempt("before", "2026-10-24T22:30:00Z"), attempt("after", "2026-10-25T23:30:00Z")], lessonCatalogue: catalogue, now: "2026-10-25T23:45:00Z" });
  assert.equal(p.metrics.days, 2); assert.equal(p.flame.currentStreak, 0); assert.equal(p.flame.lostDays, 0); assert.equal(p.flame.lastActivityDay, "2026-10-26");
});

test("configured timezone, not host timezone, defines pedagogical days", () => {
  const attempts = [attempt("early", "2026-03-29T00:30:00Z"), attempt("late", "2026-03-29T22:30:00Z")];
  const paris = buildProgressionProjection({ attempts, lessonCatalogue: catalogue, now: "2026-03-29T23:00:00Z" });
  const utc = buildProgressionProjection({ attempts, lessonCatalogue: catalogue, timeZone: "UTC", now: "2026-03-29T23:00:00Z" });
  assert.equal(paris.metrics.days, 2); assert.equal(utc.metrics.days, 1);
  assert.equal(paris.flame.lastActivityDay, "2026-03-30"); assert.equal(utc.flame.lastActivityDay, "2026-03-29");
  assert.equal(paris.flame.currentStreak, 0); assert.equal(utc.flame.currentStreak, 0);
});

test("invalid IANA timezones fail explicitly", () => {
  assert.throws(() => buildProgressionProjection({ attempts: [], lessonCatalogue: catalogue, timeZone: "Mars/Olympus_Mons", now: "2026-01-01T12:00:00Z" }), RangeError);
});

test("the repeated autumn hour remains one pedagogical day", () => {
  const p = buildProgressionProjection({ attempts: [attempt("first", "2026-10-25T00:30:00Z"), attempt("second", "2026-10-25T01:30:00Z")], lessonCatalogue: catalogue, now: "2026-10-25T02:00:00Z" });
  assert.equal(p.metrics.days, 1); assert.equal(p.flame.currentStreak, 0); assert.equal(p.flame.lastActivityDay, "2026-10-25");
});

test("multiple attempts on one local day do not create a series", () => {
  const p = buildProgressionProjection({ attempts: [attempt("morning", "2026-04-10T07:00:00Z"), attempt("afternoon", "2026-04-10T16:00:00Z"), attempt("evening", "2026-04-10T20:00:00Z")], lessonCatalogue: catalogue, now: "2026-04-10T21:00:00Z" });
  assert.equal(p.metrics.days, 1); assert.equal(p.flame.currentStreak, 0); assert.equal(p.flame.lostDays, 0);
});

test("lesson current best keeps its score at 29 local days and resets at exactly 30", () => {
  const lessons = [{ lessonId: "lesson.calendar.reset", subjectId: "Maths", chapterId: "calendar", title: "Calendrier" }];
  const first = attempt("first", "2026-01-01T12:00:00Z", { quizType: "training", lessonId: lessons[0].lessonId, outcome: { earnedPoints: 6, maxScore: 8 } });
  const day29 = attempt("day29", "2026-01-30T12:00:00Z", { quizType: "training", lessonId: lessons[0].lessonId, outcome: { earnedPoints: 2, maxScore: 8 } });
  const day30 = attempt("day30", "2026-01-31T12:00:00Z", { quizType: "training", lessonId: lessons[0].lessonId, outcome: { earnedPoints: 2, maxScore: 8 } });
  const before = buildProgressionProjection({ attempts: [first, day29], lessonCatalogue: lessons, now: "2026-01-30T13:00:00Z" });
  const after = buildProgressionProjection({ attempts: [first, day30], lessonCatalogue: lessons, now: "2026-01-31T13:00:00Z" });
  assert.equal(before.lessons[0].currentBest, 6); assert.equal(before.lessons[0].everBest, 6);
  assert.equal(after.lessons[0].currentBest, 2); assert.equal(after.lessons[0].everBest, 6);
});

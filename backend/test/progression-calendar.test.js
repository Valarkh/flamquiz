import test from "node:test";
import assert from "node:assert/strict";
import { buildProgressionProjection } from "../src/progression.js";

const catalogue = [];

function attempt(attemptId, createdAt, overrides = {}) {
  return {
    attemptId,
    quizId: "quiz-calendar",
    quizType: "photo",
    createdAt,
    outcome: { earnedPoints: 1, maxScore: 2 },
    stars: 0,
    newRecord: false,
    ...overrides
  };
}

test("Paris spring DST transition follows local calendar days, not 24-hour durations", () => {
  const projection = buildProgressionProjection({
    attempts: [
      attempt("before", "2026-03-29T00:30:00.000Z"),
      attempt("after", "2026-03-29T22:30:00.000Z")
    ],
    lessonCatalogue: catalogue,
    now: "2026-03-29T23:00:00.000Z"
  });

  assert.equal(projection.metrics.days, 2);
  assert.equal(projection.flame.currentStreak, 2);
  assert.equal(projection.flame.activeToday, true);
  assert.equal(projection.flame.lastActivityDay, "2026-03-30");
});

test("Paris autumn DST transition follows local calendar days, not 24-hour durations", () => {
  const projection = buildProgressionProjection({
    attempts: [
      attempt("before", "2026-10-24T22:30:00.000Z"),
      attempt("after", "2026-10-25T23:30:00.000Z")
    ],
    lessonCatalogue: catalogue,
    now: "2026-10-25T23:45:00.000Z"
  });

  assert.equal(projection.metrics.days, 2);
  assert.equal(projection.flame.currentStreak, 2);
  assert.equal(projection.flame.activeToday, true);
  assert.equal(projection.flame.lastActivityDay, "2026-10-26");
});

test("the configured timezone, rather than the host timezone, defines pedagogical days", () => {
  const attempts = [
    attempt("early", "2026-03-29T00:30:00.000Z"),
    attempt("late", "2026-03-29T22:30:00.000Z")
  ];

  const paris = buildProgressionProjection({
    attempts, lessonCatalogue: catalogue, now: "2026-03-29T23:00:00.000Z"
  });
  const utc = buildProgressionProjection({
    attempts, lessonCatalogue: catalogue, timeZone: "UTC", now: "2026-03-29T23:00:00.000Z"
  });

  assert.equal(paris.metrics.days, 2);
  assert.equal(utc.metrics.days, 1);
  assert.equal(paris.flame.currentStreak, 2);
  assert.equal(utc.flame.currentStreak, 1);
});

test("invalid IANA timezones fail explicitly instead of falling back to host time", () => {
  assert.throws(() => buildProgressionProjection({
    attempts: [],
    lessonCatalogue: catalogue,
    timeZone: "Mars/Olympus_Mons",
    now: "2026-01-01T12:00:00.000Z"
  }), RangeError);
});

test("the repeated autumn hour remains one pedagogical day", () => {
  const projection = buildProgressionProjection({
    attempts: [
      attempt("first-0230", "2026-10-25T00:30:00.000Z"),
      attempt("second-0230", "2026-10-25T01:30:00.000Z")
    ],
    lessonCatalogue: catalogue,
    now: "2026-10-25T02:00:00.000Z"
  });

  assert.equal(projection.metrics.days, 1);
  assert.equal(projection.flame.currentStreak, 1);
  assert.equal(projection.flame.activeToday, true);
  assert.equal(projection.flame.lastActivityDay, "2026-10-25");
});

test("multiple attempts on one local day do not inflate the flame streak", () => {
  const projection = buildProgressionProjection({
    attempts: [
      attempt("morning", "2026-04-10T07:00:00.000Z"),
      attempt("afternoon", "2026-04-10T16:00:00.000Z"),
      attempt("evening", "2026-04-10T20:00:00.000Z")
    ],
    lessonCatalogue: catalogue,
    now: "2026-04-10T21:00:00.000Z"
  });

  assert.equal(projection.metrics.days, 1);
  assert.equal(projection.flame.currentStreak, 1);
  assert.equal(projection.flame.activeToday, true);
});

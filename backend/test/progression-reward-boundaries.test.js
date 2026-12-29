import test from "node:test";
import assert from "node:assert/strict";
import { buildProgressionProjection } from "../src/progression.js";

function attempt(overrides = {}) {
  return {
    attemptId: "attempt-1",
    quizId: "quiz-1",
    quizType: "photo",
    createdAt: "2026-01-01T12:00:00.000Z",
    outcome: { earnedPoints: 6, maxScore: 8 },
    stars: 0,
    newRecord: false,
    ...overrides
  };
}

function project(attempts, options = {}) {
  return buildProgressionProjection({
    attempts,
    lessonCatalogue: [],
    now: options.now ?? "2026-03-15T12:00:00.000Z",
    ...options
  });
}

test("permanently acquired badges survive a projection where no badge is currently eligible", () => {
  const projection = project([], { acquiredBadges: ["q1", "j5", "not-a-real-badge"] });
  assert.deepEqual(projection.eligibleBadges, []);
  assert.deepEqual(projection.acquiredBadges, ["q1", "j5"]);
  assert.deepEqual(projection.badges, ["q1", "j5"]);
});

test("revision personalization tiers change only at their exact unique-day thresholds", () => {
  const cases = [
    { days: 0, avatar: 0, color: 0 },
    { days: 1, avatar: 1, color: 0 },
    { days: 2, avatar: 1, color: 1 },
    { days: 3, avatar: 2, color: 1 },
    { days: 4, avatar: 2, color: 1 },
    { days: 5, avatar: 2, color: 2 },
    { days: 6, avatar: 2, color: 2 },
    { days: 7, avatar: 3, color: 2 },
    { days: 9, avatar: 3, color: 2 },
    { days: 10, avatar: 3, color: 3 },
    { days: 13, avatar: 3, color: 3 },
    { days: 14, avatar: 4, color: 3 },
    { days: 19, avatar: 4, color: 3 },
    { days: 20, avatar: 4, color: 4 },
    { days: 29, avatar: 4, color: 4 },
    { days: 30, avatar: 5, color: 4 }
  ];

  for (const expected of cases) {
    const attempts = Array.from({ length: expected.days }, (_, index) =>
      attempt({
        attemptId: "revision-" + index,
        quizType: "revision",
        createdAt: new Date(Date.UTC(2026, 0, 1 + index, 12)).toISOString()
      })
    );
    const projection = project(attempts);
    assert.equal(projection.metrics.rev, expected.days, "revision days at " + expected.days);
    assert.equal(projection.personalization.avatarRevisionTier, expected.avatar,
      "avatar tier at " + expected.days);
    assert.equal(projection.personalization.colorRevisionTier, expected.color,
      "color tier at " + expected.days);
  }
});

test("multiple revision attempts on one pedagogical day advance tiers only once", () => {
  const projection = project([
    attempt({ attemptId: "revision-a", quizType: "revision", createdAt: "2026-01-01T08:00:00Z" }),
    attempt({ attemptId: "revision-b", quizType: "revision", createdAt: "2026-01-01T20:00:00Z" })
  ]);
  assert.equal(projection.metrics.rev, 1);
  assert.deepEqual(projection.revisionDays, ["2026-01-01"]);
  assert.equal(projection.personalization.avatarRevisionTier, 1);
  assert.equal(projection.personalization.colorRevisionTier, 0);
});

test("acquired badges are deduplicated and returned in canonical catalogue order", () => {
  const projection = project([], { acquiredBadges: ["j5", "q1", "j5", "q1"] });
  assert.deepEqual(projection.acquiredBadges, ["q1", "j5"]);
  assert.deepEqual(projection.badges, ["q1", "j5"]);
});

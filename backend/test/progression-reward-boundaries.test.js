import test from "node:test";
import assert from "node:assert/strict";
import { buildProgressionProjection } from "../src/progression.js";

function attempt(overrides = {}) {
  return { attemptId: "attempt-1", quizId: "quiz-1", quizType: "photo", createdAt: "2026-01-01T12:00:00Z", outcome: { earnedPoints: 6, maxScore: 8 }, stars: 0, newRecord: false, ...overrides };
}
function project(attempts, options = {}) {
  return buildProgressionProjection({ attempts, lessonCatalogue: [], now: options.now ?? "2026-03-15T12:00:00Z", ...options });
}

test("permanently acquired badges survive projections with no currently eligible badges", () => {
  const p = project([], { acquiredBadges: ["q1", "j5", "not-a-real-badge"] });
  assert.deepEqual(p.eligibleBadges, []);
  assert.deepEqual(p.acquiredBadges, ["q1", "j5"]);
  assert.deepEqual(p.badges, ["q1", "j5"]);
});
test("revision days remain historical without unlocking personalization tiers", () => {
  const cases = [{ days: 0 }, { days: 1 }, { days: 2 }, { days: 3 }, { days: 4 }, { days: 5 }, { days: 6 }, { days: 7 }, { days: 9 }, { days: 10 }, { days: 13 }, { days: 14 }, { days: 19 }, { days: 20 }, { days: 29 }, { days: 30 }];
  for (const x of cases) {
    const attempts = Array.from({ length: x.days }, (_, i) => attempt({ attemptId: "r" + i, quizType: "revision", createdAt: new Date(Date.UTC(2026, 0, 1 + i, 12)).toISOString() }));
    const p = project(attempts);
    assert.equal(p.metrics.rev, x.days);
    assert.equal(p.revisionDays.length, x.days);
    assert.equal(p.personalization.avatarRevisionTier, 0);
    assert.equal(p.personalization.colorRevisionTier, 0);
  }
});
test("multiple revision attempts on one pedagogical day retain a single historical day", () => {
  const p = project([attempt({ attemptId: "a", quizType: "revision", createdAt: "2026-01-01T08:00:00Z" }), attempt({ attemptId: "b", quizType: "revision", createdAt: "2026-01-01T20:00:00Z" })]);
  assert.equal(p.metrics.rev, 1);
  assert.deepEqual(p.revisionDays, ["2026-01-01"]);
  assert.equal(p.personalization.avatarRevisionTier, 0);
  assert.equal(p.personalization.colorRevisionTier, 0);
});
test("acquired badges are deduplicated and returned in canonical order", () => {
  const p = project([], { acquiredBadges: ["j5", "q1", "j5", "q1"] });
  assert.deepEqual(p.acquiredBadges, ["q1", "j5"]);
  assert.deepEqual(p.badges, ["q1", "j5"]);
});

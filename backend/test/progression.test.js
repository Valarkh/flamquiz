import test from "node:test";
import assert from "node:assert/strict";
import { buildProgressionProjection } from "../src/progression.js";

const catalogue = [
  { lessonId: "seconde.maths.algebre.calcul-litteral", subjectId: "Maths", chapterId: "algebre", title: "Calcul littéral" },
  { lessonId: "seconde.francais.style.figures", subjectId: "Français", chapterId: "style", title: "Figures de style" }
];

function attempt(overrides = {}) {
  return {
    attemptId: "attempt-1",
    quizId: "quiz-1",
    quizType: "photo",
    createdAt: "2026-01-01T12:00:00.000Z",
    outcome: { earnedPoints: 6, maxScore: 8 },
    stars: 2,
    newRecord: false,
    ...overrides
  };
}

test("empty profile produces a zero projection and no unlocked badges", () => {
  const projection = buildProgressionProjection({
    attempts: [],
    lessonCatalogue: catalogue,
    now: "2026-01-01T12:00:00.000Z"
  });
  assert.equal(projection.metrics.quiz, 0);
  assert.equal(projection.metrics.stars, 0);
  assert.deepEqual(projection.badges, []);
  assert.equal(projection.flame.currentStreak, 0);
  assert.equal(projection.lessons.length, 2);
});

test("photo counters exclude training, revision and bonus attempts", () => {
  const projection = buildProgressionProjection({
    attempts: [
      attempt({ attemptId: "p1", createdAt: "2026-01-01T12:00:00Z", stars: 1 }),
      attempt({ attemptId: "p2", createdAt: "2026-01-02T12:00:00Z", stars: 0, newRecord: true }),
      attempt({ attemptId: "t1", quizType: "training", lessonId: catalogue[0].lessonId, createdAt: "2026-01-02T13:00:00Z", stars: 0 }),
      attempt({ attemptId: "r1", quizType: "revision", createdAt: "2026-01-02T14:00:00Z", stars: 0 }),
      attempt({ attemptId: "b1", quizType: "bonus", createdAt: "2026-01-02T15:00:00Z", stars: 0 })
    ],
    lessonCatalogue: catalogue,
    now: "2026-01-02T16:00:00Z"
  });
  assert.equal(projection.metrics.quiz, 2);
  assert.equal(projection.metrics.days, 2);
  assert.equal(projection.metrics.perfect, 0);
  assert.equal(projection.metrics.up, 1);
  assert.equal(projection.metrics.stars, 1);
  assert.equal(projection.metrics.rev, 1);
  assert.ok(projection.badges.includes("q1"));
  assert.ok(projection.badges.includes("r1"));
});

test("Paris day boundaries are used consistently for daily revisions and photo days", () => {
  const projection = buildProgressionProjection({
    attempts: [
      attempt({ attemptId: "a", createdAt: "2026-01-01T23:30:00Z" }),
      attempt({ attemptId: "b", createdAt: "2026-01-02T00:30:00Z", quizType: "revision", stars: 0 })
    ],
    lessonCatalogue: catalogue,
    now: "2026-01-02T01:00:00Z"
  });
  assert.equal(projection.metrics.days, 1);
  assert.equal(projection.metrics.rev, 1);
  assert.equal(projection.flame.currentStreak, 1);
  assert.equal(projection.flame.activeToday, true);
});

test("lesson progress requires a stable lessonId and never matches by title", () => {
  const projection = buildProgressionProjection({
    attempts: [
      attempt({ attemptId: "training", quizType: "training", lessonId: catalogue[0].lessonId, subjectId: "Maths", createdAt: "2026-01-01T12:00:00Z" }),
      attempt({ attemptId: "photo", quizType: "photo", lessonId: null, subjectId: "Maths", title: "Calcul littéral", createdAt: "2026-01-01T13:00:00Z" })
    ],
    lessonCatalogue: catalogue,
    now: "2026-01-01T14:00:00Z"
  });
  const lesson = projection.lessons.find(item => item.lessonId === catalogue[0].lessonId);
  assert.equal(lesson.currentBest, 6);
  assert.equal(lesson.everBest, 6);
  assert.equal(projection.metrics.explored, 1);
  assert.equal(projection.metrics.maths, 1);
  assert.equal(projection.metrics.quiz, 1);
});

test("current lesson best resets after 30 days while historical badge eligibility remains", () => {
  const projection = buildProgressionProjection({
    attempts: [
      attempt({ attemptId: "first", quizType: "training", lessonId: catalogue[0].lessonId, createdAt: "2026-01-01T12:00:00Z", outcome: { earnedPoints: 6, maxScore: 8 }, stars: 0 }),
      attempt({ attemptId: "later", quizType: "training", lessonId: catalogue[0].lessonId, createdAt: "2026-02-01T12:00:00Z", outcome: { earnedPoints: 2, maxScore: 8 }, stars: 0 })
    ],
    lessonCatalogue: catalogue,
    now: "2026-02-01T13:00:00Z"
  });
  const lesson = projection.lessons.find(item => item.lessonId === catalogue[0].lessonId);
  assert.equal(lesson.currentBest, 2);
  assert.equal(lesson.everBest, 6);
  assert.equal(lesson.explored, true);
  assert.equal(lesson.mastered, true);
});

test("a qualifying bonus restores missed flame days but does not count as a photo quiz", () => {
  const projection = buildProgressionProjection({
    attempts: [
      attempt({ attemptId: "day1", createdAt: "2026-01-01T12:00:00Z", stars: 0 }),
      attempt({ attemptId: "day2", createdAt: "2026-01-02T12:00:00Z", stars: 0 }),
      attempt({ attemptId: "bonus", quizType: "bonus", createdAt: "2026-01-05T12:00:00Z", outcome: { earnedPoints: 4, maxScore: 8 }, stars: 0 })
    ],
    lessonCatalogue: catalogue,
    now: "2026-01-05T13:00:00Z"
  });
  assert.equal(projection.flame.currentStreak, 3);
  assert.equal(projection.flame.lostDays, 0);
  assert.equal(projection.metrics.quiz, 2);
});

test("duplicate lesson identifiers and invalid timestamps are rejected", () => {
  assert.throws(() => buildProgressionProjection({
    attempts: [],
    lessonCatalogue: [catalogue[0], catalogue[0]],
    now: "2026-01-01T12:00:00Z"
  }), /unique/);
  assert.throws(() => buildProgressionProjection({
    attempts: [attempt({ createdAt: "not-a-date" })],
    lessonCatalogue: catalogue,
    now: "2026-01-01T12:00:00Z"
  }), /timestamp/);
});

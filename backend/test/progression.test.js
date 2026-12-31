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
  assert.deepEqual(projection.eligibleBadges, []);
  assert.deepEqual(projection.badges, []);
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
  assert.equal(projection.flame.currentStreak, 0);
  assert.equal(projection.flame.lostDays, 0);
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

test("current lesson best resets after 30 days; badge basis is explicit (M165 arbitration)", () => {
  const attempts = [
    attempt({ attemptId: "first", quizType: "training", lessonId: catalogue[0].lessonId, createdAt: "2026-01-01T12:00:00Z", outcome: { earnedPoints: 6, maxScore: 8 }, stars: 0 }),
    attempt({ attemptId: "later", quizType: "training", lessonId: catalogue[0].lessonId, createdAt: "2026-02-01T12:00:00Z", outcome: { earnedPoints: 2, maxScore: 8 }, stars: 0 })
  ];
  const historical = buildProgressionProjection({ attempts, lessonCatalogue: catalogue, now: "2026-02-01T13:00:00Z" });
  const lesson = historical.lessons.find(item => item.lessonId === catalogue[0].lessonId);
  assert.equal(lesson.currentBest, 2);
  assert.equal(lesson.everBest, 6);
  // Défaut M165 = comportement historique documenté (stars.done avec reset 30 jours) :
  // la leçon n'est plus comptée comme explorée/maîtrisée après un reset sous les seuils.
  assert.equal(historical.badgeBasis, "current");
  assert.equal(lesson.explored, false);
  assert.equal(lesson.mastered, false);
  // Base "ever" (moteur préparatoire) conservée sur option, soumise à arbitrage produit.
  const ever = buildProgressionProjection({ attempts, lessonCatalogue: catalogue, now: "2026-02-01T13:00:00Z", badgeBasis: "ever" });
  const everLesson = ever.lessons.find(item => item.lessonId === catalogue[0].lessonId);
  assert.equal(everLesson.explored, true);
  assert.equal(everLesson.mastered, true);
});

test("lesson badges follow the selected basis: e3 after resets (current vs ever)", () => {
  const threeLessons = [
    { lessonId: "6e.maths.a", subjectId: "Maths", chapterId: "c", title: "A" },
    { lessonId: "6e.maths.b", subjectId: "Maths", chapterId: "c", title: "B" },
    { lessonId: "6e.maths.c", subjectId: "Maths", chapterId: "c", title: "C" }
  ];
  const attempts = [
    attempt({ attemptId: "a1", quizType: "training", lessonId: "6e.maths.a", createdAt: "2026-01-01T12:00:00Z", outcome: { earnedPoints: 6, maxScore: 8 }, stars: 0 }),
    attempt({ attemptId: "b1", quizType: "training", lessonId: "6e.maths.b", createdAt: "2026-01-01T13:00:00Z", outcome: { earnedPoints: 6, maxScore: 8 }, stars: 0 }),
    attempt({ attemptId: "a2", quizType: "training", lessonId: "6e.maths.a", createdAt: "2026-03-01T12:00:00Z", outcome: { earnedPoints: 1, maxScore: 8 }, stars: 0 }),
    attempt({ attemptId: "b2", quizType: "training", lessonId: "6e.maths.b", createdAt: "2026-03-01T13:00:00Z", outcome: { earnedPoints: 1, maxScore: 8 }, stars: 0 }),
    attempt({ attemptId: "c1", quizType: "training", lessonId: "6e.maths.c", createdAt: "2026-03-02T12:00:00Z", outcome: { earnedPoints: 6, maxScore: 8 }, stars: 0 })
  ];
  const current = buildProgressionProjection({ attempts, lessonCatalogue: threeLessons, now: "2026-03-02T13:00:00Z" });
  assert.equal(current.metrics.explored, 1, "historique : seules les leçons au meilleur score courant >= 4 comptent");
  assert.ok(!current.eligibleBadges.includes("e3"));
  assert.ok(!current.badges.includes("e3"));
  const ever = buildProgressionProjection({ attempts, lessonCatalogue: threeLessons, now: "2026-03-02T13:00:00Z", badgeBasis: "ever" });
  assert.equal(ever.metrics.explored, 3);
  assert.ok(ever.eligibleBadges.includes("e3"));
  assert.ok(!ever.badges.includes("e3"), "un éligible n'est pas présenté comme acquis");
  assert.throws(() => buildProgressionProjection({ attempts: [], lessonCatalogue: threeLessons, badgeBasis: "autre" }), /badgeBasis/);
});

test("a bonus neither restores a series nor counts as a photo quiz", () => {
  const projection = buildProgressionProjection({
    attempts: [
      attempt({ attemptId: "day1", createdAt: "2026-01-01T12:00:00Z", stars: 0 }),
      attempt({ attemptId: "day2", createdAt: "2026-01-02T12:00:00Z", stars: 0 }),
      attempt({ attemptId: "bonus", quizType: "bonus", createdAt: "2026-01-05T12:00:00Z", outcome: { earnedPoints: 4, maxScore: 8 }, stars: 0 })
    ],
    lessonCatalogue: catalogue,
    now: "2026-01-05T13:00:00Z"
  });
  assert.equal(projection.flame.currentStreak, 0);
  assert.equal(projection.flame.lostDays, 0);
  assert.equal(projection.flame.lastActivityDay, "2026-01-05");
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

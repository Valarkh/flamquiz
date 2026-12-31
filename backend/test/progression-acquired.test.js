// M165.1 — L1 : badges acquis permanents, éligibilité courante, absence de rétro-attribution everBest.
import test from "node:test";
import assert from "node:assert/strict";
import { buildProgressionProjection, BADGE_IDS } from "../src/progression.js";

const catalogue = [
  { lessonId: "6e.maths.a", subjectId: "Maths", chapterId: "c", title: "A" },
  { lessonId: "6e.maths.b", subjectId: "Maths", chapterId: "c", title: "B" },
  { lessonId: "6e.maths.c", subjectId: "Maths", chapterId: "c", title: "C" }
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

test("L1 acquired : un badge acquis reste projeté même sans activité éligible", () => {
  const projection = buildProgressionProjection({
    attempts: [],
    lessonCatalogue: catalogue,
    acquiredBadges: ["q1", "e3"],
    now: "2026-06-01T12:00:00Z"
  });
  assert.ok(projection.badges.includes("q1"), "badge acquis conservé sans nouvelle activité");
  assert.ok(projection.badges.includes("e3"));
  assert.deepEqual(projection.eligibleBadges, [], "rien d'éligible sans tentatives");
  assert.deepEqual(projection.acquiredBadges, ["e3", "q1"].sort((a, b) => BADGE_IDS.indexOf(a) - BADGE_IDS.indexOf(b)));
});

test("L1 acquired : reset 30 jours sans perte du badge acquis (arbitrage 1)", () => {
  const attempts = [
    attempt({ attemptId: "a1", quizType: "training", lessonId: "6e.maths.a", createdAt: "2026-01-01T12:00:00Z", outcome: { earnedPoints: 8, maxScore: 8 }, stars: 0 }),
    attempt({ attemptId: "b1", quizType: "training", lessonId: "6e.maths.b", createdAt: "2026-01-01T13:00:00Z", outcome: { earnedPoints: 8, maxScore: 8 }, stars: 0 }),
    attempt({ attemptId: "c1", quizType: "training", lessonId: "6e.maths.c", createdAt: "2026-01-01T14:00:00Z", outcome: { earnedPoints: 8, maxScore: 8 }, stars: 0 }),
    // Rejeux après 40 jours avec un score faible : la progression courante reset.
    attempt({ attemptId: "a2", quizType: "training", lessonId: "6e.maths.a", createdAt: "2026-02-10T12:00:00Z", outcome: { earnedPoints: 1, maxScore: 8 }, stars: 0 }),
    attempt({ attemptId: "b2", quizType: "training", lessonId: "6e.maths.b", createdAt: "2026-02-10T13:00:00Z", outcome: { earnedPoints: 1, maxScore: 8 }, stars: 0 }),
    attempt({ attemptId: "c2", quizType: "training", lessonId: "6e.maths.c", createdAt: "2026-02-10T14:00:00Z", outcome: { earnedPoints: 1, maxScore: 8 }, stars: 0 })
  ];
  const projection = buildProgressionProjection({
    attempts,
    lessonCatalogue: catalogue,
    acquiredBadges: ["e3"],
    now: "2026-02-10T15:00:00Z"
  });
  assert.equal(projection.metrics.explored, 0, "progression courante resetée sous le seuil");
  assert.ok(!projection.eligibleBadges.includes("e3"), "e3 n'est plus éligible courant");
  assert.ok(projection.badges.includes("e3"), "e3 acquis reste acquis définitivement");
});

test("L1 acquired : aucune attribution rétroactive sur la seule base everBest", () => {
  const attempts = [
    attempt({ attemptId: "a1", quizType: "training", lessonId: "6e.maths.a", createdAt: "2026-01-01T12:00:00Z", outcome: { earnedPoints: 8, maxScore: 8 }, stars: 0 }),
    attempt({ attemptId: "b1", quizType: "training", lessonId: "6e.maths.b", createdAt: "2026-01-01T13:00:00Z", outcome: { earnedPoints: 8, maxScore: 8 }, stars: 0 }),
    attempt({ attemptId: "c1", quizType: "training", lessonId: "6e.maths.c", createdAt: "2026-01-01T14:00:00Z", outcome: { earnedPoints: 8, maxScore: 8 }, stars: 0 }),
    attempt({ attemptId: "a2", quizType: "training", lessonId: "6e.maths.a", createdAt: "2026-02-10T12:00:00Z", outcome: { earnedPoints: 1, maxScore: 8 }, stars: 0 }),
    attempt({ attemptId: "b2", quizType: "training", lessonId: "6e.maths.b", createdAt: "2026-02-10T13:00:00Z", outcome: { earnedPoints: 1, maxScore: 8 }, stars: 0 }),
    attempt({ attemptId: "c2", quizType: "training", lessonId: "6e.maths.c", createdAt: "2026-02-10T14:00:00Z", outcome: { earnedPoints: 1, maxScore: 8 }, stars: 0 })
  ];
  // Jamais acquis (parcours hors complétion serveur) et plus éligible courant :
  // everBest vaut 8 partout mais aucun badge ne doit apparaître rétroactivement.
  const projection = buildProgressionProjection({
    attempts,
    lessonCatalogue: catalogue,
    acquiredBadges: [],
    now: "2026-02-10T15:00:00Z"
  });
  assert.ok(projection.lessons.every(lesson => lesson.everBest === 8), "everBest élevé partout");
  assert.ok(!projection.badges.includes("e3"), "pas de rétro-attribution everBest");
  assert.ok(!projection.badges.includes("em"));
  assert.ok(!projection.badges.includes("ea"));
});

test("L1 acquired : les badges inconnus ou dupliqués sont ignorés, ordre catalogue stable", () => {
  const projection = buildProgressionProjection({
    attempts: [attempt({ outcome: { earnedPoints: 8, maxScore: 8 } })],
    lessonCatalogue: catalogue,
    acquiredBadges: ["q1", "q1", "inconnu", "p1"],
    now: "2026-01-01T13:00:00Z"
  });
  assert.deepEqual(projection.acquiredBadges, ["q1", "p1"].sort((a, b) => BADGE_IDS.indexOf(a) - BADGE_IDS.indexOf(b)));
  assert.ok(projection.badges.includes("p1"), "acquis historique conservé");
  assert.deepEqual(projection.eligibleBadges, []);
  assert.ok(!projection.badges.includes("inconnu"));
  assert.deepEqual(projection.badges, [...projection.badges].sort((a, b) => BADGE_IDS.indexOf(a) - BADGE_IDS.indexOf(b)), "ordre BADGE_IDS");
});

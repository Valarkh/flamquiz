import test from "node:test";
import assert from "node:assert/strict";
import { buildProgressionProjection, BADGE_IDS } from "../src/progression.js";
import { calculateRewardStars } from "../src/completions.js";

const LESSONS = Array.from({ length: 33 }, (_, index) => ({
  lessonId: `6e.maths.chapitre.lecon-${index + 1}`,
  subjectId: index < 10 ? "Maths" : index < 17 ? "Français" : "Histoire",
  chapterId: "chapitre",
  title: `Leçon ${index + 1}`
}));

function attempt(overrides = {}) {
  return {
    attemptId: "attempt-1",
    quizId: "quiz-1",
    quizType: "photo",
    createdAt: "2026-01-01T12:00:00.000Z",
    outcome: { earnedPoints: 8, maxScore: 8 },
    stars: 3,
    newRecord: true,
    ...overrides
  };
}

function project(attempts, options = {}) {
  return buildProgressionProjection({
    attempts,
    lessonCatalogue: LESSONS,
    now: options.now ?? "2026-03-15T12:00:00.000Z",
    ...options
  });
}

test("M176 — volume, jours, records, étoiles et révisions ne débloquent aucun nouveau badge", () => {
  const attempts = [
    ...Array.from({ length: 60 }, (_, index) => attempt({
      attemptId: `photo-${index}`,
      createdAt: new Date(Date.UTC(2026, 0, 1 + (index % 40), 12)).toISOString()
    })),
    ...Array.from({ length: 35 }, (_, index) => attempt({
      attemptId: `revision-${index}`,
      quizType: "revision",
      createdAt: new Date(Date.UTC(2026, 0, 1 + index, 13)).toISOString()
    }))
  ];
  const projection = project(attempts, { now: "2026-02-15T12:00:00.000Z" });
  assert.equal(projection.metrics.quiz, 60);
  assert.equal(projection.metrics.days, 40);
  assert.equal(projection.metrics.rev, 35);
  assert.deepEqual(projection.eligibleBadges, []);
  assert.deepEqual(projection.badges, []);
  assert.deepEqual(projection.personalization, { avatarRevisionTier: 0, colorRevisionTier: 0 });
  assert.equal(projection.flame.currentStreak, 0);
  assert.equal(projection.flame.lostDays, 0);
});

test("M176 — tous les badges historiques acquis restent présents sans nouvelle éligibilité", () => {
  const historical = BADGE_IDS.filter(id => !["e3", "em", "ef", "ea", "ex"].includes(id));
  const projection = project([], { acquiredBadges: [...historical, "e3"] });
  assert.deepEqual(projection.eligibleBadges, []);
  assert.deepEqual(projection.acquiredBadges, [...historical, "e3"].sort((a, b) => BADGE_IDS.indexOf(a) - BADGE_IDS.indexOf(b)));
  assert.deepEqual(projection.badges, projection.acquiredBadges);
});

test("M176 — les cinq récompenses pédagogiques et leurs seuils existants sont conservés", () => {
  const attempts = LESSONS.map((lesson, index) => attempt({
    attemptId: `lesson-${index}`,
    quizType: "training",
    lessonId: lesson.lessonId,
    subjectId: lesson.subjectId,
    outcome: { earnedPoints: 6, maxScore: 8 },
    stars: 0,
    newRecord: false
  }));
  const projection = project(attempts);
  assert.equal(projection.metrics.explored, 33);
  assert.equal(projection.metrics.maths, 10);
  assert.equal(projection.metrics.fr, 7);
  assert.equal(projection.metrics.mastered, 33);
  assert.deepEqual(projection.eligibleBadges, ["e3", "em", "ef", "ea", "ex"]);
  assert.deepEqual(projection.acquiredBadges, []);
  assert.deepEqual(projection.badges, [], "un éligible n'est pas présenté comme déjà acquis");
});

test("M176 — les tentatives répétées ne gonflent ni la maîtrise ni les badges de leçon", () => {
  const repeated = Array.from({ length: 50 }, (_, index) => attempt({
    attemptId: `repeat-${index}`,
    quizType: "training",
    lessonId: LESSONS[0].lessonId,
    outcome: { earnedPoints: 0, maxScore: 8 },
    stars: 0,
    newRecord: false
  }));
  const withoutProgress = project(repeated);
  assert.equal(withoutProgress.lessons[0].attempts, 50);
  assert.equal(withoutProgress.metrics.explored, 0);
  assert.equal(withoutProgress.metrics.mastered, 0);
  assert.deepEqual(withoutProgress.eligibleBadges, []);

  const withOneMasteredLesson = project([
    attempt({
      attemptId: "mastered-once",
      quizType: "training",
      lessonId: LESSONS[0].lessonId,
      outcome: { earnedPoints: 6, maxScore: 8 },
      stars: 0,
      newRecord: false
    }),
    ...repeated
  ]);
  assert.equal(withOneMasteredLesson.lessons[0].attempts, 51);
  assert.equal(withOneMasteredLesson.metrics.explored, 1);
  assert.equal(withOneMasteredLesson.metrics.mastered, 1);
  assert.deepEqual(withOneMasteredLesson.eligibleBadges, []);
});

test("M176 — interruption et inactivité ne retirent aucun acquis et ne créent aucune perte", () => {
  const attempts = LESSONS.slice(0, 3).map((lesson, index) => attempt({
    attemptId: `before-interruption-${index}`,
    quizType: "training",
    lessonId: lesson.lessonId,
    outcome: { earnedPoints: 6, maxScore: 8 },
    stars: 0,
    newRecord: false,
    createdAt: "2026-01-01T12:00:00.000Z"
  }));
  const projection = project(attempts, {
    now: "2026-03-15T12:00:00.000Z",
    acquiredBadges: ["q1", "j5", "e3"]
  });
  assert.deepEqual(projection.acquiredBadges, ["q1", "j5", "e3"]);
  assert.deepEqual(projection.badges, ["q1", "j5", "e3"]);
  assert.equal(projection.flame.currentStreak, 0);
  assert.equal(projection.flame.lostDays, 0);
});

test("M176 — aucune nouvelle étoile automatique pour présence, score, record ou répétition", () => {
  const cases = [
    { percent: 0, earnedPoints: 0, previousBestEarnedPoints: null },
    { percent: 100, earnedPoints: 8, previousBestEarnedPoints: null },
    { percent: 100, earnedPoints: 8, previousBestEarnedPoints: 6, dailyRewardAlreadyGranted: true },
    { percent: 90, earnedPoints: 9, previousBestEarnedPoints: 8 },
    { bonus: true, percent: 100, earnedPoints: 8, previousBestEarnedPoints: 2 }
  ];
  for (const input of cases) {
    const first = calculateRewardStars(input);
    const repeated = calculateRewardStars(input);
    assert.equal(first.stars, 0);
    assert.equal(first.recordBonus, false);
    assert.deepEqual(repeated, first);
  }
  assert.equal(calculateRewardStars(cases[3]).newRecord, true, "le record reste une donnée historique, pas une récompense");
});

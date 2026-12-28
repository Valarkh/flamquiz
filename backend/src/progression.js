/**
 * Server-side pedagogical projection.
 *
 * Pure deterministic engine: callers must pass only attempts verified by the
 * backend and metadata read from immutable quiz_versions. Never pass client
 * progress, client timestamps, stars, badges or scores as authority.
 *
 * The caller supplies the stable lesson catalogue for the profile's class.
 * Attempts without an explicit lessonId are deliberately excluded from
 * lesson progress (photo quizzes must not be assigned to a lesson by title).
 */

const BADGE_IDS = Object.freeze([
  "q1", "q10", "q50", "j5", "j30", "p1", "p10", "u1", "u10",
  "s25", "s100", "r1", "r10", "r30", "e3", "em", "ef", "ea", "ex"
]);

const AVATAR_REVISION_THRESHOLDS = Object.freeze([0, 1, 3, 7, 14, 30]);
const COLOR_REVISION_THRESHOLDS = Object.freeze([0, 2, 5, 10, 20]);
const DEFAULT_TIME_ZONE = "Europe/Paris";
const DAY_MS = 86_400_000;

function assert(condition, message) {
  if (!condition) throw new TypeError(message);
}

function timestamp(value, label) {
  const result = value instanceof Date ? value.getTime() : new Date(value).getTime();
  assert(Number.isFinite(result), label + " must be a valid timestamp");
  return result;
}

function dayKey(value, timeZone) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(new Date(value));
  const fields = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return fields.year + "-" + fields.month + "-" + fields.day;
}

function dayNumber(key) {
  const [year, month, day] = key.split("-").map(Number);
  return Date.UTC(year, month - 1, day) / DAY_MS;
}

function uniqueDays(values) {
  return [...new Set(values)].sort();
}

function lessonCatalogIndex(catalogue) {
  assert(Array.isArray(catalogue), "lessonCatalogue must be an array");
  const index = new Map();
  for (const lesson of catalogue) {
    assert(lesson && typeof lesson === "object", "lesson catalogue entry is invalid");
    assert(typeof lesson.lessonId === "string" && /^[A-Za-z0-9._:-]{1,128}$/.test(lesson.lessonId),
      "lessonId must be an explicit stable identifier");
    assert(!index.has(lesson.lessonId), "lessonId must be unique in the catalogue");
    index.set(lesson.lessonId, {
      lessonId: lesson.lessonId,
      subjectId: typeof lesson.subjectId === "string" ? lesson.subjectId : "",
      chapterId: typeof lesson.chapterId === "string" ? lesson.chapterId : "",
      title: typeof lesson.title === "string" ? lesson.title : lesson.lessonId
    });
  }
  return index;
}

function normalizeAttempt(input, timeZone) {
  assert(input && typeof input === "object", "attempt is invalid");
  const outcome = input.outcome && typeof input.outcome === "object" ? input.outcome : input;
  const earnedPoints = Number(outcome.earnedPoints);
  const maxScore = Number(outcome.maxScore);
  assert(Number.isSafeInteger(earnedPoints) && earnedPoints >= 0, "attempt earnedPoints is invalid");
  assert(Number.isSafeInteger(maxScore) && maxScore > 0 && earnedPoints <= maxScore,
    "attempt maxScore is invalid");
  const createdAtMs = timestamp(input.createdAt, "attempt createdAt");
  const quizType = ["photo", "training", "revision", "bonus"].includes(input.quizType)
    ? input.quizType : "photo";
  return {
    attemptId: typeof input.attemptId === "string" ? input.attemptId : "",
    quizId: typeof input.quizId === "string" ? input.quizId : "",
    lessonId: typeof input.lessonId === "string" ? input.lessonId : null,
    quizType,
    subjectId: typeof input.subjectId === "string" ? input.subjectId
      : typeof input.subject === "string" ? input.subject : "",
    chapterId: typeof input.chapterId === "string" ? input.chapterId : "",
    createdAt: new Date(createdAtMs).toISOString(),
    createdAtMs,
    day: dayKey(createdAtMs, timeZone),
    earnedPoints,
    maxScore,
    stars: Number.isSafeInteger(input.stars) && input.stars >= 0 ? input.stars : 0,
    newRecord: input.newRecord === true,
    recoveryBonus: quizType === "bonus" && earnedPoints * 2 >= maxScore
  };
}

function buildLessonProgress(attempts, catalogue) {
  const progress = new Map();
  for (const attempt of attempts) {
    if (attempt.quizType !== "training" || !attempt.lessonId || !catalogue.has(attempt.lessonId)) continue;
    const previous = progress.get(attempt.lessonId);
    const gap = previous ? dayNumber(attempt.day) - dayNumber(previous.lastDay) : null;
    // Historical behaviour: a lesson's current best is reset when it is
    // attempted again after 30 or more days; badges remain earned once reached.
    const currentBest = !previous || gap >= 30
      ? attempt.earnedPoints
      : Math.max(previous.currentBest, attempt.earnedPoints);
    progress.set(attempt.lessonId, {
      lessonId: attempt.lessonId,
      currentBest,
      everBest: Math.max(previous?.everBest ?? 0, attempt.earnedPoints),
      attempts: (previous?.attempts ?? 0) + 1,
      lastDay: attempt.day,
      lastAttemptAt: attempt.createdAt
    });
  }

  return [...catalogue.values()].map(lesson => {
    const value = progress.get(lesson.lessonId);
    return {
      ...lesson,
      currentBest: value?.currentBest ?? 0,
      everBest: value?.everBest ?? 0,
      attempts: value?.attempts ?? 0,
      lastAttemptAt: value?.lastAttemptAt ?? null,
      explored: (value?.everBest ?? 0) >= 4,
      mastered: (value?.everBest ?? 0) >= 6
    };
  });
}

function buildFlame(attempts, nowDay) {
  let streak = 0;
  let lostDays = 0;
  let lastDay = null;

  for (const attempt of attempts) {
    const day = attempt.day;
    const gap = lastDay === null ? 1 : dayNumber(day) - dayNumber(lastDay);
    const done = gap === 0;
    const current = Math.max(0, streak - Math.max(0, gap - 1));
    const lost = lostDays + streak - current;
    streak = current + (done ? 0 : 1) + (attempt.recoveryBonus ? lost : 0);
    lostDays = attempt.recoveryBonus ? 0 : lost;
    lastDay = day;
  }

  if (lastDay === null) {
    return { currentStreak: 0, lostDays: 0, lastActivityDay: null, activeToday: false };
  }

  const gap = dayNumber(nowDay) - dayNumber(lastDay);
  const currentStreak = Math.max(0, streak - Math.max(0, gap - 1));
  return {
    currentStreak,
    lostDays: lostDays + streak - currentStreak,
    lastActivityDay: lastDay,
    activeToday: gap === 0
  };
}

/**
 * @param {object} input
 * @param {Array<object>} input.attempts Verified server attempts joined to
 *   immutable quiz_versions and reward_events. Required fields:
 *   createdAt, quizType, outcome.{earnedPoints,maxScore}; optional lessonId,
 *   subjectId, chapterId, stars, newRecord, quizId.
 * @param {Array<object>} input.lessonCatalogue Stable class-specific entries:
 *   { lessonId, subjectId, chapterId, title }.
 * @param {string} [input.timeZone] IANA zone used for pedagogical days.
 * @param {Date|string|number} [input.now] Projection clock; inject in tests.
 * @param {"current"|"ever"} [input.badgeBasis] Lesson badge eligibility basis.
 *   "current" (default) reproduces the documented historical behaviour: badges use
 *   stars.done, i.e. the current best reset when a lesson is replayed after 30 days.
 *   "ever" uses the all-time best (prepared engine behaviour); switching the default
 *   to "ever" is a PRODUCT decision requiring owner arbitration (M165 report).
 * @param {Array<string>} [input.acquiredBadges] Badge ids permanently acquired server-side
 *   (flamquiz.profile_badges). M165.1 arbitration: an acquired badge is NEVER withdrawn,
 *   even when the current progression resets; no badge is granted retroactively from
 *   everBest alone. Projected badges = acquired (persistent) ∪ currently eligible.
 */
export function buildProgressionProjection({
  attempts,
  lessonCatalogue,
  timeZone = DEFAULT_TIME_ZONE,
  now = new Date(),
  badgeBasis = "current",
  acquiredBadges = []
}) {
  assert(Array.isArray(attempts), "attempts must be an array");
  assert(badgeBasis === "current" || badgeBasis === "ever", "badgeBasis must be \"current\" or \"ever\"");
  assert(Array.isArray(acquiredBadges), "acquiredBadges must be an array");
  const acquired = new Set(acquiredBadges.filter(id => BADGE_IDS.includes(id)));
  // Validate the timezone up front rather than silently falling back to host time.
  new Intl.DateTimeFormat("en", { timeZone }).format(new Date(0));
  const catalogue = lessonCatalogIndex(lessonCatalogue);
  const normalized = attempts.map(attempt => normalizeAttempt(attempt, timeZone))
    .sort((a, b) => a.createdAtMs - b.createdAtMs || a.attemptId.localeCompare(b.attemptId));
  const nowDay = dayKey(timestamp(now, "now"), timeZone);

  const photo = normalized.filter(attempt => attempt.quizType === "photo");
  const revisionDays = uniqueDays(normalized.filter(attempt => attempt.quizType === "revision").map(a => a.day));
  const photoDays = uniqueDays(photo.map(attempt => attempt.day));
  const perfect = photo.filter(attempt => attempt.earnedPoints === attempt.maxScore).length;
  const newRecords = photo.filter(attempt => attempt.newRecord).length;
  const starsTotal = normalized.reduce((total, attempt) => total + attempt.stars, 0);
  // Base d'éligibilité des badges leçons : "current" reproduit stars.done historique
  // (meilleur score courant, remis au score de la tentative après 30 jours sans pratique),
  // "ever" conserve le meilleur score de tous les temps (comportement du moteur préparatoire).
  const basisBest = lesson => badgeBasis === "ever" ? lesson.everBest : lesson.currentBest;
  const lessons = buildLessonProgress(normalized, catalogue).map(lesson => ({
    ...lesson,
    explored: basisBest(lesson) >= 4,
    mastered: basisBest(lesson) >= 6
  }));
  const explored = lessons.filter(lesson => basisBest(lesson) >= 4);
  const mastered = lessons.filter(lesson => basisBest(lesson) >= 6);
  const currentlyExplored = lessons.filter(lesson => lesson.currentBest >= 4);
  const currentlyMastered = lessons.filter(lesson => lesson.currentBest >= 6);
  const maths = explored.filter(lesson => lesson.subjectId === "Maths").length;
  const french = explored.filter(lesson => lesson.subjectId === "Français").length;
  const flame = buildFlame(normalized, nowDay);

  const metrics = {
    quiz: photo.length,
    days: photoDays.length,
    perfect,
    up: newRecords,
    stars: starsTotal,
    rev: revisionDays.length,
    explored: explored.length,
    maths,
    fr: french,
    mastered: mastered.length
  };
  const thresholds = [
    ["q1", "quiz", 1], ["q10", "quiz", 10], ["q50", "quiz", 50],
    ["j5", "days", 5], ["j30", "days", 30],
    ["p1", "perfect", 1], ["p10", "perfect", 10],
    ["u1", "up", 1], ["u10", "up", 10],
    ["s25", "stars", 25], ["s100", "stars", 100],
    ["r1", "rev", 1], ["r10", "rev", 10], ["r30", "rev", 30],
    ["e3", "explored", 3], ["em", "maths", 10], ["ef", "fr", 7],
    ["ea", "explored", 33], ["ex", "mastered", 33]
  ];
  const eligibleBadges = thresholds.filter(([, metric, threshold]) => metrics[metric] >= threshold)
    .map(([id]) => id);
  // M165.1 — badges projetés : acquis persistants (permanents) ∪ éligibles courants.
  // L Acquisition est persistée à chaque complétion (completions.js), dans la même transaction.
  const badges = BADGE_IDS.filter(id => acquired.has(id) || eligibleBadges.includes(id));

  return {
    schemaVersion: 1,
    timeZone,
    asOfDay: nowDay,
    badgeBasis,
    metrics,
    eligibleBadges,
    acquiredBadges: BADGE_IDS.filter(id => acquired.has(id)),
    currentProgress: {
      explored: currentlyExplored.length,
      maths: currentlyExplored.filter(lesson => lesson.subjectId === "Maths").length,
      fr: currentlyExplored.filter(lesson => lesson.subjectId === "Français").length,
      mastered: currentlyMastered.length
    },
    badges,
    flame,
    revisionDays,
    personalization: {
      avatarRevisionTier: AVATAR_REVISION_THRESHOLDS.filter(value => metrics.rev >= value).length - 1,
      colorRevisionTier: COLOR_REVISION_THRESHOLDS.filter(value => metrics.rev >= value).length - 1
    },
    lessons
  };
}

export { BADGE_IDS, DEFAULT_TIME_ZONE };

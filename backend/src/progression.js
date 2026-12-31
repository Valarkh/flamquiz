import { BADGE_IDS, PEDAGOGICAL_BADGE_THRESHOLDS } from "../../runtime/src/reward-policy.js";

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
    newRecord: input.newRecord === true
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

function buildActivityMarker(attempts, nowDay) {
  const lastActivityDay = attempts.length > 0 ? attempts[attempts.length - 1].day : null;
  return {
    currentStreak: 0,
    lostDays: 0,
    lastActivityDay,
    activeToday: lastActivityDay === nowDay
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
 *   everBest alone.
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
  const flame = buildActivityMarker(normalized, nowDay);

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
  const eligibleBadges = PEDAGOGICAL_BADGE_THRESHOLDS
    .filter(([, metric, threshold]) => metrics[metric] >= threshold)
    .map(([id]) => id);
  const persistentBadges = BADGE_IDS.filter(id => acquired.has(id));
  const badges = [...persistentBadges];

  return {
    schemaVersion: 1,
    timeZone,
    asOfDay: nowDay,
    badgeBasis,
    metrics,
    eligibleBadges,
    acquiredBadges: persistentBadges,
    currentProgress: {
      explored: currentlyExplored.length,
      maths: currentlyExplored.filter(lesson => lesson.subjectId === "Maths").length,
      fr: currentlyExplored.filter(lesson => lesson.subjectId === "Français").length,
      mastered: currentlyMastered.length
    },
    badges,
    flame,
    revisionDays,
    personalization: { avatarRevisionTier: 0, colorRevisionTier: 0 },
    lessons
  };
}

export { BADGE_IDS, DEFAULT_TIME_ZONE };

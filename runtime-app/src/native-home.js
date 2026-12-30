import { isValidQuizForStart } from "../../runtime/src/session-protocol.js";
import { buildCatalogueTree } from "./catalogue-roadmap-primitives.js";

export const CERTIFIED_PROGRESSION_PREFIX = "flamquiz.certified-progression.";
export const NATIVE_QUIZ_CACHE_PREFIX = "flamquiz.native-quizzes.";
export const NATIVE_CATALOGUE_CACHE_PREFIX = "flamquiz.native-catalogue.";

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function nonNegativeInteger(value) {
  return Number.isSafeInteger(value) && value >= 0;
}

function validProfileId(profileId) {
  return typeof profileId === "string" && /^[A-Za-z0-9._:-]{1,128}$/.test(profileId);
}

function validTimestamp(value) {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

const BADGE_IDS = Object.freeze([
  "q1", "q10", "q50", "j5", "j30", "p1", "p10", "u1", "u10",
  "s25", "s100", "r1", "r10", "r30", "e3", "em", "ef", "ea", "ex"
]);
const METRIC_KEYS = Object.freeze(["quiz", "days", "perfect", "up", "stars", "rev", "explored", "maths", "fr", "mastered"]);
const PROGRESSION_KEYS = Object.freeze([
  "schemaVersion", "timeZone", "asOfDay", "badgeBasis", "metrics", "eligibleBadges",
  "acquiredBadges", "currentProgress", "badges", "flame", "revisionDays", "personalization", "lessons"
]);

function exactKeys(value, expected) {
  return isRecord(value)
    && Object.keys(value).sort().join(",") === [...expected].sort().join(",");
}

function validDay(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T00:00:00.000Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function validIsoTimestamp(value) {
  if (typeof value !== "string") return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString() === value;
}

function validBadgeList(value) {
  return Array.isArray(value)
    && value.every(id => typeof id === "string" && BADGE_IDS.includes(id))
    && new Set(value).size === value.length;
}

function validTimeZone(value) {
  if (typeof value !== "string" || value.length < 1 || value.length > 128) return false;
  try {
    new Intl.DateTimeFormat("en", { timeZone: value }).format(new Date(0));
    return true;
  } catch {
    return false;
  }
}

export function validateCertifiedProgression(progression) {
  if (!exactKeys(progression, PROGRESSION_KEYS) || progression.schemaVersion !== 1) return null;
  if (!validTimeZone(progression.timeZone) || !validDay(progression.asOfDay)
    || !["current", "ever"].includes(progression.badgeBasis)) return null;

  if (!exactKeys(progression.metrics, METRIC_KEYS)
    || METRIC_KEYS.some(key => !nonNegativeInteger(progression.metrics[key]))) return null;
  const metrics = progression.metrics;
  if (metrics.perfect > metrics.quiz || metrics.up > metrics.quiz || metrics.days > metrics.quiz
    || metrics.mastered > metrics.explored || metrics.maths + metrics.fr > metrics.explored) return null;

  const currentKeys = ["explored", "maths", "fr", "mastered"];
  if (!exactKeys(progression.currentProgress, currentKeys)
    || currentKeys.some(key => !nonNegativeInteger(progression.currentProgress[key]))) return null;
  const current = progression.currentProgress;
  if (current.mastered > current.explored || current.maths + current.fr > current.explored) return null;

  const flameKeys = ["currentStreak", "lostDays", "lastActivityDay", "activeToday"];
  if (!exactKeys(progression.flame, flameKeys)
    || !nonNegativeInteger(progression.flame.currentStreak)
    || !nonNegativeInteger(progression.flame.lostDays)
    || (progression.flame.lastActivityDay !== null && !validDay(progression.flame.lastActivityDay))
    || typeof progression.flame.activeToday !== "boolean") return null;
  if ((progression.flame.lastActivityDay === null && progression.flame.activeToday)
    || (progression.flame.activeToday && progression.flame.lastActivityDay !== progression.asOfDay)
    || (progression.flame.activeToday && progression.flame.currentStreak < 1)) return null;

  if (!Array.isArray(progression.revisionDays)
    || progression.revisionDays.some((day, index) => !validDay(day)
      || (index > 0 && progression.revisionDays[index - 1] >= day))
    || metrics.rev !== progression.revisionDays.length) return null;

  const personalizationKeys = ["avatarRevisionTier", "colorRevisionTier"];
  if (!exactKeys(progression.personalization, personalizationKeys)
    || !nonNegativeInteger(progression.personalization.avatarRevisionTier)
    || progression.personalization.avatarRevisionTier > 5
    || !nonNegativeInteger(progression.personalization.colorRevisionTier)
    || progression.personalization.colorRevisionTier > 4) return null;

  if (!validBadgeList(progression.eligibleBadges)
    || !validBadgeList(progression.acquiredBadges)
    || !validBadgeList(progression.badges)) return null;
  const eligible = new Set(progression.eligibleBadges);
  const acquired = new Set(progression.acquiredBadges);
  const expectedBadges = BADGE_IDS.filter(id => eligible.has(id) || acquired.has(id));
  if (progression.badges.join(",") !== expectedBadges.join(",")) return null;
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
  const expectedEligible = thresholds.filter(([, metric, threshold]) => metrics[metric] >= threshold).map(([id]) => id);
  if (progression.eligibleBadges.join(",") !== expectedEligible.join(",")) return null;

  if (!Array.isArray(progression.lessons)) return null;
  const lessonKeys = ["lessonId", "subjectId", "chapterId", "title", "currentBest", "everBest", "attempts", "lastAttemptAt", "explored", "mastered"];
  const lessonIds = new Set();
  for (const lesson of progression.lessons) {
    if (!exactKeys(lesson, lessonKeys)
      || typeof lesson.lessonId !== "string" || !/^[A-Za-z0-9._:-]{1,128}$/.test(lesson.lessonId)
      || lessonIds.has(lesson.lessonId)
      || typeof lesson.subjectId !== "string" || lesson.subjectId.length > 128
      || typeof lesson.chapterId !== "string" || lesson.chapterId.length > 128
      || typeof lesson.title !== "string" || lesson.title.length > 256
      || !nonNegativeInteger(lesson.currentBest) || !nonNegativeInteger(lesson.everBest)
      || lesson.currentBest > lesson.everBest || !nonNegativeInteger(lesson.attempts)
      || (lesson.lastAttemptAt !== null && !validIsoTimestamp(lesson.lastAttemptAt))
      || typeof lesson.explored !== "boolean" || typeof lesson.mastered !== "boolean") return null;
    if ((lesson.attempts === 0 && (lesson.currentBest !== 0 || lesson.everBest !== 0 || lesson.lastAttemptAt !== null))
      || (lesson.attempts > 0 && lesson.lastAttemptAt === null)) return null;
    const basis = progression.badgeBasis === "ever" ? lesson.everBest : lesson.currentBest;
    if (lesson.explored !== (basis >= 4) || lesson.mastered !== (basis >= 6)) return null;
    lessonIds.add(lesson.lessonId);
  }
  const exploredLessons = progression.lessons.filter(lesson => lesson.explored);
  const masteredLessons = progression.lessons.filter(lesson => lesson.mastered);
  const currentExplored = progression.lessons.filter(lesson => lesson.currentBest >= 4);
  const currentMastered = progression.lessons.filter(lesson => lesson.currentBest >= 6);
  if (metrics.explored !== exploredLessons.length
    || metrics.mastered !== masteredLessons.length
    || metrics.maths !== exploredLessons.filter(lesson => lesson.subjectId === "Maths").length
    || metrics.fr !== exploredLessons.filter(lesson => lesson.subjectId === "Français").length
    || current.explored !== currentExplored.length
    || current.mastered !== currentMastered.length
    || current.maths !== currentExplored.filter(lesson => lesson.subjectId === "Maths").length
    || current.fr !== currentExplored.filter(lesson => lesson.subjectId === "Français").length) return null;

  return {
    progression: clone(progression),
    view: {
      stars: metrics.stars,
      badges: [...progression.badges],
      badgeCount: progression.badges.length,
      currentStreak: progression.flame.currentStreak,
      explored: current.explored,
      mastered: current.mastered,
      quiz: metrics.quiz,
      days: metrics.days
    }
  };
}

export function readCertifiedProjection(storage, profileId) {
  if (!validProfileId(profileId)) return null;
  try {
    const raw = storage?.getItem(CERTIFIED_PROGRESSION_PREFIX + profileId);
    if (!raw) return null;
    const envelope = JSON.parse(raw);
    if (!isRecord(envelope) || !validTimestamp(envelope.at)) return null;
    const validated = validateCertifiedProgression(envelope.progression);
    if (!validated) return null;
    return {
      ...validated,
      at: envelope.at,
      revision: nonNegativeInteger(envelope.revision) ? envelope.revision : null,
      payloadHash: typeof envelope.payloadHash === "string" ? envelope.payloadHash : null
    };
  } catch {
    return null;
  }
}

export function writeCertifiedProjection(storage, profileId, progression, { at = Date.now(), revision = null, payloadHash = null } = {}) {
  if (!validProfileId(profileId) || !validTimestamp(at)) return false;
  if (revision !== null && !nonNegativeInteger(revision)) return false;
  if (payloadHash !== null && typeof payloadHash !== "string") return false;
  const validated = validateCertifiedProgression(progression);
  if (!validated) return false;
  try {
    const key = CERTIFIED_PROGRESSION_PREFIX + profileId;
    const raw = storage?.getItem(key);
    if (raw) {
      const current = JSON.parse(raw);
      if (isRecord(current) && validateCertifiedProgression(current.progression)) {
        if (nonNegativeInteger(current.revision) && nonNegativeInteger(revision)) {
          if (current.revision > revision) return false;
          if (current.revision === revision) return false;
        }
        if (validTimestamp(current.at) && current.at >= at) return false;
      }
    }
    storage?.setItem(key, JSON.stringify({
      at,
      progression: validated.progression,
      ...(revision !== null ? { revision } : {}),
      ...(payloadHash !== null ? { payloadHash } : {})
    }));
    return true;
  } catch {
    return false;
  }
}

export function normalizeQuizDocuments(response, profileId) {
  if (!validProfileId(profileId) || !isRecord(response) || !Array.isArray(response.documents)) {
    throw new TypeError("Invalid profile documents response");
  }
  const quizzes = [];
  let invalidCount = 0;
  for (const document of response.documents) {
    if (!isRecord(document) || typeof document.id !== "string" || !isRecord(document.payload)) {
      invalidCount += 1;
      continue;
    }
    const payload = document.payload;
    if (document.id === "etoiles" || document.id === "session-quiz" || !Array.isArray(payload.questions)) continue;
    if (payload.profileId !== undefined && payload.profileId !== profileId) {
      invalidCount += 1;
      continue;
    }
    if (payload.id !== undefined && String(payload.id) !== document.id) {
      invalidCount += 1;
      continue;
    }
    const quiz = { ...clone(payload), id: payload.id ?? document.id };
    if (!isValidQuizForStart(quiz)) {
      invalidCount += 1;
      continue;
    }
    quizzes.push(quiz);
  }
  quizzes.sort((left, right) => String(right.id).localeCompare(String(left.id)));
  return { quizzes, invalidCount };
}

export function groupQuizzesBySubject(quizzes) {
  const groups = new Map();
  for (const quiz of quizzes) {
    const subject = typeof quiz.subject === "string" && quiz.subject.trim() ? quiz.subject.trim() : "Autres quiz";
    if (!groups.has(subject)) groups.set(subject, []);
    groups.get(subject).push(quiz);
  }
  return [...groups.entries()].sort(([left], [right]) => left.localeCompare(right, "fr"));
}

export function readNativeQuizCache(storage, profileId) {
  if (!validProfileId(profileId)) return null;
  try {
    const raw = storage?.getItem(NATIVE_QUIZ_CACHE_PREFIX + profileId);
    if (!raw) return null;
    const envelope = JSON.parse(raw);
    if (!isRecord(envelope) || !validTimestamp(envelope.at) || !Array.isArray(envelope.quizzes)) return null;
    if (envelope.quizzes.some(quiz => !isRecord(quiz)
      || (quiz.profileId !== undefined && quiz.profileId !== profileId)
      || !isValidQuizForStart(quiz))) return null;
    return { quizzes: clone(envelope.quizzes), at: envelope.at };
  } catch {
    return null;
  }
}

export function writeNativeQuizCache(storage, profileId, quizzes, at = Date.now()) {
  if (!validProfileId(profileId) || !validTimestamp(at) || !Array.isArray(quizzes)) return false;
  if (quizzes.some(quiz => !isRecord(quiz)
    || (quiz.profileId !== undefined && quiz.profileId !== profileId)
    || !isValidQuizForStart(quiz))) return false;
  try {
    const key = NATIVE_QUIZ_CACHE_PREFIX + profileId;
    const raw = storage?.getItem(key);
    if (raw) {
      const current = JSON.parse(raw);
      if (isRecord(current) && validTimestamp(current.at) && current.at >= at) return false;
    }
    storage?.setItem(key, JSON.stringify({ at, quizzes: clone(quizzes) }));
    return true;
  } catch {
    return false;
  }
}

function validCatalogueLevel(level) {
  return level === "6e" || level === "Seconde";
}

export function normalizeCatalogueResponse(response, profileId, expectedLevel) {
  if (!validProfileId(profileId) || !validCatalogueLevel(expectedLevel) || !isRecord(response) || response.ok !== true) {
    throw new TypeError("Invalid catalogue response");
  }
  const catalogue = response.catalogue;
  if (!isRecord(catalogue) || catalogue.profileId !== profileId || catalogue.level !== expectedLevel
    || catalogue.contentAvailability !== "referenced" || !Array.isArray(catalogue.lessons)) {
    throw new TypeError("Invalid catalogue scope");
  }
  const tree = buildCatalogueTree(catalogue.lessons, { level: expectedLevel });
  if (tree.invalidCount !== 0 || tree.lessonCount !== catalogue.lessons.length) {
    throw new TypeError("Invalid canonical catalogue");
  }
  return {
    catalogue: {
      profileId,
      level: expectedLevel,
      contentAvailability: "referenced",
      lessons: catalogue.lessons.map(lesson => ({
        lessonId: lesson.lessonId,
        level: lesson.level,
        subjectId: lesson.subjectId,
        chapterId: lesson.chapterId,
        title: lesson.title
      }))
    }
  };
}

export function readNativeCatalogueCache(storage, profileId, level) {
  if (!validProfileId(profileId) || !validCatalogueLevel(level)) return null;
  try {
    const raw = storage?.getItem(`${NATIVE_CATALOGUE_CACHE_PREFIX}${profileId}.${level}`);
    if (!raw) return null;
    const envelope = JSON.parse(raw);
    if (!isRecord(envelope) || !validTimestamp(envelope.at)) return null;
    const normalized = normalizeCatalogueResponse({ ok: true, catalogue: envelope }, profileId, level);
    return { ...normalized.catalogue, at: envelope.at };
  } catch {
    return null;
  }
}

export function writeNativeCatalogueCache(storage, profileId, catalogue, at = Date.now()) {
  if (!storage || typeof storage.getItem !== "function" || typeof storage.setItem !== "function"
    || !validProfileId(profileId) || !validTimestamp(at) || !isRecord(catalogue)) return false;
  let normalized;
  try {
    normalized = normalizeCatalogueResponse({ ok: true, catalogue }, profileId, catalogue.level).catalogue;
  } catch {
    return false;
  }
  try {
    const key = `${NATIVE_CATALOGUE_CACHE_PREFIX}${profileId}.${catalogue.level}`;
    const raw = storage?.getItem(key);
    if (raw) {
      const current = JSON.parse(raw);
      if (isRecord(current) && validTimestamp(current.at) && current.at >= at) return false;
    }
    storage?.setItem(key, JSON.stringify({ ...normalized, at }));
    return true;
  } catch {
    return false;
  }
}

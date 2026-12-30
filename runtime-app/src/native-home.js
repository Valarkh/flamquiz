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

export function validateCertifiedProgression(progression) {
  if (!isRecord(progression) || progression.schemaVersion !== 1) return null;
  if (!isRecord(progression.metrics) || !nonNegativeInteger(progression.metrics.stars)) return null;
  if (!Array.isArray(progression.badges) || progression.badges.some(badge => typeof badge !== "string" || !badge.trim() || badge.length > 128)) return null;
  if (new Set(progression.badges).size !== progression.badges.length) return null;
  if (!isRecord(progression.flame) || !nonNegativeInteger(progression.flame.currentStreak)) return null;
  if (progression.flame.lostDays !== undefined && !nonNegativeInteger(progression.flame.lostDays)) return null;
  if (progression.flame.activeToday !== undefined && typeof progression.flame.activeToday !== "boolean") return null;
  if (progression.flame.lastActivityDay !== undefined && progression.flame.lastActivityDay !== null && typeof progression.flame.lastActivityDay !== "string") return null;
  if (!isRecord(progression.currentProgress)
    || !nonNegativeInteger(progression.currentProgress.explored)
    || !nonNegativeInteger(progression.currentProgress.mastered)) return null;
  for (const key of ["quiz", "days"]) {
    if (progression.metrics[key] !== undefined && !nonNegativeInteger(progression.metrics[key])) return null;
  }
  return {
    progression: clone(progression),
    view: {
      stars: progression.metrics.stars,
      badges: [...progression.badges],
      badgeCount: progression.badges.length,
      currentStreak: progression.flame.currentStreak,
      explored: progression.currentProgress.explored,
      mastered: progression.currentProgress.mastered,
      quiz: progression.metrics.quiz ?? null,
      days: progression.metrics.days ?? null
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

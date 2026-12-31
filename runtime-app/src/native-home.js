import { isValidQuizForStart, isValidSessionState } from "../../runtime/src/session-protocol.js";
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

const BADGE_IDS = ["q1","q10","q50","j5","j30","p1","p10","u1","u10","s25","s100","r1","r10","r30","e3","em","ef","ea","ex"];
const METRIC_KEYS = ["quiz","days","perfect","up","stars","rev","explored","maths","fr","mastered"];
const PROGRESSION_KEYS = ["schemaVersion","timeZone","asOfDay","badgeBasis","metrics","eligibleBadges","acquiredBadges","currentProgress","badges","flame","revisionDays","personalization","lessons"];
function hasKeys(value, keys) {
  return isRecord(value) && Object.keys(value).sort().join(",") === [...keys].sort().join(",");
}
function validDay(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T00:00:00.000Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0,10) === value;
}
function validIso(value) {
  if (typeof value !== "string") return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString() === value;
}
function validBadges(value) {
  return Array.isArray(value) && value.every(id => BADGE_IDS.includes(id)) && new Set(value).size === value.length;
}
export function validateCertifiedProgression(progression) {
  if (!hasKeys(progression, PROGRESSION_KEYS) || progression.schemaVersion !== 1
    || typeof progression.timeZone !== "string" || progression.timeZone.length > 128
    || !validDay(progression.asOfDay) || !["current","ever"].includes(progression.badgeBasis)) return null;
  try { new Intl.DateTimeFormat("en", { timeZone: progression.timeZone }).format(new Date(0)); } catch { return null; }

  if (!hasKeys(progression.metrics, METRIC_KEYS) || METRIC_KEYS.some(key => !nonNegativeInteger(progression.metrics[key]))) return null;
  const m = progression.metrics;
  if (m.perfect > m.quiz || m.up > m.quiz || m.days > m.quiz || m.mastered > m.explored || m.maths + m.fr > m.explored) return null;

  const currentKeys = ["explored","maths","fr","mastered"];
  if (!hasKeys(progression.currentProgress, currentKeys) || currentKeys.some(key => !nonNegativeInteger(progression.currentProgress[key]))) return null;
  const current = progression.currentProgress;
  if (current.mastered > current.explored || current.maths + current.fr > current.explored) return null;

  const flameKeys = ["currentStreak","lostDays","lastActivityDay","activeToday"];
  const flame = progression.flame;
  if (!hasKeys(flame, flameKeys) || !nonNegativeInteger(flame.currentStreak) || !nonNegativeInteger(flame.lostDays)
    || (flame.lastActivityDay !== null && !validDay(flame.lastActivityDay)) || typeof flame.activeToday !== "boolean"
    || (flame.lastActivityDay === null && flame.activeToday)
    || (flame.activeToday && (flame.lastActivityDay !== progression.asOfDay || flame.currentStreak < 1))) return null;

  if (!Array.isArray(progression.revisionDays) || progression.revisionDays.some((day,i) =>
    !validDay(day) || (i > 0 && progression.revisionDays[i-1] >= day)) || m.rev !== progression.revisionDays.length) return null;
  if (!hasKeys(progression.personalization, ["avatarRevisionTier","colorRevisionTier"])
    || !nonNegativeInteger(progression.personalization.avatarRevisionTier) || progression.personalization.avatarRevisionTier > 5
    || !nonNegativeInteger(progression.personalization.colorRevisionTier) || progression.personalization.colorRevisionTier > 4) return null;

  if (!validBadges(progression.eligibleBadges) || !validBadges(progression.acquiredBadges) || !validBadges(progression.badges)) return null;
  const eligible = new Set(progression.eligibleBadges), acquired = new Set(progression.acquiredBadges);
  const expectedBadges = BADGE_IDS.filter(id => eligible.has(id) || acquired.has(id));
  if (progression.badges.join(",") !== expectedBadges.join(",")) return null;
  const thresholds = [["q1","quiz",1],["q10","quiz",10],["q50","quiz",50],["j5","days",5],["j30","days",30],
    ["p1","perfect",1],["p10","perfect",10],["u1","up",1],["u10","up",10],["s25","stars",25],["s100","stars",100],
    ["r1","rev",1],["r10","rev",10],["r30","rev",30],["e3","explored",3],["em","maths",10],["ef","fr",7],["ea","explored",33],["ex","mastered",33]];
  if (progression.eligibleBadges.join(",") !== thresholds.filter(([,key,n]) => m[key] >= n).map(([id]) => id).join(",")) return null;

  if (!Array.isArray(progression.lessons)) return null;
  const lessonKeys = ["lessonId","subjectId","chapterId","title","currentBest","everBest","attempts","lastAttemptAt","explored","mastered"];
  const ids = new Set();
  for (const lesson of progression.lessons) {
    if (!hasKeys(lesson, lessonKeys) || typeof lesson.lessonId !== "string" || !/^[A-Za-z0-9._:-]{1,128}$/.test(lesson.lessonId)
      || ids.has(lesson.lessonId) || typeof lesson.subjectId !== "string" || lesson.subjectId.length > 128
      || typeof lesson.chapterId !== "string" || lesson.chapterId.length > 128 || typeof lesson.title !== "string" || lesson.title.length > 256
      || !nonNegativeInteger(lesson.currentBest) || !nonNegativeInteger(lesson.everBest) || lesson.currentBest > lesson.everBest
      || !nonNegativeInteger(lesson.attempts) || (lesson.lastAttemptAt !== null && !validIso(lesson.lastAttemptAt))
      || typeof lesson.explored !== "boolean" || typeof lesson.mastered !== "boolean"
      ) return null;
    if ((lesson.attempts === 0 && (lesson.currentBest !== 0 || lesson.everBest !== 0 || lesson.lastAttemptAt !== null))
      || (lesson.attempts > 0 && lesson.lastAttemptAt === null)) return null;
    const basis = progression.badgeBasis === "ever" ? lesson.everBest : lesson.currentBest;
    if (lesson.explored !== (basis >= 4) || lesson.mastered !== (basis >= 6)) return null;
    ids.add(lesson.lessonId);
  }
  const explored = progression.lessons.filter(x => x.explored), mastered = progression.lessons.filter(x => x.mastered);
  const currentExplored = progression.lessons.filter(x => x.currentBest >= 4), currentMastered = progression.lessons.filter(x => x.currentBest >= 6);
  if (m.explored !== explored.length || m.mastered !== mastered.length
    || m.maths !== explored.filter(x => x.subjectId === "Maths").length
    || m.fr !== explored.filter(x => x.subjectId === "Français").length
    || current.explored !== currentExplored.length || current.mastered !== currentMastered.length
    || current.maths !== currentExplored.filter(x => x.subjectId === "Maths").length
    || current.fr !== currentExplored.filter(x => x.subjectId === "Français").length) return null;

  return {
    progression: clone(progression),
    view: { stars: m.stars, badges: [...progression.badges], badgeCount: progression.badges.length,
      currentStreak: flame.currentStreak, explored: current.explored, mastered: current.mastered, quiz: m.quiz, days: m.days }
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

function normalizeQuizForProfile(payload, profileId, documentId = null) {
  if (!isRecord(payload)) return null;
  if (documentId !== null && payload.id !== undefined && String(payload.id) !== documentId) return null;
  const hasProfileId = payload.profileId !== undefined;
  if (hasProfileId && payload.profileId !== profileId) return null;
  const quiz = {
    ...clone(payload),
    ...(documentId !== null ? { id: payload.id ?? documentId } : {})
  };
  Object.defineProperty(quiz, "profileId", {
    value: profileId,
    enumerable: hasProfileId,
    configurable: true,
    writable: true
  });
  return isValidQuizForStart(quiz) ? quiz : null;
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
    const quiz = normalizeQuizForProfile(payload, profileId, document.id);
    if (!quiz) {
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
    const quizzes = envelope.quizzes.map(quiz => normalizeQuizForProfile(quiz, profileId));
    if (quizzes.some(quiz => !quiz)) return null;
    return { quizzes, at: envelope.at };
  } catch {
    return null;
  }
}

export function writeNativeQuizCache(storage, profileId, quizzes, at = Date.now()) {
  if (!validProfileId(profileId) || !validTimestamp(at) || !Array.isArray(quizzes)) return false;
  let normalized;
  try {
    normalized = quizzes.map(quiz => normalizeQuizForProfile(quiz, profileId));
  } catch {
    return false;
  }
  if (normalized.some(quiz => !quiz)) return false;
  try {
    const key = NATIVE_QUIZ_CACHE_PREFIX + profileId;
    const raw = storage?.getItem(key);
    if (raw) {
      const current = JSON.parse(raw);
      if (isRecord(current) && validTimestamp(current.at) && current.at >= at) return false;
    }
    storage?.setItem(key, JSON.stringify({ at, quizzes: normalized }));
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

export function normalizeCatalogueQuizzesResponse(response, profileId, expectedLevel) {
  if (!validProfileId(profileId) || !validCatalogueLevel(expectedLevel) || !isRecord(response) || response.ok !== true) {
    throw new TypeError("Invalid catalogue quizzes response");
  }
  const catalogue = response.catalogueQuizzes;
  if (!isRecord(catalogue) || catalogue.profileId !== profileId || catalogue.level !== expectedLevel
    || catalogue.contentAvailability !== "authorized" || catalogue.contentScope !== "official-shared"
    || !Array.isArray(catalogue.quizzes)) {
    throw new TypeError("Invalid catalogue quizzes scope");
  }
  const identities = new Set();
  const quizzes = catalogue.quizzes.map(payload => {
    const documentId = isRecord(payload) ? payload.quizId : null;
    if (typeof documentId !== "string" || !documentId || payload.quizType !== "training" || payload.train !== true
      || payload.contentScope !== "official" || payload.level !== expectedLevel || typeof payload.lessonId !== "string"
      || !/^[A-Za-z0-9._:-]{1,128}$/.test(payload.lessonId)
      || ["familyId", "profileId", "registrarId", "contributionId", "contributorAccountId", "sourceQuizId", "sourceQuizVersion", "editorialKey"]
        .some(key => payload[key] !== undefined)) {
      throw new TypeError("Invalid authorised catalogue quiz");
    }
    const quiz = normalizeQuizForProfile(payload, profileId, documentId);
    if (!quiz || quiz.quizId !== documentId || typeof quiz.quizVersion !== "string"
      || !/^[A-Za-z0-9._:-]{1,128}$/.test(quiz.quizVersion)) {
      throw new TypeError("Invalid authorised catalogue quiz");
    }
    const identity = JSON.stringify([documentId, quiz.quizVersion]);
    if (identities.has(identity)) throw new TypeError("Ambiguous authorised catalogue quiz");
    identities.add(identity);
    return quiz;
  });
  return { quizzes };
}

function hasAuthorizedOfficialIdentity(quiz) {
  return isRecord(quiz) && quiz.contentScope === "official" && typeof quiz.quizId === "string"
    && quiz.quizId.startsWith("catalogue-") && quiz.quizType === "training" && quiz.train === true;
}

export function isOfficialCatalogueQuiz(quiz) {
  return isRecord(quiz)
    && (quiz.contentScope === "official" || (typeof quiz.quizId === "string" && quiz.quizId.startsWith("catalogue-")));
}

export function findAuthorizedOfficialQuiz(quizzes, identity) {
  if (!isOfficialCatalogueQuiz(identity) || !Array.isArray(quizzes)) return null;
  const matches = quizzes.filter(candidate => hasAuthorizedOfficialIdentity(candidate)
    && candidate.quizId === identity.quizId && candidate.quizVersion === identity.quizVersion);
  return matches.length === 1 ? matches[0] : null;
}

export function restoreAuthorizedOfficialSession(sessionState, authorisedQuiz) {
  if (!isValidSessionState(sessionState) || !isOfficialCatalogueQuiz(sessionState.quiz)
    || !hasAuthorizedOfficialIdentity(authorisedQuiz)
    || sessionState.quiz.quizId !== authorisedQuiz.quizId
    || sessionState.quiz.quizVersion !== authorisedQuiz.quizVersion) return null;
  const { questionIndex, answers } = sessionState;
  const questions = authorisedQuiz.questions;
  if (questionIndex >= questions.length || answers.length !== questions.length
    || answers.some((answer, index) => answer !== null
      && (!Number.isSafeInteger(answer) || answer < 0 || answer >= questions[index].choices.length))
    || answers.some((answer, index) => index > questionIndex && answer !== null)) return null;
  const score = answers.reduce((total, answer, index) =>
    total + (answer !== null && answer === questions[index].answer ? 1 : 0), 0);
  const restored = { ...clone(sessionState), quiz: clone(authorisedQuiz), score };
  return isValidSessionState(restored) ? restored : null;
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

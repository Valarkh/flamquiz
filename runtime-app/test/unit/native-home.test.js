import test from "node:test";
import assert from "node:assert/strict";
import { LESSON_CATALOGUE } from "../../../backend/src/lesson-catalogue.js";
import { createM177SyntheticPayload } from "../../../tests/fixtures/m177/synthetic-quiz.js";
import {
  CERTIFIED_PROGRESSION_PREFIX,
  NATIVE_QUIZ_CACHE_PREFIX,
  NATIVE_CATALOGUE_CACHE_PREFIX,
  validateCertifiedProgression,
  readCertifiedProjection,
  writeCertifiedProjection,
  normalizeQuizDocuments,
  groupQuizzesBySubject,
  readNativeQuizCache,
  writeNativeQuizCache,
  normalizeCatalogueResponse,
  normalizeCatalogueQuizzesResponse,
  readNativeCatalogueCache,
  writeNativeCatalogueCache,
  isOfficialCatalogueQuiz,
  findAuthorizedOfficialQuiz,
  restoreAuthorizedOfficialSession
} from "../../src/native-home.js";

const PROFILE_A = "22222222-2222-4222-8222-222222222222";
const PROFILE_B = "44444444-4444-4444-8444-444444444444";

function memoryStorage() {
  const values = new Map();
  return {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: key => values.delete(key),
    values
  };
}

function progression() {
  return {
    schemaVersion: 1,
    timeZone: "Europe/Paris",
    asOfDay: "2026-12-29",
    badgeBasis: "current",
    metrics: { quiz: 3, days: 2, perfect: 0, up: 0, stars: 7, rev: 0, explored: 1, maths: 1, fr: 0, mastered: 1 },
    eligibleBadges: [],
    acquiredBadges: ["p1"],
    badges: ["p1"],
    flame: { currentStreak: 0, lostDays: 0, activeToday: true, lastActivityDay: "2026-12-29" },
    currentProgress: { explored: 1, maths: 1, fr: 0, mastered: 1 },
    revisionDays: [],
    personalization: { avatarRevisionTier: 0, colorRevisionTier: 0 },
    lessons: [{
      lessonId: "lesson-calcul", subjectId: "Maths", chapterId: "nombres-et-calculs", title: "Calcul",
      currentBest: 6, everBest: 6, attempts: 1, lastAttemptAt: "2026-12-29T10:00:00.000Z", explored: true, mastered: true
    }]
  };
}

function quiz(count = 1) {
  return {
    id: "quiz-42",
    quizId: "quiz-42",
    quizVersion: "v1",
    title: "Quiz démo",
    subject: "Maths",
    level: "6e",
    best: null,
    questions: Array.from({ length: count }, (_, index) => ({
      q: `Question ${index + 1} ?`,
      choices: ["3", "4", "5"],
      answer: 1,
      why: "La bonne réponse est 4.",
      tip: "Compte.",
      choiceIds: [`q${index + 1}-a`, `q${index + 1}-b`, `q${index + 1}-c`]
    }))
  };
}

test("progression native : validation défensive et valeurs certifiées", () => {
  const validated = validateCertifiedProgression(progression());
  assert.deepEqual(validated.view, {
    stars: 7,
    badges: ["p1"],
    badgeCount: 1,
    explored: 1,
    mastered: 1,
    quiz: 3,
    days: 2
  });
  const invalid = [
    null,
    { ...progression(), schemaVersion: 2 },
    { ...progression(), metrics: { stars: -1 } },
    { ...progression(), badges: ["q1", "q1"] },
    { ...progression(), flame: { currentStreak: "4" } },
    { ...progression(), currentProgress: { explored: "2", maths: 1, fr: 0, mastered: 1 } },
    { ...progression(), lessons: "malformed" },
    { ...progression(), metrics: { ...progression().metrics, maths: -1 } },
    { ...progression(), flame: { ...progression().flame, lastActivityDay: "not-a-date" } },
    { ...progression(), badges: ["unknown-badge"] },
    { ...progression(), badges: ["e3"] },
    { ...progression(), eligibleBadges: ["q1"] },
    { ...progression(), lessons: [{ ...progression().lessons[0], attempts: -1 }] },
    { ...progression(), personalization: { avatarRevisionTier: 99, colorRevisionTier: 0 } },
    { ...progression(), unexpected: true }
  ];
  for (const value of invalid) assert.equal(validateCertifiedProgression(value), null);
});

test("progression native hors ligne : un badge pédagogique éligible n'est pas acquis", () => {
  const base = progression();
  const lessons = ["a", "b", "c"].map(id => ({
    ...base.lessons[0],
    lessonId: "lesson-" + id,
    currentBest: 4,
    everBest: 4,
    explored: true,
    mastered: false
  }));
  const eligible = {
    ...base,
    metrics: { ...base.metrics, explored: 3, maths: 3, mastered: 0 },
    currentProgress: { explored: 3, maths: 3, fr: 0, mastered: 0 },
    eligibleBadges: ["e3"],
    acquiredBadges: [],
    badges: [],
    lessons
  };
  const validated = validateCertifiedProgression(eligible);
  assert.deepEqual(validated.view.badges, []);
  assert.equal(validated.view.badgeCount, 0);
  assert.deepEqual(validated.progression.eligibleBadges, ["e3"]);
  assert.equal(Object.hasOwn(validated.view, "currentStreak"), false);
  assert.equal(validateCertifiedProgression({ ...eligible, badges: ["e3"] }), null);
  assert.equal(validateCertifiedProgression({ ...eligible, acquiredBadges: ["e3"], badges: ["e3"], eligibleBadges: [] }), null);
});

test("progression native : cache certifié, fraîcheur et refus de remplacement périmé", () => {
  const storage = memoryStorage();
  assert.equal(readCertifiedProjection(storage, PROFILE_A), null);
  assert.equal(writeCertifiedProjection(storage, PROFILE_A, progression(), { at: 100, revision: 2, payloadHash: "b" }), true);
  assert.equal(readCertifiedProjection(storage, PROFILE_A).view.stars, 7);
  assert.equal(writeCertifiedProjection(storage, PROFILE_A, { ...progression(), metrics: { stars: 999 } }, { at: 200, revision: 1, payloadHash: "a" }), false);
  assert.equal(readCertifiedProjection(storage, PROFILE_A).view.stars, 7);
  assert.equal(writeCertifiedProjection(storage, PROFILE_A, progression(), { at: 200, revision: 2, payloadHash: "c" }), false);
  storage.setItem(CERTIFIED_PROGRESSION_PREFIX + PROFILE_A, "{invalid");
  assert.equal(readCertifiedProjection(storage, PROFILE_A), null);
});

test("quiz natifs : documents réels validés, isolation et regroupement par matière", () => {
  const valid = quiz(4);
  const response = {
    documents: [
      { id: "etoiles", revision: 1, payload: { id: "etoiles", total: 999, badges: ["forged"] } },
      { id: "session-quiz", revision: 1, payload: { id: "session-quiz", status: "active" } },
      { id: "quiz-42", revision: 2, payload: { ...valid } },
      { id: "quiz-foreign", revision: 1, payload: { ...quiz(), id: "quiz-foreign", profileId: PROFILE_B } },
      { id: "quiz-invalid", revision: 1, payload: { ...quiz(), id: "quiz-invalid", questions: [] } },
      { id: "quiz-mismatch", revision: 1, payload: { ...quiz(), id: "another-id" } }
    ]
  };
  const normalized = normalizeQuizDocuments(response, PROFILE_A);
  assert.equal(normalized.quizzes.length, 1);
  assert.equal(normalized.invalidCount, 3);
  assert.equal(normalized.quizzes[0].profileId, PROFILE_A);
  assert.equal(Object.hasOwn(JSON.parse(JSON.stringify(normalized.quizzes[0])), "profileId"), false);
  assert.equal(Object.hasOwn(structuredClone(normalized.quizzes[0]), "profileId"), false);
  assert.deepEqual(normalized.quizzes[0].questions[0].choiceIds, valid.questions[0].choiceIds);
  assert.equal(JSON.stringify(normalized).includes("999"), false);
  assert.deepEqual(groupQuizzesBySubject(normalized.quizzes).map(([subject]) => subject), ["Maths"]);
  const explicitProfile = normalizeQuizDocuments({ documents: [{ id: "quiz-42", payload: { ...valid, profileId: PROFILE_A } }] }, PROFILE_A);
  assert.equal(JSON.parse(JSON.stringify(explicitProfile.quizzes[0])).profileId, PROFILE_A);
  assert.throws(() => normalizeQuizDocuments({ documents: null }, PROFILE_A), TypeError);
});

test("quiz natifs : cache hors ligne validé et aucune donnée d’un autre profil", () => {
  const storage = memoryStorage();
  const quizzes = [quiz(1), { ...quiz(8), id: "quiz-8", quizId: "quiz-8", subject: "Français" }];
  assert.equal(writeNativeQuizCache(storage, PROFILE_A, quizzes, 100), true);
  assert.equal(readNativeQuizCache(storage, PROFILE_A).quizzes.length, 2);
  assert.ok(readNativeQuizCache(storage, PROFILE_A).quizzes.every(quiz => quiz.profileId === PROFILE_A));
  assert.ok(JSON.parse(storage.getItem(NATIVE_QUIZ_CACHE_PREFIX + PROFILE_A)).quizzes.every(quiz => !Object.hasOwn(quiz, "profileId")));
  assert.equal(readNativeQuizCache(storage, PROFILE_B), null);
  assert.equal(writeNativeQuizCache(storage, PROFILE_A, [{ ...quiz(), profileId: PROFILE_B }], 200), false);
  storage.setItem(NATIVE_QUIZ_CACHE_PREFIX + PROFILE_A, JSON.stringify({ at: 250, quizzes: [quiz()] }));
  assert.equal(readNativeQuizCache(storage, PROFILE_A).quizzes[0].profileId, PROFILE_A);
  storage.setItem(NATIVE_QUIZ_CACHE_PREFIX + PROFILE_A, JSON.stringify({ at: 300, quizzes: [{ id: "etoiles", total: 999 }] }));
  assert.equal(readNativeQuizCache(storage, PROFILE_A), null);
});

test("M177 cache personnel hors ligne : média intact, profil isolé et altération refusée", () => {
  const storage = memoryStorage();
  const payload = {
    ...createM177SyntheticPayload(),
    id: "quiz-m177-personal",
    quizId: "quiz-m177-personal",
    quizVersion: "v1"
  };
  assert.equal(writeNativeQuizCache(storage, PROFILE_A, [payload], 100), true);
  const cached = readNativeQuizCache(storage, PROFILE_A);
  assert.equal(cached.quizzes.length, 1);
  assert.deepEqual(cached.quizzes[0].questions[0].media, payload.questions[0].media);
  assert.equal(readNativeQuizCache(storage, PROFILE_B), null);
  const envelope = JSON.parse(storage.getItem(NATIVE_QUIZ_CACHE_PREFIX + PROFILE_A));
  envelope.quizzes[0].questions[0].media[0].dataBase64 = envelope.quizzes[0].questions[0].media[0].dataBase64.replace(/.$/, character => character === "A" ? "B" : "A");
  storage.setItem(NATIVE_QUIZ_CACHE_PREFIX + PROFILE_A, JSON.stringify(envelope));
  assert.equal(readNativeQuizCache(storage, PROFILE_A), null);
});

function catalogueResponse(profileId = PROFILE_A, level = "6e", lessons = LESSON_CATALOGUE.filter(lesson => lesson.level === level)) {
  return { ok: true, catalogue: { profileId, level, contentAvailability: "referenced", lessons } };
}

test("catalogue natif : 56 références historiques et ajouts éditoriaux filtrés par niveau/profil", () => {
  const sixth = normalizeCatalogueResponse(catalogueResponse(), PROFILE_A, "6e").catalogue;
  const seconde = normalizeCatalogueResponse(catalogueResponse(PROFILE_B, "Seconde"), PROFILE_B, "Seconde").catalogue;
  const fifth = normalizeCatalogueResponse(catalogueResponse(PROFILE_A, "5e"), PROFILE_A, "5e").catalogue;
  assert.equal(LESSON_CATALOGUE.length, 78);
  assert.equal(LESSON_CATALOGUE.filter(lesson => lesson.catalogueType !== "editorial").length, 56);
  assert.equal(LESSON_CATALOGUE.filter(lesson => lesson.catalogueType === "editorial").length, 22);
  assert.equal(sixth.lessons.length, 34);
  assert.ok(sixth.lessons.some(lesson => lesson.lessonId === "6e.maths.nombres-et-calculs.nombres-entiers"));
  assert.equal(fifth.lessons.length, 21);
  assert.ok(fifth.lessons.some(lesson => lesson.lessonId === "5e.maths.nombres-et-calculs.comprendre-les-nombres-relatifs"));
  assert.ok(fifth.lessons.some(lesson => lesson.lessonId === "5e.maths.nombres-et-calculs.choisir-l-operation-adaptee-a-un-probleme"));
  assert.equal(seconde.lessons.length, 23);
  assert.ok(sixth.lessons.every(lesson => lesson.level === "6e"));
  assert.ok(seconde.lessons.every(lesson => lesson.level === "Seconde"));
  assert.equal("questions" in sixth.lessons[0], false);
  const extra = normalizeCatalogueResponse(catalogueResponse(PROFILE_A, "6e", [{ ...LESSON_CATALOGUE[0], questions: [{ secret: true }], internal: "unused" }]), PROFILE_A, "6e").catalogue;
  assert.deepEqual(Object.keys(extra.lessons[0]).sort(), ["chapterId", "lessonId", "level", "subjectId", "title"]);
  const invalid = [
    catalogueResponse(PROFILE_B, "6e"),
    catalogueResponse(PROFILE_A, "Seconde"),
    catalogueResponse(PROFILE_A, "6e", LESSON_CATALOGUE),
    catalogueResponse(PROFILE_A, "6e", [LESSON_CATALOGUE[0], LESSON_CATALOGUE[0]]),
    catalogueResponse(PROFILE_A, "6e", [{ ...LESSON_CATALOGUE[0], lessonId: "bad id" }]),
    { ok: true, catalogue: { ...catalogueResponse().catalogue, contentAvailability: "complete" } }
  ];
  for (const response of invalid) assert.throws(() => normalizeCatalogueResponse(response, PROFILE_A, "6e"), TypeError);
  assert.deepEqual(normalizeCatalogueResponse(catalogueResponse(PROFILE_A, "6e", []), PROFILE_A, "6e").catalogue.lessons, []);
});

test("catalogue natif : seuls les contenus autorisés par le endpoint serveur sont normalisés", () => {
  const lesson = LESSON_CATALOGUE[0];
  const authorised = {
    ...quiz(2),
    lessonId: lesson.lessonId,
    subject: lesson.subjectId,
    subjectId: lesson.subjectId,
    level: lesson.level,
    levelId: lesson.level,
    chapterId: lesson.chapterId,
    chapitre: lesson.chapterId,
    quizType: "training",
    train: true,
    contentScope: "official"
  };
  const response = () => ({
    ok: true,
    catalogueQuizzes: {
      profileId: PROFILE_A,
      level: "6e",
      contentAvailability: "authorized",
      contentScope: "official-shared",
      quizzes: [authorised]
    }
  });
  const normalized = normalizeCatalogueQuizzesResponse(response(), PROFILE_A, "6e");
  assert.equal(normalized.quizzes.length, 1);
  assert.equal(normalized.quizzes[0].profileId, PROFILE_A);
  assert.equal(Object.hasOwn(JSON.parse(JSON.stringify(normalized.quizzes[0])), "profileId"), false);
  const normalizedForB = normalizeCatalogueQuizzesResponse({
    ...response(),
    catalogueQuizzes: { ...response().catalogueQuizzes, profileId: PROFILE_B }
  }, PROFILE_B, "6e");
  assert.equal(normalizedForB.quizzes[0].profileId, PROFILE_B);
  assert.equal(JSON.stringify(normalizedForB.quizzes), JSON.stringify(normalized.quizzes));
  const invalid = [
    { ...response(), catalogueQuizzes: { ...response().catalogueQuizzes, contentAvailability: "referenced" } },
    { ...response(), catalogueQuizzes: { ...response().catalogueQuizzes, contentScope: "profile" } },
    { ...response(), catalogueQuizzes: { ...response().catalogueQuizzes, profileId: PROFILE_B } },
    { ...response(), catalogueQuizzes: { ...response().catalogueQuizzes, level: "Seconde" } },
    { ...response(), catalogueQuizzes: { ...response().catalogueQuizzes, quizzes: [{ ...authorised, train: false }] } },
    { ...response(), catalogueQuizzes: { ...response().catalogueQuizzes, quizzes: [{ ...authorised, contentScope: "personal" }] } },
    { ...response(), catalogueQuizzes: { ...response().catalogueQuizzes, quizzes: [{ ...authorised, familyId: "family-a" }] } },
    { ...response(), catalogueQuizzes: { ...response().catalogueQuizzes, quizzes: [{ ...authorised, contributorAccountId: "account-a" }] } },
    { ...response(), catalogueQuizzes: { ...response().catalogueQuizzes, quizzes: [{ ...authorised, profileId: PROFILE_A }] } },
    { ...response(), catalogueQuizzes: { ...response().catalogueQuizzes, quizzes: [{ ...authorised, profileId: PROFILE_B }] } },
    { ...response(), catalogueQuizzes: { ...response().catalogueQuizzes, quizzes: [{ ...authorised, lessonId: "bad id" }] } },
    { ...response(), catalogueQuizzes: { ...response().catalogueQuizzes, quizzes: [{ ...authorised, questions: [] }] } },
    { ...response(), catalogueQuizzes: { ...response().catalogueQuizzes, quizzes: [{ ...authorised, quizVersion: undefined }] } },
    { ...response(), catalogueQuizzes: { ...response().catalogueQuizzes, quizzes: [authorised, authorised] } }
  ];
  for (const value of invalid) assert.throws(() => normalizeCatalogueQuizzesResponse(value, PROFILE_A, "6e"), TypeError);
});

test("catalogue natif : cache défensif, scopé profil/niveau et résistant aux données malformées", () => {
  const storage = memoryStorage();
  const sixth = normalizeCatalogueResponse(catalogueResponse(), PROFILE_A, "6e").catalogue;
  const seconde = normalizeCatalogueResponse(catalogueResponse(PROFILE_A, "Seconde"), PROFILE_A, "Seconde").catalogue;
  assert.equal(writeNativeCatalogueCache(storage, PROFILE_A, sixth, 100), true);
  assert.equal(writeNativeCatalogueCache(storage, PROFILE_A, seconde, 100), true);
  assert.equal(readNativeCatalogueCache(storage, PROFILE_A, "6e").lessons.length, 34);
  assert.equal(readNativeCatalogueCache(storage, PROFILE_A, "Seconde").lessons.length, 23);
  assert.equal(readNativeCatalogueCache(storage, PROFILE_B, "6e"), null);
  const cached = readNativeCatalogueCache(storage, PROFILE_A, "6e");
  cached.lessons[0].title = "MUTATED";
  assert.equal(readNativeCatalogueCache(storage, PROFILE_A, "6e").lessons[0].title, LESSON_CATALOGUE[0].title);
  assert.equal(writeNativeCatalogueCache(storage, PROFILE_A, { ...sixth, lessons: [{ ...sixth.lessons[0], title: "STALE" }] }, 99), false);
  assert.equal(readNativeCatalogueCache(storage, PROFILE_A, "6e").lessons[0].title, LESSON_CATALOGUE[0].title);
  storage.setItem(`${NATIVE_CATALOGUE_CACHE_PREFIX}${PROFILE_A}.6e`, "{invalid");
  assert.equal(readNativeCatalogueCache(storage, PROFILE_A, "6e"), null);
  assert.equal(writeNativeCatalogueCache(storage, PROFILE_A, catalogueResponse(PROFILE_B).catalogue, 200), false);
  assert.equal(writeNativeCatalogueCache(null, PROFILE_A, sixth, 200), false);
});

test("catalogue officiel : identité exacte et reprise sur le contenu frais revalidé", () => {
  const authorised = {
    ...quiz(2),
    id: "catalogue-unit",
    quizId: "catalogue-unit",
    quizVersion: "v1",
    quizType: "training",
    train: true,
    contentScope: "official"
  };
  assert.equal(isOfficialCatalogueQuiz(authorised), true);
  assert.equal(isOfficialCatalogueQuiz({
    ...authorised, contentScope: undefined, quizType: undefined, train: undefined
  }), true, "le préfixe catalogue suffit même si les autres marqueurs ont été retirés");
  assert.equal(isOfficialCatalogueQuiz({
    ...authorised, quizId: "quiz-personal", id: "quiz-personal", quizType: undefined, train: undefined
  }), true, "le scope officiel suffit même si les autres marqueurs ont été retirés");
  assert.equal(isOfficialCatalogueQuiz({ ...authorised, quizId: "quiz-personal", id: "quiz-personal", contentScope: undefined }), false);
  assert.equal(findAuthorizedOfficialQuiz([authorised], authorised), authorised);
  assert.equal(findAuthorizedOfficialQuiz([{ ...authorised, contentScope: undefined }], authorised), null);
  assert.equal(findAuthorizedOfficialQuiz([{ ...authorised, quizVersion: "v2" }], authorised), null);
  assert.equal(findAuthorizedOfficialQuiz([authorised, authorised], authorised), null);

  const alteredQuiz = {
    ...authorised,
    questions: authorised.questions.map((question, index) => ({
      ...question,
      q: index === 0 ? "Question locale altérée" : question.q,
      answer: 0
    }))
  };
  const paused = {
    sessionVersion: 1,
    status: "active",
    profileId: PROFILE_A,
    quiz: alteredQuiz,
    questionIndex: 1,
    answers: [0, null],
    score: 1,
    updatedAt: "2026-12-30T10:00:00.000Z"
  };
  const restored = restoreAuthorizedOfficialSession(paused, authorised);
  assert.ok(restored);
  assert.equal(restored.quiz.questions[0].q, authorised.questions[0].q);
  assert.equal(restored.score, 0, "le score est recalculé avec les réponses du contenu frais");
  assert.deepEqual(restored.answers, [0, null]);
  assert.equal(restored.questionIndex, 1);
  assert.equal(restoreAuthorizedOfficialSession(paused, { ...authorised, contentScope: undefined }), null);
  assert.equal(restoreAuthorizedOfficialSession(paused, { ...authorised, questions: [authorised.questions[0]] }), null);
});

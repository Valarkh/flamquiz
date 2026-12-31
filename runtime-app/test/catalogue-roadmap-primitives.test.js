import test from "node:test";
import assert from "node:assert/strict";
import { LESSON_CATALOGUE } from "../../backend/src/lesson-catalogue.js";
import {
  buildCatalogueTree,
  buildCatalogueNavigationModel,
  searchCatalogueNavigation,
  renderNativeCatalogueView,
  resolveCatalogueLessonQuizzes,
  createCatalogueGenerationContext,
  attachCatalogueGenerationContext,
  attachNativeCatalogueEvents
} from "../src/catalogue-roadmap-primitives.js";

const catalogue = [
  { levelId: "6e", subjectId: "maths", chapterId: "fractions", lessonId: "l1", lessonTitle: "Comparer les fractions" },
  { levelId: "6e", subjectId: "maths", chapterId: "fractions", lessonId: "l2", lessonTitle: "Additionner les nombres décimaux" }
];
const profileId = "profil-a";

function progressionFor(entries = catalogue) {
  return {
    lessons: entries.map(entry => ({
      lessonId: entry.lessonId,
      level: entry.levelId ?? entry.level,
      subjectId: entry.subjectId,
      chapterId: entry.chapterId,
      title: entry.lessonTitle ?? entry.title,
      mastered: false,
      explored: false,
      attempts: 0
    }))
  };
}

function quiz(id = "q1", lessonId = "l1", owner = profileId) {
  return { id, lessonId, profileId: owner, ok: true };
}

function resolve(entries, lessonId = "l1", owner = profileId, quizzes = [quiz()]) {
  return resolveCatalogueLessonQuizzes({
    catalogue: entries,
    quizzes,
    lessonId,
    profileId: owner,
    validateQuiz: candidate => candidate.ok === true
  });
}

test("builds a canonical hierarchy and excludes ambiguous duplicates", () => {
  const valid = buildCatalogueTree(catalogue);
  assert.equal(valid.lessonCount, 2);
  assert.equal(valid.invalidCount, 0);
  assert.equal(valid.tree[0].subjects[0].chapters[0].lessons.length, 2);
  const duplicate = buildCatalogueTree([...catalogue, catalogue[0], {}]);
  assert.equal(duplicate.lessonCount, 1);
  assert.equal(duplicate.invalidCount, 3);
  assert.deepEqual(duplicate.tree[0].subjects[0].chapters[0].lessons.map(lesson => lesson.id), ["l2"]);
});

test("accepts 94 canonical backend lessons, including thirty-seven editorial 5e additions", () => {
  assert.equal(LESSON_CATALOGUE.length, 94);
  const tree = buildCatalogueTree(LESSON_CATALOGUE);
  assert.equal(tree.lessonCount, 94);
  assert.equal(tree.invalidCount, 0);
  for (const lesson of LESSON_CATALOGUE) {
    const context = createCatalogueGenerationContext({
      catalogue: LESSON_CATALOGUE,
      lessonId: lesson.lessonId,
      profileLevel: lesson.level
    });
    assert.equal(context.lessonId, lesson.lessonId);
    assert.equal(context.subjectId, lesson.subjectId);
    assert.equal(context.chapterId, lesson.chapterId);
    assert.equal(context.levelId, lesson.level);
    const attached = attachCatalogueGenerationContext({ title: "Quiz" }, context, { profileId });
    assert.equal(attached.profileId, profileId);
    const resolved = resolve(LESSON_CATALOGUE, lesson.lessonId, profileId, [quiz("q1", lesson.lessonId)]);
    assert.equal(resolved.status, "ready");
    assert.equal(resolved.lesson.lessonId, lesson.lessonId);
    assert.deepEqual(resolved.quizzes.map(candidate => candidate.id), ["q1"]);
  }
});

test("rejects incomplete, contradictory and malformed entries in all three APIs", () => {
  const cases = [
    { lessonId: "l1" },
    { ...catalogue[0], id: "l2" },
    { ...catalogue[0], id: 42 },
    { ...catalogue[0], title: "Titre contradictoire" },
    { lessonId: "l1", levelId: "6e" }
  ];
  for (const entry of cases) {
    const tree = buildCatalogueTree([entry]);
    assert.equal(tree.lessonCount, 0);
    assert.equal(tree.invalidCount, 1);
    assert.throws(() => createCatalogueGenerationContext({ catalogue: [entry], lessonId: "l1", profileLevel: "6e" }), /canonical|exactly one|not in the catalogue/);
    assert.equal(resolve([entry]).status, "invalid_lesson");
    assert.equal(resolve([entry]).quizzes.length, 0);
  }
});

test("rejects padded identifiers instead of normalizing them", () => {
  const entry = { ...catalogue[0], lessonId: " l1 ", id: " l1 " };
  assert.equal(buildCatalogueTree([entry]).lessonCount, 0);
  assert.equal(resolve([entry], " l1 ").status, "invalid_lesson_id");
  assert.equal(resolve([entry], "l1").status, "unknown_lesson");
  assert.throws(() => createCatalogueGenerationContext({ catalogue: [entry], lessonId: "l1", profileLevel: "6e" }), /not in the catalogue/);
});

test("distinguishes invalid, unknown and ambiguous lesson identifiers", () => {
  const duplicated = [catalogue[0], catalogue[0]];
  assert.equal(buildCatalogueTree(duplicated).lessonCount, 0);
  assert.equal(buildCatalogueTree(duplicated).invalidCount, 2);
  assert.throws(() => createCatalogueGenerationContext({ catalogue: duplicated, lessonId: "l1", profileLevel: "6e" }), /exactly one/);
  assert.equal(resolve(duplicated).status, "ambiguous_lesson");
  assert.equal(resolve(catalogue, "l9").status, "unknown_lesson");
  assert.throws(() => createCatalogueGenerationContext({ catalogue, lessonId: "l9", profileLevel: "6e" }), /not in the catalogue/);
  assert.equal(resolve(catalogue, "leçon invalide").status, "invalid_lesson_id");
  assert.throws(() => createCatalogueGenerationContext({ catalogue, lessonId: "leçon invalide", profileLevel: "6e" }), /invalid/);
});

test("rejects contradictory hierarchy labels instead of choosing the first label", () => {
  const entries = [
    { ...catalogue[0], levelTitle: "6e" },
    { ...catalogue[1], levelTitle: "Sixième" }
  ];
  const tree = buildCatalogueTree(entries);
  assert.equal(tree.lessonCount, 0);
  assert.equal(tree.invalidCount, 2);
  assert.equal(resolve(entries, "l1").status, "invalid_lesson");
  assert.equal(resolve(entries, "l2").status, "invalid_lesson");
  assert.throws(() => createCatalogueGenerationContext({ catalogue: entries, lessonId: "l1", profileLevel: "6e" }), /not canonical/);
});

test("quiz resolution requires an exact valid profile and ignores malformed quizzes", () => {
  const result = resolve(catalogue, "l1", profileId, [
    quiz("valid"),
    { id: "absent", lessonId: "l1", ok: true },
    { id: "null", lessonId: "l1", profileId: null, ok: true },
    { id: "empty", lessonId: "l1", profileId: "", ok: true },
    quiz("other", "l1", "profil-b"),
    null
  ]);
  assert.equal(result.status, "ready");
  assert.deepEqual(result.quizzes.map(candidate => candidate.id), ["valid"]);
  assert.equal(result.invalidCount, 1);
});

test("quiz resolution rejects metadata that contradicts the canonical lesson", () => {
  const result = resolve(catalogue, "l1", profileId, [
    quiz("valid"),
    { ...quiz("level"), level: "5e" },
    { ...quiz("subject"), subjectId: "french" },
    { ...quiz("matiere"), matiere: "Français" },
    { ...quiz("chapter"), chapterId: "other" },
    { ...quiz("chapitre"), chapitre: "Autre chapitre" }
  ]);
  assert.equal(result.status, "ready");
  assert.deepEqual(result.quizzes.map(candidate => candidate.id), ["valid"]);
  assert.equal(result.invalidCount, 5);
});

test("accepts valid profile identifiers and rejects malformed profile arguments", () => {
  const uuid = "123e4567-e89b-42d3-a456-426614174000";
  for (const owner of [profileId, uuid]) assert.equal(resolve(catalogue, "l1", owner, [quiz("q1", "l1", owner)]).status, "ready");
  const context = createCatalogueGenerationContext({ catalogue, lessonId: "l1", profileLevel: "6e" });
  for (const owner of [null, "", "   ", "bad profile", " profil-a ", 42, "profil/a"]) {
    assert.equal(resolve(catalogue, "l1", owner, []).status, "invalid_profile");
  }
  assert.equal(resolveCatalogueLessonQuizzes({
    catalogue,
    quizzes: [],
    lessonId: "l1",
    profileId: undefined,
    validateQuiz: () => true
  }).status, "invalid_profile");
  for (const owner of [null, undefined, "", "   ", "bad profile", " profil-a ", 42, "profil/a"]) {
    assert.throws(() => attachCatalogueGenerationContext({ title: "Quiz" }, context, { profileId: owner }), /profileId/);
  }
});

test("generation context rejects level and every pre-existing metadata conflict", () => {
  const context = createCatalogueGenerationContext({ catalogue, lessonId: "l1", profileLevel: "6e" });
  assert.throws(() => createCatalogueGenerationContext({ catalogue, lessonId: "l1", profileLevel: "5e" }), /profileLevel conflicts/);
  for (const conflict of [
    { level: "4e" },
    { level: null },
    { levelId: "other" },
    { subjectId: "other" },
    { chapterId: "other" },
    { lessonId: "l2" },
    { profileId: "profil-b" }
  ]) {
    assert.throws(() => attachCatalogueGenerationContext({ title: "Quiz", ...conflict }, context, { profileId }), /conflicts/);
  }
});

test("accepts only a complete certified progression and preserves unavailable as distinct", () => {
  const snapshot = progressionFor();
  snapshot.lessons[0].explored = true;
  snapshot.lessons[0].attempts = 2;
  const model = buildCatalogueNavigationModel(catalogue, snapshot);
  assert.equal(model.progressionSource, "certified");
  assert.equal(model.lessons.find(lesson => lesson.id === "l1").status, "explored");
  assert.equal(model.lessons.find(lesson => lesson.id === "l2").status, "notStarted");
  const unavailable = buildCatalogueNavigationModel(catalogue, null);
  assert.equal(unavailable.progressionSource, "unavailable");
  assert.ok(unavailable.lessons.every(lesson => lesson.status === "unavailable" && lesson.attempts === 0));
});

test("keeps the complete 94-lesson progression certified in filtered views", () => {
  const snapshot = progressionFor(LESSON_CATALOGUE);
  const full = buildCatalogueNavigationModel(LESSON_CATALOGUE, snapshot);
  assert.equal(full.progressionSource, "certified");
  assert.equal(full.counts.total, 94);
  const sixth = buildCatalogueNavigationModel(LESSON_CATALOGUE, snapshot, { level: "6e" });
  assert.equal(sixth.progressionSource, "certified");
  assert.equal(sixth.lessonCount, 34);
  assert.equal(sixth.counts.total, 34);
  const fifth = buildCatalogueNavigationModel(LESSON_CATALOGUE, snapshot, { level: "5e" });
  assert.equal(fifth.progressionSource, "certified");
  assert.equal(fifth.lessonCount, 37);
  assert.equal(fifth.counts.total, 37);
  assert.ok(sixth.lessons.every(lesson => lesson.status === "notStarted"));
  const seconde = buildCatalogueNavigationModel(LESSON_CATALOGUE, snapshot, { level: "Seconde" });
  assert.equal(seconde.progressionSource, "certified");
  assert.equal(seconde.lessonCount, 23);
});

test("rejects partial, empty, unknown, duplicate, invalid and contradictory progression snapshots", () => {
  const cases = [
    () => ({ lessons: progressionFor().lessons.slice(0, 1) }),
    () => ({ lessons: [] }),
    () => ({ lessons: [...progressionFor().lessons, { lessonId: "unknown", mastered: false, explored: false, attempts: 0 }] }),
    () => ({ lessons: [...progressionFor().lessons, progressionFor().lessons[0]] }),
    () => {
      const snapshot = progressionFor();
      snapshot.lessons[0].lessonId = "bad id";
      return snapshot;
    },
    () => {
      const snapshot = progressionFor();
      snapshot.lessons[0].mastered = "false";
      return snapshot;
    },
    () => {
      const snapshot = progressionFor();
      snapshot.lessons[0].attempts = -1;
      return snapshot;
    },
    () => {
      const snapshot = progressionFor();
      snapshot.lessons[0].mastered = true;
      snapshot.lessons[0].explored = false;
      snapshot.lessons[0].attempts = 2;
      return snapshot;
    },
    () => {
      const snapshot = progressionFor();
      snapshot.lessons[0].explored = true;
      return snapshot;
    },
    () => {
      const snapshot = progressionFor();
      snapshot.lessons[0].subjectId = "Other";
      return snapshot;
    },
    () => {
      const snapshot = progressionFor();
      snapshot.lessons[0].id = "other";
      return snapshot;
    }
  ];
  for (const makeSnapshot of cases) {
    const model = buildCatalogueNavigationModel(catalogue, makeSnapshot());
    assert.equal(model.progressionSource, "unavailable");
    assert.ok(model.lessons.every(lesson => lesson.status === "unavailable"));
    assert.equal(model.counts.notStarted, 0);
  }
});

test("normalizes accents and internal whitespace in search and renderers", () => {
  const model = buildCatalogueNavigationModel(catalogue, progressionFor());
  assert.deepEqual(searchCatalogueNavigation(model, "  COMPARER   LES  ").map(lesson => lesson.id), ["l1"]);
  assert.deepEqual(searchCatalogueNavigation(model, "comparer   les").map(lesson => lesson.id), ["l1"]);
  assert.deepEqual(searchCatalogueNavigation(model, "DECIMAUX").map(lesson => lesson.id), ["l2"]);
  assert.equal(searchCatalogueNavigation(model, "   ").length, 2);
  assert.match(renderNativeCatalogueView(model, { query: "comparer   les" }), /1 leçon\(s\)/);
  assert.match(renderNativeCatalogueView(model, { query: "   " }), /2 leçon\(s\)/);
});

test("escapes renderer data and rejects incomplete hierarchical filter paths", () => {
  const hostile = "<img src=x onerror=alert(1)>";
  const model = { tree: [{ id: hostile, title: hostile, subjects: [] }], lessons: [{ id: hostile, title: hostile, status: hostile }] };
  const html = renderNativeCatalogueView(model, { query: hostile });
  assert.doesNotMatch(html, /<img/);
  assert.match(html, /&lt;img/);
  const valid = buildCatalogueNavigationModel(catalogue, progressionFor());
  assert.throws(() => renderNativeCatalogueView(valid, { selectedSubject: "maths" }), /selectedLevel/);
  assert.throws(() => renderNativeCatalogueView(valid, { selectedLevel: "6e", selectedChapter: "fractions" }), /selectedSubject/);
  assert.match(renderNativeCatalogueView(valid, {
    selectedLevel: "6e",
    selectedSubject: "maths",
    selectedChapter: "fractions",
    query: "comparer   les"
  }), /1 leçon\(s\)/);
});

test("delegated events ignore outside click and input targets and clean up", () => {
  const listeners = new Map();
  const root = {
    addEventListener: (name, handler) => listeners.set(name, handler),
    removeEventListener: name => listeners.delete(name),
    contains: target => target.inside === true
  };
  const selected = [];
  const searches = [];
  const detach = attachNativeCatalogueEvents(root, {
    onLessonSelect: id => selected.push(id),
    onSearch: value => searches.push(value)
  });
  listeners.get("click")({ target: { inside: false, closest: () => ({ dataset: { catalogueLesson: "outside" } }) } });
  listeners.get("input")({ target: { inside: false, matches: () => true, value: "outside" } });
  listeners.get("input")({ target: { inside: true, matches: () => true, value: "maths" } });
  assert.deepEqual(selected, []);
  assert.deepEqual(searches, ["maths"]);
  detach();
  assert.equal(listeners.size, 0);
});

import test from "node:test";
import assert from "node:assert/strict";
import { createCatalogueNavigationController, mountNativeCatalogueNavigation } from "../src/catalogue-navigation-controller.js";

function makeModel() {
  return { tree: [
    { id: "6e", title: "6e", subjects: [
      { id: "maths", title: "Maths", chapters: [
        { id: "fractions", title: "Fractions", lessons: [
          { id: "l1", title: "Comparer les fractions", status: "explored" },
          { id: "l2", title: "Additionner les nombres décimaux", status: "notStarted" }
        ] },
        { id: "calcul", title: "Calcul", lessons: [{ id: "l3", title: "Calcul mental", status: "mastered" }] }
      ] }
    ] },
    { id: "seconde", title: "Seconde", subjects: [
      { id: "maths", title: "Maths", chapters: [
        { id: "fonctions", title: "Fonctions", lessons: [{ id: "l4", title: "Fonctions affines", status: "notStarted" }] }
      ] }
    ] }
  ] };
}

function duplicateSubjectModel() {
  return { tree: [{ id: "6e", title: "6e", subjects: [
    { id: "maths", title: "Maths", chapters: [{ id: "a", title: "A", lessons: [{ id: "l1", title: "Un" }] }] },
    { id: "maths", title: "Maths", chapters: [{ id: "b", title: "B", lessons: [{ id: "l2", title: "Deux" }] }] }
  ] }] };
}

function duplicateChapterModel() {
  return { tree: [{ id: "6e", title: "6e", subjects: [
    { id: "maths", title: "Maths", chapters: [
      { id: "fractions", title: "Fractions", lessons: [{ id: "l1", title: "Un" }] },
      { id: "fractions", title: "Fractions", lessons: [{ id: "l2", title: "Deux" }] }
    ] }
  ] }] };
}

function duplicateLessonModel() {
  return { tree: [{ id: "6e", title: "6e", subjects: [
    { id: "maths", title: "Maths", chapters: [
      { id: "fractions", title: "Fractions", lessons: [{ id: "l1", title: "Un" }, { id: "l1", title: "Deux" }] }
    ] }
  ] }] };
}

async function mountHarness(model, onLessonSelect = () => {}) {
  const listeners = new Map();
  let html = "";
  let search = null;
  let inside = true;
  const ownerDocument = { activeElement: null };
  const root = {
    ownerDocument,
    get innerHTML() { return html; },
    set innerHTML(value) {
      html = value;
      search = {
        selectionStart: 2,
        selectionEnd: 4,
        focus() { ownerDocument.activeElement = this; },
        setSelectionRange(start, end) { this.selectionStart = start; this.selectionEnd = end; }
      };
    },
    querySelector: selector => selector === "[data-catalogue-search]" ? search : null,
    addEventListener: (name, handler) => listeners.set(name, handler),
    removeEventListener: name => listeners.delete(name),
    contains: () => inside
  };
  const mounted = mountNativeCatalogueNavigation(root, model, { onLessonSelect });
  return {
    mounted,
    listeners,
    ownerDocument,
    root,
    getSearch: () => search,
    setInside: value => { inside = value; }
  };
}

function clickTarget(attribute, value) {
  return {
    dataset: { [attribute.replace(/^data-/, "").replace(/-([a-z])/g, (_match, character) => character.toUpperCase())]: value },
    hasAttribute: name => name === attribute,
    closest: () => clickTarget(attribute, value)
  };
}

test("starts with the full catalogue and coherent counts", () => {
  const controller = createCatalogueNavigationController(makeModel());
  assert.equal(controller.getView().counts.total, 4);
  assert.equal(controller.getView().counts.visible, 4);
});

test("cascading filters reset incompatible dependent selections", () => {
  const controller = createCatalogueNavigationController(makeModel());
  assert.equal(controller.setLevel("6e"), true);
  assert.equal(controller.setSubject("maths"), true);
  assert.equal(controller.setChapter("fractions"), true);
  assert.deepEqual(controller.getView().visibleLessons.map(lesson => lesson.id), ["l1", "l2"]);
  assert.equal(controller.selectLesson("l1"), true);
  assert.equal(controller.setLevel("seconde"), true);
  assert.equal(controller.getState().subjectId, null);
  assert.equal(controller.getState().chapterId, null);
  assert.equal(controller.getView().selectedLesson, null);
  assert.deepEqual(controller.getView().visibleLessons.map(lesson => lesson.id), ["l4"]);
});

test("rejects global, unknown and repeated-subject selections across levels", () => {
  const controller = createCatalogueNavigationController(makeModel());
  assert.equal(controller.setSubject("maths"), false);
  assert.equal(controller.setSubject("maths", null), false);
  assert.equal(controller.setLevel("6e"), true);
  assert.equal(controller.setSubject("missing"), false);
  assert.equal(controller.setSubject("maths"), true);
  assert.deepEqual(controller.getView().visibleLessons.map(lesson => lesson.id), ["l1", "l2", "l3"]);
  assert.equal(controller.setSubject("maths", "seconde"), true);
  assert.deepEqual(controller.getView().visibleLessons.map(lesson => lesson.id), ["l4"]);
  assert.equal(controller.setLevel("unknown"), false);
});

test("rejects a subject duplicated within one level even when titles match", () => {
  const controller = createCatalogueNavigationController(duplicateSubjectModel());
  assert.equal(controller.setSubject("maths", "6e"), false);
  assert.equal(controller.setChapter("a", "maths", "6e"), false);
  assert.equal(controller.getState().subjectId, null);
  assert.equal(controller.getView().counts.visible, 2);
});

test("rejects a chapter duplicated within one subject", () => {
  const controller = createCatalogueNavigationController(duplicateChapterModel());
  assert.equal(controller.setSubject("maths", "6e"), true);
  assert.equal(controller.setChapter("fractions", "maths", "6e"), false);
  assert.equal(controller.getState().chapterId, null);
});

test("rejects incomplete chapter paths and accepts one valid unique path", () => {
  const controller = createCatalogueNavigationController(makeModel());
  assert.equal(controller.setChapter("fractions", null, "6e"), false);
  assert.equal(controller.setChapter("fractions", "missing", "6e"), false);
  assert.equal(controller.setChapter("fractions", "maths", null), false);
  assert.equal(controller.setChapter("fractions", "maths", "seconde"), false);
  assert.equal(controller.setChapter("fractions", "maths", "6e"), true);
  assert.deepEqual(controller.getState(), {
    levelId: "6e",
    subjectId: "maths",
    chapterId: "fractions",
    query: "",
    selectedLessonId: null
  });
  assert.deepEqual(controller.getView().visibleLessons.map(lesson => lesson.id), ["l1", "l2"]);
});

test("normalizes search accents and spaces, clears hidden selection and enforces the limit", () => {
  const controller = createCatalogueNavigationController(makeModel());
  assert.equal(controller.selectLesson("l1"), true);
  controller.setQuery("fonctions affine");
  assert.deepEqual(controller.getView().visibleLessons.map(lesson => lesson.id), ["l4"]);
  assert.equal(controller.getView().selectedLesson, null);
  controller.setQuery("  COMPARER   LES  ");
  assert.deepEqual(controller.getView().visibleLessons.map(lesson => lesson.id), ["l1"]);
  controller.setQuery("DECIMAUX");
  assert.deepEqual(controller.getView().visibleLessons.map(lesson => lesson.id), ["l2"]);
  controller.setQuery("x".repeat(200));
  assert.equal(controller.getState().query.length, 160);
});

test("selects only visible unique lessons", () => {
  const controller = createCatalogueNavigationController(makeModel());
  controller.setLevel("6e");
  assert.equal(controller.selectLesson("l4"), false);
  assert.equal(controller.selectLesson("l2"), true);
  assert.equal(controller.getView().selectedLesson.id, "l2");
  const duplicated = createCatalogueNavigationController(duplicateLessonModel());
  assert.equal(duplicated.selectLesson("l1"), false);
  assert.equal(duplicated.getView().selectedLesson, null);
});

test("clear restores the catalogue and notifies with coherent counts", () => {
  const updates = [];
  const controller = createCatalogueNavigationController(makeModel(), { onChange: view => updates.push(view.counts.visible) });
  controller.setLevel("6e");
  controller.setQuery("absent");
  controller.clear();
  assert.equal(controller.getState().levelId, null);
  assert.equal(controller.getState().query, "");
  assert.equal(controller.getView().counts.visible, 4);
  assert.deepEqual(updates, [3, 0, 4]);
});

test("rejects an invalid model or callback", () => {
  assert.throws(() => createCatalogueNavigationController(null), /catalogue model/);
  assert.throws(() => createCatalogueNavigationController(makeModel(), { onChange: null }), /onChange/);
});

test("mount routes actions, preserves search focus and cursor, and destroys listeners", async () => {
  const harness = await mountHarness(makeModel());
  const selected = [];
  harness.mounted.destroy();
  const second = await mountHarness(makeModel(), lesson => selected.push(lesson.id));
  second.ownerDocument.activeElement = second.getSearch();
  second.listeners.get("input")({ target: { matches: () => true, value: "comparer   les" } });
  assert.equal(second.mounted.controller.getView().counts.visible, 1);
  assert.equal(second.ownerDocument.activeElement, second.getSearch());
  assert.equal(second.getSearch().selectionStart, 2);
  assert.equal(second.getSearch().selectionEnd, 4);
  second.listeners.get("click")({ target: clickTarget("data-catalogue-level", "6e") });
  assert.equal(second.mounted.controller.getState().levelId, "6e");
  second.listeners.get("click")({ target: clickTarget("data-catalogue-lesson", "l1") });
  assert.deepEqual(selected, ["l1"]);
  second.mounted.destroy();
  assert.equal(second.listeners.size, 0);
  assert.equal(harness.listeners.size, 0);
});

test("getState returns a defensive snapshot", () => {
  const controller = createCatalogueNavigationController(makeModel());
  const snapshot = controller.getState();
  snapshot.levelId = "seconde";
  snapshot.query = "forged";
  assert.equal(controller.getState().levelId, null);
  assert.equal(controller.getState().query, "");
});

test("getView mutations cannot modify the source model or later views", () => {
  const model = makeModel();
  const controller = createCatalogueNavigationController(model);
  const view = controller.getView();
  view.visibleLessons[0].title = "MUTATED";
  view.tree[0].subjects[0].chapters[0].lessons[0].title = "TREE MUTATED";
  view.counts.visible = 999;
  assert.equal(model.tree[0].subjects[0].chapters[0].lessons[0].title, "Comparer les fractions");
  assert.equal(controller.getView().visibleLessons[0].title, "Comparer les fractions");
  assert.equal(controller.getView().counts.visible, 4);
});

test("onChange mutations cannot modify the source model or later views", () => {
  const model = makeModel();
  const controller = createCatalogueNavigationController(model, {
    onChange: view => {
      view.visibleLessons[0].title = "CALLBACK MUTATED";
      view.tree[0].subjects[0].chapters[0].lessons[0].title = "TREE CALLBACK MUTATED";
    }
  });
  controller.setQuery("fractions");
  assert.equal(model.tree[0].subjects[0].chapters[0].lessons[0].title, "Comparer les fractions");
  assert.equal(controller.getView().visibleLessons[0].title, "Comparer les fractions");
});

test("onLessonSelect receives a defensive object", async () => {
  const model = makeModel();
  let received = null;
  const harness = await mountHarness(model, lesson => {
    received = lesson;
    lesson.title = "CALLBACK MUTATED";
  });
  harness.listeners.get("click")({ target: clickTarget("data-catalogue-lesson", "l1") });
  assert.equal(received.title, "CALLBACK MUTATED");
  assert.equal(model.tree[0].subjects[0].chapters[0].lessons[0].title, "Comparer les fractions");
  assert.equal(harness.mounted.controller.getView().selectedLesson.title, "Comparer les fractions");
  harness.mounted.destroy();
});

test("mount ignores outside input events and keeps normal input functional", async () => {
  const harness = await mountHarness(makeModel());
  harness.setInside(false);
  harness.listeners.get("input")({ target: { matches: () => true, value: "fractions" } });
  assert.equal(harness.mounted.controller.getState().query, "");
  assert.equal(harness.mounted.controller.getView().counts.visible, 4);
  harness.setInside(true);
  harness.listeners.get("input")({ target: { matches: () => true, value: "comparer   les" } });
  assert.equal(harness.mounted.controller.getView().counts.visible, 1);
  harness.mounted.destroy();
  assert.equal(harness.listeners.size, 0);
});

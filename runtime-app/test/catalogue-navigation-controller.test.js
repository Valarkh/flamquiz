import test from "node:test";
import assert from "node:assert/strict";
import { createCatalogueNavigationController } from "../src/catalogue-navigation-controller.js";

const model = { tree: [
  { id: "6e", title: "6e", subjects: [
    { id: "maths", title: "Maths", chapters: [
      { id: "fractions", title: "Fractions", lessons: [
        { id: "l1", title: "Comparer les fractions", status: "explored" },
        { id: "l2", title: "Additionner", status: "notStarted" }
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

test("starts with the full catalogue and reports visible and total counts", () => {
  const controller = createCatalogueNavigationController(model);
  assert.equal(controller.getView().counts.total, 4);
  assert.equal(controller.getView().counts.visible, 4);
});

test("cascading filters reset incompatible selections", () => {
  const controller = createCatalogueNavigationController(model);
  assert.equal(controller.setLevel("6e"), true);
  assert.equal(controller.setSubject("maths"), true);
  assert.equal(controller.setChapter("fractions"), true);
  assert.deepEqual(controller.getView().visibleLessons.map(item => item.id), ["l1", "l2"]);
  assert.equal(controller.selectLesson("l1"), true);
  assert.equal(controller.setLevel("seconde"), true);
  assert.equal(controller.getState().subjectId, null);
  assert.equal(controller.getState().chapterId, null);
  assert.equal(controller.getView().selectedLesson, null);
  assert.deepEqual(controller.getView().visibleLessons.map(item => item.id), ["l4"]);
});

test("rejects unknown and ambiguous hierarchy selections", () => {
  const controller = createCatalogueNavigationController(model);
  assert.equal(controller.setSubject("maths"), true);
  assert.deepEqual(controller.getView().visibleLessons.map(item => item.id), ["l1", "l2", "l3", "l4"]);
  assert.equal(controller.setLevel("unknown"), false);
  assert.equal(controller.setLevel("6e"), true);
  assert.equal(controller.setSubject("missing"), false);
  assert.equal(controller.setSubject("maths"), true);
  assert.equal(controller.setChapter("unknown"), false);
});

test("search is accent insensitive and clears a selection hidden by the query", () => {
  const controller = createCatalogueNavigationController(model);
  assert.equal(controller.selectLesson("l1"), true);
  controller.setQuery("fonctions affine");
  assert.deepEqual(controller.getView().visibleLessons.map(item => item.id), ["l4"]);
  assert.equal(controller.getView().selectedLesson, null);
  controller.setQuery("FRACTIONS");
  assert.deepEqual(controller.getView().visibleLessons.map(item => item.id), ["l1"]);
});

test("selection is restricted to the currently visible lessons", () => {
  const controller = createCatalogueNavigationController(model);
  controller.setLevel("6e");
  assert.equal(controller.selectLesson("l4"), false);
  assert.equal(controller.selectLesson("l2"), true);
  assert.equal(controller.getView().selectedLesson.id, "l2");
});

test("clear restores the complete catalogue and notifies subscribers", () => {
  const updates = [];
  const controller = createCatalogueNavigationController(model, { onChange: view => updates.push(view.counts.visible) });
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
  assert.throws(() => createCatalogueNavigationController(model, { onChange: null }), /onChange/);
});

test("mounts the hierarchy view and routes delegated actions through controller state", async () => {
  const { mountNativeCatalogueNavigation } = await import("../src/catalogue-navigation-controller.js");
  const listeners = new Map();
  let html = "";
  let search = null;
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
    addEventListener: (name, fn) => listeners.set(name, fn),
    removeEventListener: name => listeners.delete(name),
    contains: () => true
  };
  const selected = [];
  const mounted = mountNativeCatalogueNavigation(root, model, { onLessonSelect: lesson => selected.push(lesson.id) });
  assert.match(root.innerHTML, /Catalogue des leçons/);
  ownerDocument.activeElement = search;
  listeners.get("input")({ target: { matches: () => true, value: "fractions" } });
  assert.equal(ownerDocument.activeElement, search);
  assert.equal(search.selectionStart, 2);
  assert.equal(search.selectionEnd, 4);
  const clickTarget = (attribute, value) => ({
    dataset: { [attribute.replace(/^data-/, "").replace(/-([a-z])/g, (_match, char) => char.toUpperCase())]: value },
    hasAttribute: name => name === attribute,
    closest: () => clickTarget(attribute, value)
  });
  listeners.get("click")({ target: clickTarget("data-catalogue-level", "6e") });
  assert.equal(mounted.controller.getState().levelId, "6e");
  listeners.get("click")({ target: clickTarget("data-catalogue-lesson", "l1") });
  assert.deepEqual(selected, ["l1"]);
  mounted.destroy();
  assert.equal(listeners.size, 0);
});

test("exposes defensive state snapshots that cannot mutate controller state", () => {
  const controller = createCatalogueNavigationController(model);
  const snapshot = controller.getState();
  snapshot.levelId = "seconde";
  snapshot.query = "forged";
  assert.equal(controller.getState().levelId, null);
  assert.equal(controller.getState().query, "");
});


test("subject and chapter selection carries the complete hierarchy path", () => {
  const controller = createCatalogueNavigationController(model);
  assert.equal(controller.setSubject("maths", "6e"), true);
  assert.equal(controller.getState().levelId, "6e");
  assert.deepEqual(controller.getView().visibleLessons.map(item => item.id), ["l1", "l2", "l3"]);
  assert.equal(controller.setChapter("fractions", "maths", "6e"), true);
  assert.deepEqual(controller.getView().visibleLessons.map(item => item.id), ["l1", "l2"]);
  assert.equal(controller.setSubject("maths", "seconde"), true);
  assert.deepEqual(controller.getView().visibleLessons.map(item => item.id), ["l4"]);
});


test("rejects chapter selection when its subject or level path is missing or ambiguous", () => {
  const controller = createCatalogueNavigationController(model);
  assert.equal(controller.setChapter("fractions", null, "6e"), false);
  assert.equal(controller.setChapter("fractions", "missing", "6e"), false);
  assert.equal(controller.setChapter("fractions", "maths", null), false);
  assert.equal(controller.setChapter("fractions", "maths", "seconde"), false);
  assert.equal(controller.setChapter("fractions", "maths", "6e"), true);
  assert.equal(controller.getState().levelId, "6e");
  assert.equal(controller.getState().subjectId, "maths");
  assert.equal(controller.getState().chapterId, "fractions");
});

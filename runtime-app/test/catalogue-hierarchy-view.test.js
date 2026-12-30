import test from "node:test";
import assert from "node:assert/strict";
import { renderCatalogueHierarchy, attachCatalogueHierarchyEvents } from "../src/catalogue-hierarchy-view.js";

const model = { tree: [{
  id: "6e",
  title: "6e",
  subjects: [{
    id: "maths",
    title: "Maths",
    chapters: [{
      id: "fractions",
      title: "Fractions",
      lessons: [
        { id: "l1", title: "Comparer les fractions", status: "explored" },
        { id: "l2", title: "Additionner les nombres décimaux", status: "notStarted" }
      ]
    }]
  }, {
    id: "fr",
    title: "Français",
    chapters: [{
      id: "orthographe",
      title: "Orthographe",
      lessons: [{ id: "l3", title: "Les homophones", status: "mastered" }]
    }]
  }]
}] };

test("renders the complete level, subject, chapter and lesson hierarchy", () => {
  const html = renderCatalogueHierarchy(model);
  for (const text of ["6e", "Maths", "Français", "Fractions", "Orthographe", "Comparer les fractions", "Les homophones"]) {
    assert.ok(html.includes(text), text);
  }
  assert.match(html, /3 leçon\(s\)/);
});

test("filters a complete unique path without losing hierarchy and keeps counts coherent", () => {
  const html = renderCatalogueHierarchy(model, { levelId: "6e", subjectId: "maths", chapterId: "fractions" });
  assert.match(html, /Comparer les fractions/);
  assert.doesNotMatch(html, /Les homophones/);
  assert.match(html, /Tout le catalogue/);
  assert.match(html, /2 leçon\(s\)/);
});

test("rejects incomplete hierarchical renderer paths", () => {
  assert.throws(() => renderCatalogueHierarchy(model, { subjectId: "maths" }), /levelId/);
  assert.throws(() => renderCatalogueHierarchy(model, { levelId: "6e", chapterId: "fractions" }), /subjectId/);
  assert.throws(() => renderCatalogueHierarchy(model, { chapterId: "fractions" }), /levelId/);
});

test("search normalize accents and internal whitespace while preserving hierarchy", () => {
  const spaced = renderCatalogueHierarchy(model, { query: "  COMPARER   LES  " });
  assert.match(spaced, /Comparer les fractions/);
  assert.doesNotMatch(spaced, /Additionner/);
  assert.match(spaced, /1 leçon\(s\)/);
  const accents = renderCatalogueHierarchy(model, { query: "DECIMAUX" });
  assert.match(accents, /Additionner les nombres décimaux/);
  assert.match(accents, /1 leçon\(s\)/);
  const homophones = renderCatalogueHierarchy(model, { query: "homophones" });
  assert.match(homophones, /Français/);
  assert.match(homophones, /Orthographe/);
  assert.match(homophones, /Les homophones/);
});

test("escapes untrusted catalogue data, statuses, attributes and queries", () => {
  const hostile = "<img src=x onerror=alert(1)>";
  const script = "<script>alert(1)</script>";
  const hostileModel = { tree: [{
    id: hostile,
    title: script,
    subjects: [{
      id: hostile,
      title: script,
      chapters: [{
        id: hostile,
        title: script,
        lessons: [{ id: hostile, title: hostile, status: hostile }]
      }]
    }]
  }] };
  const html = renderCatalogueHierarchy(hostileModel, { query: hostile });
  assert.doesNotMatch(html, /<img/);
  assert.doesNotMatch(html, /<script/);
  assert.match(html, /&lt;img/);
  assert.match(html, /&lt;script&gt;/);
});

test("shows an empty state and zero count for no results", () => {
  const html = renderCatalogueHierarchy(model, { query: "absent" });
  assert.match(html, /Aucune leçon trouvée/);
  assert.match(html, /0 leçon\(s\)/);
});

test("delegates lesson, level, clear and search actions and removes listeners", () => {
  const listeners = new Map();
  const root = {
    addEventListener: (name, handler) => listeners.set(name, handler),
    removeEventListener: name => listeners.delete(name),
    contains: () => true
  };
  const calls = [];
  const cleanup = attachCatalogueHierarchyEvents(root, {
    onLessonSelect: id => calls.push(["lesson", id]),
    onLevelSelect: id => calls.push(["level", id]),
    onClear: () => calls.push(["clear"]),
    onSearch: value => calls.push(["search", value])
  });
  const target = (attribute, value) => ({
    dataset: { [attribute.replace(/^data-/, "").replace(/-([a-z])/g, (_match, character) => character.toUpperCase())]: value },
    hasAttribute: name => name === attribute,
    closest: () => target(attribute, value)
  });
  for (const [attribute, value] of [
    ["data-catalogue-lesson", "l1"],
    ["data-catalogue-level", "6e"],
    ["data-catalogue-clear", ""]
  ]) listeners.get("click")({ target: target(attribute, value) });
  listeners.get("input")({ target: { matches: () => true, value: "maths" } });
  assert.deepEqual(calls, [["lesson", "l1"], ["level", "6e"], ["clear"], ["search", "maths"]]);
  cleanup();
  assert.equal(listeners.size, 0);
});

test("delegates subject and chapter actions with their complete hierarchy path", () => {
  const listeners = new Map();
  const root = {
    addEventListener: (name, handler) => listeners.set(name, handler),
    removeEventListener: name => listeners.delete(name),
    contains: () => true
  };
  const calls = [];
  const cleanup = attachCatalogueHierarchyEvents(root, {
    onSubjectSelect: (id, levelId) => calls.push(["subject", id, levelId]),
    onChapterSelect: (id, subjectId, levelId) => calls.push(["chapter", id, subjectId, levelId])
  });
  const level = { dataset: { levelId: "6e" } };
  const subject = { dataset: { subjectId: "maths" } };
  const makeTarget = (attribute, value, parents = {}) => ({
    dataset: { [attribute.replace(/^data-/, "").replace(/-([a-z])/g, (_match, character) => character.toUpperCase())]: value },
    hasAttribute: name => name === attribute,
    closest(selector) {
      if (selector.includes("[data-catalogue-")) return this;
      if (selector === "[data-level-id]") return parents.level || null;
      if (selector === "[data-subject-id]") return parents.subject || null;
      return null;
    }
  });
  listeners.get("click")({ target: makeTarget("data-catalogue-subject", "maths", { level }) });
  listeners.get("click")({ target: makeTarget("data-catalogue-chapter", "fractions", { level, subject }) });
  assert.deepEqual(calls, [
    ["subject", "maths", "6e"],
    ["chapter", "fractions", "maths", "6e"]
  ]);
  cleanup();
});

test("ignores outside click and input events", () => {
  const listeners = new Map();
  let inside = false;
  const root = {
    addEventListener: (name, handler) => listeners.set(name, handler),
    removeEventListener: name => listeners.delete(name),
    contains: () => inside
  };
  const calls = [];
  const cleanup = attachCatalogueHierarchyEvents(root, {
    onLessonSelect: id => calls.push(["lesson", id]),
    onSearch: value => calls.push(["search", value])
  });
  const target = {
    dataset: { catalogueLesson: "outside" },
    hasAttribute: name => name === "data-catalogue-lesson",
    closest: () => target,
    matches: () => true,
    value: "outside"
  };
  listeners.get("click")({ target });
  listeners.get("input")({ target });
  assert.deepEqual(calls, []);
  inside = true;
  listeners.get("input")({ target: { matches: () => true, value: "maths" } });
  assert.deepEqual(calls, [["search", "maths"]]);
  cleanup();
  assert.equal(listeners.size, 0);
});

test("rejects a root without event support", () => {
  assert.throws(() => attachCatalogueHierarchyEvents(null), /root must support events/);
});

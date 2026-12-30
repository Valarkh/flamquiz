import test from "node:test";
import assert from "node:assert/strict";
import { renderCatalogueHierarchy, attachCatalogueHierarchyEvents } from "../src/catalogue-hierarchy-view.js";

const model = { tree: [{
  id: "6e", title: "6e", subjects: [{
    id: "maths", title: "Maths", chapters: [{
      id: "fractions", title: "Fractions", lessons: [
        { id: "l1", title: "Comparer les fractions", status: "explored" },
        { id: "l2", title: "Additionner", status: "notStarted" }
      ]
    }]
  }, {
    id: "fr", title: "Français", chapters: [{
      id: "orthographe", title: "Orthographe", lessons: [
        { id: "l3", title: "Les homophones", status: "mastered" }
      ]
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

test("filters to the selected level, subject and chapter without losing hierarchy", () => {
  const html = renderCatalogueHierarchy(model, { levelId: "6e", subjectId: "maths", chapterId: "fractions" });
  assert.match(html, /Comparer les fractions/);
  assert.doesNotMatch(html, /Les homophones/);
  assert.match(html, /Tout le catalogue/);
});

test("search is accent-insensitive and keeps the containing hierarchy", () => {
  const html = renderCatalogueHierarchy(model, { query: "homophones" });
  assert.match(html, /Français/);
  assert.match(html, /Orthographe/);
  assert.match(html, /Les homophones/);
  assert.doesNotMatch(html, /Comparer les fractions/);
});

test("escapes untrusted catalogue content in text and attributes", () => {
  const hostile = { tree: [{ id: 'x"><img src=x>', title: '<script>', subjects: [] }] };
  const html = renderCatalogueHierarchy(hostile);
  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /&lt;script&gt;/);
  assert.doesNotMatch(html, /<img src=x>/);
});

test("shows an empty state and zero count for no results", () => {
  const html = renderCatalogueHierarchy(model, { query: "absent" });
  assert.match(html, /Aucune leçon trouvée/);
  assert.match(html, /0 leçon\(s\)/);
});

test("delegates lesson and hierarchy actions and removes listeners", () => {
  const listeners = new Map();
  const root = {
    addEventListener: (name, fn) => listeners.set(name, fn),
    removeEventListener: name => listeners.delete(name),
    contains: () => true
  };
  const calls = [];
  const cleanup = attachCatalogueHierarchyEvents(root, {
    onLessonSelect: id => calls.push(["lesson", id]),
    onLevelSelect: id => calls.push(["level", id]),
    onSubjectSelect: id => calls.push(["subject", id]),
    onChapterSelect: id => calls.push(["chapter", id]),
    onClear: () => calls.push(["clear"]),
    onSearch: value => calls.push(["search", value])
  });
  const target = (attribute, value) => ({
    dataset: { [attribute.replace(/^data-/, "").replace(/-([a-z])/g, (_, c) => c.toUpperCase())]: value },
    hasAttribute: name => name === attribute,
    closest: () => target(attribute, value)
  });
  for (const [attribute, value] of [
    ["data-catalogue-lesson", "l1"], ["data-catalogue-level", "6e"],
    ["data-catalogue-subject", "maths"], ["data-catalogue-chapter", "fractions"],
    ["data-catalogue-clear", ""]
  ]) listeners.get("click")({ target: target(attribute, value) });
  listeners.get("input")({ target: { matches: () => true, value: "maths" } });
  assert.deepEqual(calls, [["lesson","l1"],["level","6e"],["subject","maths"],["chapter","fractions"],["clear"],["search","maths"]]);
  cleanup();
  assert.equal(listeners.size, 0);
});

test("rejects a root without event support", () => {
  assert.throws(() => attachCatalogueHierarchyEvents(null), /root must support events/);
});


test("delegates subject and chapter actions with their complete hierarchy path", () => {
  const listeners = new Map();
  const root = {
    addEventListener: (name, fn) => listeners.set(name, fn),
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
    dataset: { [attribute.replace(/^data-/, "").replace(/-([a-z])/g, (_m, c) => c.toUpperCase())]: value },
    hasAttribute: name => name === attribute,
    closest: selector => {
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

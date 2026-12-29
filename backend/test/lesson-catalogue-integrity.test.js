import test from "node:test";
import assert from "node:assert/strict";
import {
  LESSON_CATALOGUE,
  LESSON_CATALOGUE_BY_ID,
  isKnownLessonId
} from "../src/lesson-catalogue.js";

test("the historical catalogue keeps its documented 56 lessons split by level", () => {
  assert.equal(LESSON_CATALOGUE.length, 56);
  assert.equal(LESSON_CATALOGUE.filter(lesson => lesson.level === "6e").length, 33);
  assert.equal(LESSON_CATALOGUE.filter(lesson => lesson.level === "Seconde").length, 23);
});

test("lesson identifiers are unique and the lookup map covers every catalogue entry", () => {
  const ids = LESSON_CATALOGUE.map(lesson => lesson.lessonId);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(LESSON_CATALOGUE_BY_ID.size, LESSON_CATALOGUE.length);
  for (const lesson of LESSON_CATALOGUE) {
    assert.equal(LESSON_CATALOGUE_BY_ID.get(lesson.lessonId), lesson);
    assert.equal(isKnownLessonId(lesson.lessonId), true);
  }
});

test("every catalogue entry has complete non-empty pedagogical metadata", () => {
  for (const lesson of LESSON_CATALOGUE) {
    for (const field of ["lessonId", "level", "subjectId", "chapterId", "title"]) {
      assert.equal(typeof lesson[field], "string", lesson.lessonId + ": " + field + " must be a string");
      assert.ok(lesson[field].trim().length > 0, lesson.lessonId + ": " + field + " must not be empty");
    }
    assert.ok(
      lesson.lessonId.startsWith(lesson.level === "6e" ? "6e." : "seconde."),
      lesson.lessonId + ": identifier prefix must match its level"
    );
  }
});

test("unknown, malformed and non-string identifiers are never accepted", () => {
  for (const value of ["", "6e.maths.unknown", "seconde.unknown", "6e.maths.calcul", null, undefined, 42, {}, []]) {
    assert.equal(isKnownLessonId(value), false);
  }
});

test("the catalogue and its entries are immutable", () => {
  assert.equal(Object.isFrozen(LESSON_CATALOGUE), true);
  for (const lesson of LESSON_CATALOGUE) assert.equal(Object.isFrozen(lesson), true);
});

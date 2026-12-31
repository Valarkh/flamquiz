// M165 — L1 : identifiants stables de leçons, catalogue figé et non-dérive du miroir inline.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { slugifyLessonPart, makeLessonId, LESSON_ID_PATTERN } from "../src/lesson-id.js";
import { LESSON_CATALOGUE, isKnownLessonId } from "../../backend/src/lesson-catalogue.js";

test("L1 lesson-id : slugs déterministes, accents et ponctuation normalisés", () => {
  assert.equal(slugifyLessonPart("Nombres décimaux"), "nombres-decimaux");
  assert.equal(slugifyLessonPart("L’Antiquité"), "l-antiquite");
  assert.equal(slugifyLessonPart("Égypte, Grèce et Rome"), "egypte-grece-et-rome");
  assert.equal(slugifyLessonPart(""), "sans-nom");
  assert.equal(makeLessonId("6e", "Maths", "Nombres et calculs", "Calcul"), "6e.maths.nombres-et-calculs.calcul");
  assert.equal(makeLessonId("Seconde", "Français", "Style", "Figures de style"), "seconde.francais.style.figures-de-style");
  assert.ok(LESSON_ID_PATTERN.test(makeLessonId("6e", "Maths", "Nombres et calculs", "Calcul")));
  // Stabilité : indépendant des questions générées, seules les métadonnées de leçon comptent.
  assert.equal(
    makeLessonId("6e", "Maths", "Nombres et calculs", "Calcul"),
    makeLessonId("6e", "Maths", "Nombres et calculs", "Calcul")
  );
  assert.notEqual(
    makeLessonId("6e", "Maths", "Nombres et calculs", "Calcul"),
    makeLessonId("Seconde", "Maths", "Nombres et calculs", "Calcul")
  );
});

test("L1 lesson-id : le miroir inline du jeu historique ne dérive pas", () => {
  const html = readFileSync(new URL("../../runtime-app/public/legacy/index.html", import.meta.url), "utf8");
  const slugMatch = html.match(/function slugifyLessonPart\(value\)\{[\s\S]*?\n\}/);
  const idMatch = html.match(/function makeLessonId\(level,subjectId,chapterId,title\)\{[\s\S]*?\n\}/);
  assert.ok(slugMatch && idMatch, "fonctions miroir présentes dans le jeu");
  const mirrorSlug = new Function(`${slugMatch[0]}; return slugifyLessonPart;`)();
  const mirrorId = new Function(`${slugMatch[0]}\n${idMatch[0]}; return makeLessonId;`)();
  const samples = [
    ["6e", "Maths", "Nombres et calculs", "Calcul"],
    ["6e", "Français", "L’Antiquité", "Égypte, Grèce et Rome"],
    ["Seconde", "Sciences", "Le vivant", "Biodiversité"],
    ["6e", "Anglais", "Les bases", "Be, have et vocabulaire"],
    ["6e", "", "", ""],
    ["6e", "Maths", "Grandeurs et proportions", "Angles, figures, périmètres et aires"]
  ];
  for (const [level, subject, chapter, title] of samples) {
    assert.equal(mirrorSlug(subject), slugifyLessonPart(subject), `slug miroir divergent pour ${subject}`);
    assert.equal(mirrorId(level, subject, chapter, title), makeLessonId(level, subject, chapter, title), `lessonId miroir divergent pour ${title}`);
  }
});

test("L1 catalogue : 56 références historiques préservées et ajouts éditoriaux séparés", () => {
  const historical = LESSON_CATALOGUE.filter(lesson => lesson.catalogueType !== "editorial");
  const editorial = LESSON_CATALOGUE.filter(lesson => lesson.catalogueType === "editorial");
  assert.equal(historical.length, 56);
  assert.equal(LESSON_CATALOGUE.length, 78);
  assert.equal(editorial.length, 22);
  assert.equal(editorial.filter(lesson => lesson.level === "6e").length, 1);
  assert.equal(editorial.filter(lesson => lesson.level === "5e").length, 21);
  assert.equal(LESSON_CATALOGUE.filter(lesson => lesson.level === "5e").length, 21);
  const ids = LESSON_CATALOGUE.map(lesson => lesson.lessonId);
  assert.equal(new Set(ids).size, ids.length, "lessonId uniques");
  for (const lesson of LESSON_CATALOGUE) {
    assert.ok(LESSON_ID_PATTERN.test(lesson.lessonId), `format invalide : ${lesson.lessonId}`);
    assert.ok(lesson.lessonId.length <= 128);
  }
  const sixth = historical.filter(lesson => lesson.level === "6e");
  assert.equal(sixth.length, 33, "33 leçons historiques de 6e = seuil ea/ex");
  assert.equal(sixth.filter(lesson => lesson.subjectId === "Maths").length, 10, "10 leçons historiques de maths = badge em");
  assert.equal(sixth.filter(lesson => lesson.subjectId === "Français").length, 7, "7 leçons historiques de français = badge ef");
  assert.equal(historical.filter(lesson => lesson.level === "Seconde").length, 23);
  assert.ok(isKnownLessonId("6e.maths.nombres-et-calculs.calcul"));
  assert.ok(isKnownLessonId("6e.maths.nombres-et-calculs.nombres-entiers"));
  assert.equal(isKnownLessonId("6e.maths.nombres-et-calculs.inconnu"), false);
  assert.equal(isKnownLessonId(null), false);
});

test("L1 catalogue : chaque lessonId du catalogue est reproduit par makeLessonId", () => {
  for (const lesson of LESSON_CATALOGUE) {
    assert.equal(
      makeLessonId(lesson.level, lesson.subjectId, lesson.chapterId, lesson.title),
      lesson.lessonId,
      `catalogue divergent pour ${lesson.lessonId}`
    );
  }
});

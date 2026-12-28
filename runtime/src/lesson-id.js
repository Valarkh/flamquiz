// M165 — Identifiants stables de leçons, indépendants des questions générées.
// lessonId = slug déterministe de (niveau, matière, chapitre, titre). Le titre historique
// rester une donnée produit : tout renommage de leçon doit s'accompagner d'une revue du
// catalogue figé backend (backend/src/lesson-catalogue.js).
// MIROIR : runtime-app/public/legacy/index.html embarque une copie inline de slugifyLessonPart
// et makeLessonId (le jeu historique est autonome). Un test L1 vérifie la non-dérive des deux.

export function slugifyLessonPart(value) {
  const slug = String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || "sans-nom";
}

export function makeLessonId(level, subjectId, chapterId, title) {
  const parts = [level, subjectId, chapterId, title].map(slugifyLessonPart);
  const identifier = parts.join(".");
  // La regex du moteur de progression impose 1..128 caractères [A-Za-z0-9._:-].
  return identifier.slice(0, 128).replace(/[.-]+$/, "");
}

export const LESSON_ID_PATTERN = /^[A-Za-z0-9._:-]{1,128}$/;

-- M165 — métadonnées pédagogiques des versions immuables de quiz.
-- lesson_id : identifiant stable de leçon (runtime/src/lesson-id.js), nul pour les quiz
-- photo/révision/bonus qui ne sont rattachés à aucune leçon du catalogue.
-- Les tentatives training sans lesson_id connu du catalogue restent exclues de la
-- progression des leçons (moteur backend/src/progression.js), jamais devinées par titre.
alter table flamquiz.quiz_versions
  add column if not exists lesson_id text
  check (lesson_id is null or (length(lesson_id) between 1 and 128 and lesson_id !~ '[^A-Za-z0-9._:-]'));

import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { LESSON_CATALOGUE } from "../src/lesson-catalogue.js";
import { compileEditorialBatch, validateEditorialBatch } from "../../runtime/src/editorial-import.js";
import { makeLessonId } from "../../runtime/src/lesson-id.js";

const batch = JSON.parse(await readFile(new URL("../../docs/editorial/batches/MATHS-5E-FRACTIONS-LITTERAL-LOT01.json", import.meta.url), "utf8"));

test("M182 — le lot fractions/calcul littéral 5e compile avec 16 leçons et reste non soumis/non publié", () => {
  const validation = validateEditorialBatch(batch, { lessonCatalogue: LESSON_CATALOGUE, now: new Date("2026-12-31T22:00:00.000Z") });
  assert.equal(validation.valid, true, JSON.stringify(validation.errors, null, 2));
  const compiled = compileEditorialBatch(batch, {
    lessonCatalogue: LESSON_CATALOGUE,
    now: new Date("2026-12-31T22:00:00.000Z")
  });

  assert.equal(compiled.valid, true);
  assert.equal(compiled.candidates.length, 32);
  assert.deepEqual(compiled.report.counts, {
    sources: 4,
    lessons: 16,
    resources: 16,
    questions: 150,
    submissionReady: 0
  });
  assert.equal(compiled.report.missingBindings.length, 134);
  assert.ok(compiled.candidates.every(candidate => candidate.submissionReady === false));
  assert.ok(compiled.candidates.every(candidate =>
    candidate.blockingReasons.some(reason => reason.code === "RIGHTS_NOT_CONFIRMED")
  ));
  assert.equal(compiled.publication.submitted, false);
  assert.equal(compiled.publication.published, false);
  assert.equal(compiled.publication.aiCalls, 0);

  const allContent = [...batch.lessons, ...batch.resources];
  assert.equal(new Set(allContent.map(item => item.contentId)).size, 32);
  assert.ok(allContent.every(item =>
    item.provenance.includes("Sources de provenance :") && !item.provenance.includes("undefined")
  ));

  const allQuestions = allContent.flatMap(item => item.questions);
  assert.equal(allQuestions.length, 150);
  assert.equal(new Set(allQuestions.map(question => question.questionId)).size, 150);
  assert.equal(new Set(allQuestions.flatMap(question => question.choices.map(choice => choice.choiceId))).size, 530);
  assert.ok(allQuestions.every(question =>
    question.correctChoiceIds.length === 1 &&
    question.choices.some(choice => choice.choiceId === question.correctChoiceIds[0])
  ));

  for (const lesson of batch.lessons) {
    assert.equal(
      lesson.identity.lessonId,
      makeLessonId("5e", "Maths", "Nombres et calculs", lesson.identity.title)
    );
    assert.ok(LESSON_CATALOGUE.some(item => item.lessonId === lesson.identity.lessonId));
  }

  for (const lesson of batch.lessons) {
    const resource = batch.resources.find(item =>
      lesson.questions.every(question => question.revisionLink.resource.contentId === item.contentId)
    );
    assert.ok(resource, lesson.contentId);
    assert.equal(resource.questions.length, 1);
    assert.ok(lesson.questions.every(question =>
      resource.questions.some(remediation => remediation.questionId === question.revisionLink.resource.questions[0].questionId)
    ));
  }

  assert.ok(batch.lessons.some(lesson => lesson.contentId === "m5-alg-05-preuve-generale"));
  const distributivity = batch.lessons.find(lesson => lesson.contentId === "m5-alg-03-distributivite");
  assert.ok(distributivity);
  assert.ok(distributivity.structure.course[0].body.includes("### Exercices corrigés"));
  assert.ok(distributivity.structure.course[0].body.includes("### Transfert corrigé"));
  assert.ok(distributivity.structure.course[0].body.includes("2,5x+1,2x=3,7x"));
  const distributivityQuestion = distributivity.questions.find(question => question.questionId === "NC03-Q06");
  assert.equal(
    distributivityQuestion.explanation,
    "L'opération principale est la multiplication par 5 ; les autres expressions sont une somme ou une différence."
  );
});

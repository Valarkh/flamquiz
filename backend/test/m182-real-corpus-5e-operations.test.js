import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { LESSON_CATALOGUE } from "../src/lesson-catalogue.js";
import { compileEditorialBatch } from "../../runtime/src/editorial-import.js";
import { makeLessonId } from "../../runtime/src/lesson-id.js";

const batch = JSON.parse(await readFile(new URL("../../docs/editorial/batches/MATHS-5E-OPERATIONS-LOT01.json", import.meta.url), "utf8"));

test("M182 — le lot opérations 5e compile avec 10 leçons et reste non soumis/non publié", () => {
  const compiled = compileEditorialBatch(batch, {
    lessonCatalogue: LESSON_CATALOGUE,
    now: new Date("2026-12-31T22:00:00.000Z")
  });

  assert.equal(compiled.valid, true);
  assert.equal(compiled.candidates.length, 20);
  assert.deepEqual(compiled.report.counts, {
    sources: 3,
    lessons: 10,
    resources: 10,
    questions: 45,
    submissionReady: 0
  });
  assert.equal(compiled.report.missingBindings.length, 35);
  assert.ok(compiled.candidates.every(candidate => candidate.submissionReady === false));
  assert.ok(compiled.candidates.every(candidate =>
    candidate.blockingReasons.some(reason => reason.code === "RIGHTS_NOT_CONFIRMED")
  ));
  assert.equal(compiled.publication.submitted, false);
  assert.equal(compiled.publication.published, false);
  assert.equal(compiled.publication.aiCalls, 0);

  const allContent = [...batch.lessons, ...batch.resources];
  assert.equal(new Set(allContent.map(item => item.contentId)).size, 20);
  assert.ok(allContent.every(item =>
    item.provenance.includes("Sources de provenance :") && !item.provenance.includes("undefined")
  ));

  const allQuestions = allContent.flatMap(item => item.questions);
  assert.equal(allQuestions.length, 45);
  assert.equal(new Set(allQuestions.map(question => question.questionId)).size, 45);
  assert.equal(new Set(allQuestions.flatMap(question => question.choices.map(choice => choice.choiceId))).size, 135);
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

  const euclidean = batch.lessons.find(item => item.contentId === "m5-ops-multiples-division-euclidienne");
  assert.equal(euclidean.questions.length, 6);
  assert.equal(euclidean.questions.find(question => question.questionId === "M5-OPS-07-Q06").correctChoiceIds.length, 1);

  const decimalProducts = batch.lessons.find(item => item.contentId === "m5-ops-puissances-10-produits-decimaux");
  assert.equal(decimalProducts.questions.length, 5);
  assert.equal(decimalProducts.questions.find(question => question.questionId === "M5-OPS-11-Q05").choices.find(choice =>
    choice.choiceId === "M5-OPS-11-Q05-C"
  ).text, "48");
});

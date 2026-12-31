import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { LESSON_CATALOGUE } from "../src/lesson-catalogue.js";
import { compileEditorialBatch } from "../../runtime/src/editorial-import.js";

const batch = JSON.parse(await readFile(new URL("../../docs/editorial/batches/MATHS-5E-OPERATIONS-LOT01.json", import.meta.url), "utf8"));

test("M182 — le lot opérations 5e compile sans soumission ni publication", () => {
  const compiled = compileEditorialBatch(batch, {
    lessonCatalogue: LESSON_CATALOGUE,
    now: new Date("2027-01-01T00:00:00.000Z")
  });

  assert.equal(compiled.valid, true);
  assert.equal(batch.lessons.length, 10);
  assert.equal(batch.resources.length, 10);
  assert.equal(batch.lessons.reduce((sum, item) => sum + item.questions.length, 0), 35);
  assert.equal(batch.resources.reduce((sum, item) => sum + item.questions.length, 0), 10);

  const allItems = [...batch.lessons, ...batch.resources];
  const allQuestions = allItems.flatMap(item => item.questions);
  const lessonIds = batch.lessons.map(item => item.contentId);
  const resourceIds = batch.resources.map(item => item.contentId);
  const questionIds = allQuestions.map(question => question.questionId);
  const choiceIds = allQuestions.flatMap(question => question.choices.map(choice => choice.choiceId));

  assert.equal(new Set(lessonIds).size, 10);
  assert.equal(new Set(resourceIds).size, 10);
  assert.equal(new Set([...lessonIds, ...resourceIds]).size, 20);
  assert.equal(new Set(questionIds).size, 45);
  assert.equal(new Set(choiceIds).size, 135);
  assert.ok(allQuestions.every(question =>
    question.correctChoiceIds.length === 1 &&
    question.correctChoiceIds.every(id => question.choices.some(choice => choice.choiceId === id))
  ));
  assert.ok(allQuestions.every(question =>
    question.sourceIds.length > 0 &&
    question.sourceIds.every(id => batch.sources.some(source => source.sourceId === id))
  ));
  assert.ok(allItems.every(item =>
    item.provenance.includes("Sources de provenance :") &&
    !item.provenance.includes("undefined")
  ));

  for (const lesson of batch.lessons) {
    for (const question of lesson.questions) {
      assert.ok(question.revisionLink, question.questionId);
      const resource = batch.resources.find(item => item.contentId === question.revisionLink.resource.contentId);
      assert.ok(resource, question.questionId);
      assert.deepEqual(
        question.revisionLink.resource.questions.map(item => item.questionId),
        resource.questions.map(item => item.questionId)
      );
    }
  }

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
});

test("M182 — les calculs des questions opérations 5e sont cohérents", () => {
  const expected = new Map([
    ["M5-OPS-02-Q01", "5×8+6"],
    ["M5-OPS-02-Q02", "4×3−5"],
    ["M5-OPS-02-Q03", "3×2,40+2×1,50"],
    ["M5-OPS-03-Q01", "22"],
    ["M5-OPS-03-Q02", "36"],
    ["M5-OPS-03-Q03", "14"],
    ["M5-OPS-04-Q01", "21"],
    ["M5-OPS-04-Q02", "31"],
    ["M5-OPS-04-Q03", "34"],
    ["M5-OPS-07-Q02", "7 et 4"],
    ["M5-OPS-07-Q03", "41=6×6+5"],
    ["M5-OPS-08-Q01", "Oui, car 2+3+4=9"],
    ["M5-OPS-08-Q02", "Non, car 1+2+3+5=11"],
    ["M5-OPS-08-Q03", "Oui, car 4+5+7+2=18"],
    ["M5-OPS-09-Q01", "12"],
    ["M5-OPS-09-Q02", "35"],
    ["M5-OPS-09-Q03", "8,4"],
    ["M5-OPS-11-Q01", "34,5"],
    ["M5-OPS-11-Q02", "0,072"],
    ["M5-OPS-11-Q03", "1,2"],
    ["M5-OPS-11-Q04", "4,2"],
    ["M5-OPS-11-Q05", "48"]
  ]);

  const questions = batch.lessons.flatMap(item => item.questions);
  for (const [questionId, answer] of expected) {
    const question = questions.find(item => item.questionId === questionId);
    assert.ok(question, questionId);
    assert.equal(
      question.choices.find(choice => question.correctChoiceIds.includes(choice.choiceId))?.text,
      answer,
      questionId
    );
  }
});

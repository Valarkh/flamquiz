import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { LESSON_CATALOGUE } from "../src/lesson-catalogue.js";
import { compileEditorialBatch } from "../../runtime/src/editorial-import.js";

const batch = JSON.parse(await readFile(new URL("../../docs/editorial/batches/MATHS-6E-LOT02.json", import.meta.url), "utf8"));

test("M182 — le lot 02 de mathématiques 6e compile sans soumission ni publication", () => {
  const compiled = compileEditorialBatch(batch, { lessonCatalogue: LESSON_CATALOGUE, now: new Date("2026-12-31T21:00:00.000Z") });
  assert.equal(compiled.valid, true);
  assert.equal(compiled.candidates.length, 8);
  assert.deepEqual(compiled.report.counts, { sources: 6, lessons: 4, resources: 4, questions: 28, submissionReady: 0 });
  assert.equal(compiled.report.missingBindings.length, 24);
  assert.ok(compiled.candidates.every(candidate => candidate.submissionReady === false));
  assert.ok(compiled.candidates.every(candidate => candidate.blockingReasons.some(reason => reason.code === "RIGHTS_NOT_CONFIRMED")));
  assert.equal(compiled.publication.submitted, false);
  assert.equal(compiled.publication.published, false);
  assert.equal(compiled.publication.aiCalls, 0);
  const cal = compiled.candidates.find(candidate => candidate.contentId === "m6-cal-01");
  assert.equal(cal.payload.questions.find(question => question.questionId === "M6-CAL-01-Q05").q, "Sami calcule 2,4 + 0,56 et trouve 2,96. Son résultat est-il correct ?");
});

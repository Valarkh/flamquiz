import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { LESSON_CATALOGUE } from "../src/lesson-catalogue.js";
import { compileEditorialBatch } from "../../runtime/src/editorial-import.js";

const batch = JSON.parse(await readFile(new URL("../../docs/editorial/batches/MATHS-5E-RELATIFS-LOT01.json", import.meta.url), "utf8"));

test("M182 — le premier lot de relatifs 5e compile sans soumission ni publication", () => {
  const compiled = compileEditorialBatch(batch, { lessonCatalogue: LESSON_CATALOGUE, now: new Date("2026-12-31T21:00:00.000Z") });
  assert.equal(compiled.valid, true);
  assert.ok([...batch.lessons, ...batch.resources].every(item => !item.provenance.includes("undefined") && item.provenance.includes("Sources de provenance :")));
  assert.equal(compiled.candidates.length, 8);
  assert.deepEqual(compiled.report.counts, { sources: 3, lessons: 4, resources: 4, questions: 24, submissionReady: 0 });
  assert.equal(compiled.report.missingBindings.length, 20);
  assert.ok(compiled.candidates.every(candidate => candidate.submissionReady === false));
  assert.ok(compiled.candidates.every(candidate => candidate.blockingReasons.some(reason => reason.code === "RIGHTS_NOT_CONFIRMED")));
  assert.equal(compiled.publication.submitted, false);
  assert.equal(compiled.publication.published, false);
  assert.equal(compiled.publication.aiCalls, 0);
  const place = compiled.candidates.find(candidate => candidate.contentId === "m5-rel-placement");
  assert.equal(place.payload.lessonId, "5e.maths.nombres-et-calculs.lire-et-placer-un-nombre-relatif-sur-une-droite-graduee");
});

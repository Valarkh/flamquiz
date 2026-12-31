import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { normalizeCatalogueSubmissionSource } from "../src/catalogue-authorizations.js";
import { createChildQuiz, sha256Bytes } from "../../runtime/src/pedagogical-media.js";
import { isValidQuizForStart } from "../../runtime/src/session-protocol.js";
import { Q06_SPEC, assemblyCubes, geometryVerification, layerCubes, projections } from "../../reports/m177/geometry.mjs";

const candidateUrl = new URL("../../reports/m177/solides-volumes.m177.candidate.json", import.meta.url);
const manifestUrl = new URL("../../reports/m177/schema-manifest.json", import.meta.url);

async function readJson(url) {
  return JSON.parse(await readFile(url, "utf8"));
}

async function assertSchemaLabels(name, expected) {
  const svg = await readFile(new URL(`../../reports/m177/schemas/${name}.svg`, import.meta.url), "utf8");
  const actual = Array.from(svg.matchAll(/data-cube="([^"]+)"/g), match => match[1]).sort();
  assert.deepEqual(actual, [...expected].sort(), name);
  return svg;
}

test("M177 le candidat réel est distinct, complet et jamais validé ou publié", async () => {
  const candidate = await readJson(candidateUrl);
  assert.equal(candidate.version, "2026-12-31-m177-draft-1");
  assert.notEqual(candidate.version, candidate.supersedes.version);
  assert.equal(candidate.supersedes.preservedUnchanged, true);
  assert.equal(candidate.status, "pending_human_review");
  assert.equal(candidate.proposedQuestions.length, 7);
  assert.equal(candidate.excludedQuestions.length, 1);
  assert.equal(candidate.excludedQuestions[0].questionId, "m177-solides-q07");
  assert.equal(candidate.excludedQuestions[0].includedInM174Payload, false);
  assert.equal(candidate.publication.submittedToCurator, false);
  assert.equal(candidate.publication.humanValidated, false);
  assert.equal(candidate.publication.rightsConfirmed, false);
  assert.equal(candidate.publication.officiallyPublished, false);
  assert.equal(candidate.rights.rightsConfirmed, false);
  for (const question of candidate.proposedQuestions) {
    assert.equal(question.status, "pending_human_review");
    assert.equal(question.rights.rightsConfirmed, false);
    assert.ok(Object.values(question.humanReview).every(value => value === null));
    assert.equal(question.schema.humanVisualReview, null);
  }
  const serialized = JSON.stringify(candidate);
  assert.equal(serialized.includes('"humanApproved":true') || serialized.includes('"humanApproved": true'), false);
  assert.equal(serialized.includes('"rightsConfirmed":true') || serialized.includes('"rightsConfirmed": true'), false);
});

test("M177 les sources primaires et la nuance de calendrier sont traçables", async () => {
  const candidate = await readJson(candidateUrl);
  const bo = candidate.sourceAudit.find(source => source.sourceId === "BO-2025");
  const eduscol = candidate.sourceAudit.find(source => source.sourceId === "EDUSCOL-6E");
  assert.equal(bo.url, "https://www.education.gouv.fr/sites/default/files/Bulletin_officiel_MENJS_2025_04_17_BO16-1744875208.pdf");
  assert.equal(bo.sha256, "23cc266157182194314efbc9b2cb6762ae87b8ec886717530b4a834052142e4f");
  assert.equal(eduscol.url, "https://eduscol.education.gouv.fr/sites/default/files/document/exemplesmiseenoeuvre6e-mathpdf-111549.pdf");
  assert.equal(eduscol.sha256, "d385a3014833688facea2c07b1371952b3bb6cba4cd9649113ecf54a9a4678dc");
  assert.match(candidate.programme.dateNuance, /6e à la rentrée 2025-2026/);
  assert.match(candidate.programme.dateNuance, /CM2 à la rentrée 2026-2027/);
  assert.deepEqual(candidate.programme.objectives.map(objective => objective.objectiveId), [
    "cm3-unit", "compare-volumes", "determine-volume", "vision-space"
  ]);
  assert.ok(candidate.missingSources.length >= 5);
});

test("M177 la géométrie, les réponses et les schémas correspondent exactement", async () => {
  const candidate = await readJson(candidateUrl);
  const manifest = await readJson(manifestUrl);
  assert.deepEqual(candidate.geometryVerification, geometryVerification());
  const verification = geometryVerification();
  assert.equal(verification.q06.matchCount, 1);
  assert.deepEqual(verification.q06.matches[0].heights, [[2, 1], [1, 1]]);
  assert.equal(verification.q06.matches[0].totalCubes, 5);
  assert.deepEqual(verification.q06.views.top, [[1, 1], [1, 1]]);
  assert.deepEqual(verification.q06.views.front, [2, 1]);
  assert.deepEqual(verification.q06.views.right, [2, 1]);

  const expectedCubes = {
    "q02-couches": 8,
    "q03-couches": 27,
    "q04-couches": 24,
    "q05-comparaison": 12,
    "q06-assemblage-solution": 5
  };
  for (const [name, expected] of Object.entries(expectedCubes)) {
    assert.equal(manifest[name].svg.dataCubes, expected, name);
  }
  for (const [name, entry] of Object.entries(manifest)) {
    const svg = await readFile(new URL(`../../reports/m177/schemas/${name}.svg`, import.meta.url));
    const png = await readFile(new URL(`../../reports/m177/schemas/${name}.png`, import.meta.url));
    assert.equal(sha256Bytes(svg), entry.svg.sha256, name);
    assert.equal(sha256Bytes(png), entry.png.sha256, name);
    assert.equal(svg.length, entry.svg.bytes, name);
    assert.equal(png.length, entry.png.bytes, name);
    assert.equal(png.readUInt32BE(16), 960, name);
    assert.equal(png.readUInt32BE(20), 540, name);
  }

  const coordinateLabels = cubes => cubes.map(cube => `${cube.x},${cube.y},${cube.z}`);
  await assertSchemaLabels("q02-couches", coordinateLabels(layerCubes(2, 2, 2)));
  await assertSchemaLabels("q03-couches", coordinateLabels(layerCubes(3, 3, 3)));
  await assertSchemaLabels("q04-couches", coordinateLabels(layerCubes(4, 3, 2)));
  await assertSchemaLabels("q05-comparaison", [
    ...layerCubes(1, 3, 2).map(cube => `A:${cube.x},${cube.y},${cube.z}`),
    ...layerCubes(1, 6, 1).map(cube => `B:${cube.x},${cube.y},${cube.z}`)
  ]);
  await assertSchemaLabels("q06-assemblage-solution", coordinateLabels(assemblyCubes(Q06_SPEC.heights)));
  const views = projections(Q06_SPEC.heights);
  const q06ViewsSvg = await assertSchemaLabels("q06-vues", [
    ...views.top.flatMap((row, y) => row.flatMap((occupied, x) => occupied ? [`top:${x},${y}`] : [])),
    ...views.front.flatMap((height, x) => Array.from({ length: height }, (_, z) => `front:${x},${z}`)),
    ...views.right.flatMap((height, y) => Array.from({ length: height }, (_, z) => `right:${y},${z}`))
  ]);
  for (const view of ["dessus", "face", "droite"]) assert.match(q06ViewsSvg, new RegExp(`data-view="${view}"`));

  const q06 = candidate.proposedQuestions.find(question => question.questionId === "m177-solides-q06");
  assert.equal(q06.choices[1].label, "5 cubes");
  assert.equal(q06.correctChoiceId, q06.choices[1].choiceId);
  assert.match(q06.explanation, /2 \+ 1 \+ 1 \+ 1 = 5/);
  assert.equal(q06.solutionSchema.includedInM174Payload, false);
  assert.equal(q06.solutionSchema.humanVisualReview, null);
  assert.equal(candidate.m174Payload.questions.some(question => JSON.stringify(question).includes("q06-assemblage-solution")), false);
});

test("M177 le mapping M174 est cohérent, valide et reste sous la limite HTTP", async () => {
  const candidate = await readJson(candidateUrl);
  const payload = candidate.m174Payload;
  assert.equal(payload.questions.length, candidate.proposedQuestions.length);
  assert.ok(Buffer.byteLength(JSON.stringify(payload)) <= 65536);
  assert.equal(isValidQuizForStart(payload), true);
  const normalized = normalizeCatalogueSubmissionSource({
    lessonId: payload.lessonId,
    editorialKey: candidate.editorialKey,
    payload
  });
  assert.equal(normalized.sourcePayload.questions.length, 7);
  assert.equal(normalized.sourcePayload.pedagogicalContractVersion, 1);

  for (const proposed of candidate.proposedQuestions) {
    const mapped = payload.questions.find(question => question.questionId === proposed.questionId);
    assert.ok(mapped, proposed.questionId);
    assert.equal(mapped.q, proposed.prompt);
    assert.deepEqual(mapped.choices, proposed.choices.map(choice => choice.label));
    assert.deepEqual(mapped.choiceIds, proposed.choices.map(choice => choice.choiceId));
    assert.equal(mapped.choices[mapped.answer], proposed.answer);
    assert.equal(mapped.choiceIds[mapped.answer], proposed.correctChoiceId);
    assert.equal(mapped.why, proposed.explanation);
    assert.deepEqual(mapped.feedbackByChoice, proposed.feedbackByChoice);
    assert.equal(mapped.questionVersion, proposed.version);
    assert.ok(mapped.sourceRefs.length >= 1);
    assert.ok(mapped.provenance.length >= 1);
    assert.equal(Object.hasOwn(mapped.feedbackByChoice, String(mapped.answer)), false);
    for (const feedback of Object.values(mapped.feedbackByChoice)) assert.ok(feedback.length <= 240);
    if (proposed.schema.required) {
      assert.equal(mapped.mediaRequired, true);
      assert.equal(mapped.media.length, 1);
      assert.equal(mapped.media[0].mimeType, "image/svg+xml");
      assert.equal(mapped.media[0].questionId, proposed.questionId);
      assert.equal(mapped.media[0].questionVersion, proposed.version);
      const svg = await readFile(new URL(`../../${proposed.schema.svg}`, import.meta.url));
      assert.equal(mapped.media[0].bytes, svg.length);
      assert.equal(mapped.media[0].sha256, sha256Bytes(svg));
    } else {
      assert.equal(mapped.media, undefined);
    }
    if (proposed.transferCheck) {
      assert.deepEqual(mapped.transferCheck, proposed.transferCheck);
      assert.notEqual(mapped.transferCheck.q, mapped.q);
      assert.equal(Object.hasOwn(mapped.transferCheck.feedbackByChoice, String(mapped.transferCheck.answer)), false);
    }
  }
  assert.equal(payload.questions.some(question => question.questionId === "m177-solides-q07"), false);

  const child = createChildQuiz(payload);
  assert.equal(isValidQuizForStart(child), true);
  const q06 = child.questions.find(question => question.questionId === "m177-solides-q06");
  assert.equal(q06.transferCheck, undefined);
  assert.equal(q06.hasTransferCheck, true);
  assert.equal(JSON.stringify(child).includes("Une autre grille 2 × 2"), false);
  assert.equal(JSON.stringify(child).includes("Toutes les piles ont une hauteur de 1"), false);
});

import test from "node:test";
import assert from "node:assert/strict";
import { normalizeCatalogueSubmissionSource } from "../src/catalogue-authorizations.js";
import {
  M177_LESSON_ID,
  createM177SyntheticPayload
} from "../../tests/fixtures/m177/synthetic-quiz.js";

function normalize(payload) {
  return normalizeCatalogueSubmissionSource({
    lessonId: M177_LESSON_ID,
    editorialKey: "m177-contract-test",
    payload
  });
}

test("M177 la normalisation M174 conserve médias, sources, feedback et transfert", () => {
  const payload = createM177SyntheticPayload();
  const result = normalize(payload);
  assert.equal(result.sourcePayload.pedagogicalContractVersion, 1);
  assert.equal(result.sourcePayload.questions.length, 2);
  assert.deepEqual(result.sourcePayload.questions[0].media, payload.questions[0].media);
  assert.deepEqual(result.sourcePayload.questions[0].feedbackByChoice, payload.questions[0].feedbackByChoice);
  assert.deepEqual(result.sourcePayload.questions[0].transferCheck, payload.questions[0].transferCheck);
  assert.deepEqual(result.sourcePayload.questions[0].sourceRefs, payload.questions[0].sourceRefs);
  assert.equal(result.sourcePayload.questions[0].provenance, payload.questions[0].provenance);
  assert.equal(result.sourcePayload.questions[0].questionVersion, payload.questions[0].questionVersion);
  assert.equal(JSON.stringify(result.sourcePayload).includes("familyId"), false);
  assert.ok(result.sourcePayloadHash.match(/^[a-f0-9]{64}$/));
});

test("M177 les dossiers incomplets et médias invalides sont refusés à la soumission", () => {
  const mutations = [
    payload => { payload.questions[0].media = []; },
    payload => { payload.questions[0].media[0].sha256 = "0".repeat(64); },
    payload => { payload.questions[0].media[0].questionVersion = "autre-version"; },
    payload => { payload.questions[0].media[0].mimeType = "text/html"; },
    payload => { payload.questions[0].sourceRefs = []; },
    payload => { payload.questions[0].provenance = ""; },
    payload => { payload.questions[0].feedbackByChoice["1"] = "Feedback sur la bonne réponse."; },
    payload => { payload.questions[0].transferCheck.q = payload.questions[0].q; },
    payload => { payload.pedagogicalContractVersion = 2; },
    payload => { payload.questions[0].hasTransferCheck = true; }
  ];
  for (const mutate of mutations) {
    const payload = createM177SyntheticPayload();
    mutate(payload);
    assert.throws(() => normalize(payload), error => error?.code === "CATALOGUE_QUESTIONS_INVALID");
  }
});

test("M177 un ancien payload reste normalisé sans nouveau champ", () => {
  const payload = createM177SyntheticPayload();
  delete payload.pedagogicalContractVersion;
  for (const question of payload.questions) {
    for (const key of [
      "questionId", "questionVersion", "mediaRequired", "media", "feedbackByChoice",
      "transferCheck", "sourceRefs", "provenance"
    ]) delete question[key];
  }
  const result = normalize(payload);
  assert.equal(Object.hasOwn(result.sourcePayload, "pedagogicalContractVersion"), false);
  assert.ok(result.sourcePayload.questions.every(question => Object.keys(question).every(key =>
    ["q", "choices", "answer", "why", "choiceIds"].includes(key))));
});

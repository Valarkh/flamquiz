import test from "node:test";
import assert from "node:assert/strict";
import { normalizeCatalogueSubmissionSource } from "../src/catalogue-authorizations.js";
import { bindEditorialResources, compileEditorialBatch } from "../../runtime/src/editorial-import.js";
import {
  M182_CANONICAL_LESSON,
  M182_NOW,
  createSyntheticBatch
} from "../../tests/fixtures/m182/synthetic-batch.js";

const options = { lessonCatalogue: [M182_CANONICAL_LESSON], now: new Date(M182_NOW) };
const clone = value => JSON.parse(JSON.stringify(value));

function compiledSubmissions() {
  const initial = compileEditorialBatch(createSyntheticBatch(), options);
  const bound = bindEditorialResources(initial, [{
    contentId: "content-resource-synthetique",
    contentVersion: "content-resource-synthetique-v1",
    quizId: "catalogue-test-synthetique-m182-resource",
    quizVersion: "v-publication-synthetique-1"
  }]);
  return bound.candidates.map(candidate => candidate.submission);
}

function normalize(submission) {
  return normalizeCatalogueSubmissionSource(clone(submission));
}

test("M182 backend — la normalisation M174 conserve le cours, les champs question et les liens M180", () => {
  const [sourceSubmission, resourceSubmission] = compiledSubmissions();
  const source = normalize(sourceSubmission);
  const resource = normalize(resourceSubmission);
  assert.equal(source.sourcePayload.editorialImportContractVersion, 1);
  assert.deepEqual(source.sourcePayload.editorialContent, sourceSubmission.payload.editorialContent);
  assert.deepEqual(source.sourcePayload.revisionLinks, sourceSubmission.payload.revisionLinks);
  assert.deepEqual(resource.sourcePayload.editorialContent, resourceSubmission.payload.editorialContent);
  for (const key of ["notionId", "competencyId", "answerType", "difficulty", "prerequisiteIds", "editorialStatus", "audience", "sourceIds"]) {
    assert.deepEqual(source.sourcePayload.questions[0][key], sourceSubmission.payload.questions[0][key], key);
  }
  assert.equal(source.sourcePayload.questions[0].contentClassification.level, "SIMPLE");
  assert.deepEqual(source.sourcePayload.questions[0].feedbackByChoice, sourceSubmission.payload.questions[0].feedbackByChoice);
  assert.equal(JSON.stringify(source.sourcePayload).includes("profileId"), false);
});

test("M182 backend — le contenu éditorial participe à la version immuable", () => {
  const [sourceSubmission] = compiledSubmissions();
  const initial = normalize(sourceSubmission);
  const changedSubmission = clone(sourceSubmission);
  changedSubmission.payload.editorialContent.structure.course[0].body += " Précision éditoriale.";
  const changed = normalize(changedSubmission);
  assert.notEqual(changed.source.quiz_version, initial.source.quiz_version);
  assert.notEqual(changed.sourcePayloadHash, initial.sourcePayloadHash);
  assert.deepEqual(changed.sourcePayload.questions, initial.sourcePayload.questions);
});

test("M182 backend — les additions mal formées ou privées sont refusées fail-closed", () => {
  const [sourceSubmission] = compiledSubmissions();
  const mutations = [
    payload => { payload.editorialContent.structure.course[0].profileId = "profil-prive"; },
    payload => { payload.editorialContent.familyId = "famille-privee"; },
    payload => { delete payload.questions[0].notionId; },
    payload => { payload.questions[0].sourceIds = ["source-absente"]; },
    payload => { payload.editorialContent.status = "published"; },
    payload => { payload.editorialContent.editorialKey = "autre-cle"; },
    payload => { payload.editorialImportContractVersion = 2; }
  ];
  for (const mutate of mutations) {
    const submission = clone(sourceSubmission);
    mutate(submission.payload);
    assert.throws(() => normalize(submission), error => error?.code === "CATALOGUE_EDITORIAL_IMPORT_INVALID");
  }
});

test("M182 backend — un ancien payload sans additions reste accepte et inchange dans son contrat", () => {
  const payload = {
    title: "Ancien quiz synthétique",
    subject: "Maths",
    questions: [{ q: "Question historique ?", choices: ["A", "B"], answer: 0, why: "Explication historique." }]
  };
  const result = normalizeCatalogueSubmissionSource({
    lessonId: M182_CANONICAL_LESSON.lessonId,
    editorialKey: "legacy-m182-regression",
    payload
  });
  assert.equal(result.sourcePayload.editorialImportContractVersion, undefined);
  assert.equal(result.sourcePayload.editorialContent, undefined);
  assert.equal(result.sourcePayload.revisionLinks, undefined);
  assert.deepEqual(Object.keys(result.sourcePayload.questions[0]).sort(), ["answer", "choiceIds", "choices", "q", "why"].sort());
});

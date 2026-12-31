import test from "node:test";
import assert from "node:assert/strict";
import {
  EDITORIAL_IMPORT_CONTRACT_VERSION,
  EditorialImportError,
  bindEditorialResources,
  compileEditorialBatch,
  submissionForCandidate,
  validateEditorialBatch
} from "../src/editorial-import.js";
import { isValidQuizForStart } from "../src/session-protocol.js";
import { isValidRevisionResourceContract } from "../src/revision-contract.js";
import {
  M182_CANONICAL_LESSON,
  M182_MARKER,
  M182_NOW,
  createSyntheticBatch
} from "../../tests/fixtures/m182/synthetic-batch.js";

const options = { lessonCatalogue: [M182_CANONICAL_LESSON], now: new Date(M182_NOW) };
const clone = value => JSON.parse(JSON.stringify(value));

function validationErrors(mutate, overrideOptions = {}) {
  const batch = createSyntheticBatch();
  mutate(batch);
  const report = validateEditorialBatch(batch, { ...options, ...overrideOptions });
  assert.equal(report.valid, false);
  assert.ok(report.errors.length > 0);
  for (const error of report.errors) {
    assert.equal(typeof error.code, "string");
    assert.equal(typeof error.contentId, "string");
    assert.equal(typeof error.field, "string");
    assert.equal(typeof error.message, "string");
  }
  return report.errors;
}

function hasError(errors, code, field = null) {
  return errors.some(error => error.code === code && (field === null || error.field.includes(field)));
}

function publishedBinding(contentVersion = "content-resource-synthetique-v1") {
  return {
    contentId: "content-resource-synthetique",
    contentVersion,
    quizId: "catalogue-test-synthetique-m182-resource",
    quizVersion: "v-publication-synthetique-1"
  };
}

function nextVersion(previous) {
  const next = clone(previous);
  next.batchId = "batch-synthetique-m182-v2";
  for (const content of [...next.lessons, ...next.resources]) {
    content.previousVersion = content.contentVersion;
    content.contentVersion = `${content.contentVersion}-v2`;
  }
  next.lessons[0].questions[0].questionVersion = "source-q1-v2";
  next.lessons[0].questions[0].revisionLink.resource.contentVersion = next.resources[0].contentVersion;
  return next;
}

function assertNoPrivateKeys(value) {
  if (!value || typeof value !== "object") return;
  for (const [key, child] of Object.entries(value)) {
    assert.ok(!["familyId", "profileId", "contentScope", "generationId", "registrarId", "contributionId", "contributorAccountId", "sourceQuizId", "sourceQuizVersion"].includes(key), `private key ${key}`);
    assertNoPrivateKeys(child);
  }
}

test("M182 L1 — un lot synthétique valide compile les cours et questions sans publication ni IA", () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = () => { throw new Error("network forbidden"); };
  try {
    const compiled = compileEditorialBatch(createSyntheticBatch(), options);
    assert.equal(compiled.contractVersion, EDITORIAL_IMPORT_CONTRACT_VERSION);
    assert.equal(compiled.valid, true);
    assert.equal(compiled.candidates.length, 2);
    assert.deepEqual(compiled.publication, { submitted: false, published: false, aiCalls: 0 });
    assert.deepEqual(compiled.report.counts, { sources: 2, lessons: 1, resources: 1, questions: 2, submissionReady: 1 });
    assert.equal(compiled.defaultsApplied.length, 2);
    assert.ok(compiled.defaultsApplied.every(entry => entry.level === "SIMPLE"));
    assert.equal(compiled.report.missingBindings.length, 1);
    const source = compiled.candidates.find(candidate => candidate.kind === "lesson");
    const resource = compiled.candidates.find(candidate => candidate.kind === "resource");
    assert.equal(source.submissionReady, false);
    assert.equal(source.blockingReasons[0].code, "RESOURCE_BINDING_REQUIRED");
    assert.equal(source.payload.revisionLinks, undefined);
    assert.equal(resource.submissionReady, true);
    assert.equal(resource.payload.questions[0].contentClassification.level, "SIMPLE");
    assert.equal(resource.payload.questions[0].feedbackByChoice["1"].includes(M182_MARKER), true);
    assert.equal(resource.payload.questions[0].notionId, "notion-volume");
    assert.equal(resource.payload.questions[0].competencyId, "competency-volume");
    assert.equal(resource.payload.questions[0].answerType, "single-choice");
    assert.equal(resource.payload.editorialContent.structure.course.length, 1);
    assert.equal(resource.payload.editorialContent.officialExpectations.length, 1);
    assert.equal(resource.payload.editorialContent.sources.length, 2);
    assert.deepEqual(resource.sourceQuestionMap, [{ sourceQuestionId: "q1", questionId: "resource-q1", questionVersion: "resource-q1-v1" }]);
    assertNoPrivateKeys(resource.payload);
    assert.equal(JSON.stringify(compiled).includes("aiCalls\":1"), false);
    const submission = submissionForCandidate(resource);
    assert.equal(submission.lessonId, M182_CANONICAL_LESSON.lessonId);
    assert.equal(submission.payload.editorialKey, undefined);
    submission.payload.title = "modified";
    assert.notEqual(resource.submission.payload.title, "modified");
    assert.throws(() => submissionForCandidate(source), error => error instanceof EditorialImportError
      && hasError(error.errors, "RESOURCE_BINDING_REQUIRED"));
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("M182 L1 — le binding publié résout le contrat M180 sans inventer d’identité", () => {
  const initial = compileEditorialBatch(createSyntheticBatch(), options);
  const bound = bindEditorialResources(initial, [publishedBinding()]);
  const source = bound.candidates.find(candidate => candidate.kind === "lesson");
  assert.equal(source.submissionReady, true);
  assert.equal(source.payload.revisionResourceContractVersion, 1);
  assert.deepEqual(source.payload.revisionLinks, [{
    sourceQuestionId: "source-q1",
    sourceQuestionVersion: "source-q1-v1",
    notionId: "notion-volume",
    competencyId: "competency-volume",
    explanation: `${M182_MARKER} — explication corrective préproduite.`,
    resource: {
      scope: "official",
      quizId: "catalogue-test-synthetique-m182-resource",
      quizVersion: "v-publication-synthetique-1",
      questionIds: ["resource-q1"]
    }
  }]);
  const official = { ...source.payload, quizId: "catalogue-test-synthetique-m182-source", quizVersion: "v-source-1", contentScope: "official" };
  assert.equal(isValidRevisionResourceContract(official), true);
  assert.equal(isValidQuizForStart(official), true);
  assert.equal(initial.candidates.find(candidate => candidate.kind === "lesson").payload.revisionLinks, undefined);
  assert.throws(() => bindEditorialResources(initial, [publishedBinding(), { ...publishedBinding(), quizVersion: "v-autre" }]),
    error => hasError(error.errors, "RESOURCE_BINDING_CONFLICT"));
});

test("M182 L1 — les schémas inconnus, versions de contrat et portées privées sont refusés", () => {
  assert.ok(hasError(validationErrors(batch => { batch.contractVersion = 2; }), "UNSUPPORTED_CONTRACT_VERSION", "contractVersion"));
  assert.ok(hasError(validationErrors(batch => { batch.unexpected = true; }), "UNKNOWN_FIELD", "unexpected"));
  const errors = validationErrors(batch => { batch.lessons[0].profileId = "private-profile"; });
  assert.ok(hasError(errors, "PRIVATE_SCOPE_FORBIDDEN", "profileId"));
  assert.ok(hasError(errors, "UNKNOWN_FIELD", "profileId"));
  assert.ok(hasError(validationErrors(batch => { batch.lessons[0].contentScope = "official"; }), "PRIVATE_SCOPE_FORBIDDEN"));
});

test("M182 L1 — les identifiants dupliqués sont refusés avec leur contenu et champ", () => {
  const errors = validationErrors(batch => { batch.resources.push(clone(batch.resources[0])); });
  assert.ok(hasError(errors, "DUPLICATE_IDENTIFIER", "contentId"));
  assert.ok(hasError(errors, "DUPLICATE_IDENTIFIER", "editorialKey"));
  const questionErrors = validationErrors(batch => {
    const duplicate = clone(batch.resources[0].questions[0]);
    duplicate.questionVersion = "resource-q1-v2";
    batch.resources[0].questions.push(duplicate);
  });
  assert.ok(hasError(questionErrors, "DUPLICATE_IDENTIFIER", "questions.resource-q1"));
});

test("M182 L1 — les références de notions, compétences et attendus manquants sont refusées", () => {
  assert.ok(hasError(validationErrors(batch => { batch.lessons[0].objectives[0].notionIds = ["notion-absente"]; }), "NOTION_NOT_FOUND", "notionIds"));
  assert.ok(hasError(validationErrors(batch => { batch.lessons[0].questions[0].notionId = "notion-absente"; }), "NOTION_NOT_FOUND", "notionId"));
  assert.ok(hasError(validationErrors(batch => { batch.lessons[0].competencies[0].officialExpectationIds = ["expectation-absente"]; }), "EXPECTATION_NOT_FOUND"));
  assert.ok(hasError(validationErrors(batch => { batch.lessons[0].notions[1].competencyIds = ["competency-absente"]; }), "COMPETENCY_NOT_FOUND"));
});

test("M182 L1 — une ressource corrective absente ou incohérente bloque le lot", () => {
  assert.ok(hasError(validationErrors(batch => { batch.lessons[0].questions[0].revisionLink = null; }), "CORRECTIVE_RESOURCE_REQUIRED", "revisionLink"));
  assert.ok(hasError(validationErrors(batch => { batch.lessons[0].questions[0].revisionLink.resource.contentId = "ressource-absente"; }), "CORRECTIVE_RESOURCE_NOT_FOUND"));
  assert.ok(hasError(validationErrors(batch => { batch.lessons[0].questions[0].revisionLink.resource.questions[0].questionId = "question-absente"; }), "CORRECTIVE_QUESTION_NOT_FOUND"));
  assert.ok(hasError(validationErrors(batch => { batch.lessons[0].questions[0].revisionLink.resource.questions[0].questionVersion = "version-absente"; }), "CORRECTIVE_QUESTION_VERSION_CONFLICT"));
  assert.ok(hasError(validationErrors(batch => { batch.resources[0].questions[0].revisionLink = clone(batch.lessons[0].questions[0].revisionLink); }), "REVISION_LINK_ON_RESOURCE"));
});

test("M182 L1 — les sources manquantes et les attendus non officiels sont refusés", () => {
  assert.ok(hasError(validationErrors(batch => { batch.lessons[0].questions[0].sourceIds = ["source-absente"]; }), "SOURCE_NOT_FOUND", "sourceIds"));
  assert.ok(hasError(validationErrors(batch => { batch.lessons[0].questions[0].sourceIds = []; }), "INVALID_ARRAY", "sourceIds"));
  assert.ok(hasError(validationErrors(batch => { batch.lessons[0].officialExpectations[0].sourceIds = ["source-domaine-synthetique"]; }), "OFFICIAL_SOURCE_REQUIRED"));
});

test("M182 L1 — une réponse unique exige exactement une bonne réponse existante", () => {
  assert.ok(hasError(validationErrors(batch => {
    batch.lessons[0].questions[0].correctChoiceIds = ["source-q1-a", "source-q1-b"];
  }), "SINGLE_ANSWER_REQUIRED", "correctChoiceIds"));
  const missing = validationErrors(batch => { batch.lessons[0].questions[0].correctChoiceIds = []; });
  assert.ok(hasError(missing, "CORRECT_ANSWER_REQUIRED", "correctChoiceIds"));
  assert.ok(hasError(validationErrors(batch => { batch.lessons[0].questions[0].correctChoiceIds = ["choice-absente"]; }), "CORRECT_ANSWER_NOT_FOUND"));
});

test("M182 L1 — les doublons exacts sont détectés même avec des identifiants différents", () => {
  const errors = validationErrors(batch => {
    const source = batch.lessons[0].questions[0];
    const resource = batch.resources[0].questions[0];
    resource.prompt = source.prompt;
    resource.choices.forEach((choice, index) => { choice.text = source.choices[index].text; });
    resource.explanation = source.explanation;
  });
  assert.ok(hasError(errors, "DUPLICATE_QUESTION_EXACT", "questions.resource-q1"));
});

test("M182 L1 — une nouvelle version préserve l’ancien lot et exige des versions de question cohérentes", () => {
  const previous = createSyntheticBatch();
  const initial = compileEditorialBatch(previous, options);
  const initialSnapshot = JSON.stringify(initial);
  const next = nextVersion(previous);
  const binding = publishedBinding(next.resources[0].contentVersion);
  const compiled = compileEditorialBatch(next, { ...options, previousBatch: previous, resourceBindings: [binding] });
  assert.equal(compiled.report.preservedPreviousVersions.length, 2);
  assert.ok(compiled.report.preservedPreviousVersions.every(entry => entry.preserved === true));
  assert.equal(compiled.candidates.find(candidate => candidate.kind === "lesson").submissionReady, true);
  assert.equal(JSON.stringify(initial), initialSnapshot);
  assert.equal(initial.candidates[0].payload.editorialContent.contentVersion, "content-source-synthetique-v1");
  assert.equal(compiled.candidates.find(candidate => candidate.kind === "lesson").payload.editorialContent.previousVersion, "content-source-synthetique-v1");
  const changed = nextVersion(previous);
  changed.lessons[0].questions[0].questionVersion = "source-q1-v1";
  assert.ok(hasError(validationErrors(batch => {
    const candidate = nextVersion(batch);
    candidate.lessons[0].questions[0].questionVersion = "source-q1-v1";
    Object.keys(batch).forEach(key => delete batch[key]);
    Object.assign(batch, candidate);
  }, { previousBatch: previous }), "QUESTION_VERSION_CONTENT_CONFLICT", "questionVersion"));
  assert.ok(hasError(validationErrors(batch => {
    const candidate = nextVersion(batch);
    candidate.lessons[0].previousVersion = "version-inconnue";
    Object.keys(batch).forEach(key => delete batch[key]);
    Object.assign(batch, candidate);
  }, { previousBatch: previous }), "PREVIOUS_VERSION_CONFLICT"));
  assert.ok(hasError(validationErrors(batch => { batch.lessons[0].pedagogicalNote += " modification interdite"; }, { previousBatch: previous }), "VERSION_CONTENT_CONFLICT"));
  assert.ok(hasError(validationErrors(batch => {
    const candidate = nextVersion(batch);
    candidate.lessons[0].editorialKey = "cle-identite-modifiee";
    Object.keys(batch).forEach(key => delete batch[key]);
    Object.assign(batch, candidate);
  }, { previousBatch: previous }), "VERSION_IDENTITY_CONFLICT"));
});

test("M182 L1 — les statuts et droits déclarés ne provoquent aucune soumission automatique", () => {
  const published = createSyntheticBatch();
  published.resources[0].status = "published";
  const compiled = compileEditorialBatch(published, options);
  const resource = compiled.candidates.find(candidate => candidate.kind === "resource");
  assert.equal(resource.submissionReady, false);
  assert.ok(hasError(resource.blockingReasons, "EDITORIAL_STATUS_NOT_SUBMITTABLE", "status"));
  assert.deepEqual(compiled.publication, { submitted: false, published: false, aiCalls: 0 });
  const unconfirmed = createSyntheticBatch();
  unconfirmed.resources[0].rights = { basis: "original", note: "Droits synthétiques non confirmés", confirmed: false };
  const blocked = compileEditorialBatch(unconfirmed, options).candidates.find(candidate => candidate.kind === "resource");
  assert.ok(hasError(blocked.blockingReasons, "RIGHTS_NOT_CONFIRMED", "rights.confirmed"));
  assert.throws(() => submissionForCandidate(blocked), error => hasError(error.errors, "RIGHTS_NOT_CONFIRMED"));
});

test("M182 L1 — la leçon canonique est obligatoire et une 5e inventée est refusée", () => {
  const errors = validationErrors(batch => {
    batch.lessons[0].identity.level = "5e";
    batch.lessons[0].identity.lessonId = "5e.maths.geometrie.lecon-inventee";
  });
  assert.ok(hasError(errors, "CANONICAL_LESSON_NOT_FOUND", "identity.lessonId"));
  assert.ok(hasError(validationErrors(batch => { batch.lessons[0].identity.chapterId = "Chapitre différent"; }), "CANONICAL_METADATA_CONFLICT"));
});

test("M182 L1 — la classification SIMPLE est le défaut et tout enrichissement doit être justifié", () => {
  const errors = validationErrors(batch => {
    batch.resources[0].questions[0].contentClassification = { level: "VISUEL", justification: "Visuel déclaré sans média" };
  });
  assert.ok(hasError(errors, "CLASSIFICATION_ENRICHMENT_MISMATCH", "contentClassification"));
  assert.ok(hasError(validationErrors(batch => {
    batch.resources[0].questions[0].interaction = { kind: "physical-manipulation", instruction: "Manipuler", benefit: "Comprendre" };
  }), "CLASSIFICATION_ENRICHMENT_MISMATCH"));
  assert.ok(hasError(validationErrors(batch => { batch.resources[0].structure.advanced[0].audience = "official"; }), "AUDIENCE_MISMATCH"));
});

test("M182 L1 — les bindings inconnus, personnels et les soumissions trop grandes sont refusés ou bloqués", () => {
  assert.ok(hasError(validationErrors(batch => {
    batch.resourceBindings = [{ ...publishedBinding(), contentId: "ressource-inconnue" }];
  }), "BINDING_TARGET_NOT_FOUND"));
  assert.ok(hasError(validationErrors(batch => {
    batch.resourceBindings = [{ ...publishedBinding(), quizId: "quiz-personnel" }];
  }), "INVALID_RESOURCE_QUIZ_ID"));
  const large = createSyntheticBatch();
  const original = large.resources[0].structure.course[0];
  for (let index = 0; index < 10; index += 1) {
    large.resources[0].structure.course.push({ ...clone(original), blockId: `bloc-volumineux-${index}`, questionId: null, body: "x".repeat(8000) });
  }
  const compiled = compileEditorialBatch(large, options);
  const resource = compiled.candidates.find(candidate => candidate.kind === "resource");
  assert.equal(resource.submissionReady, false);
  assert.ok(resource.submissionBytes > 65536);
  assert.ok(hasError(resource.blockingReasons, "SUBMISSION_TOO_LARGE", "submission"));
});

test("M182 L1 — les structures imbriquées mal formées produisent des erreurs sans exception", () => {
  const mutations = [
    batch => { batch.lessons[0].objectives[0] = null; },
    batch => { batch.lessons[0].objectives[0].notionIds = "notion-volume"; },
    batch => { batch.resources[0].questions[0].choices[0] = null; },
    batch => { batch.resources[0].questions[0].sourceIds = "source-officiel-synthetique"; }
  ];
  for (const mutate of mutations) assert.ok(validationErrors(mutate).length > 0);
  const previous = createSyntheticBatch();
  previous.lessons = {};
  previous.resourceBindings = {};
  const report = validateEditorialBatch(createSyntheticBatch(), { ...options, previousBatch: previous });
  assert.equal(report.valid, false);
  assert.ok(report.errors.some(error => error.field.startsWith("previousBatch")));
});

test("M182 L1 — les questions doivent être raccordées à la structure et les champs privatiés ne fuient pas", () => {
  assert.ok(hasError(validationErrors(batch => { batch.resources[0].structure.exercises = []; batch.resources[0].structure.course[0].questionId = null; }), "QUESTION_NOT_IN_STRUCTURE"));
  const compiled = compileEditorialBatch(createSyntheticBatch(), options);
  for (const candidate of compiled.candidates) {
    assertNoPrivateKeys(candidate.payload);
    assert.equal(candidate.payload.editorialKey, undefined);
    assert.equal(candidate.payload.editorialContent.status, "draft");
    assert.equal(candidate.editorialStatus, "draft");
  }
});

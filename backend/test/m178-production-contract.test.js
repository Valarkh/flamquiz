import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createQuizGenerator } from "../src/ai.js";
import { hashGenerationRequest, shuffleDisplayQuestions, assertIndependentRevisionQuestions } from "../src/ai-generations.js";
import { canonicalize } from "../../prototype-local/m153-quiz-completion/src/canonical.js";
import { normalizeCatalogueSubmissionSource } from "../src/catalogue-authorizations.js";
import {
  M178_LESSON_ID,
  createM178SyntheticPayload,
  createM178CorrectedPayload
} from "../../tests/fixtures/m178/synthetic-quiz.js";

const IMAGE = "data:image/jpeg;base64,/9j/2Q==";

function question(index) {
  return {
    q: `Question simple ${index} ?`,
    choices: ["A", "B", "C"],
    answer: 0,
    why: "Explication issue de la fixture.",
    tip: "Relis la fixture."
  };
}

async function generate(payload) {
  let calls = 0;
  let requestBody;
  const generateQuiz = createQuizGenerator({
    provider: "openai",
    apiKey: "server-side-test-secret",
    model: "test-model",
    fetchImpl: async (_url, options) => {
      calls += 1;
      requestBody = JSON.parse(options.body);
      return {
        ok: true,
        status: 200,
        headers: { get: () => null },
        json: async () => ({ choices: [{ message: { content: JSON.stringify(payload) } }], usage: { prompt_tokens: 10, completion_tokens: 20 } })
      };
    }
  });
  const result = await generateQuiz({ prompt: "Analyse la fixture", images: [IMAGE] });
  return { result, calls, requestBody };
}

test("M178 la passe unique produit majoritairement du SIMPLE et default les anciennes réponses", async () => {
  const payload = { title: "Fixture simple", subject: "Maths", questions: [question(1), question(2), question(3)] };
  const { result, calls, requestBody } = await generate(payload);
  assert.equal(calls, 1);
  assert.equal(result.questions.length, 3);
  assert.ok(result.questions.every(item => item.contentClassification.level === "SIMPLE"));
  assert.ok(result.questions.every(item => item.media === undefined && item.interaction === undefined));
  assert.match(requestBody.messages[0].content, /contentClassification/);
  assert.match(requestBody.messages[0].content, /SIMPLE est le défaut/);
  assert.deepEqual(result.usage, { inputTokens: 10, outputTokens: 20 });
});

test("M178 une interaction physique justifiée est conservée sans appel média", async () => {
  const interactive = {
    ...question(1),
    contentClassification: { level: "INTERACTIF", justification: "Manipuler deux objets rend le comptage concret." },
    interaction: {
      kind: "physical-manipulation",
      instruction: "Pose deux cubes devant toi.",
      benefit: "Associer le geste au nombre deux."
    }
  };
  const { result, calls } = await generate({ title: "Fixture interactive", subject: "Maths", questions: [interactive] });
  assert.equal(calls, 1);
  assert.equal(result.questions[0].contentClassification.level, "INTERACTIF");
  assert.deepEqual(result.questions[0].interaction, interactive.interaction);
});

test("M178 une question visuelle valide traverse la même passe avec média, sources et provenance", async () => {
  const visual = createM178SyntheticPayload().questions[1];
  const { result, calls } = await generate({ title: "Fixture visuelle", subject: "Maths", questions: [visual] });
  assert.equal(calls, 1);
  assert.equal(result.questions[0].contentClassification.level, "VISUEL");
  assert.deepEqual(result.questions[0].media, visual.media);
  assert.deepEqual(result.questions[0].sourceRefs, visual.sourceRefs);
  assert.equal(result.questions[0].provenance, visual.provenance);
});

test("M178 VISUEL sans média et INTERACTIF décoratif sont refusés sans retry", async () => {
  const visual = createM178SyntheticPayload().questions[1];
  delete visual.media;
  delete visual.mediaRequired;
  await assert.rejects(generate({ title: "Invalide", subject: "Maths", questions: [visual] }), error => error.code === "AI_QUIZ_INVALID");
  const interactive = {
    ...question(1),
    contentClassification: { level: "INTERACTIF", justification: "Animation purement décorative." },
    interaction: { kind: "animation", instruction: "Regarde.", benefit: "Aucun benefit identifiable." }
  };
  await assert.rejects(generate({ title: "Invalide", subject: "Maths", questions: [interactive] }), error => error.code === "AI_QUIZ_INVALID");
});

test("M178 le mélange conserve la classification et fige les choix à feedback ciblé", () => {
  const questions = createM178SyntheticPayload().questions;
  const shuffled = shuffleDisplayQuestions(questions, () => 0.99);
  assert.deepEqual(shuffled[0].choices, questions[0].choices);
  assert.deepEqual(shuffled[0].feedbackByChoice, questions[0].feedbackByChoice);
  assert.deepEqual(shuffled.map(item => item.contentClassification), questions.map(item => item.contentClassification));
  assert.deepEqual(shuffled[1].media, questions[1].media);
  assert.deepEqual(shuffled[2].interaction, questions[2].interaction);
  for (const [index, item] of shuffled.entries()) {
    assert.equal(item.choiceIds[item.answer].startsWith(`q${index + 1}-c`), true);
  }
});

test("M178 le catalogue conserve classification, interaction et empreinte média dans la version", () => {
  const payload = createM178SyntheticPayload();
  const normalized = normalizeCatalogueSubmissionSource({ lessonId: M178_LESSON_ID, editorialKey: "m178-contract", payload });
  assert.deepEqual(normalized.sourcePayload.questions.map(item => item.contentClassification.level), ["SIMPLE", "VISUEL", "INTERACTIF"]);
  assert.deepEqual(normalized.sourcePayload.questions[2].interaction, payload.questions[2].interaction);
  assert.equal(normalized.source.questions[1].mediaDigest.length, 1);
  assert.equal(normalized.source.questions[1].mediaDigest[0].sha256, payload.questions[1].media[0].sha256);
  assert.equal(Object.hasOwn(normalized.source.questions[1].mediaDigest[0], "dataBase64"), false);
  const corrected = normalizeCatalogueSubmissionSource({
    lessonId: M178_LESSON_ID,
    editorialKey: "m178-contract",
    payload: createM178CorrectedPayload()
  });
  assert.equal(corrected.sourcePayload.questions[1].contentClassification.level, "SIMPLE");
  assert.equal(corrected.source.questions[1].mediaDigest, undefined);
  assert.notEqual(corrected.sourcePayloadHash, normalized.sourcePayloadHash);
});

test("M178 une contribution de production sans classification est refusée", () => {
  const payload = createM178SyntheticPayload();
  delete payload.questions[0].contentClassification;
  assert.throws(() => normalizeCatalogueSubmissionSource({
    lessonId: M178_LESSON_ID,
    editorialKey: "m178-invalid",
    payload
  }), error => error.code === "CATALOGUE_QUESTIONS_INVALID");
});

test("M178 une révision refuse la recopie normalisée et accepte une question distincte", () => {
  const source = [{ q: "Combien font 2 + 2 ?" }];
  assert.throws(() => assertIndependentRevisionQuestions(source, [{ q: "  COMBIEN   FONT 2 + 2 ? " }]),
    error => error.code === "AI_QUIZ_INVALID");
  assert.doesNotThrow(() => assertIndependentRevisionQuestions(source, [{ q: "Quel est le double de 3 ?" }]));
});

test("M178 le hash des générations photo legacy reste strictement inchangé", () => {
  const images = [{ mediaType: "image/jpeg", bytes: 12, sha256: "a".repeat(64) }];
  const legacyPayload = {
    hashVersion: 1,
    prompt: "Consigne",
    level: "6e",
    images: [{ mediaType: "image/jpeg", bytes: 12, sha256: "a".repeat(64) }]
  };
  const expected = createHash("sha256").update(canonicalize(legacyPayload), "utf8").digest("hex");
  assert.equal(hashGenerationRequest({ prompt: "Consigne", images, level: "6e" }), expected);
  assert.equal(hashGenerationRequest({ prompt: "Consigne", images, level: "6e", revisionOf: null }), expected);
  assert.notEqual(hashGenerationRequest({
    prompt: "Consigne",
    images,
    level: "6e",
    revisionOf: { quizId: "ai-source", quizVersion: "v-source" }
  }), expected);
});

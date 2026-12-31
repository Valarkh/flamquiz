import test from "node:test";
import assert from "node:assert/strict";
import {
  CONTENT_PRODUCTION_VERSION,
  classificationCounts,
  mediaDigestForQuestion
} from "../src/content-classification.js";
import { isValidQuizForStart, SESSION_MESSAGE_TYPES, createSessionMessage, parseSessionMessage } from "../src/session-protocol.js";
import { createChildQuiz } from "../src/pedagogical-media.js";
import {
  createM178SyntheticPayload,
  createM178CorrectedPayload
} from "../../tests/fixtures/m178/synthetic-quiz.js";
import { createM177SyntheticPayload } from "../../tests/fixtures/m177/synthetic-quiz.js";

const PROFILE = "22222222-2222-4222-8222-222222222222";

test("M178 les trois classifications justifiées traversent le START sans changer le protocole", () => {
  const quiz = createM178SyntheticPayload();
  assert.equal(quiz.contentProductionVersion, CONTENT_PRODUCTION_VERSION);
  assert.equal(isValidQuizForStart(quiz), true);
  assert.deepEqual(classificationCounts(quiz.questions), { SIMPLE: 1, VISUEL: 1, INTERACTIF: 1 });
  const message = createSessionMessage(SESSION_MESSAGE_TYPES.START, PROFILE, {
    startId: "start-m178",
    startVersion: 2,
    quiz: createChildQuiz(quiz)
  });
  const parsed = parseSessionMessage(message);
  assert.ok(parsed);
  assert.deepEqual(parsed.quiz.questions.map(question => question.contentClassification.level), ["SIMPLE", "VISUEL", "INTERACTIF"]);
  assert.equal(parsed.quiz.questions[2].interaction.kind, "physical-manipulation");
  assert.equal(parsed.quiz.questions[1].media[0].sha256, quiz.questions[1].media[0].sha256);
});

test("M178 une promotion ou un enrichissement non justifié est refusé", () => {
  const mutations = [
    payload => { delete payload.questions[0].contentClassification; },
    payload => { payload.questions[0].contentClassification.level = "VISUEL"; },
    payload => { payload.questions[1].contentClassification.level = "SIMPLE"; },
    payload => { delete payload.questions[2].interaction; },
    payload => { payload.questions[2].interaction.kind = "animation"; },
    payload => { payload.questions[0].interaction = payload.questions[2].interaction; },
    payload => { payload.questions[0].contentClassification.justification = ""; },
    payload => { payload.contentProductionVersion = 2; }
  ];
  for (const mutate of mutations) {
    const payload = createM178SyntheticPayload();
    mutate(payload);
    assert.equal(isValidQuizForStart(payload), false);
  }
});

test("M178 la correction retire média et classification dans une nouvelle version candidate", () => {
  const initial = createM178SyntheticPayload();
  const corrected = createM178CorrectedPayload();
  assert.equal(initial.questions[1].contentClassification.level, "VISUEL");
  assert.equal(corrected.questions[1].contentClassification.level, "SIMPLE");
  assert.equal(corrected.questions[1].media, undefined);
  assert.equal(isValidQuizForStart(corrected), true);
  assert.notDeepEqual(mediaDigestForQuestion(initial.questions[1]), mediaDigestForQuestion(corrected.questions[1]));
  assert.equal(Object.hasOwn(mediaDigestForQuestion(initial.questions[1])[0], "dataBase64"), false);
});

test("M178 les payloads M177 legacy restent valides sans classification ajoutée", () => {
  const legacy = createM177SyntheticPayload();
  assert.equal(Object.hasOwn(legacy, "contentProductionVersion"), false);
  assert.equal(isValidQuizForStart(legacy), true);
  assert.equal(isValidQuizForStart(createChildQuiz(legacy)), true);
});

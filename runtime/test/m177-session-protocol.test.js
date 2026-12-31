import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
  SESSION_MESSAGE_TYPES,
  SESSION_START_VERSION,
  createSessionMessage,
  parseSessionMessage,
  startVersionForQuiz
} from "../src/session-protocol.js";
import { createChildQuiz } from "../src/pedagogical-media.js";

const PROFILE = "22222222-2222-4222-8222-222222222222";
const SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20"><rect x="1" y="1" width="18" height="18" fill="#dae9fd"/></svg>`;
const bytes = new TextEncoder().encode(SVG);
const dataBase64 = btoa(String.fromCharCode(...bytes));

function contractQuiz() {
  return {
    quizId: "quiz-m177",
    quizVersion: "v1",
    title: "Contrat M177",
    pedagogicalContractVersion: 1,
    questions: [{
      questionId: "q1",
      questionVersion: "q1-v1",
      sourceRefs: ["https://example.test/m177/source"],
      provenance: "Fixture M177.",
      q: "Principal ?",
      choices: ["A", "B"],
      answer: 1,
      why: "B est correct.",
      media: [{
        mediaId: "m1", questionId: "q1", questionVersion: "q1-v1",
        mimeType: "image/svg+xml", width: 20, height: 20, bytes: bytes.length,
        sha256: createHash("sha256").update(bytes).digest("hex"), dataBase64,
        alt: "Schéma de test"
      }],
      transferCheck: {
        id: "transfer-1", q: "Transfert ?", choices: ["C", "D"], answer: 0,
        why: "Correction secrète du transfert."
      }
    }]
  };
}

function start(quiz, startVersion = startVersionForQuiz(quiz)) {
  return createSessionMessage(SESSION_MESSAGE_TYPES.START, PROFILE, {
    startVersion,
    startId: "start-m177",
    quiz: createChildQuiz(quiz)
  });
}

test("M177 START versionne le nouveau contrat sans changer le protocole historique", () => {
  const legacy = { title: "Ancien", questions: [{ q: "Q ?", choices: ["A", "B"], answer: 0, why: "Parce que." }] };
  assert.equal(SESSION_START_VERSION, 1);
  assert.equal(startVersionForQuiz(legacy), 1);
  assert.equal(parseSessionMessage(start(legacy)).quiz.title, "Ancien");
  assert.equal(parseSessionMessage(start(legacy, 2)), null);

  const current = contractQuiz();
  assert.equal(startVersionForQuiz(current), 2);
  assert.equal(parseSessionMessage(start(current, 1)), null);
  assert.equal(parseSessionMessage(start(current)).quiz.pedagogicalContractVersion, 1);
});

test("M177 les messages de transfert sont typés et ne transportent aucune correction", () => {
  const request = createSessionMessage(SESSION_MESSAGE_TYPES.TRANSFER_REQUEST, PROFILE, {
    startId: "start-m177", questionIndex: 0, questionId: "q1", transferId: "transfer-1"
  });
  const parsedRequest = parseSessionMessage(request);
  assert.equal(parsedRequest.type, "transfer-request");
  assert.equal(parsedRequest.questionIndex, 0);
  assert.equal(JSON.stringify(parsedRequest).includes("Correction secrète"), false);

  const complete = createSessionMessage(SESSION_MESSAGE_TYPES.TRANSFER_COMPLETE, PROFILE, {
    startId: "start-m177", questionIndex: 0, questionId: "q1", transferId: "transfer-1"
  });
  assert.equal(parseSessionMessage(complete).type, "transfer-complete");
  assert.equal(parseSessionMessage(createSessionMessage(SESSION_MESSAGE_TYPES.TRANSFER_REQUEST, PROFILE, {
    startId: "start-m177", questionIndex: -1, questionId: "q1", transferId: "transfer-1"
  })), null);
});

test("M177 un START enfant ne contient ni énoncé ni corrigé du transfert", () => {
  const current = contractQuiz();
  const message = start(current);
  const serialized = JSON.stringify(message);
  assert.equal(serialized.includes("Transfert ?"), false);
  assert.equal(serialized.includes("Correction secrète"), false);
});

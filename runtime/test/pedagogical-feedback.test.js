import test from "node:test";
import assert from "node:assert/strict";
import {
  resolveAnswerFeedback,
  getNearTransferCheck,
  getDelayedCheck
} from "../src/pedagogical-feedback.js";

const question = {
  id: "volume-definition-01",
  q: "Que mesure le volume d’un objet ?",
  choices: ["La place qu’il occupe", "Sa masse", "Son contour"],
  answer: 0,
  why: "Le volume mesure l’espace occupé par un objet.",
  feedbackByChoice: {
    "1": "La masse indique si un objet est lourd. Le volume indique la place qu’il prend.",
    "2": "Le contour décrit le bord d’une forme. Le volume mesure l’espace occupé."
  },
  transferCheck: {
    id: "volume-transfer-01",
    q: "Deux boîtes de formes différentes contiennent chacune 8 cubes identiques. Que peux-tu conclure ?",
    choices: ["Elles ont le même volume", "La plus longue a le plus grand volume", "On ne peut jamais comparer"],
    answer: 0,
    why: "Le nombre de cubes unité est identique : le volume est donc égal."
  },
  delayedCheck: {
    id: "volume-delayed-01",
    q: "On range les mêmes 12 cubes autrement. Leur volume change-t-il ?",
    choices: ["Oui", "Non"],
    answer: 1,
    why: "Changer la disposition ne change pas le nombre de cubes ni le volume."
  }
};

test("une erreur révèle immédiatement la bonne réponse et un feedback adapté au distracteur", () => {
  const result = resolveAnswerFeedback(question, 1);
  assert.equal(result.correct, false);
  assert.equal(result.correctAnswer, "La place qu’il occupe");
  assert.equal(result.explanation, "La masse indique si un objet est lourd. Le volume indique la place qu’il prend.");
  assert.equal(result.revealedImmediately, true);
  assert.equal(result.retrySameQuestion, false);
  assert.equal(result.initialAnswerRemainsIncorrect, true);
});

test("une bonne réponse reçoit une confirmation et l'explication de la notion", () => {
  const result = resolveAnswerFeedback(question, 0);
  assert.equal(result.correct, true);
  assert.equal(result.revealedImmediately, false);
  assert.equal(result.retrySameQuestion, false);
  assert.equal(result.initialAnswerRemainsIncorrect, false);
  assert.match(result.explanation, /espace occupé/);
});

test("les réponses invalides sont refusées sans mutation de la question", () => {
  const before = structuredClone(question);
  assert.throws(() => resolveAnswerFeedback(question, -1), RangeError);
  assert.throws(() => resolveAnswerFeedback(question, 3), RangeError);
  assert.throws(() => resolveAnswerFeedback({ ...question, answer: 9 }, 0), TypeError);
  assert.deepEqual(question, before);
});

test("le contrôle de transfert sépare strictement l'énoncé affichable des données de correction", () => {
  const transfer = getNearTransferCheck(question);
  assert.equal(transfer.prompt.id, "volume-transfer-01");
  assert.notEqual(transfer.prompt.q, question.q);
  assert.deepEqual(transfer.prompt.choices, question.transferCheck.choices);
  assert.equal(Object.hasOwn(transfer.prompt, "answer"), false);
  assert.equal(Object.hasOwn(transfer.prompt, "why"), false);
  assert.equal(transfer.evaluation.answer, 0);
  assert.equal(transfer.evaluation.explanation, question.transferCheck.why);
  assert.equal(Object.isFrozen(transfer.prompt), true);
  assert.equal(Object.isFrozen(transfer.prompt.choices), true);
});

test("un contrôle de transfert identique ou mal formé est écarté", () => {
  assert.equal(getNearTransferCheck({ ...question, transferCheck: { ...question } }), null);
  assert.equal(getNearTransferCheck({ ...question, transferCheck: { q: "x" } }), null);
  assert.equal(getNearTransferCheck({ ...question, transferCheck: { ...question.transferCheck, choices: [...question.choices] } }), null);
});

test("le contrôle différé sépare aussi le prompt et la correction sans planification implicite", () => {
  const delayed = getDelayedCheck(question);
  assert.equal(delayed.prompt.id, "volume-delayed-01");
  assert.notEqual(delayed.prompt.q, question.q);
  assert.equal(Object.hasOwn(delayed.prompt, "answer"), false);
  assert.equal(Object.hasOwn(delayed.prompt, "why"), false);
  assert.equal(delayed.evaluation.answer, 1);
  assert.equal(delayed.evaluation.explanation, question.delayedCheck.why);
  assert.equal(getDelayedCheck({ ...question, delayedCheck: { ...question } }), null);
});

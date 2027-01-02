import test from "node:test";
import assert from "node:assert/strict";
import {
  AI_GENERATION_CONTRACT_VERSION,
  aiQuestionCountLabel,
  hasValidAiQuestionCount
} from "../src/ai-generation-contract.js";
import { isValidQuizForStart } from "../src/session-protocol.js";

function quiz(count) {
  return {
    title: "Quiz",
    questions: Array.from({ length: count }, (_, index) => ({
      q: `Question ${index + 1} ?`,
      choices: ["A", "B", "C"],
      answer: 0,
      why: "Explication"
    }))
  };
}

test("M198 AI question count matrix is distinct from the general start contract", () => {
  assert.equal(AI_GENERATION_CONTRACT_VERSION, 2);
  for (const count of [0, 1, 2, 4, 8, 9]) {
    assert.equal(hasValidAiQuestionCount(quiz(count)), count >= 1 && count <= 8, `AI count ${count}`);
  }
  assert.equal(isValidQuizForStart(quiz(9)), true, "general start remains 1–50");
  assert.equal(hasValidAiQuestionCount(quiz(9)), false, "AI generation refuses 9");
});

test("M198 question count labels handle singular and plural", () => {
  assert.equal(aiQuestionCountLabel(1), "1 question");
  assert.equal(aiQuestionCountLabel(2), "2 questions");
  assert.equal(aiQuestionCountLabel(8), "8 questions");
  assert.throws(() => aiQuestionCountLabel(-1), TypeError);
});

export const AI_GENERATION_CONTRACT_VERSION = 2;
export const AI_GENERATION_CONTRACT_ID = "adaptive-1-8-v1";
export const AI_MIN_QUESTIONS = 1;
export const AI_MAX_QUESTIONS = 8;

export function hasValidAiQuestionCount(quiz) {
  const count = quiz?.questions?.length;
  return Number.isSafeInteger(count) && count >= AI_MIN_QUESTIONS && count <= AI_MAX_QUESTIONS;
}

export function aiQuestionCountLabel(count) {
  if (!Number.isSafeInteger(count) || count < 0) throw new TypeError("invalid question count");
  return `${count} question${count > 1 ? "s" : ""}`;
}

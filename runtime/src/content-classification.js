export const CONTENT_PRODUCTION_VERSION = 1;
export const CONTENT_CLASSIFICATION_LEVELS = Object.freeze(["SIMPLE", "VISUEL", "INTERACTIF"]);

const IDENTIFIER = /^[A-Za-z0-9._:-]{1,128}$/;
const SHA256 = /^[a-f0-9]{64}$/;

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function exactKeys(value, keys) {
  return isRecord(value) && Object.keys(value).every(key => keys.includes(key));
}

function text(value, maximum) {
  return typeof value === "string" && value.trim().length > 0 && value.length <= maximum;
}

export function isValidContentClassification(value) {
  return exactKeys(value, ["level", "justification"])
    && CONTENT_CLASSIFICATION_LEVELS.includes(value.level)
    && text(value.justification, 500);
}

export function isValidInteraction(value) {
  return exactKeys(value, ["kind", "instruction", "benefit"])
    && value.kind === "physical-manipulation"
    && text(value.instruction, 500)
    && text(value.benefit, 500);
}

export function isValidMediaDigest(value) {
  return Array.isArray(value) && value.length <= 2 && value.every(media =>
    exactKeys(media, ["mediaId", "questionVersion", "sha256", "bytes"])
    && typeof media.mediaId === "string" && IDENTIFIER.test(media.mediaId)
    && typeof media.questionVersion === "string" && IDENTIFIER.test(media.questionVersion)
    && typeof media.sha256 === "string" && SHA256.test(media.sha256)
    && Number.isSafeInteger(media.bytes) && media.bytes > 0
  );
}

export function mediaDigestForQuestion(question) {
  if (question?.media === undefined) return undefined;
  if (!Array.isArray(question.media)) return null;
  return question.media.map(media => ({
    mediaId: media?.mediaId,
    questionVersion: media?.questionVersion,
    sha256: media?.sha256,
    bytes: media?.bytes
  }));
}

export function isValidClassificationEnrichment(classification, { hasMedia = false, hasInteraction = false, mediaRequired = false } = {}) {
  if (!isValidContentClassification(classification)) return false;
  if (classification.level === "SIMPLE") return !hasMedia && !hasInteraction && mediaRequired !== true;
  if (classification.level === "VISUEL") return hasMedia && mediaRequired === true && !hasInteraction;
  return hasInteraction;
}

export function isValidQuestionClassification(question) {
  if (!isRecord(question)) return false;
  if (question.contentClassification === undefined) return question.interaction === undefined;
  const digest = mediaDigestForQuestion(question);
  if (question.media !== undefined && !isValidMediaDigest(digest)) return false;
  return isValidClassificationEnrichment(question.contentClassification, {
    hasMedia: Array.isArray(question.media) && question.media.length > 0,
    hasInteraction: question.interaction !== undefined,
    mediaRequired: question.mediaRequired === true
  }) && (question.interaction === undefined || isValidInteraction(question.interaction));
}

export function isValidContentProduction(quiz) {
  if (!isRecord(quiz) || !Array.isArray(quiz.questions)) return false;
  if (quiz.contentProductionVersion !== undefined && quiz.contentProductionVersion !== CONTENT_PRODUCTION_VERSION) return false;
  if (quiz.contentProductionVersion === CONTENT_PRODUCTION_VERSION
    && quiz.questions.some(question => question?.contentClassification === undefined)) return false;
  return quiz.questions.every(isValidQuestionClassification);
}

export function classificationCounts(questions) {
  const counts = { SIMPLE: 0, VISUEL: 0, INTERACTIF: 0 };
  for (const question of questions || []) {
    const level = question?.contentClassification?.level;
    if (CONTENT_CLASSIFICATION_LEVELS.includes(level)) counts[level] += 1;
  }
  return counts;
}

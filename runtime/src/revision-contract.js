export const REVISION_RESOURCE_CONTRACT_VERSION = 1;
export const MAX_REVISION_OFFLINE_GRANT_MS = 24 * 60 * 60 * 1000;

const IDENTIFIER = /^[A-Za-z0-9._:-]{1,128}$/;
const LINK_KEYS = ["sourceQuestionId", "sourceQuestionVersion", "notionId", "competencyId", "explanation", "resource"];
const RESOURCE_KEYS = ["scope", "quizId", "quizVersion", "questionIds"];

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function exactKeys(value, keys) {
  return isRecord(value) && Object.keys(value).length === keys.length
    && Object.keys(value).every(key => keys.includes(key));
}

function identifier(value) {
  return typeof value === "string" && IDENTIFIER.test(value);
}

function text(value, maximum) {
  return typeof value === "string" && value.trim().length > 0 && value.length <= maximum;
}

function validResourceReference(value) {
  return exactKeys(value, RESOURCE_KEYS)
    && (value.scope === "official" || value.scope === "personal")
    && identifier(value.quizId) && identifier(value.quizVersion)
    && (value.scope === "official") === value.quizId.startsWith("catalogue-")
    && Array.isArray(value.questionIds) && value.questionIds.length > 0 && value.questionIds.length <= 50
    && value.questionIds.every(identifier) && new Set(value.questionIds).size === value.questionIds.length;
}

function validLink(value) {
  return exactKeys(value, LINK_KEYS)
    && identifier(value.sourceQuestionId) && identifier(value.sourceQuestionVersion)
    && identifier(value.notionId) && identifier(value.competencyId)
    && text(value.explanation, 4000) && validResourceReference(value.resource);
}

export function isOfficialRevisionSource(quiz) {
  return isRecord(quiz) && (quiz.contentScope === "official"
    || (typeof quiz.quizId === "string" && quiz.quizId.startsWith("catalogue-")));
}

export function isValidRevisionResourceContract(quiz) {
  if (!isRecord(quiz)) return false;
  const hasVersion = quiz.revisionResourceContractVersion !== undefined;
  const hasLinks = quiz.revisionLinks !== undefined;
  const hasResource = quiz.revisionResource !== undefined;
  if (!hasVersion && !hasLinks && !hasResource) return true;
  if (!hasVersion || quiz.revisionResourceContractVersion !== REVISION_RESOURCE_CONTRACT_VERSION) return false;
  if (isOfficialRevisionSource(quiz) && hasResource) return false;
  if (hasLinks) {
    if (!Array.isArray(quiz.revisionLinks) || quiz.revisionLinks.length > 50) return false;
    const sourceIds = new Set();
    for (const link of quiz.revisionLinks) {
      if (!validLink(link) || sourceIds.has(link.sourceQuestionId)) return false;
      if (isOfficialRevisionSource(quiz) && link.resource.scope !== "official") return false;
      const sourceQuestion = Array.isArray(quiz.questions) ? quiz.questions.find(question =>
        question?.questionId === link.sourceQuestionId && question?.questionVersion === link.sourceQuestionVersion
      ) : null;
      if (!sourceQuestion) return false;
      sourceIds.add(link.sourceQuestionId);
    }
  }
  if (hasResource && !validLink(quiz.revisionResource)) return false;
  return true;
}

export function revisionResourceRequestKey(request) {
  return JSON.stringify([
    request?.source?.quizId || "",
    request?.source?.quizVersion || "",
    request?.questionId || "",
    request?.questionVersion || ""
  ]);
}

export function isValidRevisionResourceRequest(request) {
  return isRecord(request) && exactKeys(request, ["source", "questionId", "questionVersion"])
    && isRecord(request.source) && exactKeys(request.source, ["quizId", "quizVersion"])
    && identifier(request.source.quizId) && identifier(request.source.quizVersion)
    && identifier(request.questionId) && identifier(request.questionVersion);
}

export function revisionResolutionBundle(resolution) {
  return {
    contractVersion: REVISION_RESOURCE_CONTRACT_VERSION,
    source: {
      quizId: resolution?.source?.quizId,
      quizVersion: resolution?.source?.quizVersion,
      sourceScope: resolution?.source?.sourceScope,
      questionId: resolution?.source?.questionId,
      questionVersion: resolution?.source?.questionVersion,
      payloadSha256: resolution?.source?.payloadSha256
    },
    link: resolution?.link,
    resource: resolution?.resource,
    revisionQuiz: resolution?.revisionQuiz
  };
}

import { canonicalize } from "../../prototype-local/m153-quiz-completion/src/canonical.js";
import { isValidQuizForStart } from "./session-protocol.js";
import { isValidContentClassification, isValidInteraction, isValidQuestionClassification } from "./content-classification.js";

export const EDITORIAL_IMPORT_CONTRACT_VERSION = 1;
export const MAX_EDITORIAL_SUBMISSION_BYTES = 65536;
export const EDITORIAL_STATUSES = Object.freeze([
  "draft", "reviewed", "corroborated", "qualified", "submitted", "authorized", "published", "suspended", "revoked"
]);
export const EDITORIAL_SUBMITTABLE_STATUSES = Object.freeze(["draft", "reviewed", "corroborated", "qualified"]);

const IDENTIFIER = /^[A-Za-z0-9._:-]{1,128}$/;
const RIGHTS_BASIS = new Set(["original", "commissioned", "licensed", "public-domain"]);
const SOURCE_TYPES = new Set(["official-program", "domain", "editorial"]);
const DIFFICULTIES = new Set(["decouverte", "application", "approfondissement"]);
const AUDIENCES = new Set(["official", "advanced"]);
const BLOCK_SECTIONS = ["course", "definitions", "methods", "examples", "frequentErrors", "advanced"];
const QUESTION_SECTIONS = ["exercises", "revisions", "evaluation"];
const PRIVATE_FIELDS = new Set([
  "familyId", "profileId", "contentScope", "generationId", "registrarId", "contributionId",
  "contributorAccountId", "sourceQuizId", "sourceQuizVersion"
]);

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function clone(value) {
  return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
}

function fail(errors, code, contentId, field, message) {
  errors.push({ code, contentId: contentId || "batch", field, message });
}

function schema(value, required, optional, contentId, field, errors) {
  if (!isRecord(value)) {
    fail(errors, "SCHEMA_INVALID", contentId, field, "Object required");
    return false;
  }
  const allowed = new Set([...required, ...optional]);
  for (const key of required) {
    if (value[key] === undefined) fail(errors, "REQUIRED_FIELD", contentId, `${field}.${key}`, "Required field is missing");
  }
  for (const key of Object.keys(value)) {
    if (!allowed.has(key)) fail(errors, "UNKNOWN_FIELD", contentId, `${field}.${key}`, "Unknown field is forbidden");
  }
  return true;
}

function text(value, maximum, contentId, field, errors, { empty = false } = {}) {
  if (typeof value !== "string" || value.length > maximum || (!empty && !value.trim())) {
    fail(errors, "INVALID_TEXT", contentId, field, `Expected non-empty text of at most ${maximum} characters`);
    return false;
  }
  return true;
}

function identifier(value, contentId, field, errors) {
  if (typeof value !== "string" || !IDENTIFIER.test(value)) {
    fail(errors, "INVALID_IDENTIFIER", contentId, field, "Expected a stable identifier of at most 128 characters");
    return false;
  }
  return true;
}

function array(value, minimum, maximum, contentId, field, errors) {
  if (!Array.isArray(value) || value.length < minimum || value.length > maximum) {
    fail(errors, "INVALID_ARRAY", contentId, field, `Expected an array containing ${minimum} to ${maximum} items`);
    return false;
  }
  return true;
}

function isoDate(value, contentId, field, errors, now) {
  if (typeof value !== "string") {
    fail(errors, "INVALID_DATE", contentId, field, "Expected a canonical ISO date");
    return false;
  }
  const date = new Date(value);
  if (!Number.isFinite(date.getTime()) || date.toISOString() !== value) {
    fail(errors, "INVALID_DATE", contentId, field, "Expected a canonical ISO date");
    return false;
  }
  if (date > now) fail(errors, "FUTURE_DATE", contentId, field, "Date must not be in the future");
  return true;
}

function editorialStatus(value, contentId, field, errors) {
  if (!EDITORIAL_STATUSES.includes(value)) {
    fail(errors, "INVALID_EDITORIAL_STATUS", contentId, field, "Unknown editorial status");
    return false;
  }
  return true;
}

function uniqueIdentifiers(values, contentId, field, errors, { minimum = 0, maximum = 100 } = {}) {
  if (!array(values, minimum, maximum, contentId, field, errors)) return false;
  let valid = true;
  const seen = new Set();
  values.forEach((value, index) => {
    if (!identifier(value, contentId, `${field}[${index}]`, errors)) valid = false;
    if (seen.has(value)) {
      fail(errors, "DUPLICATE_IDENTIFIER", contentId, `${field}[${index}]`, `Duplicate identifier: ${value}`);
      valid = false;
    }
    seen.add(value);
  });
  return valid;
}

function checkReferences(values, references, contentId, field, errors, code = "REFERENCE_NOT_FOUND") {
  if (!Array.isArray(values)) return;
  values.forEach((value, index) => {
    if (!references.has(value)) fail(errors, code, contentId, `${field}[${index}]`, `Missing reference: ${value}`);
  });
}

function checkSourceIds(values, sources, contentId, field, errors, { officialOnly = false, minimum = 1 } = {}) {
  if (!uniqueIdentifiers(values, contentId, field, errors, { minimum, maximum: 8 })) return;
  values.forEach((sourceId, index) => {
    const source = sources.get(sourceId);
    if (!source) {
      fail(errors, "SOURCE_NOT_FOUND", contentId, `${field}[${index}]`, `Missing source: ${sourceId}`);
    } else if (officialOnly && source.raw.sourceType !== "official-program") {
      fail(errors, "OFFICIAL_SOURCE_REQUIRED", contentId, `${field}[${index}]`, "Official expectations require official-program sources");
    }
  });
}

function scanPrivateFields(value, errors, contentId = "batch", field = "batch") {
  if (!value || typeof value !== "object") return;
  for (const [key, child] of Object.entries(value)) {
    const path = `${field}.${key}`;
    if (PRIVATE_FIELDS.has(key)) fail(errors, "PRIVATE_SCOPE_FORBIDDEN", contentId, path, "Private or official scope fields are forbidden in editorial input");
    scanPrivateFields(child, errors, contentId, path);
  }
}

function parseSource(raw, errors, now) {
  const contentId = isRecord(raw) && typeof raw.sourceId === "string" ? raw.sourceId : "batch";
  if (!schema(raw, ["sourceId", "title", "publisher", "url", "consultedAt", "sourceType", "provenance"], ["independenceGroup"], contentId, "sources", errors)) return null;
  identifier(raw.sourceId, contentId, "sources.sourceId", errors);
  text(raw.title, 256, contentId, "sources.title", errors);
  text(raw.publisher, 128, contentId, "sources.publisher", errors);
  text(raw.url, 500, contentId, "sources.url", errors);
  try {
    const url = new URL(raw.url);
    if (url.protocol !== "https:" || url.username || url.password) throw new Error("invalid");
  } catch {
    fail(errors, "INVALID_SOURCE_URL", contentId, "sources.url", "An HTTPS URL without embedded credentials is required");
  }
  isoDate(raw.consultedAt, contentId, "sources.consultedAt", errors, now);
  if (!SOURCE_TYPES.has(raw.sourceType)) fail(errors, "INVALID_SOURCE_TYPE", contentId, "sources.sourceType", "Unknown source type");
  if (raw.independenceGroup !== undefined) identifier(raw.independenceGroup, contentId, "sources.independenceGroup", errors);
  text(raw.provenance, 1000, contentId, "sources.provenance", errors);
  return { raw: clone(raw) };
}

function parseRights(raw, contentId, errors, now) {
  if (!schema(raw, ["basis", "note", "confirmed"], ["confirmedBy", "confirmedAt"], contentId, "rights", errors)) return;
  if (!RIGHTS_BASIS.has(raw.basis)) fail(errors, "INVALID_RIGHTS_BASIS", contentId, "rights.basis", "Unknown rights basis");
  text(raw.note, 2000, contentId, "rights.note", errors);
  if (typeof raw.confirmed !== "boolean") fail(errors, "INVALID_RIGHTS_CONFIRMATION", contentId, "rights.confirmed", "Expected a literal boolean");
  if (raw.confirmed === true) {
    identifier(raw.confirmedBy, contentId, "rights.confirmedBy", errors);
    isoDate(raw.confirmedAt, contentId, "rights.confirmedAt", errors, now);
  } else if (raw.confirmedBy !== undefined && raw.confirmedBy !== null || raw.confirmedAt !== undefined && raw.confirmedAt !== null) {
    fail(errors, "RIGHTS_CONFIRMATION_INCONSISTENT", contentId, "rights", "Unconfirmed rights cannot carry confirmation metadata");
  }
}

function parseIdentity(raw, contentId, canonicalLessons, errors) {
  const fields = ["country", "programId", "programVersion", "subject", "subjectId", "level", "domain", "chapterId", "lessonId", "title"];
  if (!schema(raw, fields, [], contentId, "identity", errors)) return;
  text(raw.country, 16, contentId, "identity.country", errors);
  identifier(raw.programId, contentId, "identity.programId", errors);
  identifier(raw.programVersion, contentId, "identity.programVersion", errors);
  text(raw.subject, 80, contentId, "identity.subject", errors);
  text(raw.subjectId, 80, contentId, "identity.subjectId", errors);
  text(raw.level, 40, contentId, "identity.level", errors);
  text(raw.domain, 128, contentId, "identity.domain", errors);
  text(raw.chapterId, 128, contentId, "identity.chapterId", errors);
  identifier(raw.lessonId, contentId, "identity.lessonId", errors);
  text(raw.title, 200, contentId, "identity.title", errors);
  const canonical = canonicalLessons.get(raw.lessonId);
  if (!canonical) {
    fail(errors, "CANONICAL_LESSON_NOT_FOUND", contentId, "identity.lessonId", `Canonical lesson not found: ${raw.lessonId}`);
  } else {
    for (const [field, expected] of [["subjectId", canonical.subjectId], ["level", canonical.level], ["chapterId", canonical.chapterId]]) {
      if (raw[field] !== expected) fail(errors, "CANONICAL_METADATA_CONFLICT", contentId, `identity.${field}`, `Expected ${expected}`);
    }
  }
}

function parseObjective(raw, contentId, index, kind, errors) {
  const field = `${kind}[${index}]`;
  const idKey = kind === "objectives" ? "objectiveId" : "expectationId";
  if (!schema(raw, [idKey, "text", kind === "objectives" ? "notionIds" : "sourceIds", ...(kind === "objectives" ? ["sourceIds"] : [])], [], contentId, field, errors)) return null;
  identifier(raw[idKey], contentId, `${field}.${idKey}`, errors);
  text(raw.text, 2000, contentId, `${field}.text`, errors);
  if (kind === "objectives") uniqueIdentifiers(raw.notionIds, contentId, `${field}.notionIds`, errors, { minimum: 1, maximum: 100 });
  return { raw: clone(raw), id: raw[idKey] };
}

function parseNotion(raw, contentId, index, errors) {
  const field = `notions[${index}]`;
  if (!schema(raw, ["notionId", "title", "definition", "competencyIds"], [], contentId, field, errors)) return null;
  identifier(raw.notionId, contentId, `${field}.notionId`, errors);
  text(raw.title, 200, contentId, `${field}.title`, errors);
  text(raw.definition, 4000, contentId, `${field}.definition`, errors);
  uniqueIdentifiers(raw.competencyIds, contentId, `${field}.competencyIds`, errors);
  return { raw: clone(raw), id: raw.notionId };
}

function parseCompetency(raw, contentId, index, errors) {
  const field = `competencies[${index}]`;
  if (!schema(raw, ["competencyId", "notionId", "title", "officialExpectationIds"], [], contentId, field, errors)) return null;
  identifier(raw.competencyId, contentId, `${field}.competencyId`, errors);
  identifier(raw.notionId, contentId, `${field}.notionId`, errors);
  text(raw.title, 200, contentId, `${field}.title`, errors);
  uniqueIdentifiers(raw.officialExpectationIds, contentId, `${field}.officialExpectationIds`, errors);
  return { raw: clone(raw), id: raw.competencyId };
}

function parseBlock(raw, contentId, section, index, errors) {
  const field = `structure.${section}[${index}]`;
  if (!schema(raw, ["blockId", "notionId", "title", "body", "sourceIds", "audience"], ["questionId"], contentId, field, errors)) return null;
  identifier(raw.blockId, contentId, `${field}.blockId`, errors);
  identifier(raw.notionId, contentId, `${field}.notionId`, errors);
  text(raw.title, 200, contentId, `${field}.title`, errors);
  text(raw.body, 8000, contentId, `${field}.body`, errors);
  if (!AUDIENCES.has(raw.audience)) fail(errors, "INVALID_AUDIENCE", contentId, `${field}.audience`, "Unknown audience");
  const expected = section === "advanced" ? "advanced" : "official";
  if (raw.audience !== expected) fail(errors, "AUDIENCE_MISMATCH", contentId, `${field}.audience`, `Expected ${expected}`);
  if (raw.questionId !== undefined && raw.questionId !== null) identifier(raw.questionId, contentId, `${field}.questionId`, errors);
  return { raw: clone(raw), id: raw.blockId, section };
}

function parseRevisionLink(raw, contentId, questionId, errors) {
  const field = `questions.${questionId}.revisionLink`;
  if (!schema(raw, ["explanation", "resource"], [], contentId, field, errors)) return null;
  text(raw.explanation, 4000, contentId, `${field}.explanation`, errors);
  if (!schema(raw.resource, ["contentId", "contentVersion", "questions"], [], contentId, `${field}.resource`, errors)) return null;
  identifier(raw.resource.contentId, contentId, `${field}.resource.contentId`, errors);
  identifier(raw.resource.contentVersion, contentId, `${field}.resource.contentVersion`, errors);
  if (!array(raw.resource.questions, 1, 50, contentId, `${field}.resource.questions`, errors)) return null;
  const seen = new Set();
  raw.resource.questions.forEach((question, index) => {
    const questionField = `${field}.resource.questions[${index}]`;
    if (!schema(question, ["questionId", "questionVersion"], [], contentId, questionField, errors)) return;
    identifier(question.questionId, contentId, `${questionField}.questionId`, errors);
    identifier(question.questionVersion, contentId, `${questionField}.questionVersion`, errors);
    if (seen.has(question.questionId)) fail(errors, "DUPLICATE_IDENTIFIER", contentId, `${questionField}.questionId`, "Duplicate resource question");
    seen.add(question.questionId);
  });
  return clone(raw);
}

function exactQuestionKey(raw, answerIndex) {
  const normalize = value => typeof value === "string" ? value.normalize("NFC").trim().replace(/\s+/g, " ") : value;
  return canonicalize({
    prompt: normalize(raw.prompt),
    choices: raw.choices.map(choice => normalize(choice.text)),
    answer: answerIndex,
    explanation: normalize(raw.explanation)
  });
}

function parseQuestion(raw, content, sources, errors, defaultsApplied) {
  const contentId = content.contentId;
  const questionId = isRecord(raw) && typeof raw.questionId === "string" ? raw.questionId : "unknown";
  const field = `questions.${questionId}`;
  const required = [
    "questionId", "questionVersion", "notionId", "competencyId", "prompt", "answerType", "choices",
    "correctChoiceIds", "explanation", "difficulty", "prerequisiteIds", "sourceIds", "provenance",
    "editorialStatus", "audience"
  ];
  const optional = ["tip", "contentClassification", "mediaRequired", "media", "interaction", "transferCheck", "revisionLink"];
  if (!schema(raw, required, optional, contentId, field, errors)) return null;
  identifier(raw.questionId, contentId, `${field}.questionId`, errors);
  identifier(raw.questionVersion, contentId, `${field}.questionVersion`, errors);
  identifier(raw.notionId, contentId, `${field}.notionId`, errors);
  identifier(raw.competencyId, contentId, `${field}.competencyId`, errors);
  text(raw.prompt, 2000, contentId, `${field}.prompt`, errors);
  if (raw.answerType !== "single-choice") fail(errors, "UNSUPPORTED_ANSWER_TYPE", contentId, `${field}.answerType`, "M182 version 1 supports only single-choice");
  if (!array(raw.choices, 2, 4, contentId, `${field}.choices`, errors)) return null;
  const choiceIds = new Set();
  raw.choices.forEach((choice, index) => {
    const choiceField = `${field}.choices[${index}]`;
    if (!schema(choice, ["choiceId", "text"], ["feedback"], contentId, choiceField, errors)) return;
    identifier(choice.choiceId, contentId, `${choiceField}.choiceId`, errors);
    text(choice.text, 500, contentId, `${choiceField}.text`, errors);
    if (choice.feedback !== undefined) text(choice.feedback, 240, contentId, `${choiceField}.feedback`, errors);
    if (choiceIds.has(choice.choiceId)) fail(errors, "DUPLICATE_IDENTIFIER", contentId, `${choiceField}.choiceId`, "Duplicate choice identifier");
    choiceIds.add(choice.choiceId);
  });
  if (raw.choices.some(choice => !isRecord(choice) || typeof choice.choiceId !== "string" || typeof choice.text !== "string")) return null;
  if (Array.isArray(raw.correctChoiceIds) && raw.correctChoiceIds.length === 0) {
    fail(errors, "CORRECT_ANSWER_REQUIRED", contentId, `${field}.correctChoiceIds`, "At least one correct choice is required");
  }
  if (!uniqueIdentifiers(raw.correctChoiceIds, contentId, `${field}.correctChoiceIds`, errors, { minimum: 1, maximum: 4 })) return null;
  if (raw.correctChoiceIds.length !== 1) fail(errors, "SINGLE_ANSWER_REQUIRED", contentId, `${field}.correctChoiceIds`, "Exactly one correct choice is required");
  const correctChoiceId = raw.correctChoiceIds[0];
  const answer = raw.choices.findIndex(choice => choice.choiceId === correctChoiceId);
  if (answer < 0) fail(errors, "CORRECT_ANSWER_NOT_FOUND", contentId, `${field}.correctChoiceIds[0]`, "Correct choice does not exist");
  raw.choices.forEach((choice, index) => {
    if (choice.feedback !== undefined && index === answer) fail(errors, "CORRECT_CHOICE_FEEDBACK_FORBIDDEN", contentId, `${field}.choices[${index}].feedback`, "Feedback is supported only on incorrect choices");
  });
  text(raw.explanation, 2000, contentId, `${field}.explanation`, errors);
  if (raw.tip !== undefined) text(raw.tip, 1000, contentId, `${field}.tip`, errors);
  if (!DIFFICULTIES.has(raw.difficulty)) fail(errors, "INVALID_DIFFICULTY", contentId, `${field}.difficulty`, "Unknown difficulty");
  uniqueIdentifiers(raw.prerequisiteIds, contentId, `${field}.prerequisiteIds`, errors);
  checkSourceIds(raw.sourceIds, sources, contentId, `${field}.sourceIds`, errors);
  if (!Array.isArray(raw.sourceIds)) return null;
  text(raw.provenance, 1000, contentId, `${field}.provenance`, errors);
  editorialStatus(raw.editorialStatus, contentId, `${field}.editorialStatus`, errors);
  if (!AUDIENCES.has(raw.audience)) fail(errors, "INVALID_AUDIENCE", contentId, `${field}.audience`, "Unknown audience");
  if (!content.notionMap.has(raw.notionId)) fail(errors, "NOTION_NOT_FOUND", contentId, `${field}.notionId`, `Missing notion: ${raw.notionId}`);
  const competency = content.competencyMap.get(raw.competencyId);
  if (!competency) fail(errors, "COMPETENCY_NOT_FOUND", contentId, `${field}.competencyId`, `Missing competency: ${raw.competencyId}`);
  else if (competency.raw.notionId !== raw.notionId) fail(errors, "COMPETENCY_NOTION_MISMATCH", contentId, `${field}.competencyId`, "Competency belongs to another notion");
  checkReferences(raw.prerequisiteIds, content.notionMap, contentId, `${field}.prerequisiteIds`, errors, "NOTION_NOT_FOUND");
  if (raw.mediaRequired !== undefined && typeof raw.mediaRequired !== "boolean") fail(errors, "INVALID_MEDIA_REQUIRED", contentId, `${field}.mediaRequired`, "Expected a boolean");
  if (raw.media !== undefined && raw.media !== null && !Array.isArray(raw.media)) fail(errors, "INVALID_MEDIA", contentId, `${field}.media`, "Expected an array or null");
  if (raw.interaction !== undefined && raw.interaction !== null && !isValidInteraction(raw.interaction)) fail(errors, "INVALID_INTERACTION", contentId, `${field}.interaction`, "Invalid M178 interaction");
  if (content.kind === "resource" && raw.revisionLink !== undefined && raw.revisionLink !== null) {
    fail(errors, "REVISION_LINK_ON_RESOURCE", contentId, `${field}.revisionLink`, "Resources cannot reference another corrective resource in version 1");
  }
  if (content.kind === "lesson" && (raw.revisionLink === undefined || raw.revisionLink === null)) {
    fail(errors, "CORRECTIVE_RESOURCE_REQUIRED", contentId, `${field}.revisionLink`, "Every source question needs a corrective resource");
  }
  const revisionLink = raw.revisionLink === undefined || raw.revisionLink === null ? null : parseRevisionLink(raw.revisionLink, contentId, raw.questionId, errors);
  const hasMedia = Array.isArray(raw.media) && raw.media.length > 0;
  const hasInteraction = raw.interaction !== undefined && raw.interaction !== null;
  let classification = raw.contentClassification;
  if (classification === undefined || classification === null) {
    if (hasMedia || hasInteraction || raw.mediaRequired === true) {
      fail(errors, "CLASSIFICATION_REQUIRED", contentId, `${field}.contentClassification`, "Enriched questions require an explicit classification");
    } else {
      classification = { level: "SIMPLE", justification: content.raw.defaultSimpleJustification };
      defaultsApplied.push({ contentId, questionId: raw.questionId, field: `${field}.contentClassification`, level: "SIMPLE" });
    }
  } else if (!isValidContentClassification(classification)) {
    fail(errors, "CLASSIFICATION_INVALID", contentId, `${field}.contentClassification`, "Invalid M178 classification");
  }
  const feedbackEntries = raw.choices.flatMap((choice, index) => choice.feedback !== undefined && index !== answer ? [[String(index), choice.feedback]] : []);
  const mapped = {
    q: raw.prompt,
    choices: raw.choices.map(choice => choice.text),
    answer,
    why: raw.explanation,
    ...(raw.tip !== undefined ? { tip: raw.tip } : {}),
    questionId: raw.questionId,
    questionVersion: raw.questionVersion,
    notionId: raw.notionId,
    competencyId: raw.competencyId,
    answerType: raw.answerType,
    difficulty: raw.difficulty,
    prerequisiteIds: clone(raw.prerequisiteIds),
    editorialStatus: raw.editorialStatus,
    audience: raw.audience,
    sourceIds: clone(raw.sourceIds),
    sourceRefs: raw.sourceIds.map(sourceId => sources.get(sourceId)?.raw.url).filter(Boolean),
    provenance: raw.provenance,
    contentClassification: clone(classification),
    choiceIds: raw.choices.map(choice => choice.choiceId),
    ...(feedbackEntries.length > 0 ? { feedbackByChoice: Object.fromEntries(feedbackEntries) } : {}),
    ...(raw.mediaRequired !== undefined ? { mediaRequired: raw.mediaRequired } : {}),
    ...(hasMedia ? { media: clone(raw.media) } : {}),
    ...(hasInteraction ? { interaction: clone(raw.interaction) } : {}),
    ...(raw.transferCheck !== undefined && raw.transferCheck !== null ? { transferCheck: clone(raw.transferCheck) } : {})
  };
  if (!isValidQuestionClassification(mapped)) fail(errors, "CLASSIFICATION_ENRICHMENT_MISMATCH", contentId, `${field}.contentClassification`, "Classification and media/interaction do not match M178");
  return {
    raw: clone(raw),
    mapped,
    revisionLink,
    exactKey: exactQuestionKey(raw, answer),
    id: raw.questionId,
    version: raw.questionVersion
  };
}

function parseContent(raw, kind, sources, canonicalLessons, errors, now, defaultsApplied) {
  const contentId = isRecord(raw) && typeof raw.contentId === "string" ? raw.contentId : `${kind}-unknown`;
  const required = [
    "contentId", "contentVersion", "previousVersion", "editorialKey", "status", "pedagogicalNote",
    "defaultSimpleJustification", "provenance", "rights", "identity", "objectives", "officialExpectations",
    "prerequisites", "notions", "competencies", "structure", "questions"
  ];
  if (!schema(raw, required, [], contentId, kind, errors)) return null;
  identifier(raw.contentId, contentId, `${kind}.contentId`, errors);
  identifier(raw.contentVersion, contentId, `${kind}.contentVersion`, errors);
  if (raw.previousVersion !== null) identifier(raw.previousVersion, contentId, `${kind}.previousVersion`, errors);
  identifier(raw.editorialKey, contentId, `${kind}.editorialKey`, errors);
  editorialStatus(raw.status, contentId, `${kind}.status`, errors);
  text(raw.pedagogicalNote, 4000, contentId, `${kind}.pedagogicalNote`, errors);
  text(raw.defaultSimpleJustification, 500, contentId, `${kind}.defaultSimpleJustification`, errors);
  text(raw.provenance, 1000, contentId, `${kind}.provenance`, errors);
  parseRights(raw.rights, contentId, errors, now);
  parseIdentity(raw.identity, contentId, canonicalLessons, errors);
  if (!array(raw.objectives, 0, 100, contentId, `${kind}.objectives`, errors)) return null;
  if (!array(raw.officialExpectations, 0, 100, contentId, `${kind}.officialExpectations`, errors)) return null;
  uniqueIdentifiers(raw.prerequisites, contentId, `${kind}.prerequisites`, errors);
  if (!array(raw.notions, 1, 100, contentId, `${kind}.notions`, errors)) return null;
  if (!array(raw.competencies, 1, 100, contentId, `${kind}.competencies`, errors)) return null;
  const content = {
    raw: clone(raw), kind, contentId: raw.contentId, contentVersion: raw.contentVersion,
    editorialKey: raw.editorialKey, notionMap: new Map(), competencyMap: new Map(),
    expectationMap: new Map(), questions: [], questionMap: new Map(), blocks: []
  };
  raw.objectives.forEach((objective, index) => {
    const parsed = parseObjective(objective, contentId, index, "objectives", errors);
    if (parsed) {
      if (content.objectiveIds?.has(parsed.id)) fail(errors, "DUPLICATE_IDENTIFIER", contentId, `objectives[${index}].objectiveId`, "Duplicate objective");
      content.objectiveIds ||= new Set();
      content.objectiveIds.add(parsed.id);
      checkSourceIds(parsed.raw.sourceIds, sources, contentId, `objectives[${index}].sourceIds`, errors);
    }
  });
  raw.officialExpectations.forEach((expectation, index) => {
    const parsed = parseObjective(expectation, contentId, index, "officialExpectations", errors);
    if (parsed) {
      if (content.expectationMap.has(parsed.id)) fail(errors, "DUPLICATE_IDENTIFIER", contentId, `officialExpectations[${index}].expectationId`, "Duplicate expectation");
      content.expectationMap.set(parsed.id, parsed);
      checkSourceIds(parsed.raw.sourceIds, sources, contentId, `officialExpectations[${index}].sourceIds`, errors, { officialOnly: true });
    }
  });
  raw.notions.forEach((notion, index) => {
    const parsed = parseNotion(notion, contentId, index, errors);
    if (parsed) {
      if (content.notionMap.has(parsed.id)) fail(errors, "DUPLICATE_IDENTIFIER", contentId, `notions[${index}].notionId`, "Duplicate notion");
      content.notionMap.set(parsed.id, parsed);
    }
  });
  raw.competencies.forEach((competency, index) => {
    const parsed = parseCompetency(competency, contentId, index, errors);
    if (parsed) {
      if (content.competencyMap.has(parsed.id)) fail(errors, "DUPLICATE_IDENTIFIER", contentId, `competencies[${index}].competencyId`, "Duplicate competency");
      content.competencyMap.set(parsed.id, parsed);
    }
  });
  checkReferences(raw.prerequisites, content.notionMap, contentId, `${kind}.prerequisites`, errors, "NOTION_NOT_FOUND");
  for (const notion of content.notionMap.values()) {
    checkReferences(notion.raw.competencyIds, content.competencyMap, contentId, `notions.${notion.id}.competencyIds`, errors, "COMPETENCY_NOT_FOUND");
    for (const competencyId of notion.raw.competencyIds) {
      const competency = content.competencyMap.get(competencyId);
      if (competency && competency.raw.notionId !== notion.id) fail(errors, "COMPETENCY_NOTION_MISMATCH", contentId, `notions.${notion.id}.competencyIds`, "Reciprocal notion/competency link differs");
    }
  }
  for (const competency of content.competencyMap.values()) {
    if (!content.notionMap.has(competency.raw.notionId)) fail(errors, "NOTION_NOT_FOUND", contentId, `competencies.${competency.id}.notionId`, "Missing notion");
    else if (!content.notionMap.get(competency.raw.notionId).raw.competencyIds.includes(competency.id)) {
      fail(errors, "COMPETENCY_NOTION_MISMATCH", contentId, `competencies.${competency.id}.notionId`, "Notion does not declare this competency");
    }
    checkReferences(competency.raw.officialExpectationIds, content.expectationMap, contentId, `competencies.${competency.id}.officialExpectationIds`, errors, "EXPECTATION_NOT_FOUND");
  }
  for (const objective of raw.objectives) {
    if (isRecord(objective)) checkReferences(objective.notionIds, content.notionMap, contentId, `objectives.${objective.objectiveId}.notionIds`, errors, "NOTION_NOT_FOUND");
  }
  if (!schema(raw.structure, [...BLOCK_SECTIONS, ...QUESTION_SECTIONS], [], contentId, `${kind}.structure`, errors)) return null;
  const blockIds = new Set();
  for (const section of BLOCK_SECTIONS) {
    if (!array(raw.structure[section], 0, 200, contentId, `structure.${section}`, errors)) continue;
    raw.structure[section].forEach((block, index) => {
      const parsed = parseBlock(block, contentId, section, index, errors);
      if (!parsed) return;
      if (blockIds.has(parsed.id)) fail(errors, "DUPLICATE_IDENTIFIER", contentId, `structure.${section}[${index}].blockId`, "Duplicate block");
      blockIds.add(parsed.id);
      if (!content.notionMap.has(parsed.raw.notionId)) fail(errors, "NOTION_NOT_FOUND", contentId, `structure.${section}[${index}].notionId`, "Missing notion");
      checkSourceIds(parsed.raw.sourceIds, sources, contentId, `structure.${section}[${index}].sourceIds`, errors);
      content.blocks.push(parsed);
    });
  }
  if (!array(raw.questions, 1, 50, contentId, `${kind}.questions`, errors)) return null;
  raw.questions.forEach(question => {
    const parsed = parseQuestion(question, content, sources, errors, defaultsApplied);
    if (!parsed) return;
    if (content.questionMap.has(parsed.id)) fail(errors, "DUPLICATE_IDENTIFIER", contentId, `questions.${parsed.id}`, "Duplicate question");
    content.questionMap.set(parsed.id, parsed);
    content.questions.push(parsed);
  });
  const referenced = new Set();
  for (const section of QUESTION_SECTIONS) {
    if (!uniqueIdentifiers(raw.structure[section], contentId, `structure.${section}`, errors, { maximum: 50 })) continue;
    raw.structure[section].forEach((questionId, index) => {
      const question = content.questionMap.get(questionId);
      if (!question) fail(errors, "QUESTION_NOT_FOUND", contentId, `structure.${section}[${index}]`, `Missing question: ${questionId}`);
      else {
        if (question.raw.audience !== "official") fail(errors, "AUDIENCE_MISMATCH", contentId, `structure.${section}[${index}]`, "Ordinary sections require official questions");
        referenced.add(questionId);
      }
    });
  }
  for (const block of content.blocks) {
    if (block.raw.questionId === undefined || block.raw.questionId === null) continue;
    const question = content.questionMap.get(block.raw.questionId);
    if (!question) fail(errors, "QUESTION_NOT_FOUND", contentId, `structure.${block.section}.${block.id}.questionId`, "Missing question");
    else {
      if (question.raw.audience !== block.raw.audience) fail(errors, "AUDIENCE_MISMATCH", contentId, `structure.${block.section}.${block.id}.questionId`, "Question and block audiences differ");
      referenced.add(question.raw.questionId);
    }
  }
  for (const question of content.questions) {
    if (!referenced.has(question.id)) fail(errors, "QUESTION_NOT_IN_STRUCTURE", contentId, `questions.${question.id}`, "Question is not referenced by the course structure");
  }
  return content;
}

function parseBinding(raw, errors) {
  const contentId = isRecord(raw) && typeof raw.contentId === "string" ? raw.contentId : "batch";
  if (!schema(raw, ["contentId", "contentVersion", "quizId", "quizVersion"], [], contentId, "resourceBindings", errors)) return null;
  identifier(raw.contentId, contentId, "resourceBindings.contentId", errors);
  identifier(raw.contentVersion, contentId, "resourceBindings.contentVersion", errors);
  identifier(raw.quizId, contentId, "resourceBindings.quizId", errors);
  identifier(raw.quizVersion, contentId, "resourceBindings.quizVersion", errors);
  if (typeof raw.quizId === "string" && !raw.quizId.startsWith("catalogue-")) fail(errors, "INVALID_RESOURCE_QUIZ_ID", contentId, "resourceBindings.quizId", "Official resource quizId must start with catalogue-");
  return clone(raw);
}

function canonicalLessons(options) {
  const value = options.lessonCatalogue || [];
  return value instanceof Map ? value : new Map(value.map(lesson => [lesson.lessonId, lesson]));
}

function bindingKey(binding) {
  return `${binding.contentId}@${binding.contentVersion}`;
}

function collectSourceIds(value, result = new Set()) {
  if (!value || typeof value !== "object") return result;
  for (const [key, child] of Object.entries(value)) {
    if (key === "sourceIds" && Array.isArray(child)) child.forEach(sourceId => result.add(sourceId));
    else collectSourceIds(child, result);
  }
  return result;
}

function prepare(batch, options = {}) {
  const errors = [];
  const warnings = [];
  const defaultsApplied = [];
  const now = options.now instanceof Date ? options.now : new Date(options.now || new Date());
  const lessons = canonicalLessons(options);
  const sources = new Map();
  const contents = [];
  const contentIds = new Set();
  const editorialKeys = new Set();
  const bindings = new Map();
  const rootId = isRecord(batch) && typeof batch.batchId === "string" ? batch.batchId : "batch";
  scanPrivateFields(batch, errors, rootId);
  if (!schema(batch, ["contractVersion", "batchId", "sources", "lessons", "resources"], ["resourceBindings"], rootId, "batch", errors)) {
    return { errors, warnings, defaultsApplied, candidates: [], report: null };
  }
  if (batch.contractVersion !== EDITORIAL_IMPORT_CONTRACT_VERSION) fail(errors, "UNSUPPORTED_CONTRACT_VERSION", rootId, "contractVersion", "Unsupported editorial import contract");
  identifier(batch.batchId, rootId, "batchId", errors);
  if (!array(batch.sources, 1, 200, rootId, "sources", errors)) return { errors, warnings, defaultsApplied, candidates: [], report: null };
  batch.sources.forEach(source => {
    const parsed = parseSource(source, errors, now);
    if (!parsed) return;
    if (sources.has(parsed.raw.sourceId)) fail(errors, "DUPLICATE_IDENTIFIER", rootId, `sources.${parsed.raw.sourceId}`, "Duplicate source");
    sources.set(parsed.raw.sourceId, parsed);
  });
  for (const [kind, values] of [["lesson", batch.lessons], ["resource", batch.resources]]) {
    if (!array(values, 0, 100, rootId, kind === "lesson" ? "lessons" : "resources", errors)) continue;
    values.forEach(raw => {
      const parsed = parseContent(raw, kind, sources, lessons, errors, now, defaultsApplied);
      if (!parsed) return;
      if (contentIds.has(parsed.contentId)) fail(errors, "DUPLICATE_IDENTIFIER", rootId, `${kind}.contentId`, `Duplicate contentId: ${parsed.contentId}`);
      if (editorialKeys.has(parsed.editorialKey)) fail(errors, "DUPLICATE_IDENTIFIER", rootId, `${kind}.editorialKey`, `Duplicate editorialKey: ${parsed.editorialKey}`);
      contentIds.add(parsed.contentId);
      editorialKeys.add(parsed.editorialKey);
      contents.push(parsed);
    });
  }
  const bind = raw => {
    const parsed = parseBinding(raw, errors);
    if (!parsed) return;
    const key = bindingKey(parsed);
    const previous = bindings.get(key);
    if (previous && (previous.quizId !== parsed.quizId || previous.quizVersion !== parsed.quizVersion)) {
      fail(errors, "RESOURCE_BINDING_CONFLICT", parsed.contentId, "resourceBindings", "Conflicting published identities for the same content version");
    } else bindings.set(key, parsed);
  };
  if (batch.resourceBindings !== undefined) {
    if (!array(batch.resourceBindings, 0, 500, rootId, "resourceBindings", errors)) return { errors, warnings, defaultsApplied, candidates: [], report: null };
    batch.resourceBindings.forEach(bind);
  }
  if (options.resourceBindings !== undefined) {
    if (!array(options.resourceBindings, 0, 500, rootId, "options.resourceBindings", errors)) return { errors, warnings, defaultsApplied, candidates: [], report: null };
    options.resourceBindings.forEach(bind);
  }
  const currentMap = new Map(contents.map(content => [`${content.contentId}@${content.contentVersion}`, content]));
  let previousMap = new Map();
  let previousContents = [];
  if (options.previousBatch !== undefined && options.previousBatch !== null) {
    const previousErrors = [];
    const previousDefaults = [];
    const previousSources = new Map();
    const previousRoot = options.previousBatch;
    if (!schema(previousRoot, ["contractVersion", "batchId", "sources", "lessons", "resources"], ["resourceBindings"], rootId, "previousBatch", previousErrors)) {
      errors.push(...previousErrors);
    } else {
      if (previousRoot.contractVersion !== EDITORIAL_IMPORT_CONTRACT_VERSION) fail(previousErrors, "UNSUPPORTED_CONTRACT_VERSION", rootId, "previousBatch.contractVersion", "Unsupported previous editorial import contract");
      identifier(previousRoot.batchId, rootId, "previousBatch.batchId", previousErrors);
      if (array(previousRoot.sources, 1, 200, rootId, "previousBatch.sources", previousErrors)) {
        previousRoot.sources.forEach(source => {
          const parsed = parseSource(source, previousErrors, now);
          if (!parsed) return;
          if (previousSources.has(parsed.raw.sourceId)) fail(previousErrors, "DUPLICATE_IDENTIFIER", rootId, "previousBatch.sources.sourceId", "Duplicate previous source");
          previousSources.set(parsed.raw.sourceId, parsed);
        });
      }
      const previousContentIds = new Set();
      const previousEditorialKeys = new Set();
      for (const [kind, values, field] of [["lesson", previousRoot.lessons, "previousBatch.lessons"], ["resource", previousRoot.resources, "previousBatch.resources"]]) {
        if (!array(values, 0, 100, rootId, field, previousErrors)) continue;
        values.forEach(raw => {
          const parsed = parseContent(raw, kind, previousSources, lessons, previousErrors, now, previousDefaults);
          if (!parsed) return;
          if (previousContentIds.has(parsed.contentId)) fail(previousErrors, "DUPLICATE_IDENTIFIER", rootId, `${field}.contentId`, "Duplicate previous contentId");
          if (previousEditorialKeys.has(parsed.editorialKey)) fail(previousErrors, "DUPLICATE_IDENTIFIER", rootId, `${field}.editorialKey`, "Duplicate previous editorialKey");
          previousContentIds.add(parsed.contentId);
          previousEditorialKeys.add(parsed.editorialKey);
          previousContents.push(parsed);
        });
      }
      if (previousRoot.resourceBindings !== undefined && array(previousRoot.resourceBindings, 0, 500, rootId, "previousBatch.resourceBindings", previousErrors)) {
        previousRoot.resourceBindings.forEach(raw => {
          const parsed = parseBinding(raw, previousErrors);
          if (!parsed) return;
          const key = bindingKey(parsed);
          const existing = bindings.get(key);
          if (existing && (existing.quizId !== parsed.quizId || existing.quizVersion !== parsed.quizVersion)) {
            fail(previousErrors, "RESOURCE_BINDING_CONFLICT", parsed.contentId, "previousBatch.resourceBindings", "Conflicting previous published identity");
          } else if (!existing) bindings.set(key, parsed);
        });
      }
      previousMap = new Map(previousContents.map(content => [`${content.contentId}@${content.contentVersion}`, content]));
      if (previousErrors.length > 0) errors.push(...previousErrors.map(error => ({
        ...error,
        field: error.field.startsWith("previousBatch.") ? error.field : `previousBatch.${error.field}`
      })));
    }
  }
  const allContents = new Map([...previousMap, ...currentMap]);
  for (const binding of bindings.values()) {
    const target = allContents.get(bindingKey(binding));
    if (!target || target.kind !== "resource") fail(errors, "BINDING_TARGET_NOT_FOUND", binding.contentId, "resourceBindings", "Binding does not match a resource content version");
  }
  const missingBindings = [];
  for (const content of contents.filter(item => item.kind === "lesson")) {
    for (const question of content.questions) {
      const link = question.revisionLink;
      if (!link) continue;
      const reference = link.resource;
      const target = allContents.get(`${reference.contentId}@${reference.contentVersion}`);
      if (!target || target.kind !== "resource") {
        fail(errors, "CORRECTIVE_RESOURCE_NOT_FOUND", content.contentId, `questions.${question.id}.revisionLink.resource`, "Corrective resource version not found");
        continue;
      }
      for (const expected of reference.questions) {
        const resourceQuestion = target.questionMap.get(expected.questionId);
        if (!resourceQuestion) fail(errors, "CORRECTIVE_QUESTION_NOT_FOUND", content.contentId, `questions.${question.id}.revisionLink.resource.questions`, `Missing resource question: ${expected.questionId}`);
        else if (resourceQuestion.version !== expected.questionVersion) fail(errors, "CORRECTIVE_QUESTION_VERSION_CONFLICT", content.contentId, `questions.${question.id}.revisionLink.resource.questions`, `Expected resource question version ${resourceQuestion.version}`);
      }
      if (!bindings.has(`${reference.contentId}@${reference.contentVersion}`)) {
        missingBindings.push({ contentId: content.contentId, questionId: question.id, resourceContentId: reference.contentId, resourceContentVersion: reference.contentVersion });
      }
    }
  }
  const exactQuestions = new Map();
  for (const content of contents) {
    for (const question of content.questions) {
      const previous = exactQuestions.get(question.exactKey);
      if (previous) fail(errors, "DUPLICATE_QUESTION_EXACT", content.contentId, `questions.${question.id}`, `Exact duplicate of ${previous.contentId}/${previous.questionId}`);
      else exactQuestions.set(question.exactKey, { contentId: content.contentId, questionId: question.id });
    }
  }
  const preservedPreviousVersions = [];
  if (options.previousBatch !== undefined && options.previousBatch !== null) {
    const previousById = new Map(previousContents.map(content => [content.contentId, content]));
    for (const content of contents) {
      const previous = previousById.get(content.contentId);
      if (content.raw.previousVersion !== null) {
        if (!previous) fail(errors, "PREVIOUS_VERSION_NOT_FOUND", content.contentId, "previousVersion", "Previous contentId not found");
        else if (previous.contentVersion !== content.raw.previousVersion) fail(errors, "PREVIOUS_VERSION_CONFLICT", content.contentId, "previousVersion", `Expected ${previous.contentVersion}`);
      }
      if (!previous) continue;
      if (previous.kind !== content.kind || previous.editorialKey !== content.editorialKey || previous.raw.identity.lessonId !== content.raw.identity.lessonId) {
        fail(errors, "VERSION_IDENTITY_CONFLICT", content.contentId, "contentVersion", "Stable identity cannot change between versions");
      }
      for (const question of content.questions) {
        const previousQuestion = previous.questionMap.get(question.id);
        if (previousQuestion && previousQuestion.version === question.version
          && canonicalize(previousQuestion.raw) !== canonicalize(question.raw)) {
          fail(errors, "QUESTION_VERSION_CONTENT_CONFLICT", content.contentId, `questions.${question.id}.questionVersion`, "A changed question requires a new questionVersion");
        }
      }
      if (previous.contentVersion === content.contentVersion) {
        if (canonicalize(previous.raw) !== canonicalize(content.raw)) fail(errors, "VERSION_CONTENT_CONFLICT", content.contentId, "contentVersion", "Same version cannot contain different content");
      } else {
        if (content.raw.previousVersion !== previous.contentVersion) fail(errors, "PREVIOUS_VERSION_REQUIRED", content.contentId, "previousVersion", `Declare previous version ${previous.contentVersion}`);
        preservedPreviousVersions.push({ contentId: content.contentId, contentVersion: previous.contentVersion, currentVersion: content.contentVersion, preserved: true });
      }
    }
  }
  const report = {
    batchId: rootId,
    valid: errors.length === 0,
    errors,
    warnings,
    defaultsApplied,
    missingBindings,
    preservedPreviousVersions,
    counts: {
      sources: sources.size,
      lessons: contents.filter(content => content.kind === "lesson").length,
      resources: contents.filter(content => content.kind === "resource").length,
      questions: contents.reduce((total, content) => total + content.questions.length, 0),
      submissionReady: 0
    },
    verification: {
      program: "declared_not_verified",
      sources: "metadata_only",
      bindings: "declared_requires_server_check",
      pedagogy: "not_evaluated",
      rights: "declared_not_verified"
    },
    publication: { submitted: false, published: false, aiCalls: 0 }
  };
  if (errors.length > 0) return { errors, warnings, defaultsApplied, candidates: [], report, batch: clone(batch), options: { ...options, lessonCatalogue: [...lessons.values()] } };
  const candidates = contents.map(content => {
    const sourceIds = collectSourceIds(content.raw);
    const reviewSources = [...sourceIds].map(sourceId => clone(sources.get(sourceId).raw));
    const revisionLinks = [];
    const blockingReasons = [];
    if (!EDITORIAL_SUBMITTABLE_STATUSES.includes(content.raw.status)) {
      blockingReasons.push({ code: "EDITORIAL_STATUS_NOT_SUBMITTABLE", contentId: content.contentId, field: "status", message: `Status ${content.raw.status} cannot be submitted again` });
    }
    if (content.raw.rights.confirmed !== true) {
      blockingReasons.push({ code: "RIGHTS_NOT_CONFIRMED", contentId: content.contentId, field: "rights.confirmed", message: "Rights confirmation is required before submission" });
    }
    if (content.kind === "lesson") {
      for (const question of content.questions) {
        const reference = question.revisionLink.resource;
        const binding = bindings.get(`${reference.contentId}@${reference.contentVersion}`);
        if (!binding) {
          blockingReasons.push({ code: "RESOURCE_BINDING_REQUIRED", contentId: content.contentId, field: `questions.${question.id}.revisionLink.resource`, message: `Published identity required for ${reference.contentId}@${reference.contentVersion}` });
          continue;
        }
        revisionLinks.push({
          sourceQuestionId: question.raw.questionId,
          sourceQuestionVersion: question.raw.questionVersion,
          notionId: question.raw.notionId,
          competencyId: question.raw.competencyId,
          explanation: question.revisionLink.explanation,
          resource: {
            scope: "official",
            quizId: binding.quizId,
            quizVersion: binding.quizVersion,
            questionIds: reference.questions.map(item => item.questionId)
          }
        });
      }
    }
    const payload = {
      title: content.raw.identity.title,
      subject: content.raw.identity.subject,
      subjectId: content.raw.identity.subjectId,
      level: content.raw.identity.level,
      levelId: content.raw.identity.level,
      chapterId: content.raw.identity.chapterId,
      chapitre: content.raw.identity.chapterId,
      lessonId: content.raw.identity.lessonId,
      quizType: "training",
      train: true,
      pedagogicalContractVersion: 1,
      contentProductionVersion: 1,
      editorialImportContractVersion: EDITORIAL_IMPORT_CONTRACT_VERSION,
      editorialContent: {
        contentId: content.raw.contentId,
        contentVersion: content.raw.contentVersion,
        previousVersion: content.raw.previousVersion,
        editorialKey: content.raw.editorialKey,
        status: content.raw.status,
        identity: clone(content.raw.identity),
        objectives: clone(content.raw.objectives),
        officialExpectations: clone(content.raw.officialExpectations),
        prerequisites: clone(content.raw.prerequisites),
        notions: clone(content.raw.notions),
        competencies: clone(content.raw.competencies),
        structure: clone(content.raw.structure),
        provenance: content.raw.provenance,
        sources: reviewSources
      },
      questions: content.questions.map(question => clone(question.mapped)),
      ...(revisionLinks.length > 0 && blockingReasons.every(reason => reason.code !== "RESOURCE_BINDING_REQUIRED")
        ? { revisionResourceContractVersion: 1, revisionLinks } : {})
    };
    errors.push(...editorialPayloadAdditionErrors(payload, { now }));
    if (!isValidQuizForStart(payload)) fail(errors, "MAPPED_PAYLOAD_INVALID", content.contentId, "payload", "Mapped payload does not satisfy existing M174/M177/M178/M180 contracts");
    const submission = {
      lessonId: content.raw.identity.lessonId,
      editorialKey: content.raw.editorialKey,
      pedagogicalNote: content.raw.pedagogicalNote,
      rights: { basis: content.raw.rights.basis, note: content.raw.rights.note, confirmed: content.raw.rights.confirmed },
      payload: clone(payload)
    };
    const bytes = new TextEncoder().encode(JSON.stringify(submission)).length;
    if (bytes > MAX_EDITORIAL_SUBMISSION_BYTES) {
      blockingReasons.push({ code: "SUBMISSION_TOO_LARGE", contentId: content.contentId, field: "submission", message: `${bytes} bytes exceeds ${MAX_EDITORIAL_SUBMISSION_BYTES}` });
    }
    const candidate = {
      contentId: content.contentId,
      contentVersion: content.contentVersion,
      kind: content.kind,
      lessonId: content.raw.identity.lessonId,
      editorialKey: content.raw.editorialKey,
      editorialStatus: content.raw.status,
      title: content.raw.identity.title,
      payload,
      submission,
      rightsEvidence: clone(content.raw.rights),
      reviewSources,
      sourceQuestionMap: content.questions.map((question, index) => ({ sourceQuestionId: `q${index + 1}`, questionId: question.id, questionVersion: question.version })),
      submissionReady: blockingReasons.length === 0,
      blockingReasons,
      submissionBytes: bytes
    };
    if (candidate.submissionReady) report.counts.submissionReady += 1;
    return candidate;
  });
  if (errors.length > 0) {
    report.valid = false;
    return { errors, warnings, defaultsApplied, candidates: [], report, batch: clone(batch), options: { ...options, lessonCatalogue: [...lessons.values()] } };
  }
  return {
    contractVersion: EDITORIAL_IMPORT_CONTRACT_VERSION,
    batchId: rootId,
    valid: true,
    errors: [],
    warnings,
    defaultsApplied,
    report,
    candidates,
    resourceBindings: [...bindings.values()].map(clone),
    publication: { submitted: false, published: false, aiCalls: 0 },
    batch: clone(batch),
    options: { ...options, lessonCatalogue: [...lessons.values()] }
  };
}

export function editorialPayloadAdditionErrors(payload, { now = new Date() } = {}) {
  const errors = [];
  if (!isRecord(payload)) return [{ code: "SCHEMA_INVALID", contentId: "payload", field: "payload", message: "Object required" }];
  if (payload.editorialImportContractVersion === undefined && payload.editorialContent === undefined) return errors;
  const content = payload.editorialContent;
  const contentId = isRecord(content) && typeof content.contentId === "string" ? content.contentId : "payload";
  if (payload.editorialImportContractVersion !== EDITORIAL_IMPORT_CONTRACT_VERSION) {
    fail(errors, "UNSUPPORTED_CONTRACT_VERSION", contentId, "editorialImportContractVersion", "Unsupported editorial payload contract");
  }
  if (payload.editorialKey !== undefined) fail(errors, "PRIVATE_SCOPE_FORBIDDEN", contentId, "editorialKey", "editorialKey is forbidden at payload root");
  const required = [
    "contentId", "contentVersion", "previousVersion", "editorialKey", "status", "identity", "objectives",
    "officialExpectations", "prerequisites", "notions", "competencies", "structure", "provenance", "sources"
  ];
  if (!schema(content, required, [], contentId, "editorialContent", errors)) return errors;
  scanPrivateFields(content, errors, contentId, "editorialContent");
  identifier(content.contentId, contentId, "editorialContent.contentId", errors);
  identifier(content.contentVersion, contentId, "editorialContent.contentVersion", errors);
  if (content.previousVersion !== null) identifier(content.previousVersion, contentId, "editorialContent.previousVersion", errors);
  identifier(content.editorialKey, contentId, "editorialContent.editorialKey", errors);
  editorialStatus(content.status, contentId, "editorialContent.status", errors);
  text(content.provenance, 1000, contentId, "editorialContent.provenance", errors);
  const identityFields = ["country", "programId", "programVersion", "subject", "subjectId", "level", "domain", "chapterId", "lessonId", "title"];
  if (schema(content.identity, identityFields, [], contentId, "editorialContent.identity", errors)) {
    identifier(content.identity.lessonId, contentId, "editorialContent.identity.lessonId", errors);
    for (const [field, maximum] of [["country", 16], ["subject", 80], ["subjectId", 80], ["level", 40], ["domain", 128], ["chapterId", 128], ["title", 200]]) {
      text(content.identity[field], maximum, contentId, `editorialContent.identity.${field}`, errors);
    }
    identifier(content.identity.programId, contentId, "editorialContent.identity.programId", errors);
    identifier(content.identity.programVersion, contentId, "editorialContent.identity.programVersion", errors);
    for (const field of ["lessonId", "subjectId", "level", "chapterId"]) {
      if (content.identity[field] !== payload[field]) fail(errors, "CANONICAL_METADATA_CONFLICT", contentId, `editorialContent.identity.${field}`, "Editorial identity conflicts with payload metadata");
    }
  }
  for (const [field, minimum, maximum] of [
    ["objectives", 0, 100], ["officialExpectations", 0, 100], ["prerequisites", 0, 100],
    ["notions", 1, 100], ["competencies", 1, 100], ["sources", 1, 200]
  ]) array(content[field], minimum, maximum, contentId, `editorialContent.${field}`, errors);
  if (!isRecord(content.structure)) fail(errors, "SCHEMA_INVALID", contentId, "editorialContent.structure", "Object required");
  const sourceIds = new Set();
  if (Array.isArray(content.sources)) content.sources.forEach((source, index) => {
    const sourceErrors = [];
    const parsed = parseSource(source, sourceErrors, now);
    sourceErrors.forEach(error => errors.push({
      ...error,
      field: error.field.startsWith("sources")
        ? `editorialContent.sources[${index}]${error.field.slice("sources".length)}`
        : `editorialContent.${error.field}`
    }));
    if (parsed) {
      if (sourceIds.has(parsed.raw.sourceId)) fail(errors, "DUPLICATE_IDENTIFIER", contentId, `editorialContent.sources[${index}].sourceId`, "Duplicate source");
      sourceIds.add(parsed.raw.sourceId);
    }
  });
  const notionMap = new Map();
  const competencyMap = new Map();
  if (Array.isArray(content.notions)) content.notions.forEach(notion => {
    if (isRecord(notion) && typeof notion.notionId === "string") notionMap.set(notion.notionId, notion);
  });
  if (Array.isArray(content.competencies)) content.competencies.forEach(competency => {
    if (isRecord(competency) && typeof competency.competencyId === "string") competencyMap.set(competency.competencyId, competency);
  });
  if (!Array.isArray(payload.questions)) return errors;
  payload.questions.forEach((question, index) => {
    const field = `questions[${index}]`;
    if (!isRecord(question)) return;
    const additive = ["notionId", "competencyId", "answerType", "difficulty", "prerequisiteIds", "editorialStatus", "audience", "sourceIds"];
    for (const key of additive) if (question[key] === undefined) fail(errors, "REQUIRED_FIELD", contentId, `${field}.${key}`, "Required editorial question field is missing");
    identifier(question.notionId, contentId, `${field}.notionId`, errors);
    identifier(question.competencyId, contentId, `${field}.competencyId`, errors);
    if (question.answerType !== "single-choice") fail(errors, "UNSUPPORTED_ANSWER_TYPE", contentId, `${field}.answerType`, "Unsupported answer type");
    if (!DIFFICULTIES.has(question.difficulty)) fail(errors, "INVALID_DIFFICULTY", contentId, `${field}.difficulty`, "Unknown difficulty");
    editorialStatus(question.editorialStatus, contentId, `${field}.editorialStatus`, errors);
    if (!AUDIENCES.has(question.audience)) fail(errors, "INVALID_AUDIENCE", contentId, `${field}.audience`, "Unknown audience");
    uniqueIdentifiers(question.prerequisiteIds, contentId, `${field}.prerequisiteIds`, errors);
    uniqueIdentifiers(question.sourceIds, contentId, `${field}.sourceIds`, errors, { minimum: 1, maximum: 8 });
    if (!notionMap.has(question.notionId)) fail(errors, "NOTION_NOT_FOUND", contentId, `${field}.notionId`, "Question notion is absent from editorialContent");
    const competency = competencyMap.get(question.competencyId);
    if (!competency) fail(errors, "COMPETENCY_NOT_FOUND", contentId, `${field}.competencyId`, "Question competency is absent from editorialContent");
    else if (competency.notionId !== question.notionId) fail(errors, "COMPETENCY_NOTION_MISMATCH", contentId, `${field}.competencyId`, "Question competency belongs to another notion");
    checkReferences(question.prerequisiteIds, notionMap, contentId, `${field}.prerequisiteIds`, errors, "NOTION_NOT_FOUND");
    checkReferences(question.sourceIds, sourceIds, contentId, `${field}.sourceIds`, errors, "SOURCE_NOT_FOUND");
  });
  return errors;
}

export class EditorialImportError extends Error {
  constructor(errors, report = null) {
    super(`Editorial import refused with ${errors.length} error(s)`);
    this.name = "EditorialImportError";
    this.errors = errors;
    this.report = report;
  }
}

export function validateEditorialBatch(batch, options = {}) {
  const result = prepare(batch, options);
  return result.report || { valid: false, errors: result.errors, warnings: result.warnings, defaultsApplied: result.defaultsApplied };
}

export function compileEditorialBatch(batch, options = {}) {
  const result = prepare(batch, options);
  if (result.errors.length > 0) throw new EditorialImportError(result.errors, result.report);
  return result;
}

export function bindEditorialResources(compiled, resourceBindings) {
  if (!isRecord(compiled) || compiled.contractVersion !== EDITORIAL_IMPORT_CONTRACT_VERSION || !isRecord(compiled.batch) || !isRecord(compiled.options)) {
    throw new TypeError("A compiled M182 batch is required");
  }
  if (!Array.isArray(resourceBindings)) throw new TypeError("resourceBindings must be an array");
  return compileEditorialBatch(compiled.batch, {
    ...compiled.options,
    resourceBindings: [...(compiled.options.resourceBindings || []), ...resourceBindings]
  });
}

export function submissionForCandidate(candidate) {
  if (!isRecord(candidate) || !isRecord(candidate.submission)) throw new TypeError("An M182 candidate is required");
  if (!candidate.submissionReady) {
    const errors = (candidate.blockingReasons || []).map(reason => ({
      code: reason.code,
      contentId: reason.contentId,
      field: reason.field,
      message: reason.message
    }));
    throw new EditorialImportError(errors.length > 0 ? errors : [{ code: "CANDIDATE_NOT_READY", contentId: candidate.contentId, field: "submission", message: "Candidate is not ready" }], null);
  }
  return clone(candidate.submission);
}

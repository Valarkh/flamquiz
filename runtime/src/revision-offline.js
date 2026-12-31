import { canonicalize } from "../../prototype-local/m153-quiz-completion/src/canonical.js";
import { isValidQuizForStart } from "./session-protocol.js";
import {
  MAX_REVISION_OFFLINE_GRANT_MS,
  REVISION_RESOURCE_CONTRACT_VERSION,
  isOfficialRevisionSource,
  revisionResolutionBundle
} from "./revision-contract.js";
import { assertRevisionKeyring, revisionKeyringGrantKey } from "./revision-keyring.js";

const SHA256 = /^[a-f0-9]{64}$/;
const IDENTIFIER = /^[A-Za-z0-9._:-]{1,128}$/;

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

function isoValue(value) {
  if (typeof value !== "string") return null;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString() === value ? date : null;
}

function decodeBase64Url(value) {
  if (typeof value !== "string" || !/^[A-Za-z0-9_-]+$/.test(value)) throw new TypeError("invalid base64url");
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(base64 + "=".repeat((4 - base64.length % 4) % 4));
  return Uint8Array.from(binary, character => character.charCodeAt(0));
}

function hex(bytes) {
  return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, "0")).join("");
}

async function digestBytes(value, cryptoPort) {
  if (!cryptoPort?.subtle) throw new TypeError("Web Crypto is unavailable");
  return await cryptoPort.subtle.digest("SHA-256", value);
}

export async function hashRevisionValue(value, cryptoPort = globalThis.crypto) {
  return hex(await digestBytes(new TextEncoder().encode(canonicalize(value)), cryptoPort));
}

function invalid(reason) {
  return { status: "invalid", reason, resolution: null };
}

function validStructure(resolution) {
  if (!exactKeys(resolution, ["contractVersion", "status", "source", "link", "resource", "revisionQuiz", "offlineAuthorization"])
    || resolution.contractVersion !== REVISION_RESOURCE_CONTRACT_VERSION || resolution.status !== "available") return false;
  const source = resolution.source;
  if (!exactKeys(source, ["quizId", "quizVersion", "sourceScope", "questionId", "questionVersion", "payloadSha256", "payload"])
    || !identifier(source.quizId) || !identifier(source.quizVersion)
    || !["official", "personal"].includes(source.sourceScope)
    || !identifier(source.questionId) || !identifier(source.questionVersion)
    || typeof source.payloadSha256 !== "string" || !SHA256.test(source.payloadSha256)
    || !isValidQuizForStart(source.payload)) return false;
  if ((source.sourceScope === "official") !== isOfficialRevisionSource(source.payload)
    || source.payload.quizId !== source.quizId || source.payload.quizVersion !== source.quizVersion) return false;
  const sourceQuestion = source.payload.questions.find(question =>
    question.questionId === source.questionId && question.questionVersion === source.questionVersion);
  if (!sourceQuestion) return false;
  if (!exactKeys(resolution.link, ["notionId", "competencyId", "explanation"])
    || !identifier(resolution.link.notionId) || !identifier(resolution.link.competencyId)
    || !text(resolution.link.explanation, 4000)) return false;
  const resource = resolution.resource;
  if (!exactKeys(resource, ["scope", "quizId", "quizVersion", "payloadSha256", "questionIds", "title", "questions", "sourceRefs", "provenance"])
    || !["official", "personal"].includes(resource.scope)
    || (resource.scope === "official") !== resource.quizId.startsWith("catalogue-")
    || !identifier(resource.quizId) || !identifier(resource.quizVersion)
    || typeof resource.payloadSha256 !== "string" || !SHA256.test(resource.payloadSha256) || !text(resource.title, 200)
    || !Array.isArray(resource.questionIds) || resource.questionIds.length === 0
    || !Array.isArray(resource.questions) || resource.questions.length !== resource.questionIds.length
    || !Array.isArray(resource.sourceRefs) || !Array.isArray(resource.provenance)) return false;
  if (resource.questions.some((question, index) => question?.questionId !== resource.questionIds[index]
    || !identifier(question?.questionVersion))) return false;
  const expectedRefs = [...new Set(resource.questions.flatMap(question => Array.isArray(question.sourceRefs) ? question.sourceRefs : []))];
  const expectedProvenance = resource.questions.map(question => ({
    questionId: question.questionId,
    questionVersion: question.questionVersion,
    provenance: question.provenance
  }));
  if (canonicalize(resource.sourceRefs) !== canonicalize(expectedRefs)
    || canonicalize(resource.provenance) !== canonicalize(expectedProvenance)) return false;
  return isValidQuizForStart(resolution.revisionQuiz);
}

function validGrantStructure(grant) {
  if (!exactKeys(grant, ["contractVersion", "grantId", "keyId", "profileId", "source", "resource", "revisionQuiz", "bundleSha256", "issuedAt", "expiresAt"])
    || grant.contractVersion !== REVISION_RESOURCE_CONTRACT_VERSION
    || !identifier(grant.grantId) || typeof grant.keyId !== "string" || !SHA256.test(grant.keyId)
    || !identifier(grant.profileId) || typeof grant.bundleSha256 !== "string" || !SHA256.test(grant.bundleSha256)
    || !isoValue(grant.issuedAt) || !isoValue(grant.expiresAt)) return false;
  if (!exactKeys(grant.source, ["quizId", "quizVersion", "sourceScope", "questionId", "questionVersion", "payloadSha256"])
    || !exactKeys(grant.resource, ["scope", "quizId", "quizVersion", "payloadSha256", "questionIds", "sha256"])
    || !exactKeys(grant.revisionQuiz, ["quizId", "quizVersion", "sha256"])) return false;
  return typeof grant.resource.sha256 === "string" && SHA256.test(grant.resource.sha256)
    && typeof grant.revisionQuiz.sha256 === "string" && SHA256.test(grant.revisionQuiz.sha256);
}

function questionContent(question) {
  const { choiceIds: _choiceIds, ...content } = question;
  return content;
}

function matchesRevision(resolution, profileId) {
  const { source, link, resource, revisionQuiz } = resolution;
  if (revisionQuiz.quizType !== "revision" || revisionQuiz.rev !== true || revisionQuiz.lessonId !== null
    || revisionQuiz.revisionResourceContractVersion !== REVISION_RESOURCE_CONTRACT_VERSION
    || revisionQuiz.quizId.startsWith("catalogue-") || !identifier(revisionQuiz.quizId) || !identifier(revisionQuiz.quizVersion)
    || (revisionQuiz.profileId !== undefined && revisionQuiz.profileId !== profileId)) return false;
  const expectedRevisionOf = { quizId: source.quizId, quizVersion: source.quizVersion, sourceScope: source.sourceScope };
  const expectedMetadata = {
    sourceQuestionId: source.questionId,
    sourceQuestionVersion: source.questionVersion,
    notionId: link.notionId,
    competencyId: link.competencyId,
    explanation: link.explanation,
    resource: {
      scope: resource.scope,
      quizId: resource.quizId,
      quizVersion: resource.quizVersion,
      questionIds: resource.questionIds
    }
  };
  if (canonicalize(revisionQuiz.revisionOf) !== canonicalize(expectedRevisionOf)
    || canonicalize(revisionQuiz.revisionResource) !== canonicalize(expectedMetadata)) return false;
  if (revisionQuiz.questions.length !== resource.questions.length) return false;
  return revisionQuiz.questions.every((question, index) =>
    canonicalize(questionContent(question)) === canonicalize(questionContent(resource.questions[index])));
}

function matchesGrant(resolution, grant, hashes) {
  const { source, resource, revisionQuiz } = resolution;
  const expectedSource = {
    quizId: source.quizId,
    quizVersion: source.quizVersion,
    sourceScope: source.sourceScope,
    questionId: source.questionId,
    questionVersion: source.questionVersion,
    payloadSha256: hashes.source
  };
  const expectedResource = {
    scope: resource.scope,
    quizId: resource.quizId,
    quizVersion: resource.quizVersion,
    payloadSha256: resource.payloadSha256,
    questionIds: resource.questionIds,
    sha256: hashes.resource
  };
  const expectedRevision = { quizId: revisionQuiz.quizId, quizVersion: revisionQuiz.quizVersion, sha256: hashes.revision };
  return canonicalize(grant.source) === canonicalize(expectedSource)
    && canonicalize(grant.resource) === canonicalize(expectedResource)
    && canonicalize(grant.revisionQuiz) === canonicalize(expectedRevision)
    && grant.bundleSha256 === hashes.bundle;
}

export async function verifyRevisionResolution(resolution, {
  profileId,
  publicKey = null,
  keyring = null,
  now = new Date(),
  cryptoPort = globalThis.crypto,
  requireAuthorization = true
} = {}) {
  try {
    if (!identifier(profileId) || !validStructure(resolution)) return invalid("invalid_structure");
    const nowDate = now instanceof Date ? now : new Date(now);
    if (!Number.isFinite(nowDate.getTime())) return invalid("invalid_time");
    if (resolution.source.payload.profileId !== undefined && resolution.source.payload.profileId !== profileId) {
      return invalid("profile_mismatch");
    }
    if (!matchesRevision(resolution, profileId)) return invalid("revision_mismatch");
    const hashes = {
      source: await hashRevisionValue(resolution.source.payload, cryptoPort),
      resource: await hashRevisionValue(resolution.resource, cryptoPort),
      revision: await hashRevisionValue(resolution.revisionQuiz, cryptoPort),
      bundle: await hashRevisionValue(revisionResolutionBundle(resolution), cryptoPort)
    };
    if (hashes.source !== resolution.source.payloadSha256) return invalid("source_hash_mismatch");
    const authorization = resolution.offlineAuthorization;
    if (!authorization) {
      return requireAuthorization
        ? { status: "unauthorized", reason: "grant_missing", resolution: null }
        : { status: "valid", reason: "online_unsigned", resolution, offline: false };
    }
    if (!exactKeys(authorization, ["algorithm", "payload", "signature"]) || authorization.algorithm !== "Ed25519"
      || !validGrantStructure(authorization.payload)) return invalid("grant_structure");
    const grant = authorization.payload;
    if (grant.profileId !== profileId) return invalid("profile_mismatch");
    if (!matchesGrant(resolution, grant, hashes)) return invalid("grant_content_mismatch");
    const issuedAt = isoValue(grant.issuedAt);
    const expiresAt = isoValue(grant.expiresAt);
    const duration = expiresAt.getTime() - issuedAt.getTime();
    if (duration <= 0 || duration > MAX_REVISION_OFFLINE_GRANT_MS) return invalid("grant_duration");
    if (issuedAt.getTime() > nowDate.getTime() + 60000) return invalid("grant_not_yet_valid");
    if (expiresAt.getTime() <= nowDate.getTime()) return { status: "expired", reason: "grant_expired", resolution: null };
    let selectedKeyringVersion = null;
    if (keyring !== null) {
      if (typeof publicKey === "string" && publicKey) return invalid("keyring_conflict");
      const parsedKeyring = await assertRevisionKeyring(keyring, { cryptoPort });
      const selected = revisionKeyringGrantKey(parsedKeyring, grant, nowDate);
      if (!selected.ok) return { status: selected.status, reason: selected.reason, resolution: null };
      publicKey = selected.publicKey;
      selectedKeyringVersion = selected.keyringVersion;
    }
    if (typeof publicKey !== "string" || !publicKey) return invalid("public_key_missing");
    const publicBytes = decodeBase64Url(publicKey);
    const keyId = hex(await digestBytes(publicBytes, cryptoPort));
    if (keyId !== grant.keyId) return invalid("key_id_mismatch");
    const key = await cryptoPort.subtle.importKey("spki", publicBytes, { name: "Ed25519" }, false, ["verify"]);
    const signature = decodeBase64Url(authorization.signature);
    const verified = await cryptoPort.subtle.verify(
      { name: "Ed25519" }, key, signature, new TextEncoder().encode(canonicalize(grant))
    );
    if (!verified) return invalid("signature_invalid");
    return {
      status: "valid",
      reason: "signed",
      resolution,
      offline: true,
      expiresAt: grant.expiresAt,
      ...(selectedKeyringVersion === null ? {} : { keyringVersion: selectedKeyringVersion, keyId: grant.keyId })
    };
  } catch {
    return invalid("verification_error");
  }
}

import { canonicalize, hashCanonical } from "../../prototype-local/m153-quiz-completion/src/canonical.js";

const ID_PATTERN = /^[A-Za-z0-9._:-]{1,128}$/;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DECISION_STATES = new Set([
  "not_configured", "not_required", "required", "granted",
  "denied", "withdrawn", "stale", "unknown"
]);
const SIGNUP_STORAGE_KEY = "flamquiz.p9.signup-intent.v1";

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function assert(condition, code, message, options = {}) {
  if (condition) return;
  const error = new P9RuntimeError(code, message, options);
  throw error;
}

export class P9RuntimeError extends Error {
  constructor(code, message, { state = "unknown", requiredRuleVersion = null, retryable = false, status = 0 } = {}) {
    super(message);
    this.name = "P9RuntimeError";
    this.code = code;
    this.state = state;
    this.requiredRuleVersion = requiredRuleVersion;
    this.retryable = retryable;
    this.status = status;
  }
}

export function createOperationId() {
  const crypto = globalThis.crypto;
  if (crypto && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  if (crypto && typeof crypto.getRandomValues === "function") {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    return Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
  }
  throw new P9RuntimeError("CRYPTO_UNAVAILABLE", "Secure operation identifiers are unavailable", { retryable: false });
}

function createHashPort() {
  return {
    async sha256(value) {
      const subtle = globalThis.crypto?.subtle;
      assert(subtle, "CRYPTO_UNAVAILABLE", "Secure hashing is unavailable");
      const bytes = typeof value === "string" ? new TextEncoder().encode(value) : value;
      assert(bytes instanceof Uint8Array, "CRYPTO_UNAVAILABLE", "Hash input must be text or bytes");
      const digest = await subtle.digest("SHA-256", bytes);
      return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
    }
  };
}

function decodeBase64Url(value) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - normalized.length % 4) % 4);
  return atob(padded);
}

export function sessionScope(session) {
  assert(isRecord(session) && typeof session.access_token === "string", "SESSION_INVALID", "A valid session is required", { state: "unknown" });
  assert(isRecord(session.user) && UUID_PATTERN.test(session.user.id || ""), "SESSION_INVALID", "Session user is invalid", { state: "unknown" });
  const parts = session.access_token.split(".");
  assert(parts.length === 3, "SESSION_INVALID", "Session token is invalid", { state: "unknown" });
  let claims;
  try {
    claims = JSON.parse(decodeBase64Url(parts[1]));
  } catch {
    throw new P9RuntimeError("SESSION_INVALID", "Session token claims are invalid", { state: "unknown" });
  }
  assert(UUID_PATTERN.test(claims.session_id || ""), "SESSION_INVALID", "Session identifier is invalid", { state: "unknown" });
  return { accountId: session.user.id, sessionId: claims.session_id };
}

function decisionError(decision) {
  const codes = {
    not_configured: "P9_NOT_CONFIGURED",
    required: "P9_AUTHORIZATION_REQUIRED",
    denied: "P9_AUTHORIZATION_DENIED",
    withdrawn: "P9_AUTHORIZATION_WITHDRAWN",
    stale: "P9_RULE_VERSION_CHANGED",
    unknown: "P9_AUTHORIZATION_UNKNOWN"
  };
  return new P9RuntimeError(
    codes[decision.state] || "P9_AUTHORIZATION_REFUSED",
    "P9 authorization refused",
    {
      state: decision.state,
      requiredRuleVersion: decision.requiredRuleVersion,
      retryable: decision.state === "unknown"
    }
  );
}

function validateDecision(decision, operation, contentHash, expectedSubject = {}) {
  assert(isRecord(decision), "P9_AUTHORIZATION_UNKNOWN", "P9 decision is malformed", { retryable: true });
  assert(decision.authority === "server", "P9_AUTHORIZATION_UNKNOWN", "P9 decision authority is invalid", { retryable: true });
  assert(decision.operationId === operation.operationId
    && decision.operationType === operation.operationType
    && decision.ruleVersion === operation.ruleVersion,
  "P9_OPERATION_CONFLICT", "P9 decision operation does not match", { state: "unknown" });
  assert(typeof decision.ruleId === "string" && ID_PATTERN.test(decision.ruleId),
    "P9_AUTHORIZATION_UNKNOWN", "P9 decision rule is invalid", { retryable: true });
  assert(decision.contentHash === contentHash, "P9_OPERATION_CONFLICT", "P9 decision content hash does not match", { state: "unknown" });
  assert(DECISION_STATES.has(decision.state) && typeof decision.allowed === "boolean",
    "P9_AUTHORIZATION_UNKNOWN", "P9 decision state is invalid", { retryable: true });
  assert(decision.allowed === (decision.state === "granted" || decision.state === "not_required"),
    "P9_AUTHORIZATION_UNKNOWN", "P9 decision allowed marker is inconsistent", { retryable: true });
  assert(decision.requiredRuleVersion === null
    || (Number.isSafeInteger(decision.requiredRuleVersion) && decision.requiredRuleVersion > 0),
  "P9_AUTHORIZATION_UNKNOWN", "P9 required rule version is invalid", { retryable: true });
  assert(isRecord(decision.subject), "P9_AUTHORIZATION_UNKNOWN", "P9 decision scope is invalid", { retryable: true });
  for (const [key, value] of Object.entries(expectedSubject)) {
    assert(decision.subject[key] === value, "P9_OPERATION_CONFLICT_SCOPE", "P9 decision scope does not match", { state: "unknown" });
  }
  return decision;
}

function completionContent(input, profileId = null) {
  assert(isRecord(input), "P9_OPERATION_INVALID", "Completion input is invalid", { state: "unknown" });
  const content = {
    familyId: input.familyId,
    profileId: input.profileId || profileId,
    attemptId: input.attemptId,
    quizId: input.quizId,
    quizVersion: input.quizVersion,
    answers: input.answers
  };
  for (const key of ["familyId", "profileId", "attemptId", "quizId", "quizVersion"]) {
    assert(typeof content[key] === "string" && ID_PATTERN.test(content[key]),
      "P9_OPERATION_INVALID", `Completion ${key} is invalid`, { state: "unknown" });
  }
  assert(Array.isArray(content.answers), "P9_OPERATION_INVALID", "Completion answers are invalid", { state: "unknown" });
  return content;
}

async function aiGenerationContent(body, hashPort) {
  assert(isRecord(body) && typeof body.generationId === "string" && ID_PATTERN.test(body.generationId),
    "P9_OPERATION_INVALID", "AI generationId is invalid", { state: "unknown" });
  assert(typeof body.prompt === "string", "P9_OPERATION_INVALID", "AI prompt is invalid", { state: "unknown" });
  assert(Array.isArray(body.images) && body.images.length >= 1 && body.images.length <= 3,
    "P9_OPERATION_INVALID", "AI images are invalid", { state: "unknown" });
  const images = [];
  for (const value of body.images) {
    assert(typeof value === "string", "AI_IMAGE_INVALID", "AI image must be a data URL", { state: "unknown" });
    const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+=*)$/.exec(value);
    assert(match, "AI_IMAGE_INVALID", "AI image format is invalid", { state: "unknown" });
    let binary;
    try { binary = atob(match[2]); } catch {
      throw new P9RuntimeError("AI_IMAGE_INVALID", "AI image base64 is invalid", { state: "unknown" });
    }
    const bytes = Uint8Array.from(binary, character => character.charCodeAt(0));
    images.push({
      mediaType: match[1],
      bytes: bytes.length,
      sha256: await hashPort.sha256(bytes)
    });
  }
  return {
    generationId: body.generationId,
    prompt: body.prompt,
    images,
    level: typeof body.level === "string" ? body.level : null,
    chapterId: typeof body.chapterId === "string" ? body.chapterId : null
  };
}

async function requestDescriptor(context, hashPort) {
  const { path, method, body, deviceId = null } = context;
  const url = new URL(path, "http://p9.local");
  const pathname = url.pathname;
  if (method === "POST" && pathname === "/account/adult/provision") {
    return { operationType: "account.adult.provision", content: {}, profileId: null };
  }
  if (method === "POST" && pathname === "/account/conversion/start") {
    assert(typeof body?.email === "string", "P9_OPERATION_INVALID", "Conversion email is invalid", { state: "unknown" });
    return {
      operationType: "account.conversion.start",
      content: { intentId: body?.intentId, email: body.email.trim().toLowerCase(), resend: body?.resend === true },
      profileId: null
    };
  }
  if (method === "GET" && pathname === "/account/conversion/status") {
    return {
      operationType: "account.conversion.status",
      content: { intentId: url.searchParams.get("intent") || "" },
      profileId: null
    };
  }
  if (method === "POST" && pathname === "/account/complete-registration") {
    return {
      operationType: "account.conversion.complete",
      content: { intentId: body?.intentId, deviceId },
      profileId: null,
      deviceInSubject: false
    };
  }
  if (method === "POST" && pathname === "/family") {
    return { operationType: "family.create", content: { name: body?.name }, profileId: null };
  }
  if (method === "POST" && pathname === "/profiles") {
    return {
      operationType: "profile.create",
      content: {
        displayName: body?.displayName,
        level: body?.level === undefined ? "6e" : body.level,
        baseRevision: body?.baseRevision
      },
      profileId: null
    };
  }
  if (method === "POST" && pathname === "/devices/enroll") {
    return { operationType: "device.enroll", content: body, profileId: null };
  }
  if (method === "POST" && pathname === "/guest/bootstrap") {
    return { operationType: "guest.bootstrap", content: body, profileId: null };
  }
  if (method === "GET" && pathname === "/family/snapshot") {
    return { operationType: "family.read", content: { method, path: pathname }, profileId: null };
  }
  const profile = /^\/profiles\/([0-9a-f-]{36})(?:\/(.*))?$/.exec(pathname);
  assert(profile, "P9_OPERATION_TYPE_UNKNOWN", "P9 operation type is not configured", { state: "not_configured" });
  const profileId = profile[1];
  const suffix = profile[2] || "";
  if (method === "POST" && suffix === "level") {
    return {
      operationType: "profile.level.change",
      content: { profileId, level: body?.level, baseRevision: body?.baseRevision },
      profileId
    };
  }
  if (method === "GET" && suffix === "snapshot") {
    return {
      operationType: "profile.read",
      content: { method, path: `/profiles/${profileId}/snapshot`, format: url.searchParams.get("format") || "dec035" },
      profileId
    };
  }
  if (method === "GET" && suffix === "documents") {
    return { operationType: "documents.read", content: { method, path: pathname }, profileId };
  }
  const document = /^documents\/([A-Za-z0-9_-]{1,128})$/.exec(suffix);
  if (method === "PUT" && document) {
    return {
      operationType: document[1] === "session-quiz" ? "quiz.session.resume" : "documents.write",
      content: body,
      profileId
    };
  }
  if (method === "POST" && (suffix === "completions" || suffix === "completions/status")) {
    return { operationType: "quiz.completion.replay", content: completionContent(body, profileId), profileId };
  }
  if (method === "POST" && suffix === "ai/quiz") {
    return {
      operationType: "ai.generation.start",
      content: await aiGenerationContent(body, hashPort),
      profileId,
      operationIdScope: { profileId }
    };
  }
  const aiGeneration = /^ai\/quiz\/([A-Za-z0-9._:-]{1,128})$/.exec(suffix);
  if (method === "GET" && aiGeneration) {
    return {
      operationType: "ai.generation.read",
      content: { method, generationId: aiGeneration[1] },
      profileId,
      operationIdScope: { profileId }
    };
  }
  if (method === "GET" && suffix === "ai/quota") {
    return { operationType: "ai.quota.read", content: { method, path: pathname }, profileId };
  }
  throw new P9RuntimeError("P9_OPERATION_TYPE_UNKNOWN", "P9 operation type is not configured", { state: "not_configured" });
}

export function createP9RuntimeGate({
  config,
  fetchImpl = globalThis.fetch,
  deviceStorage = null,
  storage = globalThis.sessionStorage,
  channel = null,
  hashPort = createHashPort(),
  operationIdFactory = createOperationId
}) {
  assert(isRecord(config?.p9) && config.p9.enabled === true, "P9_NOT_CONFIGURED", "P9 runtime gate is not configured", { state: "not_configured" });
  assert(typeof fetchImpl === "function", "P9_AUTHORIZATION_UNKNOWN", "Fetch is required", { retryable: true });
  assert(hashPort && typeof hashPort.sha256 === "function", "CRYPTO_UNAVAILABLE", "Hash port is required");
  assert(typeof operationIdFactory === "function", "CRYPTO_UNAVAILABLE", "Operation id factory is required");
  let runtime = null;
  let epoch = 0;

  function ruleVersion(operationType) {
    const version = config.p9.ruleVersions[operationType];
    assert(Number.isSafeInteger(version) && version > 0, "P9_NOT_CONFIGURED", "P9 rule version is not configured", { state: "not_configured" });
    return version;
  }

  async function request(path, { method = "POST", body, token = null, deviceId = null, signal } = {}) {
    const headers = new Headers({ accept: "application/json" });
    if (body !== undefined) headers.set("content-type", "application/json");
    if (token) headers.set("authorization", "Bearer " + token);
    if (deviceId) headers.set("x-device-id", deviceId);
    let response;
    try {
      response = await fetchImpl(new URL(path.replace(/^\//, ""), config.api.baseUrl.endsWith("/") ? config.api.baseUrl : config.api.baseUrl + "/"), {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal,
        credentials: "omit",
        cache: "no-store",
        redirect: "error"
      });
    } catch (error) {
      if (error?.name === "AbortError") throw error;
      throw new P9RuntimeError("P9_AUTHORIZATION_UNKNOWN", "P9 preflight could not be reached", { retryable: true });
    }
    let payload = {};
    try { payload = await response.json(); } catch {}
    if (!response.ok || payload?.ok === false) {
      throw new P9RuntimeError(
        payload?.code || "P9_AUTHORIZATION_UNKNOWN",
        "P9 preflight failed",
        { state: "unknown", retryable: response.status >= 500 || response.status === 0, status: response.status }
      );
    }
    return payload;
  }

  async function authorize(operation, { token, deviceId = null, profileId = null, expectedSubject = operation.subject || {} } = {}) {
    assert(typeof token === "string" && token.length > 0, "SESSION_REQUIRED", "Authentication is required", { state: "unknown" });
    const operationId = operation.operationId;
    const operationType = operation.operationType;
    assert(typeof operationId === "string" && ID_PATTERN.test(operationId), "P9_OPERATION_INVALID", "P9 operation id is invalid", { state: "unknown" });
    assert(typeof operationType === "string" && ID_PATTERN.test(operationType), "P9_OPERATION_INVALID", "P9 operation type is invalid", { state: "unknown" });
    const version = operation.ruleVersion === undefined ? ruleVersion(operationType) : operation.ruleVersion;
    assert(Number.isSafeInteger(version) && version > 0, "P9_RULE_VERSION_INVALID", "P9 rule version is invalid", { state: "unknown" });
    assert(isRecord(operation.content), "P9_OPERATION_INVALID", "P9 operation content is invalid", { state: "unknown" });
    const normalized = { operationId, operationType, ruleVersion: version, content: operation.content };
    const contentHash = await hashCanonical(hashPort, operation.content);
    const payload = await request("/p9/preflight", {
      body: { ...normalized, profileId },
      token,
      deviceId
    });
    const decision = validateDecision(payload.decision, normalized, contentHash, expectedSubject);
    if (!decision.allowed) throw decisionError(decision);
    return decision;
  }

  async function restoreSession(session) {
    if (!session) return null;
    const scope = sessionScope(session);
    await authorize({
      operationId: `session-restore.${scope.accountId}.${scope.sessionId}`,
      operationType: "auth.session.restore",
      ruleVersion: ruleVersion("auth.session.restore"),
      subject: scope,
      content: { event: "restore" }
    }, { token: session.access_token, expectedSubject: scope });
    return session;
  }

  async function beforeRefresh(session) {
    const scope = sessionScope(session);
    await authorize({
      operationId: `session-refresh.${scope.accountId}.${scope.sessionId}`,
      operationType: "auth.session.refresh",
      ruleVersion: ruleVersion("auth.session.refresh"),
      subject: scope,
      content: { event: "refresh" }
    }, { token: session.access_token, expectedSubject: scope });
  }

  function readPendingSignup() {
    try {
      const raw = storage?.getItem(SIGNUP_STORAGE_KEY);
      if (!raw) return null;
      const value = JSON.parse(raw);
      if (!isRecord(value)
        || typeof value.operationId !== "string" || !UUID_PATTERN.test(value.operationId)
        || !Number.isSafeInteger(value.intentRuleVersion) || value.intentRuleVersion <= 0
        || !Number.isSafeInteger(value.authRuleVersion) || value.authRuleVersion <= 0) {
        storage?.removeItem(SIGNUP_STORAGE_KEY);
        return null;
      }
      return value;
    } catch {
      return null;
    }
  }

  async function beforeSignup() {
    let pending = readPendingSignup();
    if (!pending) {
      pending = {
        operationId: operationIdFactory(),
        intentRuleVersion: ruleVersion("auth.user.create.intent"),
        authRuleVersion: ruleVersion("auth.user.create")
      };
      assert(UUID_PATTERN.test(pending.operationId), "P9_OPERATION_INVALID", "Signup operation id must be a UUID", { state: "unknown" });
      try { storage?.setItem(SIGNUP_STORAGE_KEY, JSON.stringify(pending)); } catch {}
    }
    const operation = {
      operationId: `${pending.operationId}:intent`,
      operationType: "auth.user.create.intent",
      ruleVersion: pending.intentRuleVersion,
      content: { event: "signup-intent" }
    };
    const contentHash = await hashCanonical(hashPort, operation.content);
    const payload = await request("/p9/signup/preflight", {
      body: { operationId: pending.operationId, ruleVersion: pending.intentRuleVersion }
    });
    const decision = validateDecision(payload.decision, operation, contentHash, {
      preIdentityIntentId: pending.operationId
    });
    if (!decision.allowed) throw decisionError(decision);
    return { operationId: pending.operationId, ruleVersion: pending.authRuleVersion };
  }

  function afterSignup() {
    try { storage?.removeItem(SIGNUP_STORAGE_KEY); } catch {}
  }

  async function beforeRequest(context) {
    const descriptor = await requestDescriptor(context, hashPort);
    const scope = sessionScope(context.session);
    const contentHash = await hashCanonical(hashPort, descriptor.content);
    const subjectDeviceId = descriptor.deviceInSubject === false ? null : context.deviceId;
    const operationId = context.body?.operationId || `p9-${(await hashPort.sha256(canonicalize({
      operationType: descriptor.operationType,
      content: descriptor.content,
      accountId: scope.accountId,
      sessionId: scope.sessionId,
      ...(descriptor.operationIdScope ? { ...descriptor.operationIdScope, deviceId: subjectDeviceId } : {})
    }))).slice(0, 48)}`;
    const operation = {
      operationId,
      operationType: descriptor.operationType,
      ruleVersion: context.p9RuleVersion === undefined
        ? ruleVersion(descriptor.operationType)
        : context.p9RuleVersion,
      subject: {
        ...scope,
        ...(subjectDeviceId ? { deviceId: subjectDeviceId } : {}),
        ...(descriptor.profileId ? { profileId: descriptor.profileId } : {})
      },
      content: descriptor.content
    };
    const decision = await authorize(operation, {
      token: context.session.access_token,
      deviceId: subjectDeviceId,
      profileId: descriptor.profileId,
      expectedSubject: operation.subject
    });
    assert(decision.contentHash === contentHash, "P9_OPERATION_CONFLICT", "P9 content hash changed", { state: "unknown" });
    return {
      "x-p9-operation-id": operationId,
      "x-p9-operation-type": descriptor.operationType,
      "x-p9-rule-version": String(operation.ruleVersion),
      "x-p9-content-hash": decision.contentHash
    };
  }

  function attachRuntime(value) {
    runtime = value;
  }

  async function stampCompletion(entry) {
    assert(isRecord(entry) && isRecord(entry.business), "P9_OPERATION_INVALID", "Completion entry is invalid", { state: "unknown" });
    const contentHash = await hashCanonical(hashPort, entry.business);
    const operationFingerprint = await hashCanonical(hashPort, {
      operationId: entry.operationId,
      business: entry.business
    });
    assert(entry.payloadHash === contentHash && entry.operationFingerprint === operationFingerprint,
      "P9_OPERATION_CONFLICT", "Completion local fingerprints are invalid", { state: "unknown" });
    return {
      operationType: "quiz.completion.replay",
      ruleVersion: ruleVersion("quiz.completion.replay"),
      decisionContentHash: contentHash
    };
  }

  async function currentContext() {
    assert(runtime, "P9_AUTHORIZATION_UNKNOWN", "P9 runtime is not attached", { retryable: true });
    const session = await runtime.getSession();
    const scope = sessionScope(session);
    const deviceId = deviceStorage && typeof deviceStorage.get === "function"
      ? await deviceStorage.get()
      : null;
    return { session, scope, deviceId };
  }

  async function beforeCompletionSend({ input, metadata, entry }, send) {
    assert(isRecord(metadata) && metadata.operationType === "quiz.completion.replay"
      && Number.isSafeInteger(metadata.ruleVersion) && metadata.ruleVersion > 0
      && typeof metadata.decisionContentHash === "string",
    "P9_METADATA_REQUIRED", "Legacy outbox entry has no sufficient P9 metadata", { state: "required" });
    assert(typeof send === "function", "P9_OPERATION_INVALID", "Completion sender is required", { state: "unknown" });
    const content = completionContent(input);
    const payloadHash = await hashCanonical(hashPort, content);
    const operationFingerprint = await hashCanonical(hashPort, {
      operationId: input.operationId,
      business: content
    });
    assert(metadata.decisionContentHash === payloadHash
      && (!entry || (entry.payloadHash === payloadHash && entry.operationFingerprint === operationFingerprint)),
    "P9_OPERATION_CONFLICT", "Completion content does not match its durable intent", { state: "denied" });
    const { session, scope, deviceId } = await currentContext();
    const operation = {
      operationId: input.operationId,
      operationType: "quiz.completion.replay",
      ruleVersion: metadata.ruleVersion,
      subject: {
        ...scope,
        ...(deviceId ? { deviceId } : {}),
        familyId: content.familyId,
        profileId: content.profileId
      },
      content
    };
    const context = {
      token: session.access_token,
      deviceId,
      profileId: content.profileId,
      expectedSubject: operation.subject
    };
    await authorize(operation, context);
    let status;
    try {
      status = await runtime.getCompletionOperationStatus(content.profileId, {
        ...input,
        familyId: content.familyId,
        profileId: content.profileId,
        expectedPayloadHash: payloadHash,
        expectedOperationFingerprint: operationFingerprint
      }, { p9RuleVersion: metadata.ruleVersion });
    } catch (error) {
      if (["OPERATION_ID_CONFLICT", "ATTEMPT_ID_CONFLICT"].includes(error?.code)) {
        throw new P9RuntimeError(error.code, "Completion operation conflict", { state: "denied", status: error.status });
      }
      throw new P9RuntimeError("P9_RECONCILING", "Completion status is uncertain; local data is preserved", {
        state: "unknown",
        retryable: true,
        status: error?.status || 0
      });
    }
    if (status.status === "conflict") {
      return {
        ok: false,
        code: status.code,
        conflictId: status.conflictId || null,
        conflict: status.conflict,
        snapshot: status.snapshot
      };
    }
    if (status.status === "completed") {
      const receipt = status.receipt;
      assert(isRecord(receipt)
        && receipt.operationId === input.operationId
        && receipt.attemptId === input.attemptId
        && receipt.familyId === content.familyId
        && receipt.profileId === content.profileId
        && receipt.payloadHash === payloadHash
        && receipt.operationFingerprint === operationFingerprint,
      "P9_RECONCILING", "Completion receipt does not match the local operation", { retryable: true });
      await authorize(operation, context);
      return {
        ok: true,
        duplicate: true,
        duplicateAttempt: false,
        receipt,
        snapshot: status.snapshot
      };
    }
    assert(status.status === "not_found", "P9_RECONCILING", "Completion status requires reconciliation", { retryable: true });
    await authorize(operation, context);
    try {
      return await send({ p9RuleVersion: metadata.ruleVersion });
    } catch (error) {
      if (error instanceof P9RuntimeError) throw error;
      throw new P9RuntimeError("P9_RECONCILING", "Completion response is uncertain; status must be read before replay", {
        state: "unknown",
        retryable: true,
        status: error?.status || 0
      });
    }
  }

  const onChannelMessage = event => {
    if (isRecord(event?.data) && event.data.type === "p9-invalidate") epoch += 1;
  };
  if (channel && typeof channel.addEventListener === "function") {
    channel.addEventListener("message", onChannelMessage);
  }

  return Object.freeze({
    authorize,
    restoreSession,
    beforeRefresh,
    afterRefresh: restoreSession,
    beforeSignup,
    afterSignup,
    beforeRequest,
    attachRuntime,
    stampCompletion,
    beforeCompletionSend,
    invalidate() {
      epoch += 1;
      if (channel && typeof channel.postMessage === "function") channel.postMessage({ type: "p9-invalidate" });
    },
    get epoch() { return epoch; },
    close() {
      if (channel && typeof channel.removeEventListener === "function") {
        channel.removeEventListener("message", onChannelMessage);
      }
    }
  });
}

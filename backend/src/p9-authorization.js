import { createHmac, timingSafeEqual } from 'node:crypto';
import { assert, HttpError } from './http.js';

export const P9_OPERATION_RULE_IDS = Object.freeze({
  'auth.user.create.intent': 'p9-auth-user-create-intent',
  'auth.user.create': 'p9-auth-user-create',
  'auth.session.restore': 'p9-auth-session-restore',
  'auth.session.refresh': 'p9-auth-session-refresh',
  'device.enroll': 'p9-device-enroll',
  'guest.bootstrap': 'p9-guest-bootstrap',
  'account.adult.provision': 'p9-account-adult-provision',
  'account.conversion.start': 'p9-account-conversion-start',
  'account.conversion.status': 'p9-account-conversion-status',
  'account.conversion.complete': 'p9-account-conversion-complete',
  'family.create': 'p9-family-create',
  'family.read': 'p9-family-read',
  'profile.create': 'p9-profile-create',
  'profile.level.change': 'p9-profile-level-change',
  'profile.read': 'p9-profile-read',
  'documents.read': 'p9-documents-read',
  'documents.write': 'p9-documents-write',
  'quiz.session.resume': 'p9-quiz-session-resume',
  'quiz.completion.replay': 'p9-quiz-completion-replay',
  'ai.generation.start': 'p9-ai-generation-start',
  'ai.generation.read': 'p9-ai-generation-read',
  'ai.quota.read': 'p9-ai-quota-read'
});

export const P9_AUTH_HOOK_CONTRACT = Object.freeze({
  hook: 'before-user-created',
  signature: 'standard-webhooks-hmac-sha256',
  rawBodyVerified: true,
  timestampToleranceSeconds: 300,
  clientDecisionAccepted: false,
  scopeDerivedByServer: true,
  authInsertionAtomicWithDecision: false,
  ambiguousOutcome: 'refused'
});

const ID_PATTERN = /^[A-Za-z0-9._:-]{1,128}$/;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function invariant(condition, message) {
  if (!condition) throw new TypeError(message);
}

function operationId(value, label = 'operationId') {
  assert(typeof value === 'string' && ID_PATTERN.test(value), 400, 'P9_OPERATION_INVALID', `${label} is invalid`);
  return value;
}

function ruleVersion(value) {
  assert(Number.isSafeInteger(value) && value > 0, 400, 'P9_RULE_VERSION_INVALID', 'ruleVersion is invalid');
  return value;
}

function ruleIdFor(ruleIds, operationType) {
  assert(typeof operationType === 'string' && Object.hasOwn(ruleIds, operationType), 403, 'P9_OPERATION_TYPE_UNKNOWN', 'operation type is not configured');
  return operationId(ruleIds[operationType], 'ruleId');
}

function principalSubject(principal) {
  assert(isRecord(principal), 401, 'SESSION_INVALID', 'authenticated principal is required');
  const subject = {
    accountId: operationId(principal.accountId, 'accountId'),
    sessionId: operationId(principal.sessionId, 'sessionId')
  };
  for (const key of ['deviceId', 'familyId', 'profileId']) {
    if (principal[key] !== null && principal[key] !== undefined) {
      subject[key] = operationId(principal[key], key);
    }
  }
  return subject;
}

export function completionDecisionContent(principal, body) {
  assert(isRecord(body), 400, 'P9_OPERATION_INVALID', 'completion body must be an object');
  const familyId = principal.familyId || principal.family?.family_id;
  const content = {
    familyId: operationId(familyId, 'familyId'),
    profileId: operationId(principal.profileId, 'profileId'),
    attemptId: operationId(body.attemptId, 'attemptId'),
    quizId: operationId(body.quizId, 'quizId'),
    quizVersion: operationId(body.quizVersion, 'quizVersion'),
    answers: body.answers
  };
  assert(Array.isArray(content.answers), 400, 'P9_OPERATION_INVALID', 'completion answers are invalid');
  return content;
}

export function createP9AuthorizationService({ engine, sql, repository = null, ruleIds: ruleIdOverrides = {} }) {
  assert(engine && typeof engine.authorize === 'function', 500, 'P9_ENGINE_REQUIRED', 'decision engine is required');
  assert(isRecord(ruleIdOverrides), 500, 'P9_CONFIGURATION_INVALID', 'ruleIds must be an object');
  const ruleIds = Object.freeze({ ...P9_OPERATION_RULE_IDS, ...ruleIdOverrides });

  async function resolvePrincipal(identity, { deviceId = null, profileId = null } = {}, query = null) {
    const db = query || sql;
    assert(isRecord(identity) && UUID_PATTERN.test(identity.accountId || ''), 401, 'SESSION_INVALID', 'authenticated identity is required');
    assert(db && typeof db === 'function', 500, 'P9_REPOSITORY_REQUIRED', 'scope verification repository is required');
    const familyId = identity.family?.family_id || identity.familyId || null;
    let verifiedDeviceId = null;
    if (deviceId !== null && deviceId !== undefined) {
      operationId(deviceId, 'deviceId');
      const rows = await db`
        select sd.device_id
        from flamquiz.session_devices sd
        join flamquiz.devices d on d.device_id = sd.device_id
        where sd.session_id = ${identity.sessionId}
          and sd.account_id = ${identity.accountId}
          and sd.device_id = ${deviceId}
          and sd.status = 'active'
          and d.status = 'active'
      `;
      assert(rows.length === 1, 401, 'DEVICE_REVOKED', 'session device is not active');
      verifiedDeviceId = rows[0].device_id;
    }
    let verifiedProfileId = null;
    if (profileId !== null && profileId !== undefined) {
      operationId(profileId, 'profileId');
      assert(familyId, 403, 'FAMILY_NOT_FOUND', 'family not found for authenticated account');
      const rows = await db`
        select profile_id from flamquiz.profiles
        where family_id = ${familyId} and profile_id = ${profileId} and status = 'active'
      `;
      assert(rows.length === 1, 403, 'PROFILE_FORBIDDEN', 'profile is not authorized');
      verifiedProfileId = rows[0].profile_id;
    }
    return {
      ...identity,
      familyId,
      deviceId: verifiedDeviceId,
      profileId: verifiedProfileId
    };
  }

  function authenticatedOperation(principal, operation) {
    assert(isRecord(operation), 400, 'P9_OPERATION_INVALID', 'operation must be an object');
    assert(isRecord(operation.content), 400, 'P9_OPERATION_INVALID', 'operation content must be an object');
    const operationType = operationId(operation.operationType, 'operationType');
    return {
      operationId: operationId(operation.operationId),
      operationType,
      ruleId: ruleIdFor(ruleIds, operationType),
      ruleVersion: ruleVersion(operation.ruleVersion),
      subject: principalSubject(principal),
      content: operation.content
    };
  }

  async function authorizeAuthenticated(principal, operation) {
    return await engine.authorize(authenticatedOperation(principal, operation));
  }

  async function authorizeAuthenticatedInTransaction(principal, operation, store) {
    assert(engine && typeof engine.authorizeInTransaction === 'function', 500, 'P9_TRANSACTION_ENGINE_REQUIRED', 'transactional decision engine is required');
    return await engine.authorizeInTransaction(authenticatedOperation(principal, operation), store);
  }

  async function runAuthenticatedTransaction(identity, operation, options = {}, business) {
    assert(isRecord(operation), 400, 'P9_OPERATION_INVALID', 'operation must be an object');
    assert(repository && typeof repository.transaction === 'function', 500, 'P9_TRANSACTION_REPOSITORY_REQUIRED', 'transactional repository is required');
    assert(typeof business === 'function', 500, 'P9_SAGA_CALLBACK_REQUIRED', 'transactional business callback is required');
    const id = operationId(operation.operationId);
    const deviceId = options.deviceId === undefined ? identity.deviceId ?? null : options.deviceId;
    const profileId = options.profileId === undefined ? identity.profileId ?? null : options.profileId;
    const expectedContentHash = options.expectedContentHash ?? null;
    return await repository.transaction(async (store, { tx }) => {
      const principal = await resolvePrincipal(identity, { deviceId, profileId }, tx);
      const decision = await authorizeAuthenticatedInTransaction(principal, operation, store);
      const contentHashMatches = expectedContentHash === null || expectedContentHash === decision.contentHash;
      if (!decision.allowed || !contentHashMatches) return { decision, contentHashMatches, result: undefined };
      const result = await business({ tx, store, principal, decision });
      return { decision, contentHashMatches, result };
    }, { operationId: id });
  }

  async function authorizeSignupIntent(operation) {
    assert(isRecord(operation), 400, 'P9_OPERATION_INVALID', 'operation must be an object');
    const preIdentityIntentId = operationId(operation.operationId);
    assert(UUID_PATTERN.test(preIdentityIntentId), 400, 'P9_OPERATION_INVALID', 'pre-identity operationId must be a UUID');
    assert(preIdentityIntentId.length <= 121, 400, 'P9_OPERATION_INVALID', 'operationId is too long');
    const operationType = 'auth.user.create.intent';
    return await engine.authorize({
      operationId: `${preIdentityIntentId}:intent`,
      operationType,
      ruleId: ruleIdFor(ruleIds, operationType),
      ruleVersion: ruleVersion(operation.ruleVersion),
      subject: { preIdentityIntentId },
      content: { event: 'signup-intent' }
    });
  }

  async function authorizeAuthUserCreated(event) {
    assert(isRecord(event) && isRecord(event.metadata) && isRecord(event.user), 400, 'P9_HOOK_PAYLOAD_INVALID', 'invalid Auth hook payload');
    assert(event.metadata.name === 'before-user-created', 400, 'P9_HOOK_PAYLOAD_INVALID', 'unexpected Auth hook');
    assert(UUID_PATTERN.test(event.metadata.uuid || ''), 400, 'P9_HOOK_PAYLOAD_INVALID', 'hook request id is invalid');
    assert(UUID_PATTERN.test(event.user.id || ''), 400, 'P9_HOOK_PAYLOAD_INVALID', 'Auth user id is invalid');
    assert(typeof event.user.is_anonymous === 'boolean', 400, 'P9_HOOK_PAYLOAD_INVALID', 'anonymous marker is invalid');
    const metadata = isRecord(event.user.user_metadata) ? event.user.user_metadata : {};
    const requestedOperationId = metadata.p9_operation_id === undefined
      ? event.metadata.uuid
      : operationId(metadata.p9_operation_id, 'p9_operation_id');
    assert(UUID_PATTERN.test(requestedOperationId), 400, 'P9_HOOK_PAYLOAD_INVALID', 'pre-identity operationId must be a UUID');
    const requestedRuleVersion = metadata.p9_rule_version === undefined
      ? 1
      : ruleVersion(metadata.p9_rule_version);
    const appMetadata = isRecord(event.user.app_metadata) ? event.user.app_metadata : {};
    const provider = typeof appMetadata.provider === 'string' && ID_PATTERN.test(appMetadata.provider)
      ? appMetadata.provider
      : 'unknown';
    const operationType = 'auth.user.create';
    return await engine.authorize({
      operationId: requestedOperationId,
      operationType,
      ruleId: ruleIdFor(ruleIds, operationType),
      ruleVersion: requestedRuleVersion,
      subject: { preIdentityIntentId: requestedOperationId },
      content: {
        userId: event.user.id,
        isAnonymous: event.user.is_anonymous,
        provider
      }
    });
  }

  return Object.freeze({
    resolvePrincipal,
    authorizeAuthenticated,
    authorizeAuthenticatedInTransaction,
    runAuthenticatedTransaction,
    authorizeSignupIntent,
    authorizeAuthUserCreated,
    getOperationIntent: operationIdValue => engine.getOperationIntent(operationId(operationIdValue))
  });
}

function decodeSecrets(value) {
  const candidates = Array.isArray(value) ? value : typeof value === 'string' ? value.split('|') : [];
  return candidates.map(candidate => {
    invariant(typeof candidate === 'string' && candidate.startsWith('v1,whsec_'), 'invalid webhook secret format');
    const encoded = candidate.slice('v1,whsec_'.length);
    invariant(encoded.length >= 32 && encoded.length <= 88 && /^[A-Za-z0-9+/]+={0,2}$/.test(encoded), 'invalid webhook secret encoding');
    const key = Buffer.from(encoded, 'base64');
    invariant(key.length >= 24, 'webhook secret is too short');
    return key;
  });
}

export function assertP9AuthHookSecrets(secrets) {
  decodeSecrets(secrets);
  return true;
}

function safeEqual(left, right) {
  return left.length === right.length && timingSafeEqual(left, right);
}

export function verifyStandardWebhook(rawBody, headers, secrets, { now = Date.now(), toleranceSeconds = 300 } = {}) {
  invariant(typeof rawBody === 'string', 'raw body is required');
  const id = headers['webhook-id'];
  const timestamp = headers['webhook-timestamp'];
  const signatureHeader = headers['webhook-signature'];
  invariant(typeof id === 'string' && id.length > 0 && id.length <= 256, 'webhook id is invalid');
  invariant(typeof timestamp === 'string' && /^[0-9]+$/.test(timestamp), 'webhook timestamp is invalid');
  const timestampSeconds = Number(timestamp);
  invariant(Number.isSafeInteger(timestampSeconds), 'webhook timestamp is invalid');
  invariant(Math.abs(Math.floor(now / 1000) - timestampSeconds) <= toleranceSeconds, 'webhook timestamp is outside the tolerance');
  invariant(typeof signatureHeader === 'string', 'webhook signature is required');
  const signatures = signatureHeader.split(/\s+/).filter(Boolean).map(value => {
    invariant(value.startsWith('v1,'), 'webhook signature version is invalid');
    return Buffer.from(value.slice(3), 'base64');
  });
  invariant(signatures.length > 0, 'webhook signature is required');
  const keys = decodeSecrets(secrets);
  invariant(keys.length > 0, 'webhook secret is not configured');
  const signed = `${id}.${timestamp}.${rawBody}`;
  return keys.some(key => {
    const expected = createHmac('sha256', key).update(signed, 'utf8').digest();
    return signatures.some(signature => safeEqual(signature, expected));
  });
}

function hookResponse(status, message = null) {
  return {
    status,
    body: message === null ? {} : { error: { http_code: status, message } }
  };
}

export function createBeforeUserCreatedHook({
  service,
  secrets,
  now = () => Date.now(),
  timestampToleranceSeconds = P9_AUTH_HOOK_CONTRACT.timestampToleranceSeconds,
  maxBodyBytes = 65536
}) {
  invariant(service && typeof service.authorizeAuthUserCreated === 'function', 'authorization service is required');
  invariant(Number.isSafeInteger(maxBodyBytes) && maxBodyBytes > 0, 'maxBodyBytes is invalid');
  let configurationError = null;
  try {
    decodeSecrets(secrets);
  } catch (error) {
    configurationError = error;
  }

  async function handle(rawBody, headers) {
    if (configurationError) return hookResponse(500, 'p9_hook_not_configured');
    try {
      assert(typeof rawBody === 'string' && Buffer.byteLength(rawBody, 'utf8') <= maxBodyBytes, 413, 'P9_HOOK_PAYLOAD_INVALID', 'hook payload is too large');
      const verified = verifyStandardWebhook(rawBody, headers, secrets, {
        now: now(),
        toleranceSeconds: timestampToleranceSeconds
      });
      assert(verified, 400, 'P9_HOOK_SIGNATURE_INVALID', 'hook signature is invalid');
      const event = JSON.parse(rawBody);
      const decision = await service.authorizeAuthUserCreated(event);
      if (!decision.allowed) return hookResponse(403, 'p9_authorization_refused');
      return hookResponse(200);
    } catch (error) {
      if (error instanceof HttpError && error.status === 413) return hookResponse(413, 'p9_hook_payload_invalid');
      return hookResponse(403, 'p9_authorization_refused');
    }
  }

  async function handleNode(req, res) {
    const chunks = [];
    let size = 0;
    let tooLarge = false;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > maxBodyBytes) {
        tooLarge = true;
        break;
      }
      chunks.push(chunk);
    }
    const result = tooLarge
      ? hookResponse(413, 'p9_hook_payload_invalid')
      : await handle(Buffer.concat(chunks).toString('utf8'), req.headers);
    const body = JSON.stringify(result.body);
    res.writeHead(result.status, {
      'content-type': 'application/json; charset=utf-8',
      'content-length': Buffer.byteLength(body),
      'cache-control': 'no-store'
    });
    res.end(body);
  }

  return Object.freeze({ handle, handleNode, configured: configurationError === null });
}

import { createHash, createPrivateKey, createPublicKey, randomUUID, sign } from 'node:crypto';
import { canonicalize } from '../../prototype-local/m153-quiz-completion/src/canonical.js';
import { MAX_REVISION_OFFLINE_GRANT_MS, REVISION_RESOURCE_CONTRACT_VERSION, revisionResolutionBundle } from '../../runtime/src/revision-contract.js';
import { assert } from './http.js';

function digestBytes(value) {
  return createHash('sha256').update(value).digest();
}

export function digestRevisionValue(value) {
  return digestBytes(Buffer.from(canonicalize(value), 'utf8')).toString('hex');
}

function decodePrivateKey(value) {
  assert(typeof value === 'string' && /^[A-Za-z0-9_-]+$/.test(value), 500, 'REVISION_SIGNING_KEY_INVALID', 'invalid revision signing key');
  const key = createPrivateKey({ key: Buffer.from(value, 'base64url'), format: 'der', type: 'pkcs8' });
  assert(key.asymmetricKeyType === 'ed25519', 500, 'REVISION_SIGNING_KEY_INVALID', 'revision signing key must be Ed25519');
  return key;
}

export function createRevisionOfflineSigner({ privateKey, ttlMs = MAX_REVISION_OFFLINE_GRANT_MS, now = () => new Date() } = {}) {
  if (privateKey === undefined || privateKey === null || privateKey === '') return null;
  assert(Number.isSafeInteger(ttlMs) && ttlMs > 0 && ttlMs <= MAX_REVISION_OFFLINE_GRANT_MS,
    500, 'REVISION_OFFLINE_TTL_INVALID', 'revision offline TTL must be between 1 ms and 24 hours');
  const key = decodePrivateKey(privateKey);
  const publicBytes = createPublicKey(key).export({ format: 'der', type: 'spki' });
  const keyId = digestBytes(publicBytes).toString('hex');
  return Object.freeze({
    publicKey: Buffer.from(publicBytes).toString('base64url'),
    keyId,
    issue({ profileId, resolution, hashes }) {
      const current = now();
      assert(current instanceof Date && Number.isFinite(current.getTime()), 500, 'REVISION_SIGNING_TIME_INVALID', 'invalid signing time');
      const issuedAt = current.toISOString();
      const expiresAt = new Date(current.getTime() + ttlMs).toISOString();
      const grant = {
        contractVersion: REVISION_RESOURCE_CONTRACT_VERSION,
        grantId: `grant-${randomUUID()}`,
        keyId,
        profileId,
        source: {
          quizId: resolution.source.quizId,
          quizVersion: resolution.source.quizVersion,
          sourceScope: resolution.source.sourceScope,
          questionId: resolution.source.questionId,
          questionVersion: resolution.source.questionVersion,
          payloadSha256: hashes.source
        },
        resource: {
          scope: resolution.resource.scope,
          quizId: resolution.resource.quizId,
          quizVersion: resolution.resource.quizVersion,
          payloadSha256: resolution.resource.payloadSha256,
          questionIds: resolution.resource.questionIds,
          sha256: hashes.resource
        },
        revisionQuiz: {
          quizId: resolution.revisionQuiz.quizId,
          quizVersion: resolution.revisionQuiz.quizVersion,
          sha256: hashes.revision
        },
        bundleSha256: hashes.bundle,
        issuedAt,
        expiresAt
      };
      const signature = sign(null, Buffer.from(canonicalize(grant), 'utf8'), key).toString('base64url');
      return { algorithm: 'Ed25519', payload: grant, signature };
    }
  });
}

export function revisionResolutionHashes(resolution) {
  return {
    source: digestRevisionValue(resolution.source.payload),
    resource: digestRevisionValue(resolution.resource),
    revision: digestRevisionValue(resolution.revisionQuiz),
    bundle: digestRevisionValue(revisionResolutionBundle(resolution))
  };
}

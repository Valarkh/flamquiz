import { createHash, createPrivateKey, createPublicKey, randomUUID, sign } from 'node:crypto';
import { canonicalize } from '../../prototype-local/m153-quiz-completion/src/canonical.js';
import { MAX_REVISION_OFFLINE_GRANT_MS, REVISION_RESOURCE_CONTRACT_VERSION, revisionResolutionBundle } from '../../runtime/src/revision-contract.js';
import { parseRevisionKeyring, publicRevisionKeyring } from '../../runtime/src/revision-keyring.js';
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

function decodePublicKey(value) {
  assert(typeof value === 'string' && /^[A-Za-z0-9_-]+$/.test(value), 500, 'REVISION_KEYRING_INVALID', 'invalid revision public key');
  const key = createPublicKey({ key: Buffer.from(value, 'base64url'), format: 'der', type: 'spki' });
  assert(key.asymmetricKeyType === 'ed25519', 500, 'REVISION_KEYRING_INVALID', 'revision public key must be Ed25519');
  return key;
}

function publicBytes(key) {
  return createPublicKey(key).export({ format: 'der', type: 'spki' });
}

function createSigner({ key, bytes, keyId, ttlMs, now, publicKeyring = null, activatedAt = null }) {
  const encodedPublicKey = Buffer.from(bytes).toString('base64url');
  return Object.freeze({
    publicKey: encodedPublicKey,
    keyId,
    publicKeyring,
    keyringVersion: publicKeyring?.keyringVersion ?? null,
    issue({ profileId, resolution, hashes }) {
      const current = now();
      assert(current instanceof Date && Number.isFinite(current.getTime()), 500, 'REVISION_SIGNING_TIME_INVALID', 'invalid signing time');
      if (activatedAt && current < new Date(activatedAt)) {
        assert(false, 500, 'REVISION_SIGNING_KEY_NOT_ACTIVE', 'revision signing key is not active');
      }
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

export function createRevisionOfflineSigner({ privateKey, keyring = null, ttlMs = MAX_REVISION_OFFLINE_GRANT_MS, now = () => new Date() } = {}) {
  const hasLegacyKey = !(privateKey === undefined || privateKey === null || privateKey === '');
  const hasKeyring = !(keyring === undefined || keyring === null || keyring === '');
  assert(!hasLegacyKey || !hasKeyring, 500, 'REVISION_KEYRING_CONFLICT', 'legacy and versioned revision keys are mutually exclusive');
  if (!hasLegacyKey && !hasKeyring) return null;
  assert(Number.isSafeInteger(ttlMs) && ttlMs > 0 && ttlMs <= MAX_REVISION_OFFLINE_GRANT_MS,
    500, 'REVISION_OFFLINE_TTL_INVALID', 'revision offline TTL must be between 1 ms and 24 hours');
  if (hasLegacyKey) {
    const key = decodePrivateKey(privateKey);
    const bytes = publicBytes(key);
    return createSigner({ key, bytes, keyId: digestBytes(bytes).toString('hex'), ttlMs, now });
  }
  let parsed;
  try {
    parsed = parseRevisionKeyring(keyring, { allowPrivateKey: true });
    for (const entry of parsed.keys) {
      const bytes = decodePublicKey(entry.publicKey).export({ format: 'der', type: 'spki' });
      assert(digestBytes(bytes).toString('hex') === entry.keyId, 500, 'REVISION_KEYRING_INVALID', 'revision key id does not match public key');
    }
  } catch (error) {
    if (error?.status === 500) throw error;
    assert(false, 500, 'REVISION_KEYRING_INVALID', 'invalid revision keyring');
  }
  const active = parsed.keys.find(entry => entry.status === 'active');
  const key = decodePrivateKey(active.privateKey);
  const bytes = publicBytes(key);
  assert(Buffer.from(bytes).toString('base64url') === active.publicKey,
    500, 'REVISION_KEYRING_INVALID', 'active private and public keys differ');
  assert(digestBytes(bytes).toString('hex') === active.keyId,
    500, 'REVISION_KEYRING_INVALID', 'active key id does not match private key');
  return createSigner({
    key,
    bytes,
    keyId: active.keyId,
    ttlMs,
    now,
    activatedAt: active.activatedAt,
    publicKeyring: publicRevisionKeyring(parsed)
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

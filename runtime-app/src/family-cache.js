import { canonicalize } from "../../prototype-local/m153-quiz-completion/src/canonical.js";
import { resolveSnapshotApplication, snapshotGuardError } from "../../runtime/src/snapshot-guard.js";

export const FAMILY_CACHE_PREFIX = "flamquiz.family-snapshot.v1.";

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function validIdentifier(value) {
  return typeof value === "string" && /^[A-Za-z0-9._:-]{1,128}$/.test(value);
}

function validTimestamp(value) {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

function validIsoTimestamp(value) {
  if (value === undefined) return true;
  if (typeof value !== "string") return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString() === value;
}

function validProfile(profile) {
  return isRecord(profile) && validIdentifier(profile.profileId)
    && typeof profile.displayName === "string" && profile.displayName.length > 0 && profile.displayName.length <= 80
    && typeof profile.status === "string" && profile.status.length > 0 && profile.status.length <= 32
    && validIsoTimestamp(profile.createdAt)
    && typeof profile.level === "string" && profile.level.length > 0 && profile.level.length <= 32
    && typeof profile.pinEnabled === "boolean"
    && Number.isSafeInteger(profile.pinRevision) && profile.pinRevision >= 0;
}

function validSnapshot(snapshot) {
  if (!isRecord(snapshot) || snapshot.source !== "server" || !isRecord(snapshot.scope)
    || snapshot.scope.type !== "family" || !validIdentifier(snapshot.scope.familyId)
    || !Number.isSafeInteger(snapshot.revision) || snapshot.revision < 0
    || typeof snapshot.payloadHash !== "string" || !/^[a-f0-9]{64}$/i.test(snapshot.payloadHash)
    || !isRecord(snapshot.data) || snapshot.data.familyId !== snapshot.scope.familyId
    || !Array.isArray(snapshot.data.profiles)
    || (snapshot.data.name !== undefined && (typeof snapshot.data.name !== "string" || snapshot.data.name.length > 100))) {
    return false;
  }
  const ids = new Set();
  for (const profile of snapshot.data.profiles) {
    if (!validProfile(profile) || ids.has(profile.profileId)) return false;
    ids.add(profile.profileId);
  }
  return true;
}

function validAccess(access) {
  return isRecord(access) && ["adult", "guest"].includes(access.kind)
    && typeof access.state === "string" && access.state.length > 0 && access.state.length <= 128;
}

async function payloadHash(snapshot, cryptoImpl) {
  if (!cryptoImpl?.subtle || typeof cryptoImpl.subtle.digest !== "function") return null;
  const input = canonicalize({ scope: snapshot.scope, revision: snapshot.revision, data: snapshot.data });
  const digest = await cryptoImpl.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}

export async function readFamilyCache(storage, userId, { cryptoImpl = globalThis.crypto } = {}) {
  if (!validIdentifier(userId)) return null;
  try {
    const raw = storage?.getItem(FAMILY_CACHE_PREFIX + userId);
    if (!raw) return null;
    const envelope = JSON.parse(raw);
    if (!isRecord(envelope) || envelope.version !== 1 || envelope.userId !== userId
      || !validTimestamp(envelope.at) || !validAccess(envelope.access) || !validSnapshot(envelope.snapshot)) {
      return null;
    }
    const expected = await payloadHash(envelope.snapshot, cryptoImpl);
    if (!expected || expected !== envelope.snapshot.payloadHash) return null;
    return { snapshot: envelope.snapshot, access: envelope.access, at: envelope.at };
  } catch {
    return null;
  }
}

export async function writeFamilyCache(storage, userId, snapshot, access, {
  at = Date.now(), cryptoImpl = globalThis.crypto
} = {}) {
  if (!validIdentifier(userId) || !validTimestamp(at) || !validAccess(access) || !validSnapshot(snapshot)) return false;
  try {
    const expected = await payloadHash(snapshot, cryptoImpl);
    if (!expected || expected !== snapshot.payloadHash) return false;
    const current = await readFamilyCache(storage, userId, { cryptoImpl });
    if (current) {
      const decision = resolveSnapshotApplication(current.snapshot, snapshot);
      if (["stale", "conflict", "invalid"].includes(decision.reason)) return false;
      if (decision.reason === "identical" && current.at >= at
        && canonicalize(current.access) === canonicalize(access)) return false;
    }
    storage.setItem(FAMILY_CACHE_PREFIX + userId, JSON.stringify({
      version: 1, userId, at, snapshot, access
    }));
    return true;
  } catch {
    return false;
  }
}

export function removeFamilyCache(storage, userId) {
  if (!validIdentifier(userId)) return false;
  try {
    storage?.removeItem(FAMILY_CACHE_PREFIX + userId);
    return true;
  } catch {
    return false;
  }
}

export function resolveFamilyRefresh({ snapshot, access, familyFromCache, response, preserveCacheOnStale = false }) {
  const nextAccess = response.access || { kind: "adult", state: "adult_finalized" };
  const decision = resolveSnapshotApplication(snapshot, response.snapshot);
  if (decision.reason === "conflict") {
    return {
      decision,
      snapshot,
      access: preserveCacheOnStale ? access : nextAccess,
      familyFromCache: preserveCacheOnStale ? true : familyFromCache,
      persist: false,
      error: snapshotGuardError(decision)
    };
  }
  if (decision.apply) {
    return { decision, snapshot: response.snapshot, access: nextAccess, familyFromCache: false, persist: true, error: null };
  }
  if (decision.reason === "identical") {
    return { decision, snapshot, access: nextAccess, familyFromCache: false, persist: true, error: null };
  }
  if (preserveCacheOnStale) {
    return { decision, snapshot, access, familyFromCache: true, persist: false, error: null };
  }
  return { decision, snapshot, access: nextAccess, familyFromCache: false, persist: true, error: null };
}

export function createFamilyRefreshScheduler(refresh) {
  if (typeof refresh !== "function") throw new TypeError("family refresh function is required");
  let pending = null;
  return function scheduleFamilyRefresh() {
    if (pending) return pending;
    const promise = Promise.resolve().then(refresh).finally(() => {
      if (pending === promise) pending = null;
    });
    pending = promise;
    return promise;
  };
}

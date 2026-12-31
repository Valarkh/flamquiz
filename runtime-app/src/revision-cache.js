import { isValidRevisionResourceRequest, revisionResourceRequestKey } from "../../runtime/src/revision-contract.js";
import { isValidQuizForStart } from "../../runtime/src/session-protocol.js";

export const REVISION_CACHE_PREFIX = "flamquiz.revision-resources.";
export const REVISION_PENDING_PREFIX = "flamquiz.revision-pending.";

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function validProfileId(profileId) {
  return typeof profileId === "string" && /^[A-Za-z0-9._:-]{1,128}$/.test(profileId);
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function readEnvelope(storage, profileId) {
  if (!validProfileId(profileId)) return null;
  try {
    const raw = storage?.getItem(REVISION_CACHE_PREFIX + profileId);
    if (!raw) return { version: 1, profileId, entries: {} };
    const envelope = JSON.parse(raw);
    if (!isRecord(envelope) || envelope.version !== 1 || envelope.profileId !== profileId
      || !isRecord(envelope.entries)) return null;
    return envelope;
  } catch {
    return null;
  }
}

export function readCachedRevisionResolution(storage, profileId, request) {
  if (!isValidRevisionResourceRequest(request)) return null;
  const envelope = readEnvelope(storage, profileId);
  const entry = envelope?.entries?.[revisionResourceRequestKey(request)];
  if (!isRecord(entry) || !Number.isFinite(entry.storedAt) || !isRecord(entry.resolution)) return null;
  return clone(entry.resolution);
}

export function writeCachedRevisionResolution(storage, profileId, request, resolution, storedAt = Date.now()) {
  if (!isValidRevisionResourceRequest(request) || !isRecord(resolution) || !Number.isFinite(storedAt)) return false;
  const envelope = readEnvelope(storage, profileId);
  if (!envelope) return false;
  envelope.entries[revisionResourceRequestKey(request)] = { storedAt, resolution: clone(resolution) };
  const entries = Object.entries(envelope.entries).sort((left, right) => right[1].storedAt - left[1].storedAt);
  envelope.entries = Object.fromEntries(entries.slice(0, 20));
  try {
    storage?.setItem(REVISION_CACHE_PREFIX + profileId, JSON.stringify(envelope));
    return true;
  } catch {
    return false;
  }
}

export function removeCachedRevisionResolution(storage, profileId, request) {
  if (!isValidRevisionResourceRequest(request)) return false;
  const envelope = readEnvelope(storage, profileId);
  if (!envelope) return false;
  delete envelope.entries[revisionResourceRequestKey(request)];
  try {
    storage?.setItem(REVISION_CACHE_PREFIX + profileId, JSON.stringify(envelope));
    return true;
  } catch {
    return false;
  }
}

export function readPendingRevision(storage, profileId) {
  if (!validProfileId(profileId)) return null;
  try {
    const raw = storage?.getItem(REVISION_PENDING_PREFIX + profileId);
    if (!raw) return null;
    const pending = JSON.parse(raw);
    if (!isRecord(pending) || pending.version !== 1 || pending.profileId !== profileId
      || !isValidRevisionResourceRequest(pending.request) || !isValidQuizForStart(pending.sourcePayload)
      || !Number.isFinite(pending.storedAt)) return null;
    return clone(pending);
  } catch {
    return null;
  }
}

export function writePendingRevision(storage, profileId, request, sourcePayload, storedAt = Date.now()) {
  if (!isValidRevisionResourceRequest(request) || !isValidQuizForStart(sourcePayload) || !Number.isFinite(storedAt)) return false;
  try {
    storage?.setItem(REVISION_PENDING_PREFIX + profileId, JSON.stringify({
      version: 1,
      profileId,
      request: clone(request),
      sourcePayload: clone(sourcePayload),
      storedAt
    }));
    return true;
  } catch {
    return false;
  }
}

export function clearPendingRevision(storage, profileId) {
  if (!validProfileId(profileId)) return false;
  try {
    storage?.removeItem(REVISION_PENDING_PREFIX + profileId);
    return true;
  } catch {
    return false;
  }
}

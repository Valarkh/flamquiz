export const PROFILE_DELETION_CONFIRMATION = 'CONFIRM-SUPPRESSION-PROFIL';
export const PROFILE_DELETION_STORAGE_PREFIX = 'flamquiz.profile-deletion.v1.';

function assert(condition, message) {
  if (!condition) throw new TypeError(message);
}

function validIdentifierValue(value) {
  return typeof value === 'string' && value.length > 0 && value.length <= 128;
}

function identifier(value, label) {
  assert(validIdentifierValue(value), `${label} is invalid`);
  return value;
}

function deletionStorageKey(familyId, profileId) {
  return PROFILE_DELETION_STORAGE_PREFIX + encodeURIComponent(familyId) + '.' + encodeURIComponent(profileId);
}

function validDeletionValue(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const deletedAt = typeof value.deletedAt === 'string' ? new Date(value.deletedAt).getTime() : NaN;
  return validIdentifierValue(value.deletionId) && validIdentifierValue(value.familyId)
    && validIdentifierValue(value.profileId) && Number.isSafeInteger(value.familyRevision)
    && value.familyRevision >= 1 && Number.isFinite(deletedAt)
    && new Date(value.deletedAt).toISOString() === value.deletedAt;
}

function publicDeletion(value) {
  return {
    version: 1,
    deletionId: value.deletionId,
    familyId: value.familyId,
    profileId: value.profileId,
    familyRevision: value.familyRevision,
    deletedAt: value.deletedAt
  };
}

function validStoredDeletionValue(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || value.version !== 1
    || !validDeletionValue(value)) return false;
  return Object.keys(value).every(key => ['version', 'deletionId', 'familyId', 'profileId', 'familyRevision', 'deletedAt'].includes(key));
}

export function readLocalProfileDeletion(storage, familyId, profileId) {
  if (!validIdentifierValue(familyId) || !validIdentifierValue(profileId)) return null;
  try {
    const key = deletionStorageKey(familyId, profileId);
    const raw = storage?.getItem?.(key);
    if (!raw) return null;
    const value = JSON.parse(raw);
    return validStoredDeletionValue(value) && value.familyId === familyId && value.profileId === profileId
      && key === deletionStorageKey(value.familyId, value.profileId) ? publicDeletion(value) : null;
  } catch {
    return null;
  }
}

export function listLocalProfileDeletions(storage, familyId = null) {
  const deletions = [];
  if (!storage || typeof storage.key !== 'function' || typeof storage.length !== 'number') return deletions;
  try {
    for (let index = 0; index < storage.length; index += 1) {
      const key = storage.key(index);
      if (typeof key !== 'string' || !key.startsWith(PROFILE_DELETION_STORAGE_PREFIX)) continue;
      const raw = storage.getItem(key);
      if (!raw) continue;
      try {
        const value = JSON.parse(raw);
        if (validStoredDeletionValue(value) && key === deletionStorageKey(value.familyId, value.profileId)
          && (!familyId || value.familyId === familyId)) deletions.push(publicDeletion(value));
      } catch {}
    }
  } catch {
    return [];
  }
  return deletions.sort((left, right) => left.familyRevision - right.familyRevision
    || left.deletedAt.localeCompare(right.deletedAt) || left.profileId.localeCompare(right.profileId));
}

export function hasMalformedLocalProfileDeletions(storage, familyId = null) {
  if (!storage || typeof storage.key !== 'function' || typeof storage.length !== 'number') return false;
  const familyPrefix = familyId ? PROFILE_DELETION_STORAGE_PREFIX + encodeURIComponent(familyId) + '.' : null;
  try {
    for (let index = 0; index < storage.length; index += 1) {
      const key = storage.key(index);
      if (typeof key !== 'string' || !key.startsWith(PROFILE_DELETION_STORAGE_PREFIX)) continue;
      if (familyPrefix && !key.startsWith(familyPrefix)) continue;
      try {
        const value = JSON.parse(storage.getItem(key) || 'null');
        if (!validStoredDeletionValue(value) || key !== deletionStorageKey(value.familyId, value.profileId)) return true;
        if (familyId && value.familyId !== familyId) return true;
      } catch {
        return true;
      }
    }
  } catch {
    return true;
  }
  return false;
}

export function writeLocalProfileDeletion(storage, deletion) {
  if (!validDeletionValue(deletion)) return false;
  try {
    const key = deletionStorageKey(deletion.familyId, deletion.profileId);
    const raw = storage?.getItem?.(key);
    if (raw) {
      let current = null;
      try { current = JSON.parse(raw); } catch { return false; }
      if (!validStoredDeletionValue(current) || key !== deletionStorageKey(current.familyId, current.profileId)) return false;
      const expected = publicDeletion(deletion);
      return ['deletionId', 'familyId', 'profileId', 'familyRevision', 'deletedAt']
        .every(field => current[field] === expected[field]);
    }
    storage.setItem(key, JSON.stringify(publicDeletion(deletion)));
    return true;
  } catch {
    return false;
  }
}

export function isProfileDeletedLocally(storage, familyId, profileId) {
  if (!validIdentifierValue(familyId) || !validIdentifierValue(profileId)) return false;
  try {
    return storage?.getItem?.(deletionStorageKey(familyId, profileId)) != null;
  } catch {
    return false;
  }
}

function keysOf(storage) {
  const keys = [];
  if (!storage || typeof storage.key !== 'function' || typeof storage.length !== 'number') return keys;
  for (let index = 0; index < storage.length; index += 1) keys.push(storage.key(index));
  return keys.filter(key => typeof key === 'string');
}

export function profileStorageKeyMatchers(profileId) {
  identifier(profileId, 'profileId');
  const exact = new Set([
    `flamquiz.ai-pending.${profileId}`,
    `flamquiz.revision-pending.${profileId}`,
    `flamquiz.quiz-session.v1.${profileId}`,
    `flamquiz.certified-progression.${profileId}`,
    `flamquiz.pin.v1.${profileId}`,
    `flamquiz.native-quizzes.${profileId}`
  ]);
  const prefixes = [
    `flamquiz.native-catalogue.${profileId}.`,
    `flamquiz.revision-resources.${profileId}`
  ];
  return { exact, prefixes };
}

export function profileIndexedDBNames({ deviceId, familyId, profileId }) {
  identifier(deviceId, 'deviceId');
  identifier(familyId, 'familyId');
  identifier(profileId, 'profileId');
  const installationId = encodeURIComponent(deviceId);
  const family = encodeURIComponent(familyId);
  const profile = encodeURIComponent(profileId);
  const legacyScope = encodeURIComponent(JSON.stringify([familyId, profileId]));
  return [...new Set([
    `flamquiz-m153-l2:${installationId}:${family}:${profile}`,
    `flamquiz-sync-${legacyScope}`
  ])];
}

async function deleteDatabase(indexedDB, name, timeoutMs) {
  return await new Promise(resolve => {
    let settled = false;
    let timer = null;
    const done = value => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      resolve(value);
    };
    let request;
    try { request = indexedDB.deleteDatabase(name); } catch { done(false); return; }
    request.onsuccess = () => done(true);
    request.onerror = () => done(false);
    request.onblocked = () => done(false);
    timer = setTimeout(() => done(false), timeoutMs);
  });
}

function cleanWebStorage(storage, matchers, failures) {
  if (!storage) {
    failures.push({ area: 'webStorage', reason: 'unavailable' });
    return 0;
  }
  let removed = 0;
  try {
    for (const key of keysOf(storage)) {
      if (matchers.exact.has(key) || matchers.prefixes.some(prefix => key.startsWith(prefix))) {
        storage.removeItem(key);
        removed += 1;
      }
    }
    const remaining = keysOf(storage);
    if (remaining.some(key => matchers.exact.has(key) || matchers.prefixes.some(prefix => key.startsWith(prefix)))) {
      failures.push({ area: 'webStorage', reason: 'residual_key' });
    }
  } catch {
    failures.push({ area: 'webStorage', reason: 'operation_failed' });
  }
  return removed;
}

export async function purgeLocalProfile({
  deletion,
  deviceId,
  localStorage: localStore = globalThis.localStorage,
  sessionStorage: sessionStore = globalThis.sessionStorage,
  indexedDB: indexedDBPort = globalThis.indexedDB,
  blockedTimeoutMs = 1000
}) {
  assert(deletion && typeof deletion === 'object', 'server-confirmed deletion is required');
  const familyId = identifier(deletion.familyId, 'familyId');
  const profileId = identifier(deletion.profileId, 'profileId');
  identifier(deletion.deletionId, 'deletionId');
  assert(Number.isSafeInteger(deletion.familyRevision) && deletion.familyRevision >= 1, 'familyRevision is invalid');
  assert(typeof deletion.deletedAt === 'string' && Number.isFinite(new Date(deletion.deletedAt).getTime())
    && new Date(deletion.deletedAt).toISOString() === deletion.deletedAt, 'deletedAt is invalid');
  const candidates = profileIndexedDBNames({ deviceId, familyId, profileId });
  const matchers = profileStorageKeyMatchers(profileId);
  const removed = { webStorage: 0, indexedDB: 0 };
  const failures = [];
  if (!writeLocalProfileDeletion(localStore, deletion)) {
    failures.push({ area: 'deletionCache', reason: 'store_failed_or_conflict' });
  }
  removed.webStorage += cleanWebStorage(localStore, matchers, failures);
  removed.webStorage += cleanWebStorage(sessionStore, matchers, failures);

  if (!indexedDBPort || typeof indexedDBPort.deleteDatabase !== 'function') {
    failures.push({ area: 'indexedDB', reason: 'unavailable' });
  } else {
    let existing = null;
    if (typeof indexedDBPort.databases === 'function') {
      try {
        existing = new Set((await indexedDBPort.databases()).map(database => database.name).filter(Boolean));
        const markers = [
          [familyId, profileId],
          [encodeURIComponent(familyId), encodeURIComponent(profileId)]
        ];
        for (const name of existing) {
          const scoped = markers.some(pair => pair.every(marker => name.includes(marker)));
          if (!candidates.includes(name) && name.startsWith('flamquiz') && scoped) {
            failures.push({ area: 'indexedDB', reason: 'unrecognized_scoped_database', name });
          }
        }
      } catch {
        failures.push({ area: 'indexedDB', reason: 'verification_failed' });
      }
    }
    for (const name of candidates.filter(candidate => !existing || existing.has(candidate))) {
      if (await deleteDatabase(indexedDBPort, name, blockedTimeoutMs)) removed.indexedDB += 1;
      else failures.push({ area: 'indexedDB', reason: 'delete_failed_or_blocked', name });
    }
    if (existing) {
      try {
        const remaining = new Set((await indexedDBPort.databases()).map(database => database.name));
        for (const name of candidates) {
          if (remaining.has(name)) failures.push({ area: 'indexedDB', reason: 'residual_database', name });
        }
      } catch {
        failures.push({ area: 'indexedDB', reason: 'verification_failed' });
      }
    }
  }
  return { status: failures.length > 0 ? 'local_incomplete' : 'cleaned', profileId, familyId, removed, failures };
}

export async function reconcileFamilyDeletions({
  runtime,
  familyId,
  deviceId,
  onProfileDeleted = null,
  localStorage: localStore = globalThis.localStorage,
  sessionStorage: sessionStore = globalThis.sessionStorage,
  indexedDB: indexedDBPort = globalThis.indexedDB,
  blockedTimeoutMs = 1000
}) {
  identifier(familyId, 'familyId');
  assert(runtime && typeof runtime.getFamilyDeletions === 'function', 'runtime.getFamilyDeletions is required');
  const response = await runtime.getFamilyDeletions();
  assert(response && Array.isArray(response.deletions), 'invalid family deletions response');
  const reports = [];
  for (const deletion of response.deletions) {
    if (deletion?.familyId !== familyId) continue;
    writeLocalProfileDeletion(localStore, deletion);
    let callbackFailure = null;
    if (typeof onProfileDeleted === 'function') {
      try { await onProfileDeleted(deletion); } catch { callbackFailure = { area: 'callback', reason: 'callback_failed' }; }
    }
    const report = await purgeLocalProfile({
      deletion,
      deviceId,
      localStorage: localStore,
      sessionStorage: sessionStore,
      indexedDB: indexedDBPort,
      blockedTimeoutMs
    });
    if (callbackFailure) {
      report.failures.push(callbackFailure);
      report.status = 'local_incomplete';
    }
    reports.push(report);
  }
  const failures = reports.flatMap(report => report.failures);
  return {
    status: failures.length > 0 ? 'local_incomplete' : 'cleaned',
    familyId,
    deletions: reports,
    removed: reports.reduce((total, report) => ({
      webStorage: total.webStorage + report.removed.webStorage,
      indexedDB: total.indexedDB + report.removed.indexedDB
    }), { webStorage: 0, indexedDB: 0 }),
    failures
  };
}

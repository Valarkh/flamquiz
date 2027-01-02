const ACCOUNT_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function assert(condition, message) {
  if (!condition) throw new TypeError(message);
}

function optionalIdentifier(value, label) {
  assert(value === undefined || value === null || (typeof value === 'string' && value.length > 0 && value.length <= 128), `${label} is invalid`);
  return value || null;
}

function validateInput({ scope, confirmServerErasure, supabaseUrl }) {
  assert(scope && typeof scope === 'object', 'scope is required');
  assert(typeof scope.accountId === 'string' && ACCOUNT_UUID.test(scope.accountId), 'accountId is invalid');
  const normalized = {
    accountId: scope.accountId,
    familyId: optionalIdentifier(scope.familyId, 'familyId'),
    profileId: optionalIdentifier(scope.profileId, 'profileId'),
    deviceId: optionalIdentifier(scope.deviceId, 'deviceId'),
    conversionIntentId: optionalIdentifier(scope.conversionIntentId, 'conversionIntentId'),
    indexedDBNames: Array.isArray(scope.indexedDBNames) ? [...new Set(scope.indexedDBNames.filter(name => typeof name === 'string' && name.length > 0))] : [],
    cacheNames: Array.isArray(scope.cacheNames) ? [...new Set(scope.cacheNames.filter(name => typeof name === 'string' && name.length > 0))] : [],
    serviceWorkerScopes: Array.isArray(scope.serviceWorkerScopes) ? [...new Set(scope.serviceWorkerScopes.filter(name => typeof name === 'string' && name.length > 0))] : []
  };
  assert(typeof confirmServerErasure === 'function', 'confirmServerErasure is required');
  const url = new URL(supabaseUrl);
  assert(['http:', 'https:'].includes(url.protocol), 'supabaseUrl is invalid');
  return { scope: normalized, confirmServerErasure, supabaseOrigin: url.origin };
}

function keysOf(storage) {
  const keys = [];
  for (let index = 0; index < storage.length; index += 1) keys.push(storage.key(index));
  return keys;
}

function jwtPayload(token) {
  const part = String(token || '').split('.')[1];
  assert(part, 'invalid JWT');
  const normalized = part.replace(/-/g, '+').replace(/_/g, '/');
  return JSON.parse(atob(normalized));
}

function cleanAuthStorage(storage, scope, supabaseOrigin, failures) {
  let removed = 0;
  const keys = keysOf(storage);
  for (const key of keys.filter(candidate => candidate.startsWith('sb-') && candidate.endsWith('-auth-token'))) {
    const raw = storage.getItem(key);
    if (!raw) continue;
    let session;
    let payload;
    try {
      const parsed = JSON.parse(raw);
      session = parsed?.currentSession || parsed;
      payload = jwtPayload(session?.access_token || parsed?.access_token);
    } catch {
      failures.push({ area: 'authStorage', reason: 'unreadable_session' });
      continue;
    }
    const userId = session?.user?.id || parsedUserId(session);
    let issuer;
    try { issuer = new URL(payload.iss); } catch { issuer = null; }
    const involved = userId === scope.accountId || payload.sub === scope.accountId || String(raw).includes(scope.accountId);
    if (!involved) continue;
    if (userId !== scope.accountId || payload.sub !== scope.accountId || !issuer || issuer.origin !== supabaseOrigin || issuer.pathname.replace(/\/$/, '') !== '/auth/v1') {
      failures.push({ area: 'authStorage', reason: 'auth_scope_mismatch' });
      continue;
    }
    for (const candidate of keys) {
      const associated = candidate === key
        || candidate === `${key}-user`
        || candidate === `${key}-code-verifier`
        || candidate === `${key}-flows-code-verifier`
        || (candidate.startsWith(`${key}-flow-`) && candidate.endsWith('-code-verifier'));
      if (associated) {
        storage.removeItem(candidate);
        removed += 1;
      }
    }
  }
  return removed;
}

function parsedUserId(session) {
  return session?.user?.id || null;
}

function cleanFlamQuizStorage(storage, scope, failures) {
  let removed = 0;
  const exact = new Map();
  if (scope.deviceId) exact.set('flamquiz.device-id.v1', scope.deviceId);
  if (scope.conversionIntentId) exact.set('flamquiz.guest-conversion-intent.v1', scope.conversionIntentId);
  const profileKeys = scope.profileId ? [
    `flamquiz.ai-pending.${scope.profileId}`,
    `flamquiz.revision-pending.${scope.profileId}`,
    `flamquiz.quiz-session.v1.${scope.profileId}`,
    `flamquiz.certified-progression.${scope.profileId}`,
    `flamquiz.pin.v1.${scope.profileId}`,
    // Native child-home quiz documents are cached per profile in localStorage.
    `flamquiz.native-quizzes.${scope.profileId}`
  ] : [];
  const profileKeyPrefixes = scope.profileId ? [
    `flamquiz.native-catalogue.${scope.profileId}.`,
    `flamquiz.revision-resources.${scope.profileId}`
  ] : [];
  const accountKeys = [`flamquiz.family-snapshot.v1.${scope.accountId}`];
  const identifiers = [scope.accountId, scope.familyId, scope.profileId, scope.deviceId, scope.conversionIntentId].filter(Boolean);
  for (const key of keysOf(storage)) {
    const raw = storage.getItem(key) || '';
    const scopedResidue = identifiers.some(identifier => key.includes(identifier) || raw.includes(identifier));
    if (profileKeys.includes(key) || accountKeys.includes(key) || profileKeyPrefixes.some(prefix => key.startsWith(prefix))) {
      storage.removeItem(key);
      removed += 1;
      continue;
    }
    if (exact.has(key)) {
      if (raw === exact.get(key)) {
        storage.removeItem(key);
        removed += 1;
      } else if (scopedResidue) {
        failures.push({ area: 'webStorage', reason: 'unrecognized_scoped_key' });
      }
      continue;
    }
    if (key === 'flamquiz.device-id.v1' && !scope.deviceId) {
      failures.push({ area: 'webStorage', reason: 'device_scope_required' });
      continue;
    }
    if (key === 'flamquiz.guest-conversion-intent.v1' && !scope.conversionIntentId) {
      failures.push({ area: 'webStorage', reason: 'conversion_scope_required' });
      continue;
    }
    if (scopedResidue) {
      failures.push({ area: 'webStorage', reason: 'unrecognized_scoped_key' });
    }
  }
  return removed;
}

export function indexedDBNamesForGuest(scope) {
  const explicitNames = Array.isArray(scope.indexedDBNames) ? scope.indexedDBNames : [];
  if (!scope.deviceId || !scope.familyId || !scope.profileId) return [...explicitNames];
  const installationId = encodeURIComponent(scope.deviceId);
  const familyId = encodeURIComponent(scope.familyId);
  const profileId = encodeURIComponent(scope.profileId);
  const legacyScope = encodeURIComponent(JSON.stringify([scope.familyId, scope.profileId]));
  return [...new Set([
    `flamquiz-m153-l2:${installationId}:${familyId}:${profileId}`,
    `flamquiz-sync-${legacyScope}`,
    ...explicitNames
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
    request.onblocked = () => {};
    timer = setTimeout(() => done(false), timeoutMs);
  });
}

async function cleanIndexedDB(indexedDB, scope, failures, timeoutMs) {
  const candidates = indexedDBNamesForGuest(scope);
  if (!indexedDB || typeof indexedDB.deleteDatabase !== 'function') {
    failures.push({ area: 'indexedDB', reason: 'unavailable' });
    return 0;
  }
  const identifiers = [scope.accountId, scope.familyId, scope.profileId, scope.deviceId].filter(Boolean);
  let existing = null;
  if (typeof indexedDB.databases === 'function') {
    try {
      existing = new Set((await indexedDB.databases()).map(database => database.name));
      for (const name of existing) {
        if (!candidates.includes(name) && name.startsWith('flamquiz') && identifiers.some(identifier => name.includes(identifier))) {
          failures.push({ area: 'indexedDB', reason: 'unrecognized_scoped_database' });
        }
      }
    } catch {
      failures.push({ area: 'indexedDB', reason: 'verification_failed' });
    }
  }
  let removed = 0;
  for (const name of candidates.filter(candidate => !existing || existing.has(candidate))) {
    if (await deleteDatabase(indexedDB, name, timeoutMs)) removed += 1;
    else failures.push({ area: 'indexedDB', reason: 'delete_failed_or_blocked' });
  }
  if (existing && typeof indexedDB.databases === 'function') {
    try {
      const remaining = new Set((await indexedDB.databases()).map(database => database.name));
      if (candidates.some(name => remaining.has(name))) failures.push({ area: 'indexedDB', reason: 'residual_database' });
    } catch {
      failures.push({ area: 'indexedDB', reason: 'verification_failed' });
    }
  }
  return removed;
}

async function cleanCaches(cacheStorage, scope, failures) {
  if (!cacheStorage) {
    failures.push({ area: 'caches', reason: 'unavailable' });
    return 0;
  }
  const identifiers = [scope.accountId, scope.familyId, scope.profileId, scope.deviceId].filter(Boolean);
  if (cacheStorage && typeof cacheStorage.keys === 'function') {
    try {
      for (const name of await cacheStorage.keys()) {
        if (!scope.cacheNames.includes(name) && name.startsWith('flamquiz') && identifiers.some(identifier => name.includes(identifier))) {
          failures.push({ area: 'caches', reason: 'unrecognized_scoped_cache' });
        }
      }
    } catch {
      failures.push({ area: 'caches', reason: 'verification_failed' });
    }
  }
  let removed = 0;
  for (const name of scope.cacheNames) {
    try {
      if (await cacheStorage.delete(name)) removed += 1;
      else failures.push({ area: 'caches', reason: 'delete_failed' });
    } catch {
      failures.push({ area: 'caches', reason: 'delete_failed' });
    }
  }
  if (typeof cacheStorage.keys === 'function') {
    try {
      const remaining = await cacheStorage.keys();
      if (scope.cacheNames.some(name => remaining.includes(name))) failures.push({ area: 'caches', reason: 'residual_cache' });
    } catch {
      failures.push({ area: 'caches', reason: 'verification_failed' });
    }
  }
  return removed;
}

async function cleanServiceWorkers(serviceWorker, scope, failures) {
  if (!serviceWorker) {
    failures.push({ area: 'serviceWorkers', reason: 'unavailable' });
    return 0;
  }
  let removed = 0;
  const identifiers = [scope.accountId, scope.familyId, scope.profileId, scope.deviceId].filter(Boolean);
  try {
    const registrations = await serviceWorker.getRegistrations();
    for (const registration of registrations) {
      if (!scope.serviceWorkerScopes.includes(registration.scope)) {
        if (registration.scope.includes('flamquiz') && identifiers.some(identifier => registration.scope.includes(identifier))) {
          failures.push({ area: 'serviceWorkers', reason: 'unrecognized_scoped_registration' });
        }
        continue;
      }
      if (await registration.unregister()) removed += 1;
      else failures.push({ area: 'serviceWorkers', reason: 'unregister_failed' });
    }
    const remaining = await serviceWorker.getRegistrations();
    if (remaining.some(registration => scope.serviceWorkerScopes.includes(registration.scope))) {
      failures.push({ area: 'serviceWorkers', reason: 'residual_registration' });
    }
  } catch {
    failures.push({ area: 'serviceWorkers', reason: 'operation_failed' });
  }
  return removed;
}

function result(status, removed, failures) {
  return { status, removed, failures };
}

export async function cleanupGuestBrowser({
  scope,
  confirmServerErasure,
  supabaseUrl,
  localStorage: localStore = globalThis.localStorage,
  sessionStorage: sessionStore = globalThis.sessionStorage,
  indexedDB: indexedDBPort = globalThis.indexedDB,
  caches: cachePort = globalThis.caches,
  serviceWorker: serviceWorkerPort = globalThis.navigator?.serviceWorker,
  blockedTimeoutMs = 1000
}) {
  const input = validateInput({ scope, confirmServerErasure, supabaseUrl });
  const normalizedScope = input.scope;
  const removed = { authSessions: 0, webStorage: 0, indexedDB: 0, caches: 0, serviceWorkers: 0 };
  const failures = [];
  let confirmation;
  try { confirmation = await input.confirmServerErasure(normalizedScope); } catch { confirmation = null; }
  if (confirmation?.ok !== true || confirmation?.status !== 'purged') {
    return result('server_not_confirmed', removed, failures);
  }

  async function run(area, operation) {
    try { await operation(); } catch { failures.push({ area, reason: 'operation_failed' }); }
  }

  await run('authStorage', async () => {
    for (const storage of [localStore, sessionStore]) {
      if (!storage) {
        failures.push({ area: 'authStorage', reason: 'unavailable' });
        continue;
      }
      removed.authSessions += cleanAuthStorage(storage, normalizedScope, input.supabaseOrigin, failures);
    }
  });
  await run('webStorage', async () => {
    for (const storage of [localStore, sessionStore]) {
      if (!storage) {
        failures.push({ area: 'webStorage', reason: 'unavailable' });
        continue;
      }
      removed.webStorage += cleanFlamQuizStorage(storage, normalizedScope, failures);
    }
  });
  await run('indexedDB', async () => {
    removed.indexedDB += await cleanIndexedDB(indexedDBPort, normalizedScope, failures, blockedTimeoutMs);
  });
  await run('caches', async () => {
    removed.caches += await cleanCaches(cachePort, normalizedScope, failures);
  });
  await run('serviceWorkers', async () => {
    removed.serviceWorkers += await cleanServiceWorkers(serviceWorkerPort, normalizedScope, failures);
  });
  return result(failures.length > 0 ? 'local_incomplete' : 'cleaned', removed, failures);
}

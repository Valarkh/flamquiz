// M160 — client PIN enfant (DEC-030/DEC-031/DEC-032).
// Vérification hybride : le serveur est la référence ; le matériel local, distinct du
// vérificateur serveur, permet le déverrouillage hors ligne sur appareil autorisé.
// Les compteurs locaux ne réinitialisent jamais un verrouillage serveur.

export const PIN_PATTERN = /^[0-9]{4,6}$/;
export const MAX_FAILURES_BEFORE_LOCK = 5;
export const BASE_LOCK_MS = 30_000;
export const MAX_LOCK_MS = 15 * 60_000;

export function checkPinPolicy(pin) {
  if (typeof pin !== "string" || !PIN_PATTERN.test(pin)) {
    const error = new TypeError("PIN must be 4 to 6 digits");
    error.code = "PIN_POLICY_INVALID";
    throw error;
  }
}

export function lockDurationMs(failedAttempts) {
  const n = Math.max(0, Math.floor(Number(failedAttempts) || 0));
  if (n < MAX_FAILURES_BEFORE_LOCK) return 0;
  return Math.min(BASE_LOCK_MS * 2 ** (n - MAX_FAILURES_BEFORE_LOCK), MAX_LOCK_MS);
}

export function createMemoryPinStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    async get(key) { return data.has(key) ? data.get(key) : null; },
    async set(key, value) { if (value == null) data.delete(key); else data.set(key, String(value)); }
  };
}

export function createBrowserPinStorage(storage = globalThis.localStorage) {
  return {
    async get(key) {
      if (!storage || typeof storage.getItem !== "function") {
        const error = new Error("PIN browser storage is unavailable");
        error.code = "PIN_STORAGE_UNAVAILABLE";
        throw error;
      }
      try {
        const raw = storage.getItem(key);
        return raw ? JSON.parse(raw) : null;
      } catch (cause) {
        const error = new Error("PIN state cannot be safely read");
        error.code = "PIN_STORAGE_UNAVAILABLE";
        error.cause = cause;
        throw error;
      }
    },
    async set(key, value) {
      try {
        const parsed = typeof value === "string" ? JSON.parse(value) : value;
        if (value == null) {
          if (!storage || typeof storage.removeItem !== "function") throw new Error("removeItem unavailable");
          storage.removeItem(key);
          return;
        }
        if (!storage || typeof storage.setItem !== "function") throw new Error("setItem unavailable");
        const serialized = typeof value === "string" ? value : JSON.stringify(value);
        const revoking = parsed?.deviceVerifier == null || parsed?.pinEnabled === false;
        if (revoking) {
          // Essayer d'abord la suppression : si l'écriture suivante échoue, l'ancien
          // vérificateur ne survit pas. Si removeItem échoue, setItem peut encore
          // remplacer atomiquement l'ancien état par un état sans vérificateur.
          let removalError = null;
          try {
            if (typeof storage.removeItem === "function") storage.removeItem(key);
            else removalError = new Error("removeItem unavailable");
          } catch (cause) { removalError = cause; }
          try {
            storage.setItem(key, serialized);
            return;
          } catch (writeError) {
            if (removalError) {
              const error = new Error("PIN revocation could not be persisted");
              error.cause = writeError;
              error.removalError = removalError;
              throw error;
            }
            throw writeError;
          }
        }
        storage.setItem(key, serialized);
      } catch (cause) {
        const error = new Error("PIN state cannot be safely persisted");
        error.code = "PIN_STORAGE_UNAVAILABLE";
        error.cause = cause;
        throw error;
      }
    }
  };
}

export function createPinClient({ runtime, profileId, storage, scryptPort, now = () => Date.now() }) {
  if (!runtime || typeof profileId !== "string" || !profileId) throw new TypeError("runtime and profileId are required");
  if (!storage || typeof storage.get !== "function" || typeof storage.set !== "function") throw new TypeError("storage adapter is required");
  if (typeof scryptPort !== "function") throw new TypeError("scryptPort is required");

  const key = `flamquiz.pin.v1.${profileId}`;
  let contextVersion = 0;
  let cache = null;

  async function load() {
    if (!cache) {
      const stored = await storage.get(key);
      let parsed = null;
      try { parsed = typeof stored === "string" ? JSON.parse(stored) : stored; } catch { parsed = null; }
      cache = {
        failures: Number(parsed?.failures || 0),
        lockedUntil: Number(parsed?.lockedUntil || 0),
        pinEnabled: parsed?.pinEnabled === true,
        appliedPinRevision: Number(parsed?.appliedPinRevision || 0),
        deviceVerifier: parsed?.deviceVerifier || null
      };
    }
    return cache;
  }

  async function save() {
    await storage.set(key, JSON.stringify(cache));
  }

  function lockError(retryAfter) {
    const error = new Error("too many attempts; retry later");
    error.code = "PIN_LOCKED";
    error.retryAfter = retryAfter;
    return error;
  }

  async function checkLocalLock() {
    const state = await load();
    const remaining = state.lockedUntil - now();
    if (remaining > 0) throw lockError(Math.ceil(remaining / 1000));
  }

  async function recordLocalFailure(isCurrent = () => true) {
    const state = await load();
    if (!isCurrent()) return { cancelled: true };
    const nextFailures = state.failures + 1;
    const duration = lockDurationMs(nextFailures);
    if (!isCurrent()) return { cancelled: true };
    state.failures = nextFailures;
    if (duration > 0) state.lockedUntil = now() + duration;
    await save();
    if (!isCurrent()) return { cancelled: true };
    if (duration > 0) throw lockError(Math.ceil(duration / 1000));
    const error = new Error("PIN incorrect");
    error.code = "PIN_INCORRECT";
    throw error;
  }

  async function applyDeviceVerifier(deviceVerifier, isCurrent = () => true) {
    if (!deviceVerifier) return;
    const state = await load();
    if (!isCurrent()) return { cancelled: true };
    // Application atomique et monotone : un matériel plus ancien n'écrase jamais le courant.
    if (Number(deviceVerifier.pinRevision) < state.appliedPinRevision) return;
    state.deviceVerifier = { ...deviceVerifier };
    state.appliedPinRevision = Math.max(state.appliedPinRevision, Number(deviceVerifier.pinRevision) || 0);
    state.pinEnabled = true;
    await save();
    return isCurrent() ? undefined : { cancelled: true };
  }

  async function clearPinState(pinRevision, isCurrent = () => true) {
    const state = await load();
    if (!isCurrent()) return { cancelled: true };
    state.pinEnabled = false;
    state.deviceVerifier = null;
    state.failures = 0;
    state.lockedUntil = 0;
    state.appliedPinRevision = Math.max(state.appliedPinRevision, Number(pinRevision) || 0);
    await save();
    return isCurrent() ? undefined : { cancelled: true };
  }

  return Object.freeze({
    async getState() {
      const state = await load();
      const remaining = Math.max(0, state.lockedUntil - now());
      return {
        pinEnabled: state.pinEnabled,
        pinRevision: state.appliedPinRevision,
        locked: remaining > 0,
        retryAfter: Math.ceil(remaining / 1000),
        hasOfflineVerifier: Boolean(state.deviceVerifier)
      };
    },

    async unlock(pin, { isCurrent = () => true } = {}) {
      checkPinPolicy(pin);
      const capturedContext = contextVersion;
      const current = () => isCurrent() && capturedContext === contextVersion;
      await checkLocalLock();
      if (!current()) return { cancelled: true };
      const state = await load();
      if (!current()) return { cancelled: true };
      try {
        const result = await runtime.verifyProfilePin(profileId, pin, { isCurrent: current });
        if (!current() || result?.cancelled) return { cancelled: true };
        if (!result.pinEnabled) {
          const cleared = await clearPinState(result.pinRevision, current);
          return cleared?.cancelled || !current() ? { cancelled: true } : { opened: true, pinEnabled: false };
        }
        state.failures = 0;
        state.lockedUntil = 0;
        if (!current()) return { cancelled: true };
        await save();
        if (!current()) return { cancelled: true };
        const applied = await applyDeviceVerifier(result.deviceVerifier, current);
        return applied?.cancelled || !current() ? { cancelled: true } : { opened: true, pinEnabled: true };
      } catch (error) {
        if (!current()) return { cancelled: true };
        if (error?.code === "NETWORK_UNAVAILABLE") {
          // Repli hors ligne sur le dernier matériel synchronisé (DEC-032).
          if (!state.deviceVerifier) {
            const required = new Error("online verification required");
            required.code = "PIN_ONLINE_REQUIRED";
            throw required;
          }
          const actual = await scryptPort(pin, state.deviceVerifier.deviceSalt);
          if (!current()) return { cancelled: true };
          if (actual !== state.deviceVerifier.verifierHash) {
            const failure = await recordLocalFailure(current);
            if (failure?.cancelled) return failure;
          }
          if (!current()) return { cancelled: true };
          state.failures = 0;
          state.lockedUntil = 0;
          await save();
          return current() ? { opened: true, pinEnabled: true, offline: true } : { cancelled: true };
        }
        if (error?.code === "PIN_LOCKED") {
          // Le verrouillage serveur est miroir locally sans jamais être réinitialisable localement.
          const retryAfter = Number(error.details?.retryAfter ?? error.retryAfter ?? 0);
          if (retryAfter > 0 && current()) {
            state.lockedUntil = Math.max(state.lockedUntil, now() + retryAfter * 1000);
            await save();
          }
        }
        throw error;
      }
    },

    async setOwnPin({ currentPin, newPin, confirmNewPin, baseRevision, isCurrent = () => true }) {
      checkPinPolicy(newPin);
      const capturedContext = contextVersion;
      const current = () => isCurrent() && capturedContext === contextVersion;
      const result = await runtime.setProfilePin(profileId, { currentPin, newPin, confirmNewPin, baseRevision }, { isCurrent: current });
      if (result?.cancelled || !current()) return { cancelled: true };
      const state = await load();
      if (!current()) return { cancelled: true };
      state.failures = 0;
      state.lockedUntil = 0;
      await save();
      if (!current()) return { cancelled: true };
      const applied = await applyDeviceVerifier(result.deviceVerifier, current);
      return applied?.cancelled || !current() ? { cancelled: true } : result;
    },

    async removeOwnPin({ currentPin, baseRevision, isCurrent = () => true }) {
      const capturedContext = contextVersion;
      const current = () => isCurrent() && capturedContext === contextVersion;
      const result = await runtime.removeProfilePin(profileId, { mode: "child", currentPin, baseRevision }, { isCurrent: current });
      if (result?.cancelled || !current()) return { cancelled: true };
      const cleared = await clearPinState(result.pinRevision, current);
      return cleared?.cancelled || !current() ? { cancelled: true } : result;
    },

    async removeParentalPin({ confirmation, reauthPassword, isCurrent = () => true }) {
      const capturedContext = contextVersion;
      const current = () => isCurrent() && capturedContext === contextVersion;
      const result = await runtime.removeProfilePin(profileId, { mode: "parent", confirmation, reauthPassword }, { isCurrent: current });
      if (result?.cancelled || !current()) return { cancelled: true };
      const cleared = await clearPinState(result.pinRevision, current);
      return cleared?.cancelled || !current() ? { cancelled: true } : result;
    },

    async syncFromFamilySnapshot(snapshot) {
      const profile = (snapshot?.data?.profiles || []).find(item => item.profileId === profileId);
      if (!profile) return { applied: false, reason: "profile-absent" };
      const state = await load();
      const serverRevision = Number(profile.pinRevision) || 0;
      if (serverRevision <= state.appliedPinRevision) {
        return { applied: false, reason: "not-newer" };
      }
      const previousRevision = state.appliedPinRevision;
      state.appliedPinRevision = serverRevision;
      if (profile.pinEnabled === false) {
        // Suppression (parentale ou enfant) prévalant dès la reconnexion.
        state.pinEnabled = false;
        state.deviceVerifier = null;
        state.failures = 0;
        state.lockedUntil = 0;
      } else {
        // Une rotation distante rend l'ancien vérificateur hors ligne obsolète.
        // Le nouveau matériel ne sera réinstallé qu'après une vérification en ligne
        // réussie du nouveau PIN via unlock().
        state.pinEnabled = true;
        state.deviceVerifier = null;
        state.failures = 0;
        state.lockedUntil = 0;
      }
      try {
        await save();
      } catch (error) {
        // Ne jamais avancer la révision en mémoire après un échec : le même snapshot
        // doit pouvoir être rejoué. Le cache courant reste néanmoins révoqué (fail-closed).
        state.appliedPinRevision = previousRevision;
        state.deviceVerifier = null;
        state.failures = 0;
        state.lockedUntil = 0;
        state.pinEnabled = profile.pinEnabled !== false;
        throw error;
      }
      return { applied: true, pinEnabled: state.pinEnabled };
    },

    captureOperationContext() {
      return Object.freeze({ profileId, profileContextVersion: contextVersion, capturedAt: now() });
    },

    switchContext() {
      contextVersion += 1;
      cache = null;
      return contextVersion;
    }
  });
}

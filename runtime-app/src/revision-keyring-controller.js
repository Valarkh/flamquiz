import { canonicalize } from "../../prototype-local/m153-quiz-completion/src/canonical.js";
import { assertRevisionKeyring } from "../../runtime/src/revision-keyring.js";
import { purgeCachedRevisionResolutions, revalidateRevisionCaches } from "./revision-cache.js";

export const REVISION_KEYRING_STORAGE_KEY = "flamquiz.revision-keyring.v1";

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function createRevisionKeyringController({
  storage,
  fetchKeyring,
  legacyPublicKey = null,
  staticKeyring = null,
  cryptoPort = globalThis.crypto,
  now = () => new Date()
}) {
  if (typeof fetchKeyring !== "function") throw new TypeError("fetchKeyring is required");
  if (!storage || typeof storage.getItem !== "function" || typeof storage.setItem !== "function"
    || typeof storage.removeItem !== "function") throw new TypeError("persistent storage is required");
  let current = null;
  let currentVersion = 0;
  let disabled = false;
  let disabledReason = null;
  let syncPromise = null;

  function status() {
    return {
      mode: disabled ? "disabled" : current?.kind || "unconfigured",
      keyringVersion: currentVersion,
      disabled,
      reason: disabledReason
    };
  }

  function verificationOptions() {
    if (disabled) {
      const error = new Error(disabledReason || "revision keyring is disabled");
      error.code = "REVISION_KEYRING_DISABLED";
      error.retryable = false;
      throw error;
    }
    if (current?.kind === "keyring") return { keyring: current.keyring };
    if (current?.kind === "legacy") return { publicKey: current.publicKey };
    return {};
  }

  function persist(value) {
    try {
      storage?.setItem(REVISION_KEYRING_STORAGE_KEY, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  }

  function disable(reason, version = currentVersion) {
    disabled = true;
    disabledReason = reason;
    current = null;
    currentVersion = Math.max(currentVersion, version);
    purgeCachedRevisionResolutions(storage);
    persist({ version: 1, state: "disabled", keyringVersion: currentVersion, reason });
    return { status: "disabled", reason };
  }

  async function readPersisted() {
    let envelope;
    try {
      const raw = storage?.getItem(REVISION_KEYRING_STORAGE_KEY);
      if (!raw) return null;
      envelope = JSON.parse(raw);
    } catch {
      return { invalid: true };
    }
    if (!isRecord(envelope) || envelope.version !== 1 || !Number.isSafeInteger(envelope.keyringVersion)
      || envelope.keyringVersion < 0) return { invalid: true };
    if (envelope.state === "disabled" && typeof envelope.reason === "string") {
      return { disabled: true, version: envelope.keyringVersion, reason: envelope.reason };
    }
    if (envelope.state !== "active" || envelope.keyringVersion < 1 || !isRecord(envelope.keyring)) {
      return { invalid: true };
    }
    try {
      const keyring = await assertRevisionKeyring(envelope.keyring, { cryptoPort });
      if (keyring.keyringVersion !== envelope.keyringVersion) return { invalid: true };
      return { keyring };
    } catch {
      return { invalid: true };
    }
  }

  async function accept(candidate, { fresh = false } = {}) {
    let keyring;
    try {
      keyring = await assertRevisionKeyring(candidate, { cryptoPort });
    } catch {
      return disable("keyring_invalid");
    }
    if (disabled) {
      if (!fresh || keyring.keyringVersion <= currentVersion) return { status: "disabled", reason: disabledReason };
    } else if (current?.kind === "keyring") {
      if (keyring.keyringVersion < currentVersion) return { status: "stale", keyringVersion: currentVersion };
      if (keyring.keyringVersion === currentVersion) {
        if (canonicalize(keyring) === canonicalize(current.keyring)) {
          revalidateRevisionCaches(storage, keyring, now());
          return { status: "unchanged", keyringVersion: currentVersion };
        }
        return disable("keyring_conflict", keyring.keyringVersion);
      }
    } else if (keyring.keyringVersion <= currentVersion) {
      return { status: "stale", keyringVersion: currentVersion };
    }
    current = { kind: "keyring", keyring };
    currentVersion = keyring.keyringVersion;
    disabled = false;
    disabledReason = null;
    if (!persist({ version: 1, state: "active", keyringVersion: currentVersion, keyring })) {
      return disable("keyring_persistence_unavailable", currentVersion);
    }
    revalidateRevisionCaches(storage, keyring, now());
    return { status: "accepted", keyringVersion: currentVersion };
  }

  async function doSynchronize() {
    let fresh;
    try {
      fresh = await fetchKeyring();
    } catch (error) {
      if (error?.code === "NETWORK_UNAVAILABLE") {
        return { status: disabled ? "disabled" : "unavailable", reason: disabledReason };
      }
      return disable("keyring_fetch_invalid");
    }
    if (fresh === null) {
      if (disabled) return { status: "disabled", reason: disabledReason };
      if (currentVersion > 0 || current?.kind === "keyring") return disable("keyring_removed");
      return { status: current?.kind === "legacy" ? "legacy" : "unconfigured" };
    }
    return await accept(fresh, { fresh: true });
  }

  function synchronize() {
    if (!syncPromise) {
      syncPromise = doSynchronize().finally(() => { syncPromise = null; });
    }
    return syncPromise;
  }

  async function initialize() {
    const persisted = await readPersisted();
    let staticCandidate = null;
    let staticInvalid = false;
    if (staticKeyring !== null) {
      try { staticCandidate = await assertRevisionKeyring(staticKeyring, { cryptoPort }); }
      catch { staticInvalid = true; }
    }
    if (persisted?.disabled) {
      disable(persisted.reason, persisted.version);
    } else if (persisted?.invalid || staticInvalid) {
      disable("local_keyring_invalid", Math.max(persisted?.keyring?.keyringVersion || 0, staticCandidate?.keyringVersion || 0));
    } else {
      const candidates = [persisted?.keyring, staticCandidate].filter(Boolean);
      candidates.sort((left, right) => right.keyringVersion - left.keyringVersion);
      const selected = candidates[0];
      const conflict = candidates.some(candidate => candidate.keyringVersion === selected?.keyringVersion
        && canonicalize(candidate) !== canonicalize(selected));
      if (conflict) disable("keyring_conflict", selected.keyringVersion);
      else if (selected) await accept(selected);
      else if (legacyPublicKey) current = { kind: "legacy", publicKey: legacyPublicKey };
    }
    await synchronize();
    return status();
  }

  return Object.freeze({
    initialize,
    synchronize,
    status,
    verificationOptions,
    get enabled() { return !disabled && current !== null; },
    get keyringVersion() { return currentVersion; }
  });
}

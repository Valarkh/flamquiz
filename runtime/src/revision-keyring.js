import { MAX_REVISION_OFFLINE_GRANT_MS } from "./revision-contract.js";

export const REVISION_KEYRING_CONTRACT_VERSION = 1;
export const REVISION_KEYRING_STATUSES = Object.freeze(["active", "previous", "retired", "revoked"]);

const SHA256 = /^[a-f0-9]{64}$/;
const BASE64URL = /^[A-Za-z0-9_-]+$/;
const KEY_FIELDS = ["keyId", "publicKey", "status", "activatedAt", "retiredAt", "acceptUntil", "revokedAt"];

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function exactKeys(value, keys) {
  return isRecord(value) && Object.keys(value).length === keys.length
    && Object.keys(value).every(key => keys.includes(key));
}

function assert(condition, message) {
  if (!condition) throw new TypeError(message);
}

function isoValue(value) {
  if (typeof value !== "string") return null;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString() === value ? date : null;
}

function decodeBase64Url(value) {
  assert(typeof value === "string" && value.length > 0 && value.length <= 4096 && BASE64URL.test(value), "invalid revision key encoding");
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(base64 + "=".repeat((4 - base64.length % 4) % 4));
  return Uint8Array.from(binary, character => character.charCodeAt(0));
}

function hex(bytes) {
  return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, "0")).join("");
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function validDateOrder(entry) {
  const activatedAt = isoValue(entry.activatedAt);
  if (!activatedAt) return false;
  if (entry.status === "active") {
    return entry.retiredAt === null && entry.acceptUntil === null && entry.revokedAt === null;
  }
  const retiredAt = isoValue(entry.retiredAt);
  if (!retiredAt || retiredAt <= activatedAt) return false;
  if (entry.status === "previous") {
    const acceptUntil = isoValue(entry.acceptUntil);
    return entry.revokedAt === null && acceptUntil && acceptUntil > retiredAt
      && acceptUntil.getTime() - retiredAt.getTime() <= MAX_REVISION_OFFLINE_GRANT_MS;
  }
  if (entry.status === "retired") {
    return entry.acceptUntil === entry.retiredAt && entry.revokedAt === null;
  }
  if (entry.status === "revoked") {
    const revokedAt = isoValue(entry.revokedAt);
    return entry.acceptUntil === null && revokedAt && revokedAt >= activatedAt;
  }
  return false;
}

export function parseRevisionKeyring(input, { allowPrivateKey = false } = {}) {
  assert(exactKeys(input, ["contractVersion", "keyringVersion", "activeKeyId", "keys"]), "invalid revision keyring structure");
  assert(input.contractVersion === REVISION_KEYRING_CONTRACT_VERSION, "unsupported revision keyring contract");
  assert(Number.isSafeInteger(input.keyringVersion) && input.keyringVersion > 0, "invalid revision keyring version");
  assert(typeof input.activeKeyId === "string" && SHA256.test(input.activeKeyId), "invalid active revision key id");
  assert(Array.isArray(input.keys) && input.keys.length > 0 && input.keys.length <= 16, "invalid revision keyring keys");
  const keyIds = new Set();
  const publicKeys = new Set();
  let activeCount = 0;
  for (const entry of input.keys) {
    const fields = allowPrivateKey && entry?.status === "active" ? [...KEY_FIELDS, "privateKey"] : KEY_FIELDS;
    assert(exactKeys(entry, fields), "invalid revision keyring entry");
    assert(typeof entry.keyId === "string" && SHA256.test(entry.keyId), "invalid revision key id");
    assert(!keyIds.has(entry.keyId) && !publicKeys.has(entry.publicKey), "duplicate revision key");
    decodeBase64Url(entry.publicKey);
    assert(REVISION_KEYRING_STATUSES.includes(entry.status), "invalid revision key status");
    assert(validDateOrder(entry), "invalid revision key dates");
    if (allowPrivateKey && entry.status === "active") decodeBase64Url(entry.privateKey);
    keyIds.add(entry.keyId);
    publicKeys.add(entry.publicKey);
    if (entry.status === "active") activeCount += 1;
  }
  assert(activeCount === 1, "revision keyring requires exactly one active key");
  const active = input.keys.find(entry => entry.status === "active");
  assert(active.keyId === input.activeKeyId, "active revision key id mismatch");
  return clone(input);
}

export function publicRevisionKeyring(input) {
  const parsed = parseRevisionKeyring(input, { allowPrivateKey: true });
  return parseRevisionKeyring({
    contractVersion: parsed.contractVersion,
    keyringVersion: parsed.keyringVersion,
    activeKeyId: parsed.activeKeyId,
    keys: parsed.keys.map(entry => {
      const { privateKey: _privateKey, ...publicEntry } = entry;
      return publicEntry;
    })
  });
}

export async function assertRevisionKeyring(input, { cryptoPort = globalThis.crypto } = {}) {
  const parsed = parseRevisionKeyring(input);
  assert(cryptoPort?.subtle, "Web Crypto is unavailable");
  for (const entry of parsed.keys) {
    const bytes = decodeBase64Url(entry.publicKey);
    await cryptoPort.subtle.importKey("spki", bytes, { name: "Ed25519" }, false, ["verify"]);
    const keyId = hex(await cryptoPort.subtle.digest("SHA-256", bytes));
    assert(keyId === entry.keyId, "revision keyring key id mismatch");
  }
  return parsed;
}

export function revisionKeyringGrantKey(input, grant, now = new Date()) {
  try {
    const keyring = parseRevisionKeyring(input);
    const nowDate = now instanceof Date ? now : new Date(now);
    const issuedAt = isoValue(grant?.issuedAt);
    if (!Number.isFinite(nowDate.getTime()) || !issuedAt || typeof grant?.keyId !== "string") {
      return { ok: false, status: "invalid", reason: "invalid_time" };
    }
    const entry = keyring.keys.find(candidate => candidate.keyId === grant.keyId);
    if (!entry) return { ok: false, status: "invalid", reason: "key_unknown" };
    if (entry.status === "revoked") return { ok: false, status: "invalid", reason: "key_revoked" };
    if (entry.status === "retired") return { ok: false, status: "invalid", reason: "key_retired" };
    const activatedAt = isoValue(entry.activatedAt);
    if (issuedAt < activatedAt) return { ok: false, status: "invalid", reason: "key_not_active_at_issuance" };
    if (entry.retiredAt !== null) {
      const retiredAt = isoValue(entry.retiredAt);
      if (issuedAt >= retiredAt) return { ok: false, status: "invalid", reason: "key_retired_at_issuance" };
    }
    if (entry.status === "previous") {
      const acceptUntil = isoValue(entry.acceptUntil);
      if (nowDate >= acceptUntil) return { ok: false, status: "expired", reason: "key_acceptance_expired" };
    }
    return { ok: true, publicKey: entry.publicKey, keyId: entry.keyId, keyringVersion: keyring.keyringVersion };
  } catch {
    return { ok: false, status: "invalid", reason: "keyring_invalid" };
  }
}

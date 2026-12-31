import test from "node:test";
import assert from "node:assert/strict";
import { createHash, generateKeyPairSync, webcrypto } from "node:crypto";
import { createRevisionKeyringController, REVISION_KEYRING_STORAGE_KEY } from "../../src/revision-keyring-controller.js";
import {
  readCachedRevisionResolution, writeCachedRevisionResolution, REVISION_CACHE_PREFIX, REVISION_PENDING_PREFIX
} from "../../src/revision-cache.js";
import { publicRevisionKeyring } from "../../../runtime/src/revision-keyring.js";

const T0 = "2026-12-31T12:00:00.000Z";
const T1 = "2026-12-31T12:10:00.000Z";
const T2 = "2026-12-31T12:40:00.000Z";
const EXPIRES = "2026-12-31T13:00:00.000Z";

class MemoryStorage {
  constructor() { this.values = new Map(); }
  get length() { return this.values.size; }
  key(index) { return [...this.values.keys()][index] ?? null; }
  getItem(key) { return this.values.has(key) ? this.values.get(key) : null; }
  setItem(key, value) { this.values.set(key, String(value)); }
  removeItem(key) { this.values.delete(key); }
}

function makePair() {
  const pair = generateKeyPairSync("ed25519");
  const privateKey = pair.privateKey.export({ format: "der", type: "pkcs8" }).toString("base64url");
  const publicKey = pair.publicKey.export({ format: "der", type: "spki" }).toString("base64url");
  const keyId = createHash("sha256").update(Buffer.from(publicKey, "base64url")).digest("hex");
  return { privateKey, publicKey, keyId };
}

function entry(pair, status, dates = {}, withPrivate = false) {
  return {
    keyId: pair.keyId,
    publicKey: pair.publicKey,
    status,
    activatedAt: dates.activatedAt || T0,
    retiredAt: dates.retiredAt ?? null,
    acceptUntil: dates.acceptUntil ?? null,
    revokedAt: dates.revokedAt ?? null,
    ...(withPrivate ? { privateKey: pair.privateKey } : {})
  };
}

function serverKeyring(version, active, others = []) {
  return {
    contractVersion: 1,
    keyringVersion: version,
    activeKeyId: active.keyId,
    keys: [entry(active, "active", {}, true), ...others]
  };
}

const oldPair = makePair();
const newPair = makePair();
const thirdPair = makePair();
const oldPrevious = entry(oldPair, "previous", { retiredAt: T1, acceptUntil: T2 });
const oldRetired = entry(oldPair, "retired", { retiredAt: T1, acceptUntil: T1 });
const publicV1 = publicRevisionKeyring(serverKeyring(1, oldPair));
const publicV2 = publicRevisionKeyring(serverKeyring(2, newPair, [oldPrevious]));
const publicV3 = publicRevisionKeyring(serverKeyring(3, newPair, [oldRetired]));
const publicV4 = publicRevisionKeyring(serverKeyring(4, thirdPair, [
  oldRetired,
  entry(newPair, "revoked", { retiredAt: T1, revokedAt: T1 })
]));

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function remoteController(storage, remote, { staticKeyring = null, legacyPublicKey = null } = {}) {
  return createRevisionKeyringController({
    storage,
    staticKeyring,
    legacyPublicKey,
    cryptoPort: webcrypto,
    now: () => new Date(T1),
    fetchKeyring: async () => {
      remote.calls += 1;
      if (remote.offline) {
        const error = new Error("offline");
        error.code = "NETWORK_UNAVAILABLE";
        throw error;
      }
      return clone(remote.value);
    }
  });
}

function request(suffix = "one") {
  return {
    source: { quizId: `personal-source-${suffix}`, quizVersion: "v1" },
    questionId: "q1",
    questionVersion: "v1"
  };
}

function resolution(pair, issuedAt = T0) {
  return {
    offlineAuthorization: {
      payload: { keyId: pair.keyId, issuedAt, expiresAt: EXPIRES }
    }
  };
}

function putCache(storage, profileId, pair, suffix = "one") {
  const req = request(suffix);
  assert.equal(writeCachedRevisionResolution(storage, profileId, req, resolution(pair), 1), true);
  return req;
}

function persisted(storage) {
  return JSON.parse(storage.getItem(REVISION_KEYRING_STORAGE_KEY));
}

function assertNoPrivate(storage, pairs) {
  const serialized = JSON.stringify(Object.fromEntries(storage.values));
  for (const pair of pairs) assert.equal(serialized.includes(pair.privateKey), false);
}

test("M181 controller — le mode legacy reste utilisable tant que le serveur n’a pas de trousseau", async () => {
  const storage = new MemoryStorage();
  const remote = { value: null, offline: false, calls: 0 };
  const controller = remoteController(storage, remote, { legacyPublicKey: oldPair.publicKey });
  await controller.initialize();
  assert.equal(controller.status().mode, "legacy");
  assert.equal(controller.enabled, true);
  assert.deepEqual(controller.verificationOptions(), { publicKey: oldPair.publicKey });
  assert.equal(storage.getItem(REVISION_KEYRING_STORAGE_KEY), null);
});

test("M181 controller — rotation normale, caches isolés et ancien statique incapable de revenir en arrière", async () => {
  const storage = new MemoryStorage();
  const remote = { value: publicV1, offline: false, calls: 0 };
  const controller = remoteController(storage, remote, { staticKeyring: publicV1 });
  await controller.initialize();
  const requestA = putCache(storage, "profile-a", oldPair, "a");
  const requestB = putCache(storage, "profile-b", oldPair, "b");
  const unknownRequest = putCache(storage, "profile-b", thirdPair, "unknown");

  remote.value = publicV2;
  assert.equal((await controller.synchronize()).status, "accepted");
  assert.equal(controller.keyringVersion, 2);
  assert.ok(readCachedRevisionResolution(storage, "profile-a", requestA));
  assert.ok(readCachedRevisionResolution(storage, "profile-b", requestB));
  assert.equal(readCachedRevisionResolution(storage, "profile-b", unknownRequest), null);
  assert.equal(persisted(storage).state, "active");
  assertNoPrivate(storage, [oldPair, newPair, thirdPair]);

  remote.offline = true;
  const restarted = remoteController(storage, remote, { staticKeyring: publicV1 });
  await restarted.initialize();
  assert.equal(restarted.status().mode, "keyring");
  assert.equal(restarted.keyringVersion, 2);
  assert.ok(readCachedRevisionResolution(storage, "profile-a", requestA));
  remote.offline = false;
  remote.value = publicV1;
  assert.equal((await restarted.synchronize()).status, "stale");
  assert.equal(restarted.keyringVersion, 2);
  assert.equal(restarted.verificationOptions().keyring.keyringVersion, 2);
});

test("M181 controller — conflit de version et tombstone survivent au redémarrage", async () => {
  const storage = new MemoryStorage();
  const remote = { value: publicV2, offline: false, calls: 0 };
  const controller = remoteController(storage, remote, { staticKeyring: publicV2 });
  await controller.initialize();
  const cached = putCache(storage, "profile-a", oldPair);
  const conflict = publicRevisionKeyring(serverKeyring(2, thirdPair, [oldPrevious]));
  remote.value = conflict;
  assert.equal((await controller.synchronize()).status, "disabled");
  assert.equal(controller.status().reason, "keyring_conflict");
  assert.equal(readCachedRevisionResolution(storage, "profile-a", cached), null);
  assert.throws(() => controller.verificationOptions(), error => error.code === "REVISION_KEYRING_DISABLED");
  assert.equal(persisted(storage).state, "disabled");
  assert.equal(persisted(storage).keyringVersion, 2);

  remote.offline = true;
  const restarted = remoteController(storage, remote, { staticKeyring: publicV1, legacyPublicKey: oldPair.publicKey });
  await restarted.initialize();
  assert.equal(restarted.status().mode, "disabled");
  assert.equal(restarted.keyringVersion, 2);
  remote.offline = false;
  remote.value = publicV2;
  assert.equal((await restarted.synchronize()).status, "disabled");
  remote.value = publicV3;
  assert.equal((await restarted.synchronize()).status, "accepted");
  assert.equal(restarted.keyringVersion, 3);
  assert.equal(restarted.enabled, true);
  assertNoPrivate(storage, [oldPair, newPair, thirdPair]);
});

test("M181 controller — coupure puis révocation fraîche : purge sélective sans toucher au pending", async () => {
  const storage = new MemoryStorage();
  const remote = { value: publicV2, offline: false, calls: 0 };
  const controller = remoteController(storage, remote, { staticKeyring: publicV2 });
  await controller.initialize();
  const oldRequest = putCache(storage, "profile-a", oldPair, "old");
  const revokedRequest = putCache(storage, "profile-b", newPair, "revoked");
  const validRequest = putCache(storage, "profile-c", thirdPair, "valid");
  const pendingKey = REVISION_PENDING_PREFIX + "profile-a";
  storage.setItem(pendingKey, "pending-intact");

  remote.offline = true;
  assert.equal((await controller.synchronize()).status, "unavailable");
  assert.ok(readCachedRevisionResolution(storage, "profile-a", oldRequest));
  assert.ok(readCachedRevisionResolution(storage, "profile-b", revokedRequest));
  remote.offline = false;
  remote.value = publicV4;
  assert.equal((await controller.synchronize()).status, "accepted");
  assert.equal(readCachedRevisionResolution(storage, "profile-a", oldRequest), null);
  assert.equal(readCachedRevisionResolution(storage, "profile-b", revokedRequest), null);
  assert.ok(readCachedRevisionResolution(storage, "profile-c", validRequest));
  assert.equal(storage.getItem(pendingKey), "pending-intact");
  assert.ok(storage.getItem(REVISION_CACHE_PREFIX + "profile-c"));
  assertNoPrivate(storage, [oldPair, newPair, thirdPair]);
});

test("M181 controller — une réponse fraîche invalide interdit le repli legacy après redémarrage", async () => {
  const storage = new MemoryStorage();
  const remote = { value: null, offline: false, calls: 0 };
  const controller = remoteController(storage, remote, { legacyPublicKey: oldPair.publicKey });
  await controller.initialize();
  const cached = putCache(storage, "profile-a", oldPair);
  const invalid = clone(publicV1);
  invalid.keys[0].keyId = "0".repeat(64);
  invalid.activeKeyId = invalid.keys[0].keyId;
  remote.value = invalid;
  assert.equal((await controller.synchronize()).status, "disabled");
  assert.equal(readCachedRevisionResolution(storage, "profile-a", cached), null);

  remote.offline = true;
  const restarted = remoteController(storage, remote, { legacyPublicKey: oldPair.publicKey, staticKeyring: publicV1 });
  await restarted.initialize();
  assert.equal(restarted.status().mode, "disabled");
  assert.throws(() => restarted.verificationOptions(), error => error.code === "REVISION_KEYRING_DISABLED");
  remote.offline = false;
  remote.value = null;
  assert.equal((await restarted.synchronize()).status, "disabled");
  remote.value = publicV1;
  assert.equal((await restarted.synchronize()).status, "accepted");
  assert.equal(restarted.enabled, true);
});

test("M181 controller — les synchronisations concurrentes sont coalescées", async () => {
  const storage = new MemoryStorage();
  let release;
  let calls = 0;
  const gate = new Promise(resolve => { release = resolve; });
  const controller = createRevisionKeyringController({
    storage,
    staticKeyring: publicV1,
    cryptoPort: webcrypto,
    fetchKeyring: async () => { calls += 1; await gate; return publicV2; }
  });
  const initializing = controller.initialize();
  const first = controller.synchronize();
  const second = controller.synchronize();
  assert.strictEqual(first, second);
  release();
  await initializing;
  await Promise.all([first, second]);
  assert.equal(calls, 1);
  assert.equal(controller.keyringVersion, 2);
});

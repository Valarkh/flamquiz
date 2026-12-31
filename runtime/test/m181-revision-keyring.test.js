import test from "node:test";
import assert from "node:assert/strict";
import { createHash, generateKeyPairSync, webcrypto } from "node:crypto";
import { createRevisionOfflineSigner } from "../../backend/src/revision-offline.js";
import { parseRuntimeConfig } from "../src/config.js";
import {
  assertRevisionKeyring, parseRevisionKeyring, publicRevisionKeyring, revisionKeyringGrantKey
} from "../src/revision-keyring.js";

const T0 = "2026-12-31T12:00:00.000Z";
const T1 = "2026-12-31T12:10:00.000Z";
const T2 = "2026-12-31T12:40:00.000Z";

function makePair() {
  const pair = generateKeyPairSync("ed25519");
  const privateKey = pair.privateKey.export({ format: "der", type: "pkcs8" }).toString("base64url");
  const publicKey = pair.publicKey.export({ format: "der", type: "spki" }).toString("base64url");
  const keyId = createHash("sha256").update(Buffer.from(publicKey, "base64url")).digest("hex");
  return { privateKey, publicKey, keyId };
}

function entry(pair, status = "active", dates = {}, withPrivate = false) {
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
const v1 = serverKeyring(1, oldPair);
const publicV1 = publicRevisionKeyring(v1);
const previous = entry(oldPair, "previous", { retiredAt: T1, acceptUntil: T2 });
const v2 = serverKeyring(2, newPair, [previous]);
const publicV2 = publicRevisionKeyring(v2);

const configInput = {
  schemaVersion: 1,
  api: { baseUrl: "https://api.example.test" },
  supabase: { url: "https://project.supabase.co", anonKey: "sb_publishable_test_key-123456789" },
  ai: { provider: "unconfigured" }
};

test("M181 L1 — le trousseau public est strict, cryptographiquement vérifié et sans clé privée", async () => {
  const parsed = await assertRevisionKeyring(publicV1, { cryptoPort: webcrypto });
  assert.equal(parsed.keyringVersion, 1);
  assert.equal(JSON.stringify(parsed).includes(oldPair.privateKey), false);
  assert.equal(JSON.stringify(publicRevisionKeyring(v2)).includes(oldPair.privateKey), false);
  assert.equal(JSON.stringify(publicRevisionKeyring(v2)).includes(newPair.privateKey), false);
  const config = parseRuntimeConfig({ ...configInput, revisionResources: { keyring: publicV1 } });
  assert.equal(config.revisionResources.keyring.activeKeyId, oldPair.keyId);
  assert.equal(Object.isFrozen(config.revisionResources), true);
  assert.throws(() => parseRuntimeConfig({ ...configInput, revisionResources: { keyring: v1 } }), /privateKey|forbidden|entry/);
  const wrongId = structuredClone(publicV1);
  wrongId.keys[0].keyId = "0".repeat(64);
  wrongId.activeKeyId = wrongId.keys[0].keyId;
  await assert.rejects(() => assertRevisionKeyring(wrongId, { cryptoPort: webcrypto }), /key id mismatch/);
});

test("M181 L1 — les configurations incohérentes et les graces implicites ou excessives sont refusées", () => {
  assert.throws(() => createRevisionOfflineSigner({ privateKey: oldPair.privateKey, keyring: v1 }), /mutually exclusive/);
  const mismatched = structuredClone(v1);
  mismatched.keys[0].privateKey = newPair.privateKey;
  assert.throws(() => createRevisionOfflineSigner({ keyring: mismatched }), /differ|invalid revision keyring/);
  const duplicate = structuredClone(publicV2);
  duplicate.keys[1] = { ...duplicate.keys[1], keyId: duplicate.keys[0].keyId };
  assert.throws(() => parseRevisionKeyring(duplicate), /duplicate/);
  const excessive = structuredClone(publicV2);
  excessive.keys[1].acceptUntil = "2027-01-02T12:10:00.000Z";
  assert.throws(() => parseRevisionKeyring(excessive), /dates/);
  const implicit = structuredClone(publicV2);
  implicit.keys[1].status = "retired";
  implicit.keys[1].acceptUntil = null;
  assert.throws(() => parseRevisionKeyring(implicit), /dates/);
  const unknownField = structuredClone(publicV1);
  unknownField.keys[0].privateKey = oldPair.privateKey;
  assert.throws(() => parseRevisionKeyring(unknownField), /entry/);
});

test("M181 L1 — la sélection distingue active, previous, retired, revoked et unknown", () => {
  const grant = { keyId: oldPair.keyId, issuedAt: T0 };
  assert.equal(revisionKeyringGrantKey(publicV2, grant, new Date(T1)).ok, true);
  const expired = revisionKeyringGrantKey(publicV2, grant, new Date(T2));
  assert.deepEqual(expired, { ok: false, status: "expired", reason: "key_acceptance_expired" });
  const retiredV3 = publicRevisionKeyring(serverKeyring(3, newPair, [
    entry(oldPair, "retired", { retiredAt: T1, acceptUntil: T1 })
  ]));
  assert.equal(revisionKeyringGrantKey(retiredV3, grant, new Date(T1)).reason, "key_retired");
  const revokedV4 = publicRevisionKeyring(serverKeyring(4, newPair, [
    entry(oldPair, "revoked", { retiredAt: T1, revokedAt: T1 })
  ]));
  assert.equal(revisionKeyringGrantKey(revokedV4, grant, new Date(T1)).reason, "key_revoked");
  assert.equal(revisionKeyringGrantKey(publicV2, { ...grant, keyId: "0".repeat(64) }, new Date(T1)).reason, "key_unknown");
  assert.equal(revisionKeyringGrantKey(publicV2, { ...grant, issuedAt: "2026-12-31T11:59:59.000Z" }, new Date(T1)).reason, "key_not_active_at_issuance");
  assert.equal(revisionKeyringGrantKey(publicV2, { ...grant, issuedAt: T1 }, new Date(T1)).reason, "key_retired_at_issuance");
});

test("M181 L1 — le signer versionné refuse une clé pas encore active et préserve le signer legacy", () => {
  const future = structuredClone(v1);
  future.keys[0].activatedAt = "2027-01-01T00:00:00.000Z";
  const signer = createRevisionOfflineSigner({ keyring: future, now: () => new Date(T0) });
  assert.throws(() => signer.issue({}), error => error.code === "REVISION_SIGNING_KEY_NOT_ACTIVE");
  const legacy = createRevisionOfflineSigner({ privateKey: oldPair.privateKey });
  assert.equal(legacy.publicKey, oldPair.publicKey);
  assert.equal(legacy.keyId, oldPair.keyId);
  assert.equal(legacy.publicKeyring, null);
  assert.equal(legacy.keyringVersion, null);
});

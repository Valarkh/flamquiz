// M165.1.1 — L1 : garde de cohérence des révisions de snapshots (DEC-035).
import test from "node:test";
import assert from "node:assert/strict";
import { resolveSnapshotApplication, snapshotGuardError, validateServerSnapshot } from "../src/snapshot-guard.js";
import { webcrypto, createHash } from "node:crypto";
import { hashCanonical } from "../../prototype-local/m153-quiz-completion/src/canonical.js";

const snap = (revision, payloadHash) => ({ revision, payloadHash });

test("L1 guard : snapshot initial accepté, plus récent accepté", () => {
  assert.deepEqual(resolveSnapshotApplication(null, snap(1, "a")), { apply: true, reason: "initial" });
  assert.deepEqual(resolveSnapshotApplication(snap(1, "a"), snap(2, "b")), { apply: true, reason: "newer" });
});

test("L1 guard : un ancien snapshot ne remplace jamais un plus récent", () => {
  assert.deepEqual(resolveSnapshotApplication(snap(5, "b"), snap(4, "a")), { apply: false, reason: "stale" });
  assert.deepEqual(resolveSnapshotApplication(snap(5, "b"), snap(1, "a")), { apply: false, reason: "stale" });
});

test("L1 guard : à révision identique, même hash = identique, hash différent = conflit", () => {
  assert.deepEqual(resolveSnapshotApplication(snap(5, "a"), snap(5, "a")), { apply: false, reason: "identical" });
  assert.deepEqual(resolveSnapshotApplication(snap(5, "a"), snap(5, "b")), { apply: false, reason: "conflict" });
  const error = snapshotGuardError({ apply: false, reason: "conflict" });
  assert.equal(error.code, "SNAPSHOT_CONFLICT");
});

test("L1 guard : entrées invalides refusées sans exception", () => {
  assert.deepEqual(resolveSnapshotApplication(snap(1, "a"), null), { apply: false, reason: "invalid" });
  assert.deepEqual(resolveSnapshotApplication(snap(1, "a"), { revision: -1 }), { apply: false, reason: "invalid" });
  assert.deepEqual(resolveSnapshotApplication(snap(1, "a"), { revision: 1.5 }), { apply: false, reason: "invalid" });
  assert.deepEqual(resolveSnapshotApplication({}, snap(2, "b")), { apply: true, reason: "initial" });
});

const snapshotHashPort = { async sha256(value) { return createHash("sha256").update(value, "utf8").digest("hex"); } };
async function makeM153Snapshot(scope) {
  const data = { familyId: scope.familyId, profileId: scope.profileId, history: [], rewardEvents: [], conflicts: [], projection: {}, progression: { schemaVersion: 1 } };
  const snapshot = { source: "server", familyId: scope.familyId, profileId: scope.profileId, revision: 4, data, payloadHash: "" };
  snapshot.payloadHash = await hashCanonical(snapshotHashPort, { familyId: snapshot.familyId, profileId: snapshot.profileId, revision: snapshot.revision, data });
  return snapshot;
}
test("L1 guard : snapshot serveur vérifie scope externe, scope interne et digest", async () => {
  const scope = { familyId: "11111111-1111-4111-8111-111111111111", profileId: "22222222-2222-4222-8222-222222222222" };
  const snapshot = await makeM153Snapshot(scope);
  assert.equal((await validateServerSnapshot(snapshot, scope, webcrypto)).payloadHash, snapshot.payloadHash);
  const foreignData = structuredClone(snapshot);
  foreignData.data.profileId = "55555555-5555-4555-8555-555555555555";
  foreignData.payloadHash = await hashCanonical(snapshotHashPort, { familyId: foreignData.familyId, profileId: foreignData.profileId, revision: foreignData.revision, data: foreignData.data });
  await assert.rejects(() => validateServerSnapshot(foreignData, scope, webcrypto), error => error?.code === "SERVER_RESPONSE_INVALID");
  const foreignEnvelope = structuredClone(snapshot);
  foreignEnvelope.profileId = "55555555-5555-4555-8555-555555555555";
  await assert.rejects(() => validateServerSnapshot(foreignEnvelope, scope, webcrypto), error => error?.code === "SERVER_RESPONSE_INVALID");
  const tampered = structuredClone(snapshot);
  tampered.data.history.push({ attemptId: "forged" });
  await assert.rejects(() => validateServerSnapshot(tampered, scope, webcrypto), error => error?.code === "SERVER_RESPONSE_INVALID");
});

// M165.1.1 — L1 : garde de cohérence des révisions de snapshots (DEC-035).
import test from "node:test";
import assert from "node:assert/strict";
import { resolveSnapshotApplication, snapshotGuardError } from "../src/snapshot-guard.js";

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

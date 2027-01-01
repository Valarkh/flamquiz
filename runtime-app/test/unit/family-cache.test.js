import test from "node:test";
import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
import { canonicalize } from "../../../prototype-local/m153-quiz-completion/src/canonical.js";
import {
  FAMILY_CACHE_PREFIX, readFamilyCache, writeFamilyCache, removeFamilyCache,
  resolveFamilyRefresh, createFamilyRefreshScheduler
} from "../../src/family-cache.js";

const USER_ID = "33333333-3333-4333-8333-333333333333";
const OTHER_USER_ID = "44444444-4444-4444-8444-444444444444";
const FAMILY_ID = "11111111-1111-4111-8111-111111111111";
const PROFILE_ID = "22222222-2222-4222-8222-222222222222";
const access = { kind: "adult", state: "adult_finalized" };

function memoryStorage(values = new Map()) {
  return {
    values,
    getItem: key => values.has(key) ? values.get(key) : null,
    setItem: (key, value) => { values.set(key, String(value)); },
    removeItem: key => { values.delete(key); }
  };
}

async function digest(value) {
  const bytes = await webcrypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, "0")).join("");
}

async function snapshot(revision = 1, displayName = "Alice") {
  const value = {
    source: "server",
    scope: { type: "family", familyId: FAMILY_ID },
    revision,
    data: {
      familyId: FAMILY_ID,
      profiles: [{
        profileId: PROFILE_ID,
        displayName,
        status: "active",
        createdAt: "2026-01-01T00:00:00.000Z",
        level: "6e",
        pinEnabled: false,
        pinRevision: 0
      }]
    },
    payloadHash: ""
  };
  value.payloadHash = await digest(canonicalize({ scope: value.scope, revision, data: value.data }));
  return value;
}

test("family cache round-trip is scoped by user and validates the payload hash", async () => {
  const storage = memoryStorage();
  const value = await snapshot();
  assert.equal(await writeFamilyCache(storage, USER_ID, value, access, { at: 10, cryptoImpl: webcrypto }), true);
  assert.ok(storage.getItem(FAMILY_CACHE_PREFIX + USER_ID));
  assert.deepEqual(await readFamilyCache(storage, USER_ID, { cryptoImpl: webcrypto }), { snapshot: value, access, at: 10 });
  assert.equal(await readFamilyCache(storage, OTHER_USER_ID, { cryptoImpl: webcrypto }), null);

  const envelope = JSON.parse(storage.getItem(FAMILY_CACHE_PREFIX + USER_ID));
  envelope.snapshot.data.profiles[0].displayName = "Modifié";
  storage.setItem(FAMILY_CACHE_PREFIX + USER_ID, JSON.stringify(envelope));
  assert.equal(await readFamilyCache(storage, USER_ID, { cryptoImpl: webcrypto }), null);
});

test("family cache rejects stale and conflicting snapshots", async () => {
  const storage = memoryStorage();
  const current = await snapshot(2, "Actuel");
  assert.equal(await writeFamilyCache(storage, USER_ID, current, access, { at: 20, cryptoImpl: webcrypto }), true);
  assert.equal(await writeFamilyCache(storage, USER_ID, await snapshot(1, "Ancien"), access, { at: 30, cryptoImpl: webcrypto }), false);
  assert.equal((await readFamilyCache(storage, USER_ID, { cryptoImpl: webcrypto })).snapshot.data.profiles[0].displayName, "Actuel");

  const conflict = await snapshot(2, "Conflit");
  assert.equal(await writeFamilyCache(storage, USER_ID, conflict, access, { at: 40, cryptoImpl: webcrypto }), false);
  assert.equal((await readFamilyCache(storage, USER_ID, { cryptoImpl: webcrypto })).snapshot.data.profiles[0].displayName, "Actuel");
});

test("family cache rejects invalid access and profiles and removes only the targeted user", async () => {
  const storage = memoryStorage();
  const value = await snapshot();
  assert.equal(await writeFamilyCache(storage, USER_ID, value, { kind: "child", state: "active" }, { cryptoImpl: webcrypto }), false);
  const invalid = await snapshot();
  invalid.data.profiles[0].pinRevision = -1;
  assert.equal(await writeFamilyCache(storage, USER_ID, invalid, access, { cryptoImpl: webcrypto }), false);
  assert.equal(await writeFamilyCache(storage, USER_ID, value, access, { at: 10, cryptoImpl: webcrypto }), true);
  assert.equal(await writeFamilyCache(storage, OTHER_USER_ID, value, access, { at: 10, cryptoImpl: webcrypto }), true);
  assert.equal(removeFamilyCache(storage, USER_ID), true);
  assert.equal(await readFamilyCache(storage, USER_ID, { cryptoImpl: webcrypto }), null);
  assert.ok(await readFamilyCache(storage, OTHER_USER_ID, { cryptoImpl: webcrypto }));
});

test("family cache preserves guest access across a restart", async () => {
  const storage = memoryStorage();
  const guestAccess = { kind: "guest", state: "guest_active" };
  const value = await snapshot();
  assert.equal(await writeFamilyCache(storage, USER_ID, value, guestAccess, { at: 10, cryptoImpl: webcrypto }), true);
  const restartedStorage = memoryStorage(storage.values);
  const restored = await readFamilyCache(restartedStorage, USER_ID, { cryptoImpl: webcrypto });
  assert.deepEqual(restored.access, guestAccess);
  assert.deepEqual(restored.snapshot, value);
});

test("family refresh applies newer and identical server snapshots", async () => {
  const current = await snapshot(2, "Actuel");
  const newer = await snapshot(3, "Serveur");
  const guestAccess = { kind: "guest", state: "guest_active" };
  const newerOutcome = resolveFamilyRefresh({
    snapshot: current,
    access: guestAccess,
    familyFromCache: true,
    response: { snapshot: newer, access },
    preserveCacheOnStale: true
  });
  assert.equal(newerOutcome.decision.reason, "newer");
  assert.equal(newerOutcome.snapshot, newer);
  assert.equal(newerOutcome.access, access);
  assert.equal(newerOutcome.familyFromCache, false);
  assert.equal(newerOutcome.persist, true);
  assert.equal(newerOutcome.error, null);

  const identicalOutcome = resolveFamilyRefresh({
    snapshot: current,
    access: guestAccess,
    familyFromCache: true,
    response: { snapshot: current, access },
    preserveCacheOnStale: true
  });
  assert.equal(identicalOutcome.decision.reason, "identical");
  assert.equal(identicalOutcome.snapshot, current);
  assert.equal(identicalOutcome.access, access);
  assert.equal(identicalOutcome.familyFromCache, false);
  assert.equal(identicalOutcome.persist, true);
});

test("family refresh preserves cached state for stale responses and conflicts when requested", async () => {
  const current = await snapshot(2, "Actuel");
  const stale = await snapshot(1, "Ancien");
  const guestAccess = { kind: "guest", state: "guest_active" };
  const preserved = resolveFamilyRefresh({
    snapshot: current,
    access: guestAccess,
    familyFromCache: true,
    response: { snapshot: stale, access },
    preserveCacheOnStale: true
  });
  assert.equal(preserved.decision.reason, "stale");
  assert.equal(preserved.snapshot, current);
  assert.equal(preserved.access, guestAccess);
  assert.equal(preserved.familyFromCache, true);
  assert.equal(preserved.persist, false);
  assert.equal(preserved.error, null);

  const compatible = resolveFamilyRefresh({
    snapshot: current,
    access: guestAccess,
    familyFromCache: true,
    response: { snapshot: stale, access }
  });
  assert.equal(compatible.snapshot, current);
  assert.equal(compatible.access, access);
  assert.equal(compatible.familyFromCache, false);
  assert.equal(compatible.persist, true);

  const conflict = resolveFamilyRefresh({
    snapshot: current,
    access: guestAccess,
    familyFromCache: true,
    response: { snapshot: await snapshot(2, "Conflit"), access },
    preserveCacheOnStale: true
  });
  assert.equal(conflict.decision.reason, "conflict");
  assert.equal(conflict.snapshot, current);
  assert.equal(conflict.access, guestAccess);
  assert.equal(conflict.familyFromCache, true);
  assert.equal(conflict.persist, false);
  assert.equal(conflict.error.code, "SNAPSHOT_CONFLICT");

  const compatibleConflict = resolveFamilyRefresh({
    snapshot: current,
    access: guestAccess,
    familyFromCache: true,
    response: { snapshot: await snapshot(2, "Conflit"), access }
  });
  assert.equal(compatibleConflict.snapshot, current);
  assert.equal(compatibleConflict.access, access);
  assert.equal(compatibleConflict.familyFromCache, true);
  assert.equal(compatibleConflict.persist, false);
  assert.equal(compatibleConflict.error.code, "SNAPSHOT_CONFLICT");
});

test("family refresh scheduler deduplicates calls and clears pending state", async () => {
  let calls = 0;
  let release;
  const schedule = createFamilyRefreshScheduler(() => {
    calls += 1;
    if (calls === 1) return new Promise(resolve => { release = resolve; });
    return Promise.resolve("second");
  });
  const first = schedule();
  assert.equal(schedule(), first);
  await Promise.resolve();
  assert.equal(calls, 1);
  release("first");
  assert.equal(await first, "first");
  assert.equal(await schedule(), "second");
  assert.equal(calls, 2);

  let attempts = 0;
  const scheduleFailure = createFamilyRefreshScheduler(async () => {
    attempts += 1;
    if (attempts === 1) throw new Error("unavailable");
    return "recovered";
  });
  await assert.rejects(scheduleFailure(), /unavailable/);
  assert.equal(await scheduleFailure(), "recovered");
  assert.equal(attempts, 2);
});

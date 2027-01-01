import test from "node:test";
import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
import { canonicalize } from "../../../prototype-local/m153-quiz-completion/src/canonical.js";
import {
  FAMILY_CACHE_PREFIX, readFamilyCache, writeFamilyCache, removeFamilyCache,
  resolveFamilyRefresh, createFamilyRefreshScheduler, applyFamilyDeletionsToSnapshot,
  purgeFamilyCacheDeletions, familyDeletionRevision
} from "../../src/family-cache.js";
import { PROFILE_DELETION_STORAGE_PREFIX, writeLocalProfileDeletion } from "../../../runtime/src/profile-deletion.js";

const USER_ID = "33333333-3333-4333-8333-333333333333";
const OTHER_USER_ID = "44444444-4444-4444-8444-444444444444";
const FAMILY_ID = "11111111-1111-4111-8111-111111111111";
const PROFILE_ID = "22222222-2222-4222-8222-222222222222";
const SIBLING_PROFILE_ID = "55555555-5555-4555-8555-555555555555";
const access = { kind: "adult", state: "adult_finalized" };

function memoryStorage(values = new Map()) {
  return {
    values,
    get length() { return values.size; },
    key: index => [...values.keys()][index] ?? null,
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

async function resign(value) {
  value.payloadHash = await digest(canonicalize({ scope: value.scope, revision: value.revision, data: value.data }));
  return value;
}

async function withSibling(value) {
  value.data.profiles.push({
    ...value.data.profiles[0],
    profileId: SIBLING_PROFILE_ID,
    displayName: "Bob"
  });
  return await resign(value);
}

function deletion(revision = 5) {
  return {
    deletionId: "66666666-6666-4666-8666-666666666666",
    familyId: FAMILY_ID,
    profileId: PROFILE_ID,
    familyRevision: revision,
    deletedAt: "2027-01-01T00:00:00.000Z"
  };
}

function deletionKey() {
  return PROFILE_DELETION_STORAGE_PREFIX + encodeURIComponent(FAMILY_ID) + "." + encodeURIComponent(PROFILE_ID);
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

test("M190 family cache filters deletions at read and write boundaries without losing the sibling", async () => {
  const storage = memoryStorage();
  const original = await withSibling(await snapshot(2));
  assert.equal(await writeFamilyCache(storage, USER_ID, original, access, { at: 10, cryptoImpl: webcrypto }), true);
  assert.equal(writeLocalProfileDeletion(storage, deletion(5)), true);

  const restored = await readFamilyCache(storage, USER_ID, { cryptoImpl: webcrypto });
  assert.equal(restored.snapshot.revision, 2);
  assert.deepEqual(restored.snapshot.data.profiles.map(profile => profile.profileId), [SIBLING_PROFILE_ID]);
  assert.deepEqual(restored.access, access);
  assert.ok(JSON.parse(storage.getItem(FAMILY_CACHE_PREFIX + USER_ID)).snapshot.data.profiles.some(profile => profile.profileId === PROFILE_ID));

  const purged = await purgeFamilyCacheDeletions(storage, USER_ID, { at: 20, cryptoImpl: webcrypto });
  assert.equal(purged.snapshot.revision, 2);
  const raw = JSON.parse(storage.getItem(FAMILY_CACHE_PREFIX + USER_ID));
  assert.deepEqual(raw.snapshot.data.profiles.map(profile => profile.profileId), [SIBLING_PROFILE_ID]);
  assert.deepEqual((await readFamilyCache(memoryStorage(storage.values), USER_ID, { cryptoImpl: webcrypto })).snapshot, raw.snapshot);

  const otherUser = memoryStorage(storage.values);
  const late = await withSibling(await snapshot(3, "Tardif"));
  assert.equal(await writeFamilyCache(otherUser, OTHER_USER_ID, late, access, { at: 30, cryptoImpl: webcrypto }), false);
  assert.equal(otherUser.getItem(FAMILY_CACHE_PREFIX + OTHER_USER_ID), null);
  const fresh = await snapshot(5, "Serveur");
  fresh.data.profiles = [fresh.data.profiles[0] ? { ...fresh.data.profiles[0], profileId: SIBLING_PROFILE_ID, displayName: "Bob" } : null];
  await resign(fresh);
  assert.equal(await writeFamilyCache(otherUser, OTHER_USER_ID, fresh, access, { at: 30, cryptoImpl: webcrypto }), true);
  const written = JSON.parse(otherUser.getItem(FAMILY_CACHE_PREFIX + OTHER_USER_ID));
  assert.equal(written.snapshot.revision, 5);
  assert.deepEqual(written.snapshot.data.profiles.map(profile => profile.profileId), [SIBLING_PROFILE_ID]);
});

test("M190 family refresh never promotes a stale server response to the deletion revision", async () => {
  const current = await applyFamilyDeletionsToSnapshot(
    await withSibling(await snapshot(2)),
    [deletion(5)],
    { cryptoImpl: webcrypto }
  );
  const stale = await applyFamilyDeletionsToSnapshot(
    await withSibling(await snapshot(4, "Ancien")),
    [deletion(5)],
    { cryptoImpl: webcrypto }
  );
  assert.equal(stale.revision, 4);
  assert.equal(familyDeletionRevision([deletion(5)], FAMILY_ID), 5);
  const outcome = resolveFamilyRefresh({
    snapshot: current,
    access,
    familyFromCache: true,
    response: { snapshot: stale, access: { kind: "guest", state: "guest_active" } },
    preserveCacheOnStale: false,
    deletionRevision: 5
  });
  assert.equal(outcome.decision.reason, "stale");
  assert.equal(outcome.snapshot, current);
  assert.equal(outcome.access, access);
  assert.equal(outcome.familyFromCache, true);
  assert.equal(outcome.persist, false);

  const fresh = await snapshot(5, "Serveur");
  fresh.data.profiles = fresh.data.profiles.filter(profile => profile.profileId !== PROFILE_ID);
  fresh.data.profiles.push({ ...current.data.profiles[0] });
  await resign(fresh);
  const applied = resolveFamilyRefresh({
    snapshot: current,
    access,
    familyFromCache: true,
    response: { snapshot: fresh, access },
    deletionRevision: 5
  });
  assert.equal(applied.decision.reason, "newer");
  assert.equal(applied.snapshot, fresh);
  assert.equal(applied.persist, true);
});

test("M190 family cache fails closed on a malformed targeted tombstone", async () => {
  const storage = memoryStorage();
  const value = await withSibling(await snapshot(2));
  assert.equal(await writeFamilyCache(storage, USER_ID, value, access, { at: 10, cryptoImpl: webcrypto }), true);
  storage.setItem(deletionKey(), "{malformed");
  assert.equal(await readFamilyCache(storage, USER_ID, { cryptoImpl: webcrypto }), null);
  assert.equal(await writeFamilyCache(storage, USER_ID, value, access, { at: 20, cryptoImpl: webcrypto }), false);
  assert.equal(await purgeFamilyCacheDeletions(storage, USER_ID, { cryptoImpl: webcrypto }), null);
  assert.equal(storage.getItem(FAMILY_CACHE_PREFIX + USER_ID), null);
  assert.equal(storage.getItem(deletionKey()), "{malformed");
});

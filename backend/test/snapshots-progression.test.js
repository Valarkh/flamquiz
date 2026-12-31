// M165 — L1 backend : extension additive des snapshots (progression certifiée) sans casser l'existant.
import test from "node:test";
import assert from "node:assert/strict";
import { makeSnapshots, validateDec035Snapshot, validateHistoricalSnapshot, historicalState, hashPort } from "../src/snapshots.js";
import { hashCanonical } from "../../prototype-local/m153-quiz-completion/src/canonical.js";

const scope = { familyId: "11111111-1111-4111-8111-111111111111", profileId: "22222222-2222-4222-8222-222222222222" };

function rows({ withProgression = true } = {}) {
  return {
    revision: 3,
    projection: { completedQuizIds: ["quiz-1"], bestPercentByQuiz: { "quiz-1": 75 }, chapterAverages: { maths: 75 }, starsTotal: 2 },
    progression: withProgression ? {
      schemaVersion: 1,
      badgeBasis: "current",
      metrics: { quiz: 1, days: 1, perfect: 0, up: 0, stars: 2, rev: 0, explored: 0, maths: 0, fr: 0, mastered: 0 },
      eligibleBadges: [],
      acquiredBadges: ["q1"],
      badges: ["q1"],
      flame: { currentStreak: 0, lostDays: 0, lastActivityDay: "2026-12-28", activeToday: true },
      currentProgress: { explored: 0, maths: 0, fr: 0, mastered: 0 },
      lessons: []
    } : undefined,
    history: [],
    rewardEvents: [],
    conflicts: []
  };
}

test("L1 snapshots : la progression certifiée est additive, les 4 champs de projection sont intacts", async () => {
  const state = { familyId: scope.familyId, profileId: scope.profileId, revision: 3, history: [], rewardEvents: [], conflicts: [], projection: rows().projection };
  const { dec035, m153 } = await makeSnapshots(state, rows());
  assert.deepEqual(m153.data.projection, rows().projection, "projection historique inchangée");
  assert.equal(m153.data.progression.metrics.quiz, 1);
  assert.deepEqual(m153.data.progression.badges, ["q1"]);
  assert.deepEqual(dec035.data.projection, rows().projection);
  assert.equal(dec035.data.progression.badgeBasis, "current");
  // Les validateurs existants acceptent le champ additionnel et vérifient le digest.
  await validateHistoricalSnapshot(m153, scope);
  await validateDec035Snapshot(dec035, scope);
});

test("L1 snapshots : sans progression, le format historique est strictement préservé", async () => {
  const state = { familyId: scope.familyId, profileId: scope.profileId, revision: 3, history: [], rewardEvents: [], conflicts: [], projection: rows().projection };
  const { m153, dec035 } = await makeSnapshots(state, rows({ withProgression: false }));
  assert.equal(Object.hasOwn(m153.data, "progression"), false, "pas de clé progression ajoutée");
  assert.deepEqual(Object.keys(m153.data).sort(), ["conflicts", "familyId", "history", "profileId", "projection", "rewardEvents"]);
  await validateHistoricalSnapshot(m153, scope);
  await validateDec035Snapshot(dec035, scope);
});

test("L1 snapshots : historicalState porte la progression des rows", () => {
  const state = historicalState(scope, 3, rows());
  assert.equal(state.progression.metrics.quiz, 1);
  assert.deepEqual(state.projection, rows().projection);
});
test("L1 snapshots : scope interne DEC-035 vérifié même si le digest étranger est recalculé", async () => {
  const state = { familyId: scope.familyId, profileId: scope.profileId, revision: 3, history: [], rewardEvents: [], conflicts: [], projection: rows().projection };
  const { dec035 } = await makeSnapshots(state, rows());
  for (const [field, foreignId] of [
    ["familyId", "33333333-3333-4333-8333-333333333333"],
    ["profileId", "55555555-5555-4555-8555-555555555555"]
  ]) {
    const forged = structuredClone(dec035);
    forged.data[field] = foreignId;
    forged.payloadHash = await hashCanonical(hashPort, { scope: forged.scope, revision: forged.revision, data: forged.data });
    await assert.rejects(() => validateDec035Snapshot(forged, scope),
      error => error?.status === 403 && error?.code === "SNAPSHOT_FOREIGN");
  }
});


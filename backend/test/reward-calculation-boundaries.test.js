import test from "node:test";
import assert from "node:assert/strict";
import { calculateRewardStars } from "../src/completions.js";

test("the 75 percent threshold is inclusive and the point below it is not rewarded", () => {
  assert.deepEqual(calculateRewardStars({
    percent: 74.99, earnedPoints: 749, previousBestEarnedPoints: 749
  }), { stars: 1, recordBonus: false, newRecord: false });
  assert.deepEqual(calculateRewardStars({
    percent: 75, earnedPoints: 750, previousBestEarnedPoints: 749
  }), { stars: 3, recordBonus: true, newRecord: true });
});

test("a first attempt never receives a record bonus when no previous best exists", () => {
  assert.deepEqual(calculateRewardStars({
    percent: 100, earnedPoints: 8, previousBestEarnedPoints: null
  }), { stars: 2, recordBonus: false, newRecord: false });
});

test("matching the previous best is not a new record", () => {
  assert.deepEqual(calculateRewardStars({
    percent: 75, earnedPoints: 6, previousBestEarnedPoints: 6
  }), { stars: 2, recordBonus: false, newRecord: false });
});

test("a lower score still receives the daily star but no record bonus", () => {
  assert.deepEqual(calculateRewardStars({
    percent: 0, earnedPoints: 0, previousBestEarnedPoints: 1
  }), { stars: 1, recordBonus: false, newRecord: false });
});

test("a bonus quiz never grants stars or a record, even when its score is higher", () => {
  assert.deepEqual(calculateRewardStars({
    bonus: true, percent: 100, earnedPoints: 10, previousBestEarnedPoints: 1
  }), { stars: 0, recordBonus: false, newRecord: false });
});

test("a previously granted daily reward suppresses all stars but preserves record detection", () => {
  assert.deepEqual(calculateRewardStars({
    dailyRewardAlreadyGranted: true,
    percent: 100,
    earnedPoints: 10,
    previousBestEarnedPoints: 9
  }), { stars: 0, recordBonus: false, newRecord: true });
});

test("invalid percentages, fractional scores and negative previous bests are rejected", () => {
  for (const percent of [-0.01, 100.01, Number.NaN, Number.POSITIVE_INFINITY]) {
    assert.throws(() => calculateRewardStars({
      percent, earnedPoints: 1, previousBestEarnedPoints: null
    }), error => error?.code === "INVALID_REWARD_INPUT");
  }
  for (const earnedPoints of [-1, 1.5, Number.NaN, Number.MAX_SAFE_INTEGER + 1]) {
    assert.throws(() => calculateRewardStars({
      percent: 50, earnedPoints, previousBestEarnedPoints: null
    }), error => error?.code === "INVALID_REWARD_INPUT");
  }
  assert.throws(() => calculateRewardStars({
    percent: 50, earnedPoints: 1, previousBestEarnedPoints: -1
  }), error => error?.code === "INVALID_REWARD_INPUT");
  assert.throws(() => calculateRewardStars({
    percent: 50, earnedPoints: 1, previousBestEarnedPoints: 1.5
  }), error => error?.code === "INVALID_REWARD_INPUT");
});

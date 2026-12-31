import test from "node:test";
import assert from "node:assert/strict";
import { calculateRewardStars } from "../src/completions.js";

test("75 percent and record boundaries grant no automatic reward", () => {
  assert.deepEqual(calculateRewardStars({ percent: 74.99, earnedPoints: 749, previousBestEarnedPoints: 749 }), { stars: 0, recordBonus: false, newRecord: false });
  assert.deepEqual(calculateRewardStars({ percent: 75, earnedPoints: 750, previousBestEarnedPoints: 749 }), { stars: 0, recordBonus: false, newRecord: true });
});
test("first attempt never receives record bonus without previous best", () => {
  assert.deepEqual(calculateRewardStars({ percent: 100, earnedPoints: 8, previousBestEarnedPoints: null }), { stars: 0, recordBonus: false, newRecord: false });
});
test("matching previous best is not a new record", () => {
  assert.deepEqual(calculateRewardStars({ percent: 75, earnedPoints: 6, previousBestEarnedPoints: 6 }), { stars: 0, recordBonus: false, newRecord: false });
});
test("lower score grants no star and no record", () => {
  assert.deepEqual(calculateRewardStars({ percent: 0, earnedPoints: 0, previousBestEarnedPoints: 1 }), { stars: 0, recordBonus: false, newRecord: false });
});
test("bonus quiz never grants stars or a record", () => {
  assert.deepEqual(calculateRewardStars({ bonus: true, percent: 100, earnedPoints: 10, previousBestEarnedPoints: 1 }), { stars: 0, recordBonus: false, newRecord: false });
});
test("previously granted daily reward preserves historical record detection without stars", () => {
  assert.deepEqual(calculateRewardStars({ dailyRewardAlreadyGranted: true, percent: 100, earnedPoints: 10, previousBestEarnedPoints: 9 }), { stars: 0, recordBonus: false, newRecord: true });
});
test("invalid percentages, fractional scores and negative previous bests are rejected", () => {
  for (const percent of [-0.01, 100.01, Number.NaN, Number.POSITIVE_INFINITY]) assert.throws(() => calculateRewardStars({ percent, earnedPoints: 1, previousBestEarnedPoints: null }), e => e?.code === "INVALID_REWARD_INPUT");
  for (const earnedPoints of [-1, 1.5, Number.NaN, Number.MAX_SAFE_INTEGER + 1]) assert.throws(() => calculateRewardStars({ percent: 50, earnedPoints, previousBestEarnedPoints: null }), e => e?.code === "INVALID_REWARD_INPUT");
  assert.throws(() => calculateRewardStars({ percent: 50, earnedPoints: 1, previousBestEarnedPoints: -1 }), e => e?.code === "INVALID_REWARD_INPUT");
  assert.throws(() => calculateRewardStars({ percent: 50, earnedPoints: 1, previousBestEarnedPoints: 1.5 }), e => e?.code === "INVALID_REWARD_INPUT");
});

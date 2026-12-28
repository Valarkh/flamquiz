import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateRewardStars } from '../src/completions.js';

test('first eligible quiz attempt awards one daily star and the 75 percent bonus, not a record bonus', () => {
  assert.deepEqual(calculateRewardStars({
    percent: 100,
    earnedPoints: 8,
    previousBestEarnedPoints: null
  }), { stars: 2, recordBonus: false, newRecord: false });
});

test('a second attempt for the same quiz on the same reward day awards no additional stars', () => {
  assert.deepEqual(calculateRewardStars({
    percent: 100,
    earnedPoints: 8,
    previousBestEarnedPoints: 6,
    dailyRewardAlreadyGranted: true
  }), { stars: 0, recordBonus: false, newRecord: true });
});

test('a new record on a later reward day earns the record bonus', () => {
  assert.deepEqual(calculateRewardStars({
    percent: 90,
    earnedPoints: 9,
    previousBestEarnedPoints: 8
  }), { stars: 3, recordBonus: true, newRecord: true });
});

test('a non-record score at or above 75 percent earns only the daily and threshold stars', () => {
  assert.deepEqual(calculateRewardStars({
    percent: 80,
    earnedPoints: 8,
    previousBestEarnedPoints: 9
  }), { stars: 2, recordBonus: false, newRecord: false });
});

test('a new record below 75 percent earns the daily and record stars', () => {
  assert.deepEqual(calculateRewardStars({
    percent: 50,
    earnedPoints: 5,
    previousBestEarnedPoints: 4
  }), { stars: 2, recordBonus: true, newRecord: true });
});

test('bonus quizzes never award stars or record bonuses', () => {
  assert.deepEqual(calculateRewardStars({
    bonus: true,
    percent: 100,
    earnedPoints: 8,
    previousBestEarnedPoints: 2
  }), { stars: 0, recordBonus: false, newRecord: false });
});

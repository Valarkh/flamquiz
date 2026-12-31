import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateRewardStars } from '../src/completions.js';

test('a first perfect attempt grants no automatic star and is not a record', () => {
  assert.deepEqual(calculateRewardStars({
    percent: 100,
    earnedPoints: 8,
    previousBestEarnedPoints: null
  }), { stars: 0, recordBonus: false, newRecord: false });
});

test('a repeated attempt grants no star but preserves historical record detection', () => {
  assert.deepEqual(calculateRewardStars({
    percent: 100,
    earnedPoints: 8,
    previousBestEarnedPoints: 6,
    dailyRewardAlreadyGranted: true
  }), { stars: 0, recordBonus: false, newRecord: true });
});

test('a new record grants no record reward', () => {
  assert.deepEqual(calculateRewardStars({
    percent: 90,
    earnedPoints: 9,
    previousBestEarnedPoints: 8
  }), { stars: 0, recordBonus: false, newRecord: true });
});

test('a non-record score grants no star', () => {
  assert.deepEqual(calculateRewardStars({
    percent: 80,
    earnedPoints: 8,
    previousBestEarnedPoints: 9
  }), { stars: 0, recordBonus: false, newRecord: false });
});

test('a new record below 75 percent grants no star', () => {
  assert.deepEqual(calculateRewardStars({
    percent: 50,
    earnedPoints: 5,
    previousBestEarnedPoints: 4
  }), { stars: 0, recordBonus: false, newRecord: true });
});

test('bonus quizzes grant no star and preserve bonus record exclusion', () => {
  assert.deepEqual(calculateRewardStars({
    bonus: true,
    percent: 100,
    earnedPoints: 8,
    previousBestEarnedPoints: 2
  }), { stars: 0, recordBonus: false, newRecord: false });
});

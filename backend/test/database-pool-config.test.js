import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveDatabasePoolMax } from '../src/db.js';

test('database pool defaults to the legacy value for VPS compatibility', () => {
  assert.equal(resolveDatabasePoolMax({}), 12);
});

test('database pool accepts a conservative Hostinger value', () => {
  assert.equal(resolveDatabasePoolMax({ DATABASE_POOL_MAX: '3' }), 3);
});

test('database pool accepts the supported upper bound', () => {
  assert.equal(resolveDatabasePoolMax({ DATABASE_POOL_MAX: '12' }), 12);
});

test('database pool rejects zero, negative, fractional and excessive values', () => {
  for (const DATABASE_POOL_MAX of ['0', '-1', '1.5', '13', 'NaN', 'Infinity']) {
    assert.throws(
      () => resolveDatabasePoolMax({ DATABASE_POOL_MAX }),
      /DATABASE_POOL_MAX must be an integer between 1 and 12/
    );
  }
});

test('database pool rejects empty strings only by using the legacy default', () => {
  assert.equal(resolveDatabasePoolMax({ DATABASE_POOL_MAX: '' }), 12);
});

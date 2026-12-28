import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_REVISION, revisionFromClient, revisionFromDatabase } from '../src/db.js';

test('DEC-035 client revisions accept only non-negative safe integer numbers', () => {
  assert.equal(revisionFromClient(0), 0);
  assert.equal(revisionFromClient(12), 12);
  for (const value of ['1', '01', 1.5, -1, Number.MAX_SAFE_INTEGER + 1, null, undefined]) {
    assert.throws(() => revisionFromClient(value), { code: 'INVALID_OPERATION' });
  }
});

test('database BIGINT conversion is explicit and bounded', () => {
  assert.equal(revisionFromDatabase(0n), 0);
  assert.equal(revisionFromDatabase('12'), 12);
  assert.equal(revisionFromDatabase(BigInt(MAX_REVISION)), MAX_REVISION);
  assert.throws(() => revisionFromDatabase('-1'));
  assert.throws(() => revisionFromDatabase('01'));
  assert.throws(() => revisionFromDatabase(String(MAX_REVISION + 1)));
  assert.throws(() => revisionFromDatabase('1.0'));
});

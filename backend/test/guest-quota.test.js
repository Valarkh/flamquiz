import test from 'node:test';
import assert from 'node:assert/strict';
import { guestCreditView } from '../src/guest-quota.js';

const row = {
  granted_units: 3,
  debited_units: 1,
  reserved_units: 1,
  state: 'active',
  transfer_intent_id: null,
  transferred_at: null
};

test('B2 L1 guest credit is total, server-computed and reserves without debiting', () => {
  assert.deepEqual(guestCreditView(row, true), {
    kind: 'guest_total',
    periodKey: 'total',
    grantedUnits: 3,
    debitedUnits: 1,
    reservedUnits: 1,
    availableUnits: 1,
    generationInProgress: true,
    transfer: { state: 'active', intentId: null, transferredAt: null }
  });
});

test('B2 L1 transfer view preserves the exact balance and legacy overage never creates credit', () => {
  const transferredAt = new Date('2026-12-29T10:00:00.000Z');
  const view = guestCreditView({
    ...row,
    debited_units: 2,
    reserved_units: 0,
    state: 'transferred',
    transfer_intent_id: '11111111-1111-4111-8111-111111111111',
    transferred_at: transferredAt
  });
  assert.equal(view.availableUnits, 1);
  assert.equal(view.debitedUnits, 2);
  assert.equal(view.reservedUnits, 0);
  assert.deepEqual(view.transfer, {
    state: 'transferred',
    intentId: '11111111-1111-4111-8111-111111111111',
    transferredAt: '2026-12-29T10:00:00.000Z'
  });
  const legacy = guestCreditView({ ...row, granted_units: 5, debited_units: 5, reserved_units: 0 });
  assert.equal(legacy.availableUnits, 0, 'historical overage is absorbed without new rights');
});

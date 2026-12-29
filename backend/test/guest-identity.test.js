import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assertAdultPrincipal,
  assertGuestPrincipal,
  hasRealEmailConfirmationProof,
  normalizeEmail,
  readSessionClaims
} from '../src/auth.js';

function token(payload) {
  return `eyJhbGciOiJub25lIn0.${Buffer.from(JSON.stringify(payload)).toString('base64url')}.signature`;
}

const sessionId = '11111111-1111-4111-8111-111111111111';
const otherSessionId = '22222222-2222-4222-8222-222222222222';

test('B1 L1 session claims distinguish anonymous, password and email OTP proofs', () => {
  assert.deepEqual(readSessionClaims(token({ session_id: sessionId, is_anonymous: true, amr: [{ method: 'anonymous' }] })), {
    sessionId,
    tokenIsAnonymous: true,
    authMethods: ['anonymous']
  });
  assert.deepEqual(readSessionClaims(token({ session_id: sessionId, is_anonymous: false, amr: [{ method: 'otp' }] })), {
    sessionId,
    tokenIsAnonymous: false,
    authMethods: ['otp']
  });
  assert.throws(() => readSessionClaims(token({ is_anonymous: false })), error => error.code === 'SESSION_INVALID');
});

test('B1 L1 email normalization is strict and stable', () => {
  assert.equal(normalizeEmail(' Parent@Example.Test '), 'parent@example.test');
  for (const value of ['', 'not-an-email', 'a@b', null, 42, 'a @example.test']) {
    assert.throws(() => normalizeEmail(value), error => error.code === 'INVALID_OPERATION');
  }
});

test('B1 L1 real conversion proof requires confirmed identity, OTP and a new session', () => {
  const intent = { email: 'parent@example.test', original_session_id: sessionId };
  const valid = {
    user: { is_anonymous: false, email: 'Parent@Example.Test', email_confirmed_at: '2026-12-29T00:00:00Z' },
    tokenIsAnonymous: false,
    authMethods: ['otp'],
    sessionId: otherSessionId
  };
  assert.equal(hasRealEmailConfirmationProof(valid, intent), true);
  assert.equal(hasRealEmailConfirmationProof({ ...valid, user: { ...valid.user, is_anonymous: true } }, intent), false);
  assert.equal(hasRealEmailConfirmationProof({ ...valid, user: { ...valid.user, email_confirmed_at: null } }, intent), false);
  assert.equal(hasRealEmailConfirmationProof({ ...valid, user: { ...valid.user, email: 'other@example.test' } }, intent), false);
  assert.equal(hasRealEmailConfirmationProof({ ...valid, tokenIsAnonymous: true }, intent), false);
  assert.equal(hasRealEmailConfirmationProof({ ...valid, authMethods: ['password'] }, intent), false);
  assert.equal(hasRealEmailConfirmationProof({ ...valid, sessionId }, intent), false);
});

test('B1 L1 guest and adult guards are not interchangeable', () => {
  const guest = { kind: 'guest', state: 'guest_active', tokenIsAnonymous: true };
  const adult = { kind: 'adult', state: 'adult_finalized', tokenIsAnonymous: false };
  assert.doesNotThrow(() => assertGuestPrincipal(guest));
  assert.doesNotThrow(() => assertAdultPrincipal(adult));
  assert.throws(() => assertAdultPrincipal(guest), error => error.code === 'ADULT_REQUIRED');
  assert.throws(() => assertGuestPrincipal(adult), error => error.code === 'GUEST_REQUIRED');
  assert.throws(() => assertAdultPrincipal({ ...adult, tokenIsAnonymous: true }), error => error.code === 'ADULT_REAUTH_REQUIRED');
});

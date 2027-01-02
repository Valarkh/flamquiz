import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import {
  checkPinPolicy, lockDurationMs, derivePinHash, verifyPinHash,
  MAX_FAILURES_BEFORE_LOCK, BASE_LOCK_MS, MAX_LOCK_MS
} from '../src/pin.js';

const PEPPER = 'test-only-pepper-m160-0123456789';

test('politique PIN : 4 à 6 chiffres uniquement', () => {
  for (const valid of ['1234', '123456', '0000', '999999']) {
    assert.doesNotThrow(() => checkPinPolicy(valid));
  }
  for (const invalid of ['123', '1234567', '12a4', '', '    ', '１２３４', null, 1234, '12 4']) {
    assert.throws(() => checkPinPolicy(invalid), /4 to 6 digits/);
  }
});

test('verrouillage serveur : 30 s après 5 échecs puis progressif plafonné à 15 min', () => {
  assert.equal(MAX_FAILURES_BEFORE_LOCK, 5);
  assert.equal(BASE_LOCK_MS, 30_000);
  for (const n of [0, 1, 4]) assert.equal(lockDurationMs(n), 0);
  assert.equal(lockDurationMs(5), 30_000);
  assert.equal(lockDurationMs(6), 60_000);
  assert.equal(lockDurationMs(7), 120_000);
  assert.equal(lockDurationMs(8), 240_000);
  assert.equal(lockDurationMs(9), 480_000);
  assert.equal(lockDurationMs(10), 900_000);
  assert.equal(lockDurationMs(11), MAX_LOCK_MS);
  assert.equal(lockDurationMs(50), MAX_LOCK_MS);
});

test('scrypt : dérivation et vérification correctes, sel unique', async () => {
  const salt = randomBytes(16).toString('hex');
  const hash = await derivePinHash('1234', salt, PEPPER);
  assert.match(hash, /^[a-f0-9]{128}$/);
  assert.equal(await verifyPinHash('1234', salt, hash, PEPPER), true);
  assert.equal(await verifyPinHash('9999', salt, hash, PEPPER), false);
  const otherSalt = randomBytes(16).toString('hex');
  const otherHash = await derivePinHash('1234', otherSalt, PEPPER);
  assert.notEqual(hash, otherHash);
  assert.equal(await verifyPinHash('1234', otherSalt, hash, PEPPER), false);
});

test('scrypt : le pepper serveur change le vérificateur (matériel local distinct)', async () => {
  const salt = randomBytes(16).toString('hex');
  const serverHash = await derivePinHash('1234', salt, PEPPER);
  const localHash = await derivePinHash('1234', salt);
  assert.notEqual(serverHash, localHash);
  assert.equal(await verifyPinHash('1234', salt, serverHash), false);
  assert.equal(await verifyPinHash('1234', salt, localHash), true);
});

test('vérification robuste : sel ou hash invalides ne provoquent pas de fuite', async () => {
  assert.equal(await verifyPinHash('1234', 'zz', 'aa', PEPPER), false);
  assert.equal(await verifyPinHash('1234', randomBytes(16).toString('hex'), '', PEPPER), false);
  assert.equal(await verifyPinHash('1234', randomBytes(16).toString('hex'), 'abcd', PEPPER), false);
});

test('aucun PIN brut dans les artefacts dérivés', async () => {
  const salt = randomBytes(16).toString('hex');
  const hash = await derivePinHash('2468', salt, PEPPER);
  const artefacts = JSON.stringify({ salt, hash });
  // La recherche d'une sous-chaîne brute dans de l'hexadécimal aléatoire est probabiliste :
  // une collision de quatre caractères pouvait faire échouer le test sans fuite réelle.
  assert.deepEqual(Object.keys(JSON.parse(artefacts)).sort(), ['hash', 'salt']);
  assert.notEqual(salt, '2468');
  assert.notEqual(hash, '2468');
  assert.equal(artefacts.includes('"2468"'), false);
});

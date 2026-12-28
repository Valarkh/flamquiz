import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { revisionFromClient, revisionFromDatabase } from './db.js';
import { assert, HttpError } from './http.js';
import { lockActiveSession } from './auth.js';

const scrypt = promisify(scryptCallback);

export const PIN_PATTERN = /^[0-9]{4,6}$/;
export const MAX_FAILURES_BEFORE_LOCK = 5;
export const BASE_LOCK_MS = 30_000;
export const MAX_LOCK_MS = 15 * 60_000;
export const PARENTAL_CONFIRMATION = 'CONFIRM-SUPPRESSION-PIN';

const SCRYPT_OPTIONS = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const KEYLEN = 64;
const SALT_BYTES = 16;

export function checkPinPolicy(pin) {
  assert(typeof pin === 'string' && PIN_PATTERN.test(pin), 400, 'PIN_POLICY_INVALID', 'PIN must be 4 to 6 digits');
}

export function lockDurationMs(failedAttempts) {
  const n = Math.max(0, Math.floor(Number(failedAttempts) || 0));
  if (n < MAX_FAILURES_BEFORE_LOCK) return 0;
  return Math.min(BASE_LOCK_MS * 2 ** (n - MAX_FAILURES_BEFORE_LOCK), MAX_LOCK_MS);
}

export async function derivePinHash(pin, saltHex, pepper = '') {
  checkPinPolicy(pin);
  assert(typeof saltHex === 'string' && /^[a-f0-9]{32}$/.test(saltHex), 400, 'PIN_SALT_INVALID', 'invalid salt');
  const derived = await scrypt(String(pin) + String(pepper), Buffer.from(saltHex, 'hex'), KEYLEN, SCRYPT_OPTIONS);
  return Buffer.from(derived).toString('hex');
}

export async function verifyPinHash(pin, saltHex, expectedHex, pepper = '') {
  try {
    const actual = Buffer.from(await derivePinHash(pin, saltHex, pepper), 'hex');
    const expected = Buffer.from(String(expectedHex || ''), 'hex');
    return actual.length === expected.length && expected.length > 0 && timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

export function createPinService({ sql, pepper = '', reauthParent = null }) {
  function requireConfigured() {
    assert(typeof pepper === 'string' && pepper.length >= 16, 503, 'PIN_NOT_CONFIGURED', 'PIN service requires a server-side pepper');
  }

  async function lockAndLoad(tx, principal, baseRevision, { cas = true } = {}) {
    await lockActiveSession(tx, principal);
    const aggregates = await tx`
      select revision from flamquiz.profile_aggregates
      where family_id = ${principal.familyId} and profile_id = ${principal.profileId}
      for update
    `;
    assert(aggregates[0], 404, 'PROFILE_NOT_FOUND', 'profile aggregate not found');
    const current = revisionFromDatabase(aggregates[0].revision);
    if (cas) {
      const base = revisionFromClient(baseRevision);
      assert(base === current, 409, 'PIN_REVISION_CONFLICT', 'profile state is stale; refresh before mutation', {
        details: { baseRevision: base, currentRevision: current }
      });
    }
    const credentials = await tx`
      select pin_enabled, verifier_salt, verifier_hash, verifier_version, failed_attempts, locked_until
      from flamquiz.profile_pin_credentials
      where family_id = ${principal.familyId} and profile_id = ${principal.profileId}
      for update
    `;
    return { current, credential: credentials[0] || null };
  }

  async function incrementAggregate(tx, principal, current) {
    const next = current + 1;
    assert(Number.isSafeInteger(next), 507, 'REVISION_EXHAUSTED', 'profile revision limit reached');
    const cas = await tx`
      update flamquiz.profile_aggregates set revision = ${next}, updated_at = now()
      where family_id = ${principal.familyId} and profile_id = ${principal.profileId} and revision = ${current}
      returning revision
    `;
    assert(cas.length === 1, 409, 'PIN_REVISION_CAS_FAILED', 'profile revision changed during PIN mutation');
    return next;
  }

  // Ne lève jamais d'exception : retourne un résultat pour que la transaction des
  // compteurs d'échecs puisse ÊTRE VALIDÉE (sinon sql.begin annule tout au throw).
  // L'erreur HTTP est levée par l'appelant APRÈS la fin de la transaction.
  async function checkPinAcceptance(tx, principal, credential, pin) {
    const now = Date.now();
    const lockedUntil = credential.locked_until ? new Date(credential.locked_until).getTime() : 0;
    if (lockedUntil > now) {
      return {
        ok: false,
        error: new HttpError(423, 'PIN_LOCKED', 'too many attempts; retry later', {
          details: { retryAfter: Math.ceil((lockedUntil - now) / 1000) }
        })
      };
    }
    const accepted = await verifyPinHash(pin, credential.verifier_salt, credential.verifier_hash, pepper);
    if (accepted) {
      await tx`
        update flamquiz.profile_pin_credentials set failed_attempts = 0, locked_until = null, updated_at = now()
        where family_id = ${principal.familyId} and profile_id = ${principal.profileId}
      `;
      return { ok: true };
    }
    const failures = Number(credential.failed_attempts || 0) + 1;
    const duration = lockDurationMs(failures);
    const locked = duration > 0 ? new Date(now + duration) : null;
    await tx`
      update flamquiz.profile_pin_credentials
      set failed_attempts = ${failures}, locked_until = ${locked}, updated_at = now()
      where family_id = ${principal.familyId} and profile_id = ${principal.profileId}
    `;
    if (locked) {
      return {
        ok: false,
        error: new HttpError(423, 'PIN_LOCKED', 'too many attempts; retry later', {
          details: { retryAfter: Math.ceil(duration / 1000) }
        })
      };
    }
    return { ok: false, error: new HttpError(401, 'PIN_INCORRECT', 'PIN incorrect') };
  }

  async function rotateDeviceVerifier(tx, principal, pin, pinRevision) {
    // Matériel local distinct du vérificateur serveur : sel propre à l'appareil, sans pepper.
    // Rotation dans la même transaction que la mutation : atomique, résistante aux interruptions.
    const deviceSalt = randomBytes(SALT_BYTES).toString('hex');
    const verifierHash = await derivePinHash(pin, deviceSalt);
    await tx`
      insert into flamquiz.profile_pin_devices(
        family_id, profile_id, device_id, device_salt, verifier_hash, credential_version, pin_revision
      ) values (
        ${principal.familyId}, ${principal.profileId}, ${principal.deviceId},
        ${deviceSalt}, ${verifierHash}, 1, ${pinRevision}
      )
      on conflict (family_id, profile_id, device_id) do update set
        device_salt = excluded.device_salt,
        verifier_hash = excluded.verifier_hash,
        credential_version = excluded.credential_version,
        pin_revision = excluded.pin_revision,
        updated_at = now()
    `;
    return { deviceSalt, verifierHash, pinRevision, credentialVersion: 1 };
  }

  return Object.freeze({
    async setOwnPin(principal, body = {}) {
      requireConfigured();
      const { currentPin, newPin, confirmNewPin, baseRevision } = body;
      checkPinPolicy(newPin);
      assert(newPin === confirmNewPin, 400, 'PIN_CONFIRMATION_MISMATCH', 'PIN confirmation does not match');
      const outcome = await sql.begin(async tx => {
        const { current, credential } = await lockAndLoad(tx, principal, baseRevision);
        if (credential?.pin_enabled) {
          assert(typeof currentPin === 'string', 403, 'PIN_CURRENT_REQUIRED', 'current PIN required');
          const acceptance = await checkPinAcceptance(tx, principal, credential, currentPin);
          if (!acceptance.ok) return { kind: 'rejected', acceptance };
        }
        const salt = randomBytes(SALT_BYTES).toString('hex');
        const hash = await derivePinHash(newPin, salt, pepper);
        const next = await incrementAggregate(tx, principal, current);
        await tx`
          insert into flamquiz.profile_pin_credentials(
            family_id, profile_id, pin_enabled, verifier_salt, verifier_hash, verifier_version, pin_revision, failed_attempts, locked_until
          ) values (
            ${principal.familyId}, ${principal.profileId}, true, ${salt}, ${hash}, 1, ${next}, 0, null
          )
          on conflict (family_id, profile_id) do update set
            pin_enabled = true,
            verifier_salt = excluded.verifier_salt,
            verifier_hash = excluded.verifier_hash,
            verifier_version = flamquiz.profile_pin_credentials.verifier_version + 1,
            pin_revision = excluded.pin_revision,
            failed_attempts = 0,
            locked_until = null,
            updated_at = now()
        `;
        const deviceVerifier = await rotateDeviceVerifier(tx, principal, newPin, next);
        return { kind: 'accepted', next, deviceVerifier };
      });
      if (outcome.kind === 'rejected') throw outcome.acceptance.error;
      return { ok: true, pinEnabled: true, pinRevision: outcome.next, deviceVerifier: outcome.deviceVerifier };
    },

    async verifyOnline(principal, body = {}) {
      requireConfigured();
      checkPinPolicy(body.pin);
      const outcome = await sql.begin(async tx => {
        const { current, credential } = await lockAndLoad(tx, principal, undefined, { cas: false });
        if (!credential?.pin_enabled) return { kind: 'disabled', current };
        const acceptance = await checkPinAcceptance(tx, principal, credential, body.pin);
        if (!acceptance.ok) return { kind: 'rejected', acceptance };
        const deviceVerifier = await rotateDeviceVerifier(tx, principal, body.pin, current);
        return { kind: 'accepted', current, deviceVerifier };
      });
      if (outcome.kind === 'disabled') {
        return { ok: true, pinEnabled: false, pinRevision: outcome.current };
      }
      if (outcome.kind === 'rejected') throw outcome.acceptance.error;
      return { ok: true, pinEnabled: true, pinRevision: outcome.current, deviceVerifier: outcome.deviceVerifier };
    },

    async removePin(principal, body = {}) {
      requireConfigured();
      const mode = body.mode === 'parent' ? 'parent' : 'child';
      if (mode === 'parent') {
        assert(body.confirmation === PARENTAL_CONFIRMATION, 400, 'PIN_CONFIRMATION_REQUIRED', 'explicit confirmation required');
        assert(typeof reauthParent === 'function', 503, 'PIN_NOT_CONFIGURED', 'parental reauthentication is not configured');
        const reauthOk = await reauthParent(principal, body.reauthPassword);
        assert(reauthOk === true, 403, 'REAUTH_FAILED', 'parental reauthentication failed');
      }
      const outcome = await sql.begin(async tx => {
        const { current, credential } = await lockAndLoad(tx, principal, body.baseRevision, { cas: mode === 'child' });
        if (!credential?.pin_enabled) {
          return { kind: 'unchanged', current };
        }
        if (mode === 'child') {
          assert(typeof body.currentPin === 'string', 403, 'PIN_CURRENT_REQUIRED', 'current PIN required');
          const acceptance = await checkPinAcceptance(tx, principal, credential, body.currentPin);
          if (!acceptance.ok) return { kind: 'rejected', acceptance };
        }
        const next = await incrementAggregate(tx, principal, current);
        await tx`
          update flamquiz.profile_pin_credentials
          set pin_enabled = false, verifier_salt = null, verifier_hash = null,
              pin_revision = ${next},
              failed_attempts = 0, locked_until = null, updated_at = now()
          where family_id = ${principal.familyId} and profile_id = ${principal.profileId}
        `;
        await tx`
          delete from flamquiz.profile_pin_devices
          where family_id = ${principal.familyId} and profile_id = ${principal.profileId}
        `;
        return { kind: 'removed', next };
      });
      if (outcome.kind === 'rejected') throw outcome.acceptance.error;
      if (outcome.kind === 'unchanged') {
        return { ok: true, pinEnabled: false, pinRevision: outcome.current, unchanged: true };
      }
      return { ok: true, pinEnabled: false, pinRevision: outcome.next };
    },

    async getDeviceVerifier(principal) {
      requireConfigured();
      const rows = await sql`
        select device_salt, verifier_hash, credential_version, pin_revision
        from flamquiz.profile_pin_devices
        where family_id = ${principal.familyId} and profile_id = ${principal.profileId} and device_id = ${principal.deviceId}
      `;
      const row = rows[0];
      if (!row) return { deviceVerifier: null };
      return {
        deviceVerifier: {
          deviceSalt: row.device_salt,
          verifierHash: row.verifier_hash,
          credentialVersion: row.credential_version,
          pinRevision: revisionFromDatabase(row.pin_revision)
        }
      };
    }
  });
}

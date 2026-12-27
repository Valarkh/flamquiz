import { PrototypeError } from '../src/errors.js';
import { first, newId, timestamp } from '../src/d1.js';
import { createAuthService, generateSecret, publicProfile, validateNewSecret } from '../v4/auth.js';
import { getFamily } from './families.js';

const encoder = new TextEncoder();

async function hash(value) {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function membership(db, familyId, adultId, profileId) {
  await getFamily(db, familyId, adultId);
  const row = await first(
    db,
    `SELECT p.id AS profile_id, p.display_name, p.is_admin,
            v.pseudonym, v.avatar, v.class_name, v.legacy_profile_id
     FROM v5_family_members fm
     JOIN profiles p ON p.id = fm.profile_id
     JOIN v4_profiles v ON v.profile_id = p.id
     WHERE fm.family_id = ? AND fm.profile_id = ?`,
    [familyId, profileId]
  );
  if (!row) throw new PrototypeError('profile_not_in_family', 403);
  return row;
}

async function existingOperation(db, adultId, operationKey) {
  return await first(
    db,
    'SELECT * FROM v5_recovery_operations WHERE adult_id = ? AND operation_key = ?',
    [adultId, operationKey]
  );
}

function operationResult(operation, profileId) {
  if (operation.generated_secret) throw new PrototypeError('recovery_code_unavailable', 409);
  return { ok: true, profileId, alreadyCompleted: true, secretReturned: false };
}

export async function recoverChildSecret(db, env, { familyId, adultId, profileId, operationKey, newSecret }) {
  if (typeof operationKey !== 'string' || operationKey.length < 1 || operationKey.length > 120) {
    throw new PrototypeError('invalid_idempotency_key', 422);
  }
  if (typeof profileId !== 'string' || profileId.length === 0) {
    throw new PrototypeError('invalid_profile', 422);
  }
  const member = await membership(db, familyId, adultId, profileId);
  const generated = newSecret === undefined;
  const secret = generated ? generateSecret() : validateNewSecret(newSecret);
  const requestHash = await hash(JSON.stringify({ profileId, generated, secret: generated ? null : secret }));
  const existing = await existingOperation(db, adultId, operationKey);
  if (existing) {
    if (existing.profile_id !== profileId || existing.request_hash !== requestHash) {
      throw new PrototypeError('idempotency_conflict', 409);
    }
    return operationResult(existing, profileId);
  }
  const current = await first(db, 'SELECT * FROM v4_profile_security WHERE profile_id = ?', [profileId]);
  if (!current) throw new PrototypeError('profile_migration_required', 409);
  const auth = createAuthService(db, env);
  const replacement = await auth.createSecurity(secret);
  const now = timestamp();
  const operationId = newId('recovery-');
  const newHash = replacement.passwordHash;
  try {
    await db.batch([
      db.prepare(
        `UPDATE v4_profile_security SET algorithm = ?, iterations = ?, salt = ?, password_hash = ?, updated_at = ?
         WHERE profile_id = ? AND password_hash = ? AND salt = ?`
      ).bind(
        replacement.algorithm,
        replacement.iterations,
        replacement.salt,
        newHash,
        now,
        profileId,
        current.password_hash,
        current.salt
      ),
      db.prepare(
        `DELETE FROM sessions WHERE profile_id = ? AND EXISTS (
           SELECT 1 FROM v4_profile_security WHERE profile_id = ? AND password_hash = ?
         )`
      ).bind(profileId, profileId, newHash),
      db.prepare(
        `DELETE FROM v4_login_attempts WHERE pseudonym = (
           SELECT pseudonym FROM v4_profiles WHERE profile_id = ?
         ) AND EXISTS (
           SELECT 1 FROM v4_profile_security WHERE profile_id = ? AND password_hash = ?
         )`
      ).bind(profileId, profileId, newHash),
      db.prepare(
        `INSERT INTO v5_recovery_operations
         (id, family_id, adult_id, profile_id, operation_key, request_hash, generated_secret, status, created_at, completed_at)
         SELECT ?, ?, ?, ?, ?, ?, ?, 'completed', ?, ? WHERE EXISTS (
           SELECT 1 FROM v4_profile_security WHERE profile_id = ? AND password_hash = ?
         )`
      ).bind(
        operationId,
        familyId,
        adultId,
        profileId,
        operationKey,
        requestHash,
        generated ? 1 : 0,
        now,
        now,
        profileId,
        newHash
      )
    ]);
  } catch (error) {
    const concurrent = await existingOperation(db, adultId, operationKey);
    if (concurrent && concurrent.profile_id === profileId && concurrent.request_hash === requestHash) {
      return operationResult(concurrent, profileId);
    }
    throw error;
  }
  const operation = await existingOperation(db, adultId, operationKey);
  if (!operation) throw new PrototypeError('recovery_conflict', 409);
  const latestSecurity = await first(db, 'SELECT password_hash, salt FROM v4_profile_security WHERE profile_id = ?', [profileId]);
  if (!latestSecurity || latestSecurity.password_hash !== replacement.passwordHash || latestSecurity.salt !== replacement.salt) {
    return operationResult(operation, profileId);
  }
  return {
    ok: true,
    profile: publicProfile(member),
    profileId,
    alreadyCompleted: false,
    secretReturned: generated,
    ...(generated ? { secret } : {})
  };
}

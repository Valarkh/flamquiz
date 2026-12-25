import { PrototypeError } from '../src/errors.js';
import { first, newId, run, timestamp } from '../src/d1.js';

export const PBKDF2_ITERATIONS = 100000;
const SECRET_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const encoder = new TextEncoder();

function positiveInteger(value, fallback) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : fallback;
}

function hex(bytes) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function fromHex(value) {
  if (typeof value !== 'string' || value.length % 2 !== 0 || !/^[0-9a-f]+$/i.test(value)) {
    throw new PrototypeError('security_invalid', 500);
  }
  const bytes = new Uint8Array(value.length / 2);
  for (let index = 0; index < bytes.length; index += 1) {
    bytes[index] = Number.parseInt(value.slice(index * 2, index * 2 + 2), 16);
  }
  return bytes;
}

function equalBytes(left, right) {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) difference |= left[index] ^ right[index];
  return difference === 0;
}

async function derive(secret, salt, iterations) {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    key,
    256
  );
  return new Uint8Array(bits);
}

export function validatePseudonym(value) {
  if (typeof value !== 'string') throw new PrototypeError('invalid_pseudonym', 422);
  const pseudonym = value.trim();
  if (!/^[A-Za-z0-9][A-Za-z0-9_.-]{1,31}$/.test(pseudonym)) {
    throw new PrototypeError('invalid_pseudonym', 422);
  }
  return pseudonym;
}

export function validateNewSecret(value) {
  if (typeof value !== 'string' || !/^[\x21-\x7E]{8,128}$/.test(value)) {
    throw new PrototypeError('invalid_secret', 422);
  }
  return value;
}

export function validateLoginSecret(value) {
  if (typeof value !== 'string' || value.length < 1 || value.length > 128 || /[\x00-\x1F\x7F]/.test(value)) {
    throw new PrototypeError('invalid_credentials', 401);
  }
  return value;
}

export function validateAvatar(value) {
  if (typeof value !== 'string' || value.length < 1 || value.length > 64 || /[\x00-\x1F\x7F]/.test(value)) {
    throw new PrototypeError('invalid_avatar', 422);
  }
  return value;
}

export function validateClassName(value) {
  if (typeof value !== 'string' || value.trim().length < 1 || value.length > 80 || /[\x00-\x1F\x7F]/.test(value)) {
    throw new PrototypeError('invalid_class', 422);
  }
  return value.trim();
}

export function generateSecret() {
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  return Array.from(bytes, (byte) => SECRET_ALPHABET[byte % SECRET_ALPHABET.length]).join('');
}

export async function createSecurity(secret, iterations = PBKDF2_ITERATIONS) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const passwordHash = await derive(secret, salt, iterations);
  return {
    algorithm: 'pbkdf2-sha256',
    iterations,
    salt: hex(salt),
    passwordHash: hex(passwordHash)
  };
}

export async function verifySecurity(secret, row) {
  if (!row || row.algorithm !== 'pbkdf2-sha256' ||
    !Number.isInteger(row.iterations) || row.iterations < 1 || row.iterations > 1000000) {
    return false;
  }
  const expected = fromHex(row.password_hash);
  const actual = await derive(secret, fromHex(row.salt), row.iterations);
  return equalBytes(expected, actual);
}

export function publicProfile(row) {
  return {
    id: row.profile_id,
    displayName: row.display_name || row.pseudonym,
    pseudonym: row.pseudonym,
    avatar: row.avatar,
    className: row.class_name,
    isAdmin: Boolean(row.is_admin),
    legacyProfileId: row.legacy_profile_id || null
  };
}

export function createAuthService(db, env = {}) {
  const maxAttempts = positiveInteger(env.FLAMQUIZ_V4_MAX_ATTEMPTS, 5);
  const lockMs = positiveInteger(env.FLAMQUIZ_V4_LOCK_MS, 900000);
  const sessionMs = positiveInteger(env.FLAMQUIZ_V4_SESSION_MS, 3600000);
  const iterations = positiveInteger(env.FLAMQUIZ_V4_PBKDF2_ITERATIONS, PBKDF2_ITERATIONS);
  const dummySalt = new Uint8Array(16).fill(7);
  const dummyHash = new Uint8Array(32);

  function lockedError(row) {
    if (!row?.locked_until || Date.parse(row.locked_until) <= Date.now()) return null;
    const error = new PrototypeError('too_many_attempts', 429, true);
    error.retryAfter = Math.max(1, Math.ceil((Date.parse(row.locked_until) - Date.now()) / 1000));
    return error;
  }

  async function attemptRow(pseudonym) {
    return await first(db, 'SELECT * FROM v4_login_attempts WHERE pseudonym = ? COLLATE NOCASE', [pseudonym]);
  }

  async function checkAttempts(pseudonym) {
    const row = await attemptRow(pseudonym);
    const locked = lockedError(row);
    if (locked) throw locked;
    if (row?.locked_until) await run(db, 'DELETE FROM v4_login_attempts WHERE pseudonym = ?', [row.pseudonym]);
  }

  async function registerFailure(pseudonym) {
    const now = timestamp();
    const lockedUntil = new Date(Date.now() + lockMs).toISOString();
    await run(
      db,
      `INSERT INTO v4_login_attempts (pseudonym, failed_attempts, locked_until, updated_at)
       VALUES (?, 1, NULL, ?)
       ON CONFLICT(pseudonym) DO UPDATE SET
         failed_attempts = failed_attempts + 1,
         locked_until = CASE WHEN failed_attempts + 1 >= ? THEN ? ELSE locked_until END,
         updated_at = excluded.updated_at`,
      [pseudonym, now, maxAttempts, lockedUntil]
    );
    const row = await attemptRow(pseudonym);
    const locked = lockedError(row);
    if (locked) throw locked;
    throw new PrototypeError('invalid_credentials', 401);
  }

  async function clearFailures(pseudonym) {
    await run(db, 'DELETE FROM v4_login_attempts WHERE pseudonym = ? COLLATE NOCASE', [pseudonym]);
  }

  async function createSession(profileId) {
    const token = newId('session-');
    const expiresAt = new Date(Date.now() + sessionMs).toISOString();
    await run(
      db,
      'INSERT INTO sessions (token, profile_id, expires_at, created_at) VALUES (?, ?, ?, ?)',
      [token, profileId, expiresAt, timestamp()]
    );
    return { token, expiresAt, maxAge: Math.floor(sessionMs / 1000) };
  }

  async function login(pseudonymValue, secretValue) {
    const pseudonym = validatePseudonym(pseudonymValue);
    const secret = validateLoginSecret(secretValue);
    await checkAttempts(pseudonym);
    const profile = await first(
      db,
      `SELECT p.id AS profile_id, p.display_name, p.is_admin,
              v.pseudonym, v.avatar, v.class_name, v.legacy_profile_id
       FROM profiles p JOIN v4_profiles v ON v.profile_id = p.id
       WHERE v.pseudonym = ? COLLATE NOCASE`,
      [pseudonym]
    );
    const security = profile
      ? await first(db, 'SELECT * FROM v4_profile_security WHERE profile_id = ?', [profile.profile_id])
      : null;
    let valid = false;
    if (profile && security) valid = await verifySecurity(secret, security);
    else valid = equalBytes(dummyHash, await derive(secret, dummySalt, iterations));
    if (!valid) await registerFailure(pseudonym);
    await clearFailures(pseudonym);
    const session = await createSession(profile.profile_id);
    return { profile: publicProfile(profile), session };
  }

  async function verifyCurrentSecret(profileId, secretValue) {
    const secret = validateLoginSecret(secretValue);
    const security = await first(db, 'SELECT * FROM v4_profile_security WHERE profile_id = ?', [profileId]);
    if (!security || !await verifySecurity(secret, security)) {
      const profile = await first(db, 'SELECT pseudonym FROM v4_profiles WHERE profile_id = ?', [profileId]);
      if (profile) await registerFailure(profile.pseudonym);
      throw new PrototypeError('invalid_credentials', 401);
    }
  }

  async function replaceSecurity(profileId, newSecret) {
    const security = await createSecurity(newSecret, iterations);
    const now = timestamp();
    await run(
      db,
      `INSERT INTO v4_profile_security
       (profile_id, algorithm, iterations, salt, password_hash, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(profile_id) DO UPDATE SET
         algorithm = excluded.algorithm,
         iterations = excluded.iterations,
         salt = excluded.salt,
         password_hash = excluded.password_hash,
         updated_at = excluded.updated_at`,
      [profileId, security.algorithm, security.iterations, security.salt, security.passwordHash, now, now]
    );
    await run(db, 'DELETE FROM sessions WHERE profile_id = ?', [profileId]);
    const profile = await first(db, 'SELECT pseudonym FROM v4_profiles WHERE profile_id = ?', [profileId]);
    if (profile) await clearFailures(profile.pseudonym);
  }

  return {
    maxAttempts,
    lockMs,
    sessionMs,
    iterations,
    login,
    createSession,
    verifyCurrentSecret,
    replaceSecurity,
    revokeSession(token) {
      return run(db, 'DELETE FROM sessions WHERE token = ?', [token]);
    },
    revokeAll(profileId) {
      return run(db, 'DELETE FROM sessions WHERE profile_id = ?', [profileId]);
    },
    createSecurity(secret) {
      return createSecurity(secret, iterations);
    },
    generateSecret
  };
}

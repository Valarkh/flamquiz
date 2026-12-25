import { PrototypeError } from '../src/errors.js';
import { first, isRecord, newId, run, timestamp } from '../src/d1.js';
import { createSecurity, validateNewSecret, verifySecurity } from '../v4/auth.js';

function positiveInteger(value, fallback) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : fallback;
}

export function validateAdultLogin(value) {
  if (typeof value !== 'string') throw new PrototypeError('invalid_adult_login', 422);
  const login = value.trim();
  if (!/^[A-Za-z0-9][A-Za-z0-9_.-]{2,63}$/.test(login)) {
    throw new PrototypeError('invalid_adult_login', 422);
  }
  return login;
}

export function validateAdultPassword(value) {
  if (typeof value !== 'string' || value.length < 1 || value.length > 128 || /[\x00-\x1F\x7F]/.test(value)) {
    throw new PrototypeError('invalid_credentials', 401);
  }
  return value;
}

export function validateFamilyName(value) {
  if (typeof value !== 'string' || value.trim().length < 1 || value.length > 80 || /[\x00-\x1F\x7F]/.test(value)) {
    throw new PrototypeError('invalid_family_name', 422);
  }
  return value.trim();
}

export function validateEmail(value) {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string' || value.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
    throw new PrototypeError('invalid_email', 422);
  }
  return value;
}

export function publicAdult(row) {
  return {
    id: row.id,
    login: row.login,
    displayName: row.display_name,
    email: row.email || null
  };
}

export async function createAdultAccount(db, env, body) {
  if (!isRecord(body)) throw new PrototypeError('invalid_request', 422);
  const login = validateAdultLogin(body.login);
  const password = validateNewSecret(body.password);
  const displayName = typeof body.displayName === 'string' && body.displayName.trim()
    ? body.displayName.trim()
    : login;
  if (displayName.length > 80 || /[\x00-\x1F\x7F]/.test(displayName)) {
    throw new PrototypeError('invalid_display_name', 422);
  }
  const email = validateEmail(body.email);
  const existing = await first(db, 'SELECT id FROM v5_adults WHERE login = ? COLLATE NOCASE', [login]);
  if (existing) throw new PrototypeError('adult_login_used', 409);
  const auth = createAdultAuthService(db, env);
  const security = await auth.createSecurity(password);
  const adultId = newId('adult-');
  const now = timestamp();
  try {
    await db.batch([
      db.prepare(
        `INSERT INTO v5_adults (id, login, display_name, email, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).bind(adultId, login, displayName, email, now, now),
      db.prepare(
        `INSERT INTO v5_adult_security
         (adult_id, algorithm, iterations, salt, password_hash, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      ).bind(
        adultId,
        security.algorithm,
        security.iterations,
        security.salt,
        security.passwordHash,
        now,
        now
      )
    ]);
  } catch (error) {
    if (String(error?.message ?? '').includes('UNIQUE constraint failed')) {
      throw new PrototypeError('adult_login_used', 409);
    }
    throw error;
  }
  const row = await first(db, 'SELECT * FROM v5_adults WHERE id = ?', [adultId]);
  return publicAdult(row);
}

export function createAdultAuthService(db, env = {}) {
  const maxAttempts = positiveInteger(env.FLAMQUIZ_V5_MAX_ATTEMPTS, 5);
  const lockMs = positiveInteger(env.FLAMQUIZ_V5_LOCK_MS, 900000);
  const sessionMs = positiveInteger(env.FLAMQUIZ_V5_ADULT_SESSION_MS, 3600000);
  const iterations = positiveInteger(env.FLAMQUIZ_V5_PBKDF2_ITERATIONS, 100000);
  const dummySecurity = {
    algorithm: 'pbkdf2-sha256',
    iterations,
    salt: '07070707070707070707070707070707',
    password_hash: '0000000000000000000000000000000000000000000000000000000000000000'
  };

  function lockedError(row) {
    if (!row?.locked_until || Date.parse(row.locked_until) <= Date.now()) return null;
    const error = new PrototypeError('too_many_attempts', 429, true);
    error.retryAfter = Math.max(1, Math.ceil((Date.parse(row.locked_until) - Date.now()) / 1000));
    return error;
  }

  async function attemptRow(login) {
    return await first(db, 'SELECT * FROM v5_adult_attempts WHERE login = ? COLLATE NOCASE', [login]);
  }

  async function checkAttempts(login) {
    const row = await attemptRow(login);
    const locked = lockedError(row);
    if (locked) throw locked;
    if (row?.locked_until) await run(db, 'DELETE FROM v5_adult_attempts WHERE login = ?', [row.login]);
  }

  async function registerFailure(login) {
    const now = timestamp();
    const lockedUntil = new Date(Date.now() + lockMs).toISOString();
    await run(
      db,
      `INSERT INTO v5_adult_attempts (login, failed_attempts, locked_until, updated_at)
       VALUES (?, 1, NULL, ?)
       ON CONFLICT(login) DO UPDATE SET
         failed_attempts = failed_attempts + 1,
         locked_until = CASE WHEN failed_attempts + 1 >= ? THEN ? ELSE locked_until END,
         updated_at = excluded.updated_at`,
      [login, now, maxAttempts, lockedUntil]
    );
    const row = await attemptRow(login);
    const locked = lockedError(row);
    if (locked) throw locked;
    throw new PrototypeError('invalid_credentials', 401);
  }

  async function clearFailures(login) {
    await run(db, 'DELETE FROM v5_adult_attempts WHERE login = ? COLLATE NOCASE', [login]);
  }

  async function createSession(adultId) {
    const token = newId('parent-session-');
    const expiresAt = new Date(Date.now() + sessionMs).toISOString();
    await run(
      db,
      'INSERT INTO v5_adult_sessions (token, adult_id, expires_at, created_at) VALUES (?, ?, ?, ?)',
      [token, adultId, expiresAt, timestamp()]
    );
    return { token, expiresAt, maxAge: Math.floor(sessionMs / 1000) };
  }

  async function login(loginValue, passwordValue) {
    const login = validateAdultLogin(loginValue);
    const password = validateAdultPassword(passwordValue);
    await checkAttempts(login);
    const adult = await first(db, 'SELECT * FROM v5_adults WHERE login = ? COLLATE NOCASE', [login]);
    const security = adult
      ? await first(db, 'SELECT * FROM v5_adult_security WHERE adult_id = ?', [adult.id])
      : null;
    const valid = await verifySecurity(password, adult && security ? security : dummySecurity);
    if (!valid) await registerFailure(login);
    await clearFailures(login);
    const session = await createSession(adult.id);
    return { adult: publicAdult(adult), session };
  }

  async function principal(token) {
    if (!token) throw new PrototypeError('adult_required', 401);
    const row = await first(
      db,
      `SELECT a.* FROM v5_adult_sessions s JOIN v5_adults a ON a.id = s.adult_id
       WHERE s.token = ? AND s.expires_at > ?`,
      [token, timestamp()]
    );
    if (!row) throw new PrototypeError('adult_required', 401);
    return publicAdult(row);
  }

  async function changePassword(adultId, currentPassword, newPassword) {
    const adult = await first(db, 'SELECT * FROM v5_adults WHERE id = ?', [adultId]);
    if (!adult) throw new PrototypeError('adult_required', 401);
    const current = validateAdultPassword(currentPassword);
    const next = validateNewSecret(newPassword);
    const security = await first(db, 'SELECT * FROM v5_adult_security WHERE adult_id = ?', [adultId]);
    if (!security || !await verifySecurity(current, security)) await registerFailure(adult.login);
    const replacement = await createSecurity(next, iterations);
    const now = timestamp();
    await db.batch([
      db.prepare(
        `UPDATE v5_adult_security SET algorithm = ?, iterations = ?, salt = ?, password_hash = ?, updated_at = ?
         WHERE adult_id = ?`
      ).bind(replacement.algorithm, replacement.iterations, replacement.salt, replacement.passwordHash, now, adultId),
      db.prepare('DELETE FROM v5_adult_sessions WHERE adult_id = ?').bind(adultId)
    ]);
    await clearFailures(adult.login);
  }

  return {
    maxAttempts,
    lockMs,
    sessionMs,
    iterations,
    createSecurity(secret) {
      return createSecurity(secret, iterations);
    },
    login,
    principal,
    changePassword,
    createSession,
    revokeSession(token) {
      return run(db, 'DELETE FROM v5_adult_sessions WHERE token = ?', [token]);
    },
    revokeAll(adultId) {
      return run(db, 'DELETE FROM v5_adult_sessions WHERE adult_id = ?', [adultId]);
    }
  };
}

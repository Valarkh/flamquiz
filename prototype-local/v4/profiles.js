import { PrototypeError } from '../src/errors.js';
import { first, isRecord, newId, timestamp } from '../src/d1.js';
import {
  createAuthService,
  generateSecret,
  validateAvatar,
  validateClassName,
  validateNewSecret,
  validatePseudonym
} from './auth.js';

async function profileRow(db, profileId) {
  return await first(
    db,
    `SELECT p.id AS profile_id, p.display_name, p.is_admin,
            v.pseudonym, v.avatar, v.class_name, v.legacy_profile_id
     FROM profiles p JOIN v4_profiles v ON v.profile_id = p.id
     WHERE p.id = ?`,
    [profileId]
  );
}

export async function getProfile(db, profileId) {
  const row = await profileRow(db, profileId);
  if (!row) throw new PrototypeError('profile_migration_required', 409);
  return row;
}

export async function createProfile(db, env, body) {
  if (!isRecord(body)) throw new PrototypeError('invalid_request', 422);
  const pseudonym = validatePseudonym(body.pseudonym);
  const avatar = validateAvatar(body.avatar ?? '🙂');
  const className = validateClassName(body.className ?? body.class ?? '6e');
  const generated = body.secret === undefined;
  const secret = generated ? generateSecret() : validateNewSecret(body.secret);
  const auth = createAuthService(db, env);
  const security = await auth.createSecurity(secret);
  const existing = await first(db, 'SELECT id FROM profiles WHERE login = ? COLLATE NOCASE', [pseudonym]);
  if (existing) throw new PrototypeError('pseudo_used', 409);
  const profileId = newId('profile-');
  const now = timestamp();
  try {
    await db.batch([
      db.prepare(
        `INSERT INTO profiles (id, login, pin_hash, display_name, is_admin, created_at)
         VALUES (?, ?, 'v4-disabled', ?, 0, ?)`
      ).bind(profileId, pseudonym, pseudonym, now),
      db.prepare(
        `INSERT INTO v4_profiles
         (profile_id, pseudonym, avatar, class_name, legacy_profile_id, created_at, updated_at)
         VALUES (?, ?, ?, ?, NULL, ?, ?)`
      ).bind(profileId, pseudonym, avatar, className, now, now),
      db.prepare(
        `INSERT INTO v4_profile_security
         (profile_id, algorithm, iterations, salt, password_hash, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      ).bind(
        profileId,
        security.algorithm,
        security.iterations,
        security.salt,
        security.passwordHash,
        now,
        now
      ),
      db.prepare(
        `INSERT INTO quizzes (id, profile_id, payload, created_at, updated_at)
         VALUES ('etoiles', ?, ?, ?, ?)`
      ).bind(
        profileId,
        JSON.stringify({
          id: 'etoiles',
          total: 0,
          log: [],
          badges: [],
          name: pseudonym,
          avatar,
          level: className,
          v4_initial: true
        }),
        now,
        now
      )
    ]);
  } catch (error) {
    if (String(error?.message ?? '').includes('UNIQUE constraint failed')) {
      throw new PrototypeError('pseudo_used', 409);
    }
    throw error;
  }
  const profile = await profileRow(db, profileId);
  return {
    profile: {
      id: profile.profile_id,
      displayName: profile.display_name,
      pseudonym: profile.pseudonym,
      avatar: profile.avatar,
      className: profile.class_name,
      isAdmin: false,
      legacyProfileId: null
    },
    ...(generated ? { secret, secretReturned: true } : {})
  };
}

export async function updateProfile(db, profileId, body) {
  if (!isRecord(body)) throw new PrototypeError('invalid_request', 422);
  const avatar = body.avatar === undefined ? undefined : validateAvatar(body.avatar);
  const className = body.className === undefined && body.class === undefined
    ? undefined
    : validateClassName(body.className ?? body.class);
  if (avatar === undefined && className === undefined) throw new PrototypeError('invalid_request', 422);
  const current = await getProfile(db, profileId);
  const nextAvatar = avatar ?? current.avatar;
  const nextClass = className ?? current.class_name;
  const now = timestamp();
  await db.batch([
    db.prepare(
      'UPDATE v4_profiles SET avatar = ?, class_name = ?, updated_at = ? WHERE profile_id = ?'
    ).bind(nextAvatar, nextClass, now, profileId),
    db.prepare(
      `UPDATE quizzes SET payload = json_set(payload, '$.avatar', ?, '$.level', ?), updated_at = ?
       WHERE profile_id = ? AND id = 'etoiles'`
    ).bind(nextAvatar, nextClass, now, profileId),
    db.prepare(
      `UPDATE v3_state SET progress_payload = json_set(progress_payload, '$.avatar', ?, '$.level', ?), updated_at = ?
       WHERE profile_id = ?`
    ).bind(nextAvatar, nextClass, now, profileId)
  ]);
  const row = await profileRow(db, profileId);
  return {
    id: row.profile_id,
    displayName: row.display_name,
    pseudonym: row.pseudonym,
    avatar: row.avatar,
    className: row.class_name,
    isAdmin: Boolean(row.is_admin),
    legacyProfileId: row.legacy_profile_id || null
  };
}

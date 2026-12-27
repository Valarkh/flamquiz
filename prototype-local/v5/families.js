import { PrototypeError } from '../src/errors.js';
import { all, first, isRecord, newId, timestamp } from '../src/d1.js';
import {
  createAuthService,
  generateSecret,
  publicProfile,
  validateAvatar,
  validateClassName,
  validateNewSecret,
  validatePseudonym
} from '../v4/auth.js';
import { validateFamilyName } from './adult-auth.js';

function familyView(row) {
  return {
    id: row.id,
    name: row.name,
    ownerAdultId: row.owner_adult_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

async function familyRow(db, familyId) {
  return await first(db, 'SELECT * FROM v5_families WHERE id = ?', [familyId]);
}

export async function getFamily(db, familyId, adultId) {
  const family = await familyRow(db, familyId);
  if (!family || family.owner_adult_id !== adultId) {
    throw new PrototypeError('family_forbidden', 403);
  }
  return family;
}

export async function listFamilyMembers(db, familyId, adultId) {
  await getFamily(db, familyId, adultId);
  const rows = await all(
    db,
    `SELECT p.id AS profile_id, p.display_name, p.is_admin,
            v.pseudonym, v.avatar, v.class_name, v.legacy_profile_id
     FROM v5_family_members fm
     JOIN profiles p ON p.id = fm.profile_id
     JOIN v4_profiles v ON v.profile_id = p.id
     WHERE fm.family_id = ?
     ORDER BY v.pseudonym`,
    [familyId]
  );
  return rows.map((row) => publicProfile(row));
}

export async function createFamily(db, adultId, body) {
  if (!isRecord(body)) throw new PrototypeError('invalid_request', 422);
  const name = validateFamilyName(body.name);
  const familyId = newId('family-');
  const now = timestamp();
  await db.prepare(
    'INSERT INTO v5_families (id, name, owner_adult_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?)'
  ).bind(familyId, name, adultId, now, now).run();
  return { ...familyView(await familyRow(db, familyId)), members: [] };
}

export async function listFamilies(db, adultId) {
  const rows = await all(db, 'SELECT * FROM v5_families WHERE owner_adult_id = ? ORDER BY created_at, id', [adultId]);
  return await Promise.all(rows.map(async (row) => ({
    ...familyView(row),
    members: await listFamilyMembers(db, row.id, adultId)
  })));
}

async function requireProfile(db, profileId) {
  const row = await first(
    db,
    `SELECT p.id AS profile_id, p.display_name, p.is_admin,
            v.pseudonym, v.avatar, v.class_name, v.legacy_profile_id
     FROM profiles p JOIN v4_profiles v ON v.profile_id = p.id
     WHERE p.id = ?`,
    [profileId]
  );
  if (!row) throw new PrototypeError('profile_not_found', 404);
  return row;
}

export async function linkProfile(db, familyId, adultId, profileId) {
  await getFamily(db, familyId, adultId);
  const profile = await requireProfile(db, profileId);
  const existing = await first(
    db,
    'SELECT * FROM v5_family_members WHERE profile_id = ?',
    [profileId]
  );
  if (existing?.family_id === familyId) {
    return { familyId, profile: publicProfile(profile), alreadyLinked: true };
  }
  if (existing) throw new PrototypeError('profile_already_linked', 409);
  try {
    await db.prepare(
      'INSERT INTO v5_family_members (family_id, profile_id, created_at) VALUES (?, ?, ?)'
    ).bind(familyId, profileId, timestamp()).run();
  } catch (error) {
    if (String(error?.message ?? '').includes('UNIQUE constraint failed')) {
      throw new PrototypeError('profile_already_linked', 409);
    }
    throw error;
  }
  return { familyId, profile: publicProfile(profile), alreadyLinked: false };
}

export async function unlinkProfile(db, familyId, adultId, profileId) {
  await getFamily(db, familyId, adultId);
  const result = await db.prepare(
    'DELETE FROM v5_family_members WHERE family_id = ? AND profile_id = ?'
  ).bind(familyId, profileId).run();
  if ((result.meta?.changes ?? 0) !== 1) throw new PrototypeError('profile_not_in_family', 404);
  return { ok: true, familyId, profileId };
}

export async function createFamilyChild(db, env, familyId, adultId, body) {
  await getFamily(db, familyId, adultId);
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
          id: 'etoiles', total: 0, log: [], badges: [], name: pseudonym,
          avatar, level: className, v4_initial: true
        }),
        now,
        now
      ),
      db.prepare(
        'INSERT INTO v5_family_members (family_id, profile_id, created_at) VALUES (?, ?, ?)'
      ).bind(familyId, profileId, now)
    ]);
  } catch (error) {
    const message = String(error?.message ?? '');
    if (message.includes('UNIQUE constraint failed')) {
      if (message.includes('pseudonym') || message.includes('profiles.login')) {
        throw new PrototypeError('pseudo_used', 409);
      }
      throw new PrototypeError('profile_already_linked', 409);
    }
    throw error;
  }
  const profile = await requireProfile(db, profileId);
  return {
    familyId,
    profile: publicProfile(profile),
    ...(generated ? { secret, secretReturned: true } : {})
  };
}

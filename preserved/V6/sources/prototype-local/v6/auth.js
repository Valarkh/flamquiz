import { PrototypeError } from '../src/errors.js';
import { first, newId, run, timestamp } from '../src/d1.js';
import { createUserAdapter, tokenFromRequest } from '../src/adapters.js';
import { createAdultAuthService } from '../v5/adult-auth.js';

const PARENT_COOKIE = 'flamquiz_parent_session';
const encoder = new TextEncoder();

function cookieToken(request, name) {
  const cookie = request.headers.get('cookie') ?? '';
  for (const part of cookie.split(';')) {
    const [key, ...value] = part.trim().split('=');
    if (key === name) return value.join('=');
  }
  return null;
}

async function hash(value) {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function equal(left, right) {
  if (typeof left !== 'string' || typeof right !== 'string' || left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  return difference === 0;
}

function validateDeviceKey(value) {
  if (typeof value !== 'string' || !/^[\x21-\x7E]{8,120}$/.test(value)) {
    throw new PrototypeError('invalid_device_key', 422);
  }
  return value;
}

async function assertNoAdultSession(request, env) {
  const token = cookieToken(request, PARENT_COOKIE);
  if (!token) return;
  try {
    await createAdultAuthService(env.DB, env).principal(token);
  } catch (error) {
    if (error instanceof PrototypeError && error.code === 'adult_required') return;
    throw error;
  }
  throw new PrototypeError('adult_session_active', 403);
}

async function childPrincipal(db, request) {
  try {
    return await createUserAdapter(db, tokenFromRequest(request)).principal();
  } catch (error) {
    if (error instanceof PrototypeError && error.code === 'unauthorized') {
      throw new PrototypeError('session_required', 401);
    }
    throw error;
  }
}

async function membership(db, profileId) {
  const row = await first(db, 'SELECT * FROM v5_family_members WHERE profile_id = ?', [profileId]);
  if (!row) throw new PrototypeError('family_required', 403);
  return row;
}

function publicDevice(row) {
  return {
    id: row.id,
    key: row.device_key,
    profileId: row.profile_id,
    familyId: row.family_id,
    status: row.status,
    createdAt: row.created_at,
    revokedAt: row.revoked_at || null,
    lastSeenAt: row.last_seen_at || null
  };
}

export async function registerDevice(db, env, request, deviceKey) {
  await assertNoAdultSession(request, env);
  const principal = await childPrincipal(db, request);
  const family = await membership(db, principal.profileId);
  const key = validateDeviceKey(deviceKey);
  const existing = await first(
    db,
    'SELECT * FROM v6_devices WHERE profile_id = ? AND device_key = ?',
    [principal.profileId, key]
  );
  if (existing?.status === 'revoked') throw new PrototypeError('device_revoked', 403);
  const id = existing?.id || newId('device-');
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const token = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  const tokenHash = await hash(token);
  const now = timestamp();
  if (existing) {
    await run(
      db,
      'UPDATE v6_devices SET token_hash = ?, last_seen_at = ? WHERE id = ?',
      [tokenHash, now, id]
    );
  } else {
    try {
      await db.prepare(
        `INSERT INTO v6_devices
         (id, profile_id, family_id, device_key, token_hash, status, created_at, last_seen_at)
         VALUES (?, ?, ?, ?, ?, 'active', ?, ?)`
      ).bind(id, principal.profileId, family.family_id, key, tokenHash, now, now).run();
    } catch (error) {
      if (String(error?.message ?? '').includes('UNIQUE constraint failed')) {
        throw new PrototypeError('device_already_registered', 409);
      }
      throw error;
    }
  }
  return {
    device: publicDevice(await first(db, 'SELECT * FROM v6_devices WHERE id = ?', [id])),
    token,
    rotated: Boolean(existing)
  };
}

export async function authenticateDevice(db, env, request) {
  await assertNoAdultSession(request, env);
  const principal = await childPrincipal(db, request);
  const deviceId = request.headers.get('x-v6-device-id');
  const token = request.headers.get('x-v6-device-token');
  if (!deviceId || !token) throw new PrototypeError('device_required', 401);
  const device = await first(db, 'SELECT * FROM v6_devices WHERE id = ?', [deviceId]);
  if (!device || device.profile_id !== principal.profileId) throw new PrototypeError('device_forbidden', 403);
  if (device.status === 'revoked') throw new PrototypeError('device_revoked', 403);
  const family = await membership(db, principal.profileId);
  if (device.family_id !== family.family_id) throw new PrototypeError('family_forbidden', 403);
  if (!equal(device.token_hash, await hash(token))) throw new PrototypeError('device_forbidden', 403);
  await run(db, 'UPDATE v6_devices SET last_seen_at = ? WHERE id = ?', [timestamp(), deviceId]);
  return { profileId: principal.profileId, familyId: family.family_id, deviceId };
}

export async function revokeDevice(db, env, request, deviceId) {
  await assertNoAdultSession(request, env);
  const principal = await childPrincipal(db, request);
  const device = await first(db, 'SELECT * FROM v6_devices WHERE id = ?', [deviceId]);
  if (!device || device.profile_id !== principal.profileId) throw new PrototypeError('not_found', 404);
  if (device.status === 'revoked') return { ok: true, device: publicDevice(device), alreadyRevoked: true };
  await run(
    db,
    "UPDATE v6_devices SET status = 'revoked', revoked_at = ? WHERE id = ?",
    [timestamp(), deviceId]
  );
  return { ok: true, device: publicDevice(await first(db, 'SELECT * FROM v6_devices WHERE id = ?', [deviceId])) };
}

export async function listDevices(db, env, request) {
  await assertNoAdultSession(request, env);
  const principal = await childPrincipal(db, request);
  const rows = await db.prepare('SELECT * FROM v6_devices WHERE profile_id = ? ORDER BY created_at, id')
    .bind(principal.profileId).all();
  return (rows.results ?? []).map(publicDevice);
}

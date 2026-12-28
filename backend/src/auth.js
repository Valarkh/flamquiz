import { createClient } from '@supabase/supabase-js';
import { bearerToken, deviceId as readDeviceId, assert, HttpError } from './http.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function sessionIdFromToken(token) {
  try {
    const payloadPart = token.split('.')[1];
    assert(typeof payloadPart === 'string', 401, 'SESSION_INVALID', 'invalid session token');
    const payload = JSON.parse(Buffer.from(payloadPart, 'base64url').toString('utf8'));
    assert(typeof payload.session_id === 'string' && UUID.test(payload.session_id), 401, 'SESSION_INVALID', 'invalid session claim');
    return payload.session_id;
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(401, 'SESSION_INVALID', 'invalid session token');
  }
}

export async function lockActiveSession(tx, principal) {
  const rows = await tx`
    select sd.status as session_status, d.status as device_status
    from flamquiz.session_devices sd
    join flamquiz.devices d on d.device_id = sd.device_id
    where sd.session_id = ${principal.sessionId}
      and sd.account_id = ${principal.accountId}
      and sd.device_id = ${principal.deviceId}
    for update of sd, d
  `;
  assert(rows[0], 401, 'SESSION_INVALID', 'session device is not enrolled');
  assert(rows[0].session_status === 'active' && rows[0].device_status === 'active', 401, 'DEVICE_REVOKED', 'session or device is revoked');
}

export function createAuthenticator({ sql, supabaseUrl, serviceRoleKey }) {
  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
  });

  async function authenticate(req) {
    const token = bearerToken(req);
    const { data, error } = await admin.auth.getUser(token);
    assert(!error && data?.user?.id && UUID.test(data.user.id), 401, 'SESSION_INVALID', 'session rejected by Supabase Auth');
    const accountId = data.user.id;
    const sessionId = sessionIdFromToken(token);
    await sql`insert into flamquiz.parent_accounts(account_id) values (${accountId}) on conflict (account_id) do nothing`;
    const families = await sql`select family_id, owner_account_id, name, created_at from flamquiz.families where owner_account_id = ${accountId}`;
    return { token, accountId, sessionId, user: data.user, family: families[0] || null };
  }

  async function authorize(req, profileId = undefined, { familyRequired = true } = {}) {
    const identity = await authenticate(req);
    assert(!familyRequired || identity.family, 403, 'FAMILY_NOT_FOUND', 'family not found for authenticated account');
    const currentDeviceId = readDeviceId(req);
    const rows = await sql`
      select sd.session_id, sd.account_id, sd.device_id, sd.status as session_status,
             d.status as device_status, d.name as device_name
      from flamquiz.session_devices sd
      join flamquiz.devices d on d.device_id = sd.device_id
      where sd.session_id = ${identity.sessionId}
        and sd.account_id = ${identity.accountId}
        and sd.device_id = ${currentDeviceId}
    `;
    const registration = rows[0];
    assert(registration, 401, 'SESSION_INVALID', 'session device is not enrolled');
    assert(registration.session_status === 'active' && registration.device_status === 'active', 401, 'DEVICE_REVOKED', 'session or device is revoked');
    const principal = {
      accountId: identity.accountId,
      sessionId: identity.sessionId,
      deviceId: currentDeviceId,
      familyId: identity.family?.family_id || null,
      profileId: null,
      token: identity.token
    };
    if (profileId !== undefined) {
      assert(typeof profileId === 'string' && UUID.test(profileId), 403, 'PROFILE_FORBIDDEN', 'profile is not authorized');
      const profiles = await sql`
        select profile_id, family_id, display_name, status
        from flamquiz.profiles
        where family_id = ${principal.familyId} and profile_id = ${profileId}
      `;
      assert(profiles[0]?.status === 'active', 403, 'PROFILE_FORBIDDEN', 'profile is not authorized');
      principal.profileId = profileId;
    }
    return principal;
  }

  async function enroll(req, body) {
    const identity = await authenticate(req);
    assert(typeof body.name === 'string' && body.name.trim().length >= 1 && body.name.length <= 100, 400, 'INVALID_OPERATION', 'device name is invalid');
    return await sql.begin(async (tx) => {
      await tx`select pg_advisory_xact_lock(hashtextextended(${identity.sessionId}, 0))`;
      const existing = await tx`
        select sd.device_id, d.name, d.status, sd.status as session_status
        from flamquiz.session_devices sd
        join flamquiz.devices d on d.device_id = sd.device_id
        where sd.session_id = ${identity.sessionId} and sd.account_id = ${identity.accountId}
        for update of sd
      `;
      if (existing[0]) {
        assert(existing[0].status === 'active' && existing[0].session_status === 'active', 409, 'DEVICE_REVOKED', 'session device is revoked');
        return { deviceId: existing[0].device_id, name: existing[0].name, duplicate: true };
      }
      const devices = await tx`
        insert into flamquiz.devices(account_id, name)
        values (${identity.accountId}, ${body.name.trim()})
        returning device_id, name
      `;
      const device = devices[0];
      await tx`
        insert into flamquiz.session_devices(session_id, account_id, device_id)
        values (${identity.sessionId}, ${identity.accountId}, ${device.device_id})
      `;
      return { deviceId: device.device_id, name: device.name, duplicate: false };
    });
  }

  async function revokeDevice(req, targetDeviceId) {
    const principal = await authorize(req, undefined, { familyRequired: false });
    assert(UUID.test(targetDeviceId), 404, 'DEVICE_NOT_FOUND', 'device not found');
    return await sql.begin(async (tx) => {
      await lockActiveSession(tx, principal);
      const devices = await tx`
        select device_id from flamquiz.devices
        where device_id = ${targetDeviceId} and account_id = ${principal.accountId}
        for update
      `;
      assert(devices[0], 404, 'DEVICE_NOT_FOUND', 'device not found');
      await tx`update flamquiz.devices set status = 'revoked', revoked_at = now() where device_id = ${targetDeviceId}`;
      await tx`update flamquiz.session_devices set status = 'revoked', revoked_at = now() where device_id = ${targetDeviceId} and account_id = ${principal.accountId}`;
      return { deviceId: targetDeviceId, revoked: true };
    });
  }

  async function revokeSessions(req, global) {
    const principal = await authorize(req, undefined, { familyRequired: false });
    await sql.begin(async (tx) => {
      await lockActiveSession(tx, principal);
      if (global) {
        await tx`update flamquiz.session_devices set status = 'revoked', revoked_at = now() where account_id = ${principal.accountId} and status = 'active'`;
        await tx`update flamquiz.devices set status = 'revoked', revoked_at = now() where account_id = ${principal.accountId} and status = 'active'`;
      } else {
        await tx`update flamquiz.session_devices set status = 'revoked', revoked_at = now() where session_id = ${principal.sessionId} and account_id = ${principal.accountId}`;
      }
    });
    const { error } = await admin.auth.admin.signOut(principal.token, global ? 'global' : 'local');
    assert(!error, 502, 'AUTH_REVOCATION_FAILED', 'application registry revoked but Supabase Auth revocation failed', { retryable: true });
    return { revoked: true, scope: global ? 'global' : 'local' };
  }

  return { admin, authenticate, authorize, enroll, revokeDevice, revokeSessions };
}

import { createRequire } from 'node:module';
import { createHash, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { createApp } from '../../backend/src/app.js';
import { createDatabase } from '../../backend/src/db.js';

const require = createRequire(new URL('../../backend/package.json', import.meta.url));
const { createClient } = require('@supabase/supabase-js');
const url = process.env.SUPABASE_URL;
const publishable = process.env.SUPABASE_PUBLISHABLE_KEY;
const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
const databaseUrl = process.env.DATABASE_URL;
for (const [name, value, protocols] of [
  ['SUPABASE_URL', url, ['http:', 'https:']],
  ['DATABASE_URL', databaseUrl, ['postgres:', 'postgresql:']]
]) {
  if (!value || !protocols.includes(new URL(value).protocol) || !['127.0.0.1', 'localhost', '::1'].includes(new URL(value).hostname)) {
    throw new Error(`${name} must target a loopback service`);
  }
}
if (!publishable || !service) throw new Error('Local Supabase keys are required');

const options = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };
const admin = createClient(url, service, options);
const newClient = () => createClient(url, publishable, options);
const hash = value => value ? createHash('sha256').update(String(value)).digest('hex').slice(0, 16) : null;
const redact = value => String(value || '').replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, '[JWT]').slice(0, 220);
const errorView = error => error ? { name: error.name, status: error.status || null, code: error.code || null, message: redact(error.message) } : null;
const sql = createDatabase(databaseUrl);
const { server } = createApp({ sql, supabaseUrl: url, serviceRoleKey: service });

async function main() {
  const out = { observations: {}, checks: {} };
  const api = async (path, token, deviceId, method = 'GET', body) => {
    const headers = { authorization: `Bearer ${token}` };
    if (deviceId) headers['x-device-id'] = deviceId;
    if (body !== undefined) headers['content-type'] = 'application/json';
    const response = await fetch(`http://127.0.0.1:${server.address().port}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body)
    });
    const text = await response.text();
    let json;
    try { json = JSON.parse(text); } catch { json = { nonJson: true }; }
    return { status: response.status, json };
  };

  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const client = newClient();
  const anonymous = await client.auth.signInAnonymously();
  const session = anonymous.data?.session;
  const userId = anonymous.data?.user?.id;
  if (!session?.access_token || !userId) throw new Error('Anonymous session was not created');
  const token = session.access_token;
  const tokenPayload = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString());
  out.observations.anonymous = { error: errorView(anonymous.error), userHash: hash(userId), sessionHash: hash(tokenPayload.session_id) };

  const first = await api('/devices/enroll', token, undefined, 'POST', { name: `B0 synthetic ${randomUUID()}` });
  const deviceId = first.json.deviceId;
  out.observations.firstEnroll = { status: first.status, ok: first.json.ok, code: first.json.code || null, deviceHash: hash(deviceId), duplicate: first.json.duplicate };
  const parentRows = await sql`select account_id from flamquiz.parent_accounts where account_id = ${userId}`;
  out.observations.parentAccountAfterAnonymousEnroll = { present: parentRows.length === 1, count: parentRows.length };
  const deviceRows = await sql`select d.device_id, d.status as device_status, sd.status as session_status, sd.session_id from flamquiz.devices d join flamquiz.session_devices sd on sd.device_id = d.device_id where d.account_id = ${userId}`;
  out.observations.deviceRowsAfterEnroll = deviceRows.map(row => ({
    deviceHash: hash(row.device_id),
    deviceStatus: row.device_status,
    sessionStatus: row.session_status,
    sessionHash: hash(row.session_id),
    sessionMatchesJwt: row.session_id === tokenPayload.session_id
  }));

  const duplicate = await api('/devices/enroll', token, undefined, 'POST', { name: 'B0 duplicate synthetic device' });
  const countAfterDuplicate = await sql`select count(*)::int as count from flamquiz.devices where account_id = ${userId}`;
  out.observations.duplicateEnroll = {
    status: duplicate.status,
    code: duplicate.json.code || null,
    deviceHash: hash(duplicate.json.deviceId),
    duplicate: duplicate.json.duplicate,
    sameDevice: duplicate.json.deviceId === deviceId,
    deviceCount: countAfterDuplicate[0].count
  };

  const concurrentClient = newClient();
  const concurrentAnonymous = await concurrentClient.auth.signInAnonymously();
  const concurrentToken = concurrentAnonymous.data?.session?.access_token;
  const concurrentUserId = concurrentAnonymous.data?.user?.id;
  const concurrentResponses = await Promise.all(Array.from({ length: 8 }, () => api('/devices/enroll', concurrentToken, undefined, 'POST', { name: 'B0 concurrent synthetic device' })));
  const concurrentDevices = await sql`select device_id from flamquiz.devices where account_id = ${concurrentUserId}`;
  out.observations.concurrentEnroll = {
    statuses: concurrentResponses.reduce((counts, response) => ({ ...counts, [response.status]: (counts[response.status] || 0) + 1 }), {}),
    uniqueReturnedDevices: new Set(concurrentResponses.map(response => response.json.deviceId).filter(Boolean)).size,
    databaseDeviceCount: concurrentDevices.length
  };

  const authBeforeRevoke = await admin.auth.getUser(token);
  out.observations.authBeforeRevoke = { error: errorView(authBeforeRevoke.error), userHash: authBeforeRevoke.data?.user?.id ? hash(authBeforeRevoke.data.user.id) : null };
  const revoke = await api(`/devices/${deviceId}/revoke`, token, deviceId, 'POST', {});
  out.observations.revokeDevice = { status: revoke.status, ok: revoke.json.ok, code: revoke.json.code || null, revoked: revoke.json.revoked };
  const revokedRows = await sql`select d.status as device_status, sd.status as session_status from flamquiz.devices d join flamquiz.session_devices sd on sd.device_id = d.device_id where d.device_id = ${deviceId} and d.account_id = ${userId}`;
  out.observations.revokedRows = revokedRows.map(row => ({ deviceStatus: row.device_status, sessionStatus: row.session_status }));
  const authAfterRevoke = await admin.auth.getUser(token);
  out.observations.authAfterApplicationRevoke = {
    error: errorView(authAfterRevoke.error),
    userHash: authAfterRevoke.data?.user?.id ? hash(authAfterRevoke.data.user.id) : null,
    stillAcceptedByAuth: !authAfterRevoke.error
  };
  const replayEnroll = await api('/devices/enroll', token, deviceId, 'POST', { name: 'B0 replay after revoke' });
  out.observations.replayAfterApplicationRevoke = { status: replayEnroll.status, code: replayEnroll.json.code || null, ok: replayEnroll.json.ok || false };
  const replayRevoke = await api(`/devices/${deviceId}/revoke`, token, deviceId, 'POST', {});
  out.observations.replayRevokeAfterApplicationRevoke = { status: replayRevoke.status, code: replayRevoke.json.code || null, ok: replayRevoke.json.ok || false };

  const bootstrapResponses = await Promise.all(Array.from({ length: 6 }, () => api('/guest/bootstrap', token, deviceId, 'POST', {})));
  out.observations.guestBootstrapRoute = {
    statuses: bootstrapResponses.reduce((counts, response) => ({ ...counts, [response.status]: (counts[response.status] || 0) + 1 }), {}),
    codes: [...new Set(bootstrapResponses.map(response => response.json.code || null))],
    routeImplemented: bootstrapResponses.some(response => response.status !== 404),
    idempotenceVerified: false
  };
  const completeRegistration = await api('/account/complete-registration', token, deviceId, 'POST', {});
  out.observations.completeRegistrationRoute = { status: completeRegistration.status, code: completeRegistration.json.code || null };
  const tables = await sql`select table_name from information_schema.tables where table_schema = 'flamquiz' order by table_name`;
  const tableNames = tables.map(row => row.table_name);
  out.observations.flamquizTables = tableNames;
  out.observations.antiAbuseRegistryTables = tableNames.filter(name => /abuse|anti_abus|rate_limit/.test(name));

  out.checks = {
    enrollmentWorksWithAnonymousJwt: first.status === 201 && out.observations.deviceRowsAfterEnroll.length === 1 && out.observations.deviceRowsAfterEnroll[0].sessionMatchesJwt === true,
    duplicateEnrollmentIsIdempotentPerSession: duplicate.json.duplicate === true && duplicate.json.deviceId === deviceId && countAfterDuplicate[0].count === 1,
    concurrentEnrollmentCreatesOneDevice: concurrentDevices.length === 1 && new Set(concurrentResponses.map(response => response.json.deviceId).filter(Boolean)).size === 1,
    applicationRevocationBlocksReplay: replayEnroll.status === 409 && replayEnroll.json.code === 'DEVICE_REVOKED' && replayRevoke.status === 401 && replayRevoke.json.code === 'DEVICE_REVOKED',
    authStillAcceptsOldJwtAfterApplicationRevocation: out.observations.authAfterApplicationRevoke.stillAcceptedByAuth === true,
    currentBackendPreservesGuestAdultSeparation: parentRows.length === 0,
    guestBootstrapImplemented: out.observations.guestBootstrapRoute.routeImplemented === true,
    completeRegistrationImplemented: completeRegistration.status !== 404
  };
  return out;
}

try {
  const result = await main();
  console.log(JSON.stringify(result, null, 2));
} catch (error) {
  console.log(JSON.stringify({ fatal: { name: error.name, message: redact(error.message) } }, null, 2));
  process.exitCode = 1;
} finally {
  if (server.listening) await new Promise(resolve => server.close(resolve));
  await sql.end();
}

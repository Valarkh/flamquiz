import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { createRequire } from 'node:module';
import { createApp } from '../../backend/src/app.js';
import { createDatabase } from '../../backend/src/db.js';
import { canonicalizeDecisionJson, createDecisionEngine } from '../../backend/src/p9-decision-engine.js';
import { createPostgresDecisionRepository } from '../../backend/src/p9-postgres-repository.js';
import { P9_OPERATION_RULE_IDS, createP9AuthorizationService } from '../../backend/src/p9-authorization.js';

const require = createRequire(new URL('../../backend/package.json', import.meta.url));
const { createClient } = require('@supabase/supabase-js');

export const SUPABASE_URL = (process.env.SUPABASE_URL || process.env.API_URL || '').replace(/\/$/, '');
export const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SERVICE_ROLE_KEY || '';
export const PUBLISHABLE_KEY = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY || process.env.ANON_KEY || '';
export const DATABASE_URL = process.env.DATABASE_URL || process.env.DB_URL || '';
export const MAILPIT_URL = (process.env.MAILPIT_URL || '').replace(/\/$/, '');
export const STANDARD_BASE = (process.env.API_BASE_URL || 'http://127.0.0.1:43229').replace(/\/$/, '');
export const APP_ORIGIN = (process.env.APP_ORIGIN || 'http://127.0.0.1:4173').replace(/\/$/, '');
export const HOOK_SECRET = process.env.P9_AUTH_HOOK_SECRET || '';

for (const [name, value] of Object.entries({ SUPABASE_URL, SERVICE_KEY, PUBLISHABLE_KEY, DATABASE_URL, MAILPIT_URL, HOOK_SECRET })) {
  assert.ok(value, `${name} is required`);
}
for (const value of [SUPABASE_URL, DATABASE_URL, STANDARD_BASE, APP_ORIGIN, MAILPIT_URL]) {
  assert.ok(['127.0.0.1', 'localhost', '::1'].includes(new URL(value).hostname), 'L3 services must be loopback');
}

const authOptions = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };
export const admin = createClient(SUPABASE_URL, SERVICE_KEY, authOptions);
export const newClient = () => createClient(SUPABASE_URL, PUBLISHABLE_KEY, authOptions);

export function claims(token) {
  return JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8'));
}

export function scope(token, accountId, { deviceId = null, familyId = null, profileId = null } = {}) {
  const payload = claims(token);
  return {
    accountId: accountId || payload.sub,
    sessionId: payload.session_id,
    ...(deviceId ? { deviceId } : {}),
    ...(familyId ? { familyId } : {}),
    ...(profileId ? { profileId } : {})
  };
}

export async function api(base, path, {
  token = null,
  deviceId = null,
  method = 'GET',
  body = undefined,
  operation = null,
  operationId = null,
  contentHash = null,
  ruleVersion = 1,
  signal = null
} = {}) {
  const headers = {};
  if (token) headers.authorization = `Bearer ${token}`;
  if (deviceId) headers['x-device-id'] = deviceId;
  if (body !== undefined) headers['content-type'] = 'application/json';
  const selectedOperation = operation?.operationId || operationId;
  if (selectedOperation) {
    headers['x-p9-operation-id'] = selectedOperation;
    headers['x-p9-rule-version'] = String(operation?.ruleVersion || ruleVersion);
    const selectedHash = contentHash || operation?.contentHash;
    if (selectedHash) headers['x-p9-content-hash'] = selectedHash;
  }
  const response = await fetch(`${base}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    signal
  });
  const text = await response.text();
  let payload = {};
  try { payload = JSON.parse(text); } catch { payload = { raw: text }; }
  return { status: response.status, body: payload };
}

export async function activateRule(sql, operationType, { version = 1, required = true } = {}) {
  await sql.begin(async tx => {
    await tx`update flamquiz.p9_decision_rules set status = 'retired' where operation_type = ${operationType}`;
    await tx`
      insert into flamquiz.p9_decision_rules(rule_id, operation_type, version, required, status)
      values (${P9_OPERATION_RULE_IDS[operationType]}, ${operationType}, ${version}, ${required}, 'current')
      on conflict (rule_id, operation_type, version) do update
      set required = ${required}, status = 'current'
    `;
  });
}

export async function seedProof(sql, operationType, subject, { version = 1, state = 'granted' } = {}) {
  const proofId = `proof-${randomUUID()}`;
  await sql`
    insert into flamquiz.p9_decision_proofs(
      proof_id, operation_type, subject_canonical, rule_id, rule_version, valid, state
    ) values (
      ${proofId}, ${operationType}, ${canonicalizeDecisionJson(subject)},
      ${P9_OPERATION_RULE_IDS[operationType]}, ${version}, true, ${state}
    )
  `;
  return proofId;
}

export async function grant(sql, operationType, token, accountId, scopeOptions = {}, { version = 1, state = 'granted' } = {}) {
  const subject = scope(token, accountId, scopeOptions);
  await activateRule(sql, operationType, { version });
  const proofId = await seedProof(sql, operationType, subject, { version, state });
  return { operationId: randomUUID(), ruleVersion: version, proofId, subject };
}

export async function anonymous(label) {
  const client = newClient();
  const result = await client.auth.signInAnonymously();
  assert.ifError(result.error);
  assert.ok(result.data.session?.access_token);
  return { client, session: result.data.session, userId: result.data.user.id, label };
}

export async function adult(label, { confirmed = true } = {}) {
  const email = `r6da-${label}-${randomUUID()}@example.test`;
  const password = `R6DA-${randomUUID()}-Aa9!`;
  const created = await admin.auth.admin.createUser({ email, password, email_confirm: confirmed });
  assert.ifError(created.error);
  const client = newClient();
  const signedIn = await client.auth.signInWithPassword({ email, password });
  assert.ifError(signedIn.error);
  return { client, session: signedIn.data.session, userId: created.data.user.id, email, password, label };
}

export async function enroll(sql, user, base = STANDARD_BASE) {
  const operation = await grant(sql, 'device.enroll', user.session.access_token, user.userId);
  const response = await api(base, '/devices/enroll', {
    token: user.session.access_token,
    method: 'POST',
    body: { name: 'Navigateur R6-D-A' },
    operation
  });
  assert.equal(response.status, 201, JSON.stringify(response.body));
  return { deviceId: response.body.deviceId, operation, response };
}

export async function bootstrap(sql, user, deviceId, base = STANDARD_BASE, displayName = 'Enfant invité') {
  const operation = await grant(sql, 'guest.bootstrap', user.session.access_token, user.userId, { deviceId });
  const response = await api(base, '/guest/bootstrap', {
    token: user.session.access_token,
    deviceId,
    method: 'POST',
    body: { displayName, level: '6e' },
    operation
  });
  assert.equal(response.status, 201, JSON.stringify(response.body));
  return { body: response.body, operation, response };
}

export async function provision(sql, user, deviceId, base = STANDARD_BASE) {
  const operation = await grant(sql, 'account.adult.provision', user.session.access_token, user.userId, { deviceId });
  const response = await api(base, '/account/adult/provision', {
    token: user.session.access_token,
    deviceId,
    method: 'POST',
    body: {},
    operation
  });
  return { operation, response };
}

export async function startCustomApp(t, sql, fetchImpl = globalThis.fetch) {
  const repository = createPostgresDecisionRepository({ sql });
  const engine = createDecisionEngine({ repository });
  const service = createP9AuthorizationService({ engine, sql, repository });
  const app = createApp({
    sql,
    supabaseUrl: SUPABASE_URL,
    serviceRoleKey: SERVICE_KEY,
    fetchImpl,
    allowedOrigins: [APP_ORIGIN],
    p9Authorization: service,
    p9AuthHookSecrets: [HOOK_SECRET],
    generateQuiz: async () => { throw new Error('AI must not be called in R6-D-A tests'); }
  });
  app.server.listen(0, '127.0.0.1');
  await once(app.server, 'listening');
  t.after(async () => {
    if (app.server.listening) {
      app.server.close();
      await once(app.server, 'close');
    }
  });
  return {
    base: `http://127.0.0.1:${app.server.address().port}`,
    service,
    engine,
    repository,
    authenticator: app.authenticator
  };
}

export async function mailLink(email, type = 'email_change') {
  const list = await (await fetch(`${MAILPIT_URL}/api/v1/messages`)).json();
  const rows = (list.messages || []).filter(message => (message.To || []).some(recipient => recipient.Address?.toLowerCase() === email.toLowerCase()));
  for (const row of rows.reverse()) {
    const detail = await (await fetch(`${MAILPIT_URL}/api/v1/message/${encodeURIComponent(row.ID)}`)).json();
    const match = String(detail.HTML || detail.Text || '').match(/href="([^"]+)"/) || String(detail.Text || '').match(/https?:\/\/[^\s]+/);
    if (!match) continue;
    const link = match[1].replace(/&amp;/g, '&').replace(/[)\],.]+$/, '');
    if (new URL(link).searchParams.get('type') === type) return link;
  }
  throw new Error(`confirmation link not found for ${type}`);
}

export async function callbackSession(link, expectedType = 'email_change') {
  const response = await fetch(link, { redirect: 'manual' });
  assert.equal(response.status, 303);
  const location = response.headers.get('location');
  assert.ok(location);
  const target = new URL(location);
  const fragment = new URLSearchParams(target.hash.slice(1));
  assert.equal(fragment.get('type'), expectedType);
  assert.ok(fragment.get('access_token'));
  assert.ok(fragment.get('refresh_token'));
  return {
    accessToken: fragment.get('access_token'),
    refreshToken: fragment.get('refresh_token'),
    intentId: target.searchParams.get('intent')
  };
}

export function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

export async function within(promise, label, timeoutMs = 10000) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${label} timed out`)), timeoutMs);
  });
  try {
    return await Promise.race([promise, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

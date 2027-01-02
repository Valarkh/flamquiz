import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { createRequire } from 'node:module';
import { createApp } from '../../backend/src/app.js';
import { createDatabase } from '../../backend/src/db.js';
import { createGuestErasureService } from '../../backend/src/guest-erasure.js';
import { FLAMQUIZ_TABLES, TABLE_SCOPES, fingerprint, fingerprintRows } from '../p9-r3/schema.mjs';

const require = createRequire(new URL('../../backend/package.json', import.meta.url));
const { createClient } = require('@supabase/supabase-js');
const SUPABASE_URL = (process.env.SUPABASE_URL || process.env.API_URL || '').replace(/\/$/, '');
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SERVICE_ROLE_KEY || process.env.SECRET_KEY;
const PUBLISHABLE_KEY = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY || process.env.PUBLISHABLE_KEY || process.env.ANON_KEY;
const DATABASE_URL = process.env.DATABASE_URL || process.env.DB_URL;
const EVIDENCE_FILE = process.env.P9_R5_EVIDENCE_FILE || '';
for (const [name, value] of Object.entries({ SUPABASE_URL, SERVICE_KEY, PUBLISHABLE_KEY, DATABASE_URL })) assert.ok(value, `${name} is required`);
for (const [name, value] of Object.entries({ SUPABASE_URL, DATABASE_URL })) assert.ok(['127.0.0.1', 'localhost', '::1'].includes(new URL(value).hostname), `${name} must be loopback`);

const sql = createDatabase(DATABASE_URL);
const service = createGuestErasureService({ sql });
const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const userIds = [];
const evidence = { schema: 'p9-r5-evidence-v1', inventory: null, exposure: {}, scenarios: {}, rollback: [], residuals: {}, cleanup: [] };
let primary;
let providerCalls = 0;
let providerHold = null;
let lastPurged = null;

const authOptions = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };
const newClient = () => createClient(SUPABASE_URL, PUBLISHABLE_KEY, authOptions);
const identifier = value => {
  assert.match(value, /^[A-Za-z_][A-Za-z0-9_]*$/);
  return `"${value}"`;
};
const qualified = (schema, table) => `${identifier(schema)}.${identifier(table)}`;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

function errorView(error) {
  return { name: String(error?.name || 'Error'), code: error?.code ? String(error.code).replace(/[^A-Za-z0-9_:-]/g, '').slice(0, 80) : null };
}
function claims(token) { return JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8')); }
function publicScope(guest) {
  return { label: guest.label, scopeSha256: fingerprint({ userId: guest.userId, familyId: guest.familyId, profileId: guest.profileId, deviceId: guest.deviceId }) };
}
function jpegDataUrl() {
  const bytes = Buffer.alloc(24);
  bytes[0] = 0xff; bytes[1] = 0xd8; bytes[2] = 0xff; bytes[3] = 0xc0;
  bytes.writeUInt16BE(17, 4); bytes[6] = 8; bytes.writeUInt16BE(16, 7); bytes.writeUInt16BE(32, 9); bytes[11] = 3;
  return 'data:image/jpeg;base64,' + bytes.toString('base64');
}
function providerQuiz() {
  return { title: 'Quiz synthétique P9-R5', subject: 'Maths', questions: Array.from({ length: 8 }, (_, index) => ({
    q: `Question synthétique ${index + 1} ?`, choices: ['choix A', 'choix B', 'choix C'], answer: 0,
    why: 'Explication synthétique.', tip: 'Astuce synthétique.'
  })) };
}
function makeHold() {
  let release;
  let started;
  const promise = new Promise(resolve => { release = resolve; });
  const startedPromise = new Promise(resolve => { started = resolve; });
  return { promise, startedPromise, release: () => release(), started: () => started() };
}
async function providerFetch() {
  providerCalls += 1;
  if (providerHold) {
    providerHold.started();
    await providerHold.promise;
  }
  return { ok: true, status: 200, headers: { get: () => null }, json: async () => ({
    choices: [{ message: { content: JSON.stringify(providerQuiz()) } }], usage: { prompt_tokens: 10, completion_tokens: 20 }
  }) };
}
async function startApp() {
  const app = createApp({
    sql, supabaseUrl: SUPABASE_URL, serviceRoleKey: SERVICE_KEY, allowedOrigins: [],
    fetchImpl: (url, options) => new URL(url).origin === new URL(SUPABASE_URL).origin ? globalThis.fetch(url, options) : providerFetch(url, options),
    aiConfig: { provider: 'openai', apiKey: 'p9-r5-synthetic-provider-key', model: 'p9-r5-synthetic-model', baseUrl: 'http://127.0.0.1:9/v1/chat/completions', timeoutMs: 5000, maxConcurrent: 4 }
  });
  app.server.listen(0, '127.0.0.1');
  await once(app.server, 'listening');
  return { app, base: `http://127.0.0.1:${app.server.address().port}`, async close() { if (app.server.listening) { app.server.close(); await once(app.server, 'close'); } } };
}
async function api(path, token, deviceId, method = 'GET', body = undefined) {
  const headers = {};
  if (token) headers.authorization = `Bearer ${token}`;
  if (deviceId) headers['x-device-id'] = deviceId;
  if (body !== undefined) headers['content-type'] = 'application/json';
  const response = await fetch(primary.base + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: response.status, json: await response.json().catch(() => ({})) };
}
async function anonymous() {
  const client = newClient();
  const result = await client.auth.signInAnonymously();
  assert.ifError(result.error);
  assert.ok(result.data.session?.access_token);
  userIds.push(result.data.user.id);
  return { client, session: result.data.session, userId: result.data.user.id };
}
async function makeEmptyGuest(label, { enrollOnly = false } = {}) {
  const auth = await anonymous();
  const enrolled = await api('/devices/enroll', auth.session.access_token, null, 'POST', { name: `Appareil synthétique ${label}` });
  assert.equal(enrolled.status, 201, JSON.stringify(enrolled.json));
  const guest = { label, userId: auth.userId, token: auth.session.access_token, refreshToken: auth.session.refresh_token, sessionId: claims(auth.session.access_token).session_id, deviceId: enrolled.json.deviceId, familyId: null, profileId: null, displayName: null };
  if (!enrollOnly) {
    const bootstrapped = await api('/guest/bootstrap', guest.token, guest.deviceId, 'POST', { displayName: `Invité synthétique ${label} ${randomUUID()}`, level: '6e' });
    assert.equal(bootstrapped.status, 201, JSON.stringify(bootstrapped.json));
    guest.familyId = bootstrapped.json.family.family_id;
    guest.profileId = bootstrapped.json.profile.profile_id;
    guest.displayName = bootstrapped.json.profile.display_name;
  }
  return guest;
}
async function generateQuiz(guest, generationId) {
  return api(`/profiles/${guest.profileId}/ai/quiz`, guest.token, guest.deviceId, 'POST', {
    prompt: 'Leçon synthétique P9-R5, créer huit questions.', images: [jpegDataUrl()], chapterId: 'p9-r5', generationId
  });
}
async function completeGeneratedQuiz(guest, generationId) {
  const rows = await sql`select quiz_id, quiz_version from flamquiz.ai_generations where family_id = ${guest.familyId} and profile_id = ${guest.profileId} and generation_id = ${generationId}`;
  assert.equal(rows.length, 1);
  guest.generationId = generationId;
  guest.quizId = rows[0].quiz_id;
  guest.quizVersion = rows[0].quiz_version;
  const document = await api(`/profiles/${guest.profileId}/documents/session-quiz`, guest.token, guest.deviceId, 'PUT', { data: { id: 'session-quiz', profileId: guest.profileId, status: 'active', quizId: guest.quizId, quizVersion: guest.quizVersion, questionIndex: 0, answers: [] }, baseRevision: 0 });
  assert.equal(document.status, 200, JSON.stringify(document.json));
  const quizRows = await sql`select questions from flamquiz.quiz_versions where family_id = ${guest.familyId} and profile_id = ${guest.profileId} and quiz_id = ${guest.quizId} and quiz_version = ${guest.quizVersion}`;
  assert.equal(quizRows.length, 1);
  guest.answers = quizRows[0].questions.map(question => ({ questionId: question.id, choiceId: question.correctChoiceId }));
  guest.operationId = `op-p9-r5-${guest.label}-applied`;
  guest.attemptId = `attempt-p9-r5-${guest.label}-applied`;
  const completed = await api(`/profiles/${guest.profileId}/completions`, guest.token, guest.deviceId, 'POST', { operationId: guest.operationId, attemptId: guest.attemptId, quizId: guest.quizId, quizVersion: guest.quizVersion, baseRevision: 0, answers: guest.answers });
  assert.equal(completed.status, 200, JSON.stringify(completed.json));
  guest.conflictOperationId = `op-p9-r5-${guest.label}-stale`;
  guest.conflictAttemptId = `attempt-p9-r5-${guest.label}-stale`;
  const conflict = await api(`/profiles/${guest.profileId}/completions`, guest.token, guest.deviceId, 'POST', { operationId: guest.conflictOperationId, attemptId: guest.conflictAttemptId, quizId: guest.quizId, quizVersion: guest.quizVersion, baseRevision: 0, answers: guest.answers });
  assert.equal(conflict.status, 409, JSON.stringify(conflict.json));
}
async function makePopulatedGuest(label) {
  const guest = await makeEmptyGuest(label);
  const generationId = `gen-p9-r5-${label}-${randomUUID()}`;
  const generated = await generateQuiz(guest, generationId);
  assert.equal(generated.status, 200, JSON.stringify(generated.json));
  await completeGeneratedQuiz(guest, generationId);
  return guest;
}

async function tableExists(schema, table) {
  const rows = await sql`select exists(select 1 from information_schema.tables where table_schema = ${schema} and table_name = ${table} and table_type = 'BASE TABLE') as present`;
  return rows[0].present === true;
}
async function scopedRows(entry, guest) {
  const table = qualified(entry.schema, entry.table);
  if (entry.scope === 'account') return sql.unsafe(`select * from ${table} where ${identifier(entry.columns[0])} = $1`, [guest.userId]);
  if (entry.scope === 'family') return sql.unsafe(`select * from ${table} where ${identifier(entry.columns[0])} = $1`, [guest.familyId]);
  return sql.unsafe(`select * from ${table} where ${identifier(entry.columns[0])} = $1 and ${identifier(entry.columns[1])} = $2`, [guest.familyId, guest.profileId]);
}
async function snapshotGuest(guest) {
  const snapshot = {};
  for (const entry of TABLE_SCOPES) {
    const key = `${entry.schema}.${entry.table}`;
    if (!await tableExists(entry.schema, entry.table)) { snapshot[key] = { present: false, count: 0, sha256: null }; continue; }
    const rows = guest.familyId === null && entry.scope !== 'account' ? [] : await scopedRows(entry, guest);
    snapshot[key] = { present: true, count: rows.length, sha256: fingerprintRows(rows) };
  }
  return snapshot;
}
function remainingRows(snapshot) { return Object.fromEntries(Object.entries(snapshot).filter(([, value]) => value.present && value.count > 0)); }
async function allTables() {
  return sql`select table_schema, table_name from information_schema.tables where table_type = 'BASE TABLE' and table_schema not in ('pg_catalog', 'information_schema') order by 1, 2`;
}
async function residualScan(guest) {
  const ids = [...new Set([guest.userId, guest.sessionId, guest.deviceId, guest.familyId, guest.profileId, guest.generationId, guest.quizId, guest.operationId, guest.attemptId, guest.conflictOperationId, guest.conflictAttemptId, guest.displayName].filter(value => typeof value === 'string' && value.length > 0))];
  const tables = await allTables();
  const residuals = [];
  let jsonColumns = 0;
  for (const table of tables) {
    const columns = await sql`select column_name, data_type from information_schema.columns where table_schema = ${table.table_schema} and table_name = ${table.table_name} order by ordinal_position`;
    jsonColumns += columns.filter(column => ['json', 'jsonb'].includes(column.data_type)).length;
    if (columns.length === 0 || ids.length === 0) continue;
    const values = [...ids, ...ids.map(id => `%${id}%`)];
    const exact = ids.map((_, index) => `$${index + 1}`).join(', ');
    const where = columns.map(column => {
      const name = identifier(column.column_name);
      const likes = ids.map((_, index) => `cast(${name} as text) like $${ids.length + index + 1}`).join(' or ');
      return `(cast(${name} as text) in (${exact}) or ${likes})`;
    }).join(' or ');
    const counted = await sql.unsafe(`select count(*)::int as n from ${qualified(table.table_schema, table.table_name)} where ${where}`, values);
    if (Number(counted[0].n) > 0) residuals.push({ table: `${table.table_schema}.${table.table_name}`, count: Number(counted[0].n) });
  }
  return { tablesExamined: tables.length, jsonColumnsExamined: jsonColumns, residuals };
}
async function foreignKeyInventory() {
  return sql`select con.oid::text as oid, child_ns.nspname as child_schema, child.relname as child_table, parent_ns.nspname as parent_schema, parent.relname as parent_table, con.conname,
    array(select attribute.attname from unnest(con.conkey) with ordinality as key(attnum, position) join pg_attribute attribute on attribute.attrelid = con.conrelid and attribute.attnum = key.attnum order by key.position) as child_columns,
    array(select attribute.attname from unnest(con.confkey) with ordinality as key(attnum, position) join pg_attribute attribute on attribute.attrelid = con.confrelid and attribute.attnum = key.attnum order by key.position) as parent_columns
    from pg_constraint con join pg_class child on child.oid = con.conrelid join pg_namespace child_ns on child_ns.oid = child.relnamespace join pg_class parent on parent.oid = con.confrelid join pg_namespace parent_ns on parent_ns.oid = parent.relnamespace
    where con.contype = 'f' and child_ns.nspname not in ('pg_catalog', 'information_schema') order by 2, 3, 6`;
}
async function orphanScan() {
  const constraints = await foreignKeyInventory();
  const orphans = [];
  for (const constraint of constraints) {
    const child = qualified(constraint.child_schema, constraint.child_table);
    const parent = qualified(constraint.parent_schema, constraint.parent_table);
    const join = constraint.child_columns.map((column, index) => `c.${identifier(column)} = p.${identifier(constraint.parent_columns[index])}`).join(' and ');
    const present = constraint.child_columns.map(column => `c.${identifier(column)} is not null`).join(' and ');
    const rows = await sql.unsafe(`select count(*)::int as n from ${child} c left join ${parent} p on ${join} where ${present} and p.${identifier(constraint.parent_columns[0])} is null`);
    if (Number(rows[0].n) > 0) orphans.push({ constraint: constraint.conname, child: `${constraint.child_schema}.${constraint.child_table}`, parent: `${constraint.parent_schema}.${constraint.parent_table}`, count: Number(rows[0].n) });
  }
  return orphans;
}

async function cleanupAccount(userId) {
  await sql.begin(async tx => {
    await tx`select set_config('flamquiz.allow_purge', 'on', true)`;
    const families = await tx`select family_id from flamquiz.families where owner_account_id = ${userId}`;
    for (const family of families) {
      const profiles = await tx`select profile_id from flamquiz.profiles where family_id = ${family.family_id}`;
      for (const profile of profiles) {
        const scope = [family.family_id, profile.profile_id];
        await tx`delete from flamquiz.reward_events where family_id = ${scope[0]} and profile_id = ${scope[1]}`;
        await tx`delete from flamquiz.receipts where family_id = ${scope[0]} and profile_id = ${scope[1]}`;
        await tx`delete from flamquiz.conflicts where family_id = ${scope[0]} and profile_id = ${scope[1]}`;
        await tx`delete from flamquiz.profile_badges where family_id = ${scope[0]} and profile_id = ${scope[1]}`;
        await tx`delete from flamquiz.attempts where family_id = ${scope[0]} and profile_id = ${scope[1]}`;
        await tx`delete from flamquiz.operations where family_id = ${scope[0]} and profile_id = ${scope[1]}`;
        await tx`delete from flamquiz.ai_generations where family_id = ${scope[0]} and profile_id = ${scope[1]}`;
        await tx`delete from flamquiz.profile_ai_usage where family_id = ${scope[0]} and profile_id = ${scope[1]}`;
        await tx`delete from flamquiz.profile_pin_devices where family_id = ${scope[0]} and profile_id = ${scope[1]}`;
        await tx`delete from flamquiz.profile_pin_credentials where family_id = ${scope[0]} and profile_id = ${scope[1]}`;
        await tx`delete from flamquiz.profile_documents where family_id = ${scope[0]} and profile_id = ${scope[1]}`;
        await tx`delete from flamquiz.quiz_versions where family_id = ${scope[0]} and profile_id = ${scope[1]}`;
        await tx`delete from flamquiz.profile_aggregates where family_id = ${scope[0]} and profile_id = ${scope[1]}`;
        await tx`delete from flamquiz.profiles where family_id = ${scope[0]} and profile_id = ${scope[1]}`;
      }
      await tx`delete from flamquiz.family_aggregates where family_id = ${family.family_id}`;
      await tx`delete from flamquiz.families where family_id = ${family.family_id}`;
    }
    await tx`delete from flamquiz.guest_ai_allocations where account_id = ${userId}`;
    await tx`delete from flamquiz.guest_profiles where account_id = ${userId}`;
    await tx`delete from flamquiz.conversion_intents where account_id = ${userId}`;
    await tx`delete from flamquiz.session_devices where account_id = ${userId}`;
    await tx`delete from flamquiz.devices where account_id = ${userId}`;
    await tx`delete from flamquiz.parent_accounts where account_id = ${userId}`;
    await tx`delete from flamquiz.account_identities where account_id = ${userId}`;
    await tx`delete from auth.users where id = ${userId}`;
  });
}
function redact(value) {
  if (typeof value === 'string') return value.replace(/[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/gi, '<uuid>').replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, '<jwt>').replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '<email>');
  if (Array.isArray(value)) return value.map(redact);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, redact(item)]));
  return value;
}
async function saveEvidence() {
  if (!EVIDENCE_FILE) return;
  await mkdir(dirname(EVIDENCE_FILE), { recursive: true });
  await writeFile(EVIDENCE_FILE, JSON.stringify(redact(evidence), null, 2) + '\n');
}

test.before(async () => { primary = await startApp(); });
test.after(async () => {
  for (const userId of [...new Set(userIds)]) {
    try { await cleanupAccount(userId); } catch (error) { evidence.cleanup.push({ account: 'redacted', error: errorView(error) }); }
  }
  await primary?.close().catch(error => evidence.cleanup.push({ app: errorView(error) }));
  await saveEvidence().catch(error => evidence.cleanup.push({ evidence: errorView(error) }));
  await sql.end();
});

test('P9-R5 L3 inventaire réel et absence d’exposition client/admin', async () => {
  const tables = await allTables();
  const fks = await foreignKeyInventory();
  const triggers = await sql`select event_object_schema as schema, event_object_table as table, trigger_name as name from information_schema.triggers where trigger_schema not in ('pg_catalog', 'information_schema') order by 1, 2, 3`;
  const functions = await sql`select ns.nspname as schema, p.proname as name from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace where ns.nspname = 'flamquiz' order by p.proname`;
  const storage = await sql`select table_schema, table_name from information_schema.tables where table_schema = 'storage' and table_type = 'BASE TABLE'`;
  const actualFlamquiz = tables
    .filter(row => row.table_schema === 'flamquiz')
    .map(row => row.table_name)
    .sort();
  assert.deepEqual(actualFlamquiz, [...FLAMQUIZ_TABLES].sort(), 'all migration-created FlamQuiz tables must be inventoried');

  const requiredForeignKeys = [
    ['flamquiz', 'catalogue_registrars', 'auth', 'users'],
    ['flamquiz', 'catalogue_contributions', 'auth', 'users'],
    ['flamquiz', 'catalogue_audit_events', 'auth', 'users'],
    ['flamquiz', 'catalogue_submissions', 'auth', 'users'],
    ['flamquiz', 'profile_deletions', 'flamquiz', 'families'],
    ['flamquiz', 'profile_deletions', 'auth', 'users']
  ];
  for (const [childSchema, childTable, parentSchema, parentTable] of requiredForeignKeys) {
    assert.ok(fks.some(row => row.child_schema === childSchema && row.child_table === childTable
      && row.parent_schema === parentSchema && row.parent_table === parentTable),
    `missing FK ${childSchema}.${childTable} -> ${parentSchema}.${parentTable}`);
  }

  const triggerNames = triggers.map(row => row.name);
  for (const name of [
    'quiz_versions_immutable',
    'catalogue_contributions_immutable',
    'catalogue_audit_events_immutable',
    'catalogue_submission_reviews_immutable',
    'catalogue_submissions_workflow_only',
    'catalogue_registrars_revocation_only'
  ]) assert.ok(triggerNames.includes(name), `missing integrity trigger ${name}`);

  const functionNames = functions.map(row => row.name);
  for (const name of [
    'reject_immutable_mutation',
    'touch_updated_at',
    'reject_catalogue_history_mutation',
    'catalogue_submission_workflow_only',
    'catalogue_registrar_revocation_only'
  ]) assert.ok(functionNames.includes(name), `missing integrity function ${name}`);

  assert.equal(storage.length, 0);
  evidence.inventory = {
    tables: tables.length,
    flamquizTables: actualFlamquiz,
    foreignKeys: fks.length,
    triggers: triggers.length,
    functions: functionNames,
    storageObjects: storage.length,
    tableNames: tables.map(row => `${row.table_schema}.${row.table_name}`)
  };
  const source = await readFile(new URL('../../backend/src/app.js', import.meta.url), 'utf8');
  assert.equal(source.includes('guest-erasure'), false);
  const statuses = {};
  for (const path of ['/guest/erasure', '/admin/guest/erasure', '/account/erasure']) {
    const response = await api(path, 'invalid', null, 'POST', {});
    statuses[path] = response.status;
    assert.equal(response.status, 404);
  }
  const rpc = await fetch(`${SUPABASE_URL}/rest/v1/rpc/purge_guest_account`, { method: 'POST', headers: { apikey: PUBLISHABLE_KEY, 'content-type': 'application/json' }, body: '{}' });
  statuses.rpc = rpc.status;
  assert.notEqual(rpc.status, 200);
  evidence.exposure = { appSourceImport: false, routeStatuses: statuses, sqlFunctionAdded: false };
});

test('P9-R5 L3 invité enrôlé sans famille : purge, révocation et absence de résidus', async () => {
  const guest = await makeEmptyGuest('empty', { enrollOnly: true });
  const before = await snapshotGuest(guest);
  assert.equal(before['flamquiz.families'].count, 0);
  const result = await service.purgeGuestAccount(guest.userId);
  assert.equal(result.ok, true, JSON.stringify(result));
  assert.equal(result.status, 'purged');
  const oldToken = await api('/family/snapshot', guest.token, guest.deviceId);
  assert.equal(oldToken.status, 401);
  const residual = await residualScan(guest);
  assert.deepEqual(residual.residuals, []);
  assert.deepEqual(await orphanScan(), []);
  evidence.scenarios.empty = { result: { ok: result.ok, status: result.status }, oldTokenStatus: oldToken.status, residual };
  lastPurged = guest;
});

test('P9-R5 L3 invité peuplé, rollback SQL à chaque étape, isolation et rejeu ancien', async t => {
  const target = await makePopulatedGuest('target');
  const control = await makePopulatedGuest('control');
  const beforeTarget = await snapshotGuest(target);
  const beforeControl = await snapshotGuest(control);
  for (const table of ['flamquiz.quiz_versions', 'flamquiz.operations', 'flamquiz.attempts', 'flamquiz.reward_events', 'flamquiz.receipts', 'flamquiz.conflicts', 'flamquiz.profile_documents', 'flamquiz.ai_generations', 'flamquiz.profile_ai_usage', 'flamquiz.guest_profiles', 'flamquiz.guest_ai_allocations']) {
    assert.ok(beforeTarget[table].count > 0, `${table} must be populated`);
    assert.ok(beforeControl[table].count > 0, `control ${table} must be populated`);
  }
  const guestLinkedCatalogueTables = [
    'flamquiz.catalogue_registrars',
    'flamquiz.catalogue_contributions',
    'flamquiz.catalogue_audit_events',
    'flamquiz.catalogue_submissions'
  ];
  for (const table of guestLinkedCatalogueTables) {
    assert.equal(beforeTarget[table]?.count, 0, `guest must not own immutable catalogue history: ${table}`);
    assert.equal(beforeControl[table]?.count, 0, `control guest must not own immutable catalogue history: ${table}`);
  }
  assert.equal(beforeTarget['flamquiz.profile_deletions']?.count, 0, 'fresh guest must not have profile deletion tombstones');
  evidence.scenarios.populated = {
    target: publicScope(target),
    control: publicScope(control),
    beforeTargetCounts: Object.fromEntries(Object.entries(beforeTarget).map(([key, value]) => [key, value.count])),
    guestLinkedCatalogueTables,
    providerCalls
  };
  const stages = ['identity_lock', 'scope_lock', 'reward_events', 'receipts', 'conflicts', 'profile_badges', 'attempts', 'operations', 'ai_generations', 'profile_ai_usage', 'profile_pin_devices', 'profile_pin_credentials', 'profile_documents', 'quiz_versions', 'profile_aggregates', 'guest_ai_allocations', 'guest_profiles', 'profiles', 'conversion_intents', 'family_aggregates', 'families', 'session_devices', 'devices', 'account_identities', 'auth_user', 'before_commit'];
  for (const stage of stages) {
    let sqlCode = null;
    const injected = createGuestErasureService({ sql, beforeStage: async (current, tx) => {
      if (current !== stage) return;
      try { await tx`select * from flamquiz.p9_r5_intentionally_missing`; } catch (error) { sqlCode = error.code; throw error; }
    } });
    await assert.rejects(injected.purgeGuestAccount(target.userId), error => error.code === 'PURGE_FAILED');
    assert.equal(sqlCode, '42P01', stage);
    assert.deepEqual(await snapshotGuest(target), beforeTarget, `rollback ${stage}`);
    evidence.rollback.push({ stage, sqlCode, rollbackVerified: true });
  }
  assert.deepEqual(await snapshotGuest(control), beforeControl);
  await t.test('purge réussie et aucun résidu dans toutes les tables inventoriées, JSON inclus', async () => {
    const result = await service.purgeGuestAccount(target.userId);
    assert.equal(result.ok, true, JSON.stringify(result));
    const after = await snapshotGuest(target);
    assert.deepEqual(remainingRows(after), {});
    assert.deepEqual(await snapshotGuest(control), beforeControl);
    const residual = await residualScan(target);
    assert.deepEqual(residual.residuals, []);
    const orphans = await orphanScan();
    assert.deepEqual(orphans, []);
    const oldToken = await api('/family/snapshot', target.token, target.deviceId);
    assert.equal(oldToken.status, 401);
    const refresh = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, { method: 'POST', headers: { apikey: PUBLISHABLE_KEY, 'content-type': 'application/json' }, body: JSON.stringify({ refresh_token: target.refreshToken }) });
    assert.ok([400, 401].includes(refresh.status));
    const replay = await api(`/profiles/${target.profileId}/completions`, target.token, target.deviceId, 'POST', { operationId: `op-p9-r5-replay-${randomUUID()}`, attemptId: `attempt-p9-r5-replay-${randomUUID()}`, quizId: target.quizId, quizVersion: target.quizVersion, baseRevision: 0, answers: target.answers });
    assert.equal(replay.status, 401);
    assert.deepEqual((await residualScan(target)).residuals, []);
    assert.deepEqual(await orphanScan(), []);
    assert.deepEqual(await snapshotGuest(control), beforeControl);
    const repeated = await service.purgeGuestAccount(target.userId);
    assert.deepEqual(repeated, { ok: false, status: 'already_absent', code: 'GUEST_IDENTITY_NOT_FOUND' });
    evidence.scenarios.populated.after = { remaining: remainingRows(after), residual, orphans, oldTokenStatus: oldToken.status, refreshStatus: refresh.status, replayStatus: replay.status, repeated };
    evidence.residuals = { target: residual, foreignKeyOrphans: orphans, controlUnchanged: true };
    lastPurged = target;
  });
});

test('P9-R5 L3 refus adulte, converti, conversion pendante et périmètre ambigu', async () => {
  const outcomes = {};
  const adultAuth = await admin.auth.admin.createUser({ email: `p9-r5-adult-${randomUUID()}@example.test`, password: 'synthetic-p9-r5-password', email_confirm: true });
  assert.ifError(adultAuth.error);
  const adultId = adultAuth.data.user.id;
  userIds.push(adultId);
  await sql`insert into flamquiz.parent_accounts(account_id) values (${adultId})`;
  await sql`insert into flamquiz.account_identities(account_id, kind, state, finalized_at) values (${adultId}, 'adult', 'adult_finalized', now())`;
  outcomes.adult = await service.purgeGuestAccount(adultId);
  assert.equal(outcomes.adult.status, 'adult_forbidden');
  assert.equal((await sql`select count(*)::int as n from auth.users where id = ${adultId}`)[0].n, 1);
  await cleanupAccount(adultId);

  const converted = await makeEmptyGuest('converted');
  await sql`update auth.users set is_anonymous = false, email = ${`p9-r5-converted-${randomUUID()}@example.test`} where id = ${converted.userId}`;
  const convertedBefore = await snapshotGuest(converted);
  outcomes.converted = await service.purgeGuestAccount(converted.userId);
  assert.equal(outcomes.converted.status, 'conversion_forbidden');
  assert.deepEqual(await snapshotGuest(converted), convertedBefore);
  await cleanupAccount(converted.userId);

  const pending = await makeEmptyGuest('pending');
  await sql`insert into flamquiz.conversion_intents(intent_id, account_id, email, original_session_id, redirect_to, state) values (${randomUUID()}, ${pending.userId}, ${`p9-r5-pending-${randomUUID()}@example.test`}, ${pending.sessionId}, 'http://127.0.0.1:4173', 'adult_conversion_pending_email_confirmation')`;
  const pendingBefore = await snapshotGuest(pending);
  outcomes.pending = await service.purgeGuestAccount(pending.userId);
  assert.equal(outcomes.pending.status, 'conversion_forbidden');
  assert.deepEqual(await snapshotGuest(pending), pendingBefore);
  await cleanupAccount(pending.userId);

  const reserved = await makeEmptyGuest('reserved');
  await sql`insert into flamquiz.profile_ai_usage(family_id, profile_id, period_key, reserved_units) values (${reserved.familyId}, ${reserved.profileId}, 'p9-r5-reserved', 1)`;
  const reservedBefore = await snapshotGuest(reserved);
  outcomes.reservedProfile = await service.purgeGuestAccount(reserved.userId);
  assert.equal(outcomes.reservedProfile.status, 'operation_in_progress');
  assert.deepEqual(await snapshotGuest(reserved), reservedBefore);
  await cleanupAccount(reserved.userId);

  const ambiguous = await makeEmptyGuest('ambiguous');
  const secondProfile = randomUUID();
  await sql`insert into flamquiz.profiles(profile_id, family_id, display_name, level) values (${secondProfile}, ${ambiguous.familyId}, 'Second profil synthétique', '6e')`;
  await sql`insert into flamquiz.profile_aggregates(family_id, profile_id) values (${ambiguous.familyId}, ${secondProfile})`;
  const ambiguousBefore = await snapshotGuest(ambiguous);
  outcomes.ambiguous = await service.purgeGuestAccount(ambiguous.userId);
  assert.equal(outcomes.ambiguous.status, 'ambiguous_scope');
  assert.deepEqual(await snapshotGuest(ambiguous), ambiguousBefore);
  await sql`delete from flamquiz.profiles where profile_id = ${secondProfile}`;
  const cleaned = await service.purgeGuestAccount(ambiguous.userId);
  assert.equal(cleaned.ok, true);
  evidence.scenarios.refusals = Object.fromEntries(Object.entries(outcomes).map(([key, value]) => [key, { ok: value.ok, status: value.status, code: value.code }]));
});

test('P9-R5 L3 opération provider réelle en cours : refus puis purge après finalisation', async () => {
  const guest = await makeEmptyGuest('active');
  const generationId = `gen-p9-r5-active-${randomUUID()}`;
  providerHold = makeHold();
  const request = generateQuiz(guest, generationId);
  try {
    await providerHold.startedPromise;
    let status = null;
    for (let index = 0; index < 40; index += 1) {
      const rows = await sql`select status from flamquiz.ai_generations where family_id = ${guest.familyId} and profile_id = ${guest.profileId} and generation_id = ${generationId}`;
      status = rows[0]?.status;
      if (status === 'running') break;
      await sleep(25);
    }
    assert.equal(status, 'running');
    const before = await snapshotGuest(guest);
    const refused = await service.purgeGuestAccount(guest.userId);
    assert.deepEqual(refused, { ok: false, status: 'operation_in_progress', code: 'GUEST_OPERATION_IN_PROGRESS' });
    assert.deepEqual(await snapshotGuest(guest), before);
    providerHold.release();
    providerHold = null;
    const generated = await request;
    assert.equal(generated.status, 200, JSON.stringify(generated.json));
    await completeGeneratedQuiz(guest, generationId);
    const purged = await service.purgeGuestAccount(guest.userId);
    assert.equal(purged.ok, true, JSON.stringify(purged));
    evidence.scenarios.activeProvider = { refused, finalStatus: 'completed', purged: { ok: purged.ok, status: purged.status }, providerCalls };
  } finally {
    if (providerHold) { providerHold.release(); providerHold = null; }
    await request.catch(() => {});
  }
});

test('P9-R5 L3 concurrence, double exécution et nouvel invité sans collision', async () => {
  const concurrent = await makeEmptyGuest('concurrent');
  const results = await Promise.all([service.purgeGuestAccount(concurrent.userId), service.purgeGuestAccount(concurrent.userId)]);
  assert.deepEqual(results.map(result => result.status).sort(), ['already_absent', 'purged']);
  assert.deepEqual((await residualScan(concurrent)).residuals, []);
  const fresh = await makeEmptyGuest('fresh');
  assert.notEqual(fresh.userId, lastPurged.userId);
  assert.notEqual(fresh.familyId, lastPurged.familyId);
  assert.notEqual(fresh.profileId, lastPurged.profileId);
  const purged = await service.purgeGuestAccount(fresh.userId);
  assert.equal(purged.ok, true);
  evidence.scenarios.concurrency = { statuses: results.map(result => result.status).sort(), repeated: results.find(result => result.status === 'already_absent'), freshCollision: false, freshPurged: purged.status };
});

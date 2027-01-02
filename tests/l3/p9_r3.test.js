import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { createRequire } from 'node:module';
import { createApp } from '../../backend/src/app.js';
import { createDatabase } from '../../backend/src/db.js';
import { FLAMQUIZ_TABLES, TABLE_SCOPES, fingerprintRows } from '../p9-r3/schema.mjs';
import { redactForEvidence } from '../p9-r3/redact.mjs';

const require = createRequire(new URL('../../backend/package.json', import.meta.url));
const { createClient } = require('@supabase/supabase-js');

const SUPABASE_URL = (process.env.SUPABASE_URL || process.env.API_URL || '').replace(/\/$/, '');
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SERVICE_ROLE_KEY || process.env.SECRET_KEY;
const PUBLISHABLE_KEY = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY || process.env.PUBLISHABLE_KEY || process.env.ANON_KEY;
const DATABASE_URL = process.env.DATABASE_URL || process.env.DB_URL;
const APP_ORIGIN = 'http://127.0.0.1:4173';

for (const [name, value] of Object.entries({ SUPABASE_URL, SERVICE_KEY, PUBLISHABLE_KEY, DATABASE_URL })) {
  assert.ok(value, `${name} is required`);
}
for (const [name, value] of Object.entries({ SUPABASE_URL, DATABASE_URL })) {
  assert.ok(['127.0.0.1', 'localhost', '::1'].includes(new URL(value).hostname), `${name} must be loopback`);
}

const authOptions = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };
const newClient = () => createClient(SUPABASE_URL, PUBLISHABLE_KEY, authOptions);
const admin = createClient(SUPABASE_URL, SERVICE_KEY, authOptions);
const sql = createDatabase(DATABASE_URL);
const userIds = [];
const evidence = { schema: 'p9-r3-evidence-v1', inventory: null, guests: {}, deletion: {}, residuals: {}, cleanup: [] };
let primary;

function identifier(value) {
  assert.match(value, /^[A-Za-z_][A-Za-z0-9_]*$/);
  return `"${value}"`;
}

function qualified(schema, table) {
  return `${identifier(schema)}.${identifier(table)}`;
}

function errorView(error) {
  return {
    name: String(error?.name || 'Error'),
    code: error?.code ? String(error.code) : null,
    message: String(error?.message || error).slice(0, 500).replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, '<redacted>')
  };
}

function claims(token) {
  return JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8'));
}

function jpegDataUrl() {
  const bytes = Buffer.alloc(24);
  bytes[0] = 0xff;
  bytes[1] = 0xd8;
  bytes[2] = 0xff;
  bytes[3] = 0xc0;
  bytes.writeUInt16BE(17, 4);
  bytes[6] = 8;
  bytes.writeUInt16BE(16, 7);
  bytes.writeUInt16BE(32, 9);
  bytes[11] = 3;
  return 'data:image/jpeg;base64,' + bytes.toString('base64');
}

function providerQuiz() {
  return {
    title: 'Quiz synthétique P9-R3',
    subject: 'Maths',
    questions: Array.from({ length: 8 }, (_, index) => ({
      q: `Question synthétique ${index + 1} ?`,
      choices: ['choix A', 'choix B', 'choix C'],
      answer: 0,
      why: 'Explication synthétique.',
      tip: 'Astuce synthétique.'
    }))
  };
}

function makeProvider() {
  const state = { calls: 0 };
  const fetchImpl = async () => {
    state.calls += 1;
    return {
      ok: true,
      status: 200,
      headers: { get: () => null },
      json: async () => ({
        choices: [{ message: { content: JSON.stringify(providerQuiz()) } }],
        usage: { prompt_tokens: 10, completion_tokens: 20 }
      })
    };
  };
  return { state, fetchImpl };
}

async function startApp(provider) {
  const app = createApp({
    sql,
    supabaseUrl: SUPABASE_URL,
    serviceRoleKey: SERVICE_KEY,
    allowedOrigins: [APP_ORIGIN],
    fetchImpl: (url, options) => new URL(url).origin === new URL(SUPABASE_URL).origin
      ? globalThis.fetch(url, options)
      : provider.fetchImpl(url, options),
    aiConfig: {
      provider: 'openai',
      apiKey: 'p9-r3-synthetic-provider-key',
      model: 'p9-r3-synthetic-model',
      baseUrl: 'http://127.0.0.1:9/v1/chat/completions',
      timeoutMs: 1500,
      maxConcurrent: 1
    }
  });
  app.server.listen(0, '127.0.0.1');
  await once(app.server, 'listening');
  return {
    app,
    base: `http://127.0.0.1:${app.server.address().port}`,
    async close() {
      if (app.server.listening) {
        app.server.close();
        await once(app.server, 'close');
      }
    }
  };
}

async function api(path, token, deviceId, method = 'GET', body = undefined) {
  const headers = { authorization: `Bearer ${token}` };
  if (deviceId) headers['x-device-id'] = deviceId;
  if (body !== undefined) headers['content-type'] = 'application/json';
  const response = await fetch(primary.base + path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  return { status: response.status, json: await response.json() };
}

async function anonymous() {
  const client = newClient();
  const result = await client.auth.signInAnonymously();
  assert.ifError(result.error);
  assert.ok(result.data.session?.access_token);
  userIds.push(result.data.user.id);
  return { client, session: result.data.session, userId: result.data.user.id };
}

async function makeGuest(label) {
  const auth = await anonymous();
  const enrolled = await api('/devices/enroll', auth.session.access_token, null, 'POST', { name: `Appareil P9-R3 ${label}` });
  assert.equal(enrolled.status, 201, JSON.stringify(enrolled.json));
  const deviceId = enrolled.json.deviceId;
  const bootstrapped = await api('/guest/bootstrap', auth.session.access_token, deviceId, 'POST', {
    displayName: `Invité P9-R3 ${label} ${randomUUID()}`,
    level: '6e'
  });
  assert.equal(bootstrapped.status, 201, JSON.stringify(bootstrapped.json));
  const familyId = bootstrapped.json.family.family_id;
  const profileId = bootstrapped.json.profile.profile_id;
  const generationId = `gen-p9-r3-${label}-${randomUUID()}`;
  const generated = await api(`/profiles/${profileId}/ai/quiz`, auth.session.access_token, deviceId, 'POST', {
    prompt: 'Les images montrent une leçon synthétique. Crée 8 questions.',
    images: [jpegDataUrl()],
    chapterId: 'p9-r3',
    generationId
  });
  assert.equal(generated.status, 200, JSON.stringify(generated.json));
  const generationRows = await sql`
    select quiz_id, quiz_version from flamquiz.ai_generations
    where family_id = ${familyId} and profile_id = ${profileId} and generation_id = ${generationId}
  `;
  assert.equal(generationRows.length, 1);
  const quizId = generationRows[0].quiz_id;
  const quizVersion = generationRows[0].quiz_version;
  const sessionDocument = await api(`/profiles/${profileId}/documents/session-quiz`, auth.session.access_token, deviceId, 'PUT', {
    data: {
      id: 'session-quiz',
      profileId,
      status: 'active',
      quizId,
      quizVersion,
      questionIndex: 0,
      answers: []
    },
    baseRevision: 0
  });
  assert.equal(sessionDocument.status, 200, JSON.stringify(sessionDocument.json));
  const quizRows = await sql`
    select questions from flamquiz.quiz_versions
    where family_id = ${familyId} and profile_id = ${profileId} and quiz_id = ${quizId} and quiz_version = ${quizVersion}
  `;
  assert.equal(quizRows.length, 1);
  const answers = quizRows[0].questions.map(question => ({ questionId: question.id, choiceId: question.correctChoiceId }));
  const operationId = `op-p9-r3-${label}-applied`;
  const attemptId = `attempt-p9-r3-${label}-applied`;
  const completed = await api(`/profiles/${profileId}/completions`, auth.session.access_token, deviceId, 'POST', {
    operationId,
    attemptId,
    quizId,
    quizVersion,
    baseRevision: 0,
    answers
  });
  assert.equal(completed.status, 200, JSON.stringify(completed.json));
  // Deterministic synthetic fixture: exercise badge erasure even when the generated
  // quiz does not independently qualify for a progression badge.
  const badgeFixture = await sql`
    insert into flamquiz.profile_badges (family_id, profile_id, badge_id, attempt_id)
    values (${familyId}, ${profileId}, 'q1', ${attemptId})
    on conflict (family_id, profile_id, badge_id) do nothing
    returning badge_id
  `;
  const existingBadge = badgeFixture.length === 0 ? await sql`
    select badge_id from flamquiz.profile_badges
    where family_id = ${familyId} and profile_id = ${profileId} and badge_id = 'q1'
  ` : badgeFixture;
  assert.equal(existingBadge.length, 1, 'synthetic q1 badge fixture must exist');
  const conflictOperationId = `op-p9-r3-${label}-stale`;
  const conflictAttemptId = `attempt-p9-r3-${label}-stale`;
  const conflict = await api(`/profiles/${profileId}/completions`, auth.session.access_token, deviceId, 'POST', {
    operationId: conflictOperationId,
    attemptId: conflictAttemptId,
    quizId,
    quizVersion,
    baseRevision: 0,
    answers
  });
  assert.equal(conflict.status, 409, JSON.stringify(conflict.json));
  assert.equal(conflict.json.code, 'REVISION_CONFLICT');
  return {
    label,
    userId: auth.userId,
    token: auth.session.access_token,
    sessionId: claims(auth.session.access_token).session_id,
    deviceId,
    familyId,
    profileId,
    displayName: bootstrapped.json.profile.display_name,
    generationId,
    quizId,
    quizVersion,
    operationId,
    attemptId,
    conflictOperationId,
    conflictAttemptId
  };
}

async function tableExists(schema, table) {
  const rows = await sql`
    select exists(
      select 1 from information_schema.tables
      where table_schema = ${schema} and table_name = ${table} and table_type = 'BASE TABLE'
    ) as present
  `;
  return rows[0].present === true;
}

async function scopedRows(entry, guest) {
  const table = qualified(entry.schema, entry.table);
  if (entry.scope === 'account') {
    return await sql.unsafe(`select * from ${table} where ${identifier(entry.columns[0])} = $1`, [guest.userId]);
  }
  if (entry.scope === 'family') {
    return await sql.unsafe(`select * from ${table} where ${identifier(entry.columns[0])} = $1`, [guest.familyId]);
  }
  return await sql.unsafe(
    `select * from ${table} where ${identifier(entry.columns[0])} = $1 and ${identifier(entry.columns[1])} = $2`,
    [guest.familyId, guest.profileId]
  );
}

async function snapshotGuest(guest) {
  const snapshot = {};
  for (const entry of TABLE_SCOPES) {
    const key = `${entry.schema}.${entry.table}`;
    if (!await tableExists(entry.schema, entry.table)) {
      snapshot[key] = { present: false, count: 0, sha256: null };
      continue;
    }
    const rows = await scopedRows(entry, guest);
    snapshot[key] = { present: true, count: rows.length, sha256: fingerprintRows(rows) };
  }
  return snapshot;
}

async function inventorySchema() {
  const tables = await sql`
    select table_schema, table_name from information_schema.tables
    where table_schema in ('auth', 'flamquiz') and table_type = 'BASE TABLE'
    order by table_schema, table_name
  `;
  const actualFlamquiz = tables.filter(row => row.table_schema === 'flamquiz').map(row => row.table_name).sort();
  assert.deepEqual(actualFlamquiz, [...FLAMQUIZ_TABLES].sort());
  for (const entry of TABLE_SCOPES.filter(candidate => candidate.required)) {
    assert.ok(await tableExists(entry.schema, entry.table), `${entry.schema}.${entry.table} is required`);
  }
  const foreignKeys = await sql`
    select child_ns.nspname as child_schema, child.relname as child_table, con.conname,
           pg_get_constraintdef(con.oid) as definition
    from pg_constraint con
    join pg_class child on child.oid = con.conrelid
    join pg_namespace child_ns on child_ns.oid = child.relnamespace
    where con.contype = 'f' and child_ns.nspname in ('auth', 'flamquiz')
    order by child_ns.nspname, child.relname, con.conname
  `;
  const triggers = await sql`
    select event_object_schema as schema, event_object_table as table, trigger_name,
           action_timing, event_manipulation, action_statement
    from information_schema.triggers
    where trigger_schema in ('auth', 'flamquiz')
    order by event_object_schema, event_object_table, trigger_name, event_manipulation
  `;
  const functions = await sql`
    select ns.nspname as schema, proc.proname as name,
           pg_get_function_identity_arguments(proc.oid) as arguments
    from pg_proc proc
    join pg_namespace ns on ns.oid = proc.pronamespace
    where ns.nspname = 'flamquiz'
    order by proc.proname, arguments
  `;
  return {
    tables: tables.map(row => `${row.table_schema}.${row.table_name}`),
    foreignKeys: foreignKeys.map(row => ({
      table: `${row.child_schema}.${row.child_table}`,
      name: row.conname,
      definition: row.definition
    })),
    triggers: triggers.map(row => ({
      table: `${row.schema}.${row.table}`,
      name: row.trigger_name,
      timing: row.action_timing,
      event: row.event_manipulation,
      action: row.action_statement
    })),
    functions: functions.map(row => ({ schema: row.schema, name: row.name, arguments: row.arguments }))
  };
}

function guestIdentifiers(guest) {
  return [...new Set([
    guest.userId, guest.sessionId, guest.deviceId, guest.familyId, guest.profileId,
    guest.displayName, guest.generationId, guest.quizId, guest.operationId, guest.attemptId,
    guest.conflictOperationId, guest.conflictAttemptId
  ].filter(value => typeof value === 'string' && value.length > 0))];
}

async function residualScan(guest) {
  const ids = guestIdentifiers(guest);
  const placeholders = ids.map((_, index) => `$${index + 1}`).join(', ');
  const tables = await sql`
    select table_schema, table_name from information_schema.tables
    where table_schema in ('auth', 'flamquiz') and table_type = 'BASE TABLE'
    order by table_schema, table_name
  `;
  const conditionFor = (column, values) => {
    const name = identifier(column.column_name);
    const exact = `cast(${name} as text) in (${placeholders})`;
    if (!['json', 'jsonb'].includes(column.data_type)) return exact;
    const nested = ids.map(id => {
      values.push(`%${id}%`);
      return `cast(${name} as text) like $${values.length}`;
    });
    return `(${exact} or ${nested.join(' or ')})`;
  };
  const residuals = [];
  for (const table of tables) {
    const columns = await sql`
      select column_name, data_type from information_schema.columns
      where table_schema = ${table.table_schema} and table_name = ${table.table_name}
      order by ordinal_position
    `;
    const values = [...ids];
    const where = columns.map(column => conditionFor(column, values)).join(' or ');
    const counted = await sql.unsafe(
      `select count(*)::int as n from ${qualified(table.table_schema, table.table_name)} where ${where}`,
      values
    );
    const count = Number(counted[0].n);
    if (count === 0) continue;
    const matchedColumns = [];
    for (const column of columns) {
      const matchedValues = [...ids];
      const matched = await sql.unsafe(
        `select count(*)::int as n from ${qualified(table.table_schema, table.table_name)} where ${conditionFor(column, matchedValues)}`,
        matchedValues
      );
      if (Number(matched[0].n) > 0) matchedColumns.push({ column: column.column_name, count: Number(matched[0].n) });
    }
    residuals.push({ table: `${table.table_schema}.${table.table_name}`, count, matchedColumns });
  }
  return residuals;
}

async function foreignKeyInventory() {
  return await sql`
    select con.oid::text as oid, child_ns.nspname as child_schema, child.relname as child_table,
           parent_ns.nspname as parent_schema, parent.relname as parent_table, con.conname,
           array(
             select attribute.attname
             from unnest(con.conkey) with ordinality as key(attnum, position)
             join pg_attribute attribute on attribute.attrelid = con.conrelid and attribute.attnum = key.attnum
             order by key.position
           ) as child_columns,
           array(
             select attribute.attname
             from unnest(con.confkey) with ordinality as key(attnum, position)
             join pg_attribute attribute on attribute.attrelid = con.confrelid and attribute.attnum = key.attnum
             order by key.position
           ) as parent_columns
    from pg_constraint con
    join pg_class child on child.oid = con.conrelid
    join pg_namespace child_ns on child_ns.oid = child.relnamespace
    join pg_class parent on parent.oid = con.confrelid
    join pg_namespace parent_ns on parent_ns.oid = parent.relnamespace
    where con.contype = 'f' and child_ns.nspname in ('auth', 'flamquiz')
    order by child_ns.nspname, child.relname, con.conname
  `;
}

async function orphanScan() {
  const constraints = await foreignKeyInventory();
  const orphans = [];
  for (const constraint of constraints) {
    const child = qualified(constraint.child_schema, constraint.child_table);
    const parent = qualified(constraint.parent_schema, constraint.parent_table);
    const join = constraint.child_columns.map((column, index) =>
      `c.${identifier(column)} = p.${identifier(constraint.parent_columns[index])}`
    ).join(' and ');
    const present = constraint.child_columns.map(column => `c.${identifier(column)} is not null`).join(' and ');
    const firstParent = identifier(constraint.parent_columns[0]);
    const rows = await sql.unsafe(
      `select count(*)::int as n from ${child} c left join ${parent} p on ${join} where ${present} and p.${firstParent} is null`
    );
    if (Number(rows[0].n) > 0) {
      orphans.push({
        constraint: constraint.conname,
        child: `${constraint.child_schema}.${constraint.child_table}`,
        parent: `${constraint.parent_schema}.${constraint.parent_table}`,
        count: Number(rows[0].n)
      });
    }
  }
  return orphans;
}

async function orderedPurgeAccount(userId) {
  return await sql.begin(async tx => {
    await tx`select set_config('flamquiz.allow_purge', 'on', true)`;
    const users = await tx`select id from auth.users where id = ${userId} for update`;
    const manual = { reward_events: 0, receipts: 0, conflicts: 0, attempts: 0 };
    if (!users[0]) return { alreadyAbsent: true, manual, deleted: 0 };
    const identities = await tx`
      select kind from flamquiz.account_identities where account_id = ${userId} for update
    `;
    assert.equal(identities[0]?.kind, 'guest', 'ordered purge is restricted to synthetic guest identities');
    const families = await tx`
      select family_id from flamquiz.families where owner_account_id = ${userId} order by family_id for update
    `;
    for (const family of families) {
      const profiles = await tx`
        select profile_id from flamquiz.profiles where family_id = ${family.family_id} order by profile_id for update
      `;
      for (const profile of profiles) {
        const scope = [family.family_id, profile.profile_id];
        const rewards = await tx`
          delete from flamquiz.reward_events where family_id = ${scope[0]} and profile_id = ${scope[1]}
          returning reward_event_id
        `;
        const receipts = await tx`
          delete from flamquiz.receipts where family_id = ${scope[0]} and profile_id = ${scope[1]}
          returning receipt_id
        `;
        const conflicts = await tx`
          delete from flamquiz.conflicts where family_id = ${scope[0]} and profile_id = ${scope[1]}
          returning conflict_id
        `;
        const attempts = await tx`
          delete from flamquiz.attempts where family_id = ${scope[0]} and profile_id = ${scope[1]}
          returning attempt_id
        `;
        manual.reward_events += rewards.length;
        manual.receipts += receipts.length;
        manual.conflicts += conflicts.length;
        manual.attempts += attempts.length;
      }
    }
    const deleted = await tx`delete from auth.users where id = ${userId} returning id`;
    return { alreadyAbsent: false, manual, deleted: deleted.length };
  });
}

function publicGuest(guest) {
  return Object.fromEntries(Object.entries(guest).filter(([key]) => key !== 'token'));
}

function remainingRows(snapshot) {
  return Object.fromEntries(Object.entries(snapshot).filter(([, value]) => value.present && value.count > 0));
}

async function saveEvidence() {
  if (!process.env.P9_R3_EVIDENCE_FILE) return;
  const path = process.env.P9_R3_EVIDENCE_FILE;
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, JSON.stringify(redactForEvidence(evidence), null, 2) + '\n');
}

const provider = makeProvider();

test.before(async () => {
  primary = await startApp(provider);
});

test.after(async () => {
  for (const userId of userIds) {
    try {
      await orderedPurgeAccount(userId);
    } catch (error) {
      evidence.cleanup.push({ userId, sql: errorView(error) });
    }
  }
  await primary?.close().catch(error => evidence.cleanup.push({ app: errorView(error) }));
  await saveEvidence().catch(error => evidence.cleanup.push({ evidence: errorView(error) }));
  await sql.end();
});

test('P9-R3 L3 — effacement Auth synthétique, résidus, cascades et isolation de deux invités', async t => {
  await t.test('inventaire réel des tables, FK, triggers et fonctions', async () => {
    evidence.inventory = await inventorySchema();
    assert.ok(evidence.inventory.foreignKeys.some(row => row.table === 'flamquiz.guest_profiles' && row.definition.includes('ON DELETE CASCADE')));
    assert.ok(evidence.inventory.triggers.some(row => row.table === 'flamquiz.quiz_versions' && row.name === 'quiz_versions_immutable'));
    assert.ok(evidence.inventory.functions.some(row => row.name === 'reject_immutable_mutation'));
  });

  let target;
  let control;
  let beforeTarget;
  let beforeControl;

  await t.test('deux espaces invités indépendants et peuplés par les routes réelles', async () => {
    target = await makeGuest('cible');
    control = await makeGuest('temoin');
    assert.notEqual(target.userId, control.userId);
    assert.notEqual(target.familyId, control.familyId);
    assert.notEqual(target.profileId, control.profileId);
    beforeTarget = await snapshotGuest(target);
    beforeControl = await snapshotGuest(control);
    const expectedExact = {
      'auth.users': 1,
      'auth.sessions': 1,
      'flamquiz.account_identities': 1,
      'flamquiz.families': 1,
      'flamquiz.family_aggregates': 1,
      'flamquiz.profiles': 1,
      'flamquiz.profile_aggregates': 1,
      'flamquiz.devices': 1,
      'flamquiz.session_devices': 1,
      'flamquiz.quiz_versions': 1,
      'flamquiz.operations': 2,
      'flamquiz.attempts': 1,
      'flamquiz.reward_events': 1,
      'flamquiz.receipts': 1,
      'flamquiz.conflicts': 1,
      'flamquiz.profile_documents': 2,
      'flamquiz.profile_badges': 1,
      'flamquiz.ai_generations': 1,
      'flamquiz.profile_ai_usage': 1,
      'flamquiz.guest_profiles': 1,
      'flamquiz.guest_ai_allocations': 1,
      'flamquiz.parent_accounts': 0,
      'flamquiz.conversion_intents': 0,
      'flamquiz.profile_pin_credentials': 0,
      'flamquiz.profile_pin_devices': 0,
      'flamquiz.catalogue_registrars': 0,
      'flamquiz.catalogue_contributions': 0,
      'flamquiz.catalogue_audit_events': 0,
      'flamquiz.catalogue_submissions': 0,
      'flamquiz.profile_deletions': 0
    };
    for (const guest of [target, control]) {
      const snapshot = guest === target ? beforeTarget : beforeControl;
      for (const [table, count] of Object.entries(expectedExact)) {
        if (table === 'flamquiz.profile_badges') assert.ok(snapshot[table].count >= count, `${guest.label} ${table}`);
        else assert.equal(snapshot[table].count, count, `${guest.label} ${table}`);
      }
      assert.ok(snapshot['auth.refresh_tokens'].count >= 1, `${guest.label} refresh tokens`);
    }
    evidence.guests = {
      target: { ids: publicGuest(target), before: beforeTarget },
      control: { ids: publicGuest(control), before: beforeControl },
      providerCalls: provider.state.calls,
      notPopulated: [
        'flamquiz.conversion_intents', 'flamquiz.profile_pin_credentials',
        'flamquiz.profile_pin_devices', 'flamquiz.parent_accounts',
        'flamquiz.catalogue_registrars', 'flamquiz.catalogue_contributions',
        'flamquiz.catalogue_audit_events', 'flamquiz.catalogue_submissions',
        'flamquiz.profile_deletions'
      ],
      badgeFixture: 'q1'
    };
  });

  await t.test('suppression Admin Auth, rollbacks et purge SQL ordonnée de test', async () => {
    let adminError = null;
    try {
      const result = await admin.auth.admin.deleteUser(target.userId);
      if (result.error) adminError = result.error;
    } catch (error) {
      adminError = error;
    }
    const deletion = {
      admin: adminError ? { ok: false, error: errorView(adminError) } : { ok: true, error: null },
      adminRollbackVerified: false,
      direct: null,
      directRollbackVerified: false,
      orderedPurge: null
    };
    evidence.deletion = deletion;
    const assertUnchanged = async label => {
      const users = await sql`select count(*)::int as n from auth.users where id = ${target.userId}`;
      assert.equal(users[0].n, 1, `${label}: target must still exist after rollback`);
      assert.deepEqual(await snapshotGuest(target), beforeTarget, `${label}: target must not be partially mutated`);
      assert.deepEqual(await snapshotGuest(control), beforeControl, `${label}: control must not be mutated`);
    };
    if (adminError) {
      await assertUnchanged('Admin Auth');
      deletion.adminRollbackVerified = true;
      let directError = null;
      try {
        await sql.begin(async tx => {
          await tx`select set_config('flamquiz.allow_purge', 'on', true)`;
          await tx`delete from auth.users where id = ${target.userId}`;
        });
      } catch (error) {
        directError = error;
      }
      deletion.direct = directError ? { ok: false, error: errorView(directError) } : { ok: true, error: null };
      if (directError) {
        await assertUnchanged('direct Auth SQL with allow_purge');
        deletion.directRollbackVerified = true;
        try {
          const purged = await orderedPurgeAccount(target.userId);
          deletion.orderedPurge = { ok: true, ...purged };
        } catch (error) {
          deletion.orderedPurge = { ok: false, error: errorView(error) };
          evidence.deletion = deletion;
          throw error;
        }
      }
    }
    const users = await sql`select count(*)::int as n from auth.users where id = ${target.userId}`;
    assert.equal(users[0].n, 0);
    evidence.deletion = deletion;
    t.diagnostic(`P9_R3_DELETION ${JSON.stringify(redactForEvidence(deletion))}`);
  });

  await t.test('résidus, orphelins, isolation exacte et stabilité après rejeu du contrôle', async () => {
    const afterTarget = await snapshotGuest(target);
    const afterControl = await snapshotGuest(control);
    assert.deepEqual(afterControl, beforeControl, 'control guest must remain strictly unchanged');
    const residuals = await residualScan(target);
    const orphans = await orphanScan();
    const oldToken = await api('/family/snapshot', target.token, target.deviceId);
    assert.equal(oldToken.status, 401, JSON.stringify(oldToken.json));
    const repeatedResiduals = await residualScan(target);
    const repeatedOrphans = await orphanScan();
    assert.deepEqual(repeatedResiduals, residuals, 'residual state must be stable when the control is repeated');
    assert.deepEqual(repeatedOrphans, orphans, 'orphan state must be stable when the control is repeated');
    assert.deepEqual(await snapshotGuest(control), beforeControl, 'control guest must remain unchanged after target token replay');
    evidence.guests.target.after = afterTarget;
    evidence.guests.target.remainingScopedRows = remainingRows(afterTarget);
    evidence.guests.control.after = afterControl;
    evidence.residuals = {
      targetIdentifiers: residuals,
      foreignKeyOrphans: orphans,
      oldTokenStatus: oldToken.status,
      repeatedIdentical: true
    };
    t.diagnostic(`P9_R3_RESIDUALS ${JSON.stringify(redactForEvidence(evidence.residuals))}`);
    t.diagnostic(`P9_R3_TARGET_REMAINING ${JSON.stringify(redactForEvidence(evidence.guests.target.remainingScopedRows))}`);
  });
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { createRequire } from 'node:module';
import { createApp } from '../../backend/src/app.js';
import { createDatabase } from '../../backend/src/db.js';
import { PROFILE_DELETION_CONFIRMATION } from '../../backend/src/profile-deletion.js';

const require = createRequire(new URL('../../backend/package.json', import.meta.url));
const { createClient } = require('@supabase/supabase-js');

function envValue(...names) {
  for (const name of names) {
    const raw = process.env[name];
    if (raw) return raw.trim().replace(/^['"]|['"]$/g, '');
  }
  return '';
}

const SUPABASE_URL = envValue('SUPABASE_URL', 'API_URL').replace(/\/$/, '');
const SERVICE_KEY = envValue('SUPABASE_SERVICE_ROLE_KEY', 'SERVICE_ROLE_KEY', 'SECRET_KEY');
const PUBLISHABLE_KEY = envValue('SUPABASE_PUBLISHABLE_KEY', 'SUPABASE_ANON_KEY', 'ANON_KEY', 'PUBLISHABLE_KEY');
const DATABASE_URL = envValue('DATABASE_URL', 'DB_URL');
const PARENT_PASSWORD = 'parent-pass-123';
const PIN_PEPPER = 'm184-local-test-pepper-0123456789';

assert.ok(SUPABASE_URL && SERVICE_KEY && PUBLISHABLE_KEY && DATABASE_URL, 'environnement L3 M184 incomplet');
for (const [name, value] of [['SUPABASE_URL', SUPABASE_URL], ['DATABASE_URL', DATABASE_URL]]) {
  assert.ok(/127\.0\.0\.1|localhost|::1/.test(value), `${name} doit être loopback`);
}

const PROFILE_TABLES = [
  'ai_generations', 'attempts', 'conflicts', 'guest_ai_allocations', 'guest_profiles',
  'operations', 'profile_aggregates', 'profile_ai_usage', 'profile_badges',
  'profile_documents', 'profile_pin_credentials', 'profile_pin_devices', 'profiles',
  'quiz_versions', 'receipts', 'reward_events'
];

const sql = createDatabase(DATABASE_URL);
const admin = createClient(SUPABASE_URL, SERVICE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
});
let server;
let baseUrl;
let deletionHook = null;

function newClient() {
  return createClient(SUPABASE_URL, PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
  });
}

async function api(path, session, deviceId, method = 'GET', body = undefined) {
  const headers = { authorization: `Bearer ${session.access_token}` };
  if (deviceId) headers['x-device-id'] = deviceId;
  if (body !== undefined) headers['content-type'] = 'application/json';
  const response = await fetch(baseUrl + path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const json = await response.json().catch(() => ({}));
  return { status: response.status, json };
}

async function createParent(label) {
  const email = `m184-${label}-${randomUUID()}@example.test`;
  const created = await admin.auth.admin.createUser({ email, password: PARENT_PASSWORD, email_confirm: true });
  assert.ifError(created.error);
  const client = newClient();
  const signedIn = await client.auth.signInWithPassword({ email, password: PARENT_PASSWORD });
  assert.ifError(signedIn.error);
  assert.ok(signedIn.data.session?.access_token);
  return { client, session: signedIn.data.session, userId: created.data.user.id, email };
}

async function createGuest(label) {
  const client = newClient();
  const signedIn = await client.auth.signInAnonymously();
  assert.ifError(signedIn.error);
  assert.ok(signedIn.data.session?.access_token);
  return { client, session: signedIn.data.session, userId: signedIn.data.user.id, label };
}

async function enroll(parent, name) {
  const response = await api('/devices/enroll', parent.session, null, 'POST', { name });
  assert.equal(response.status, 201, JSON.stringify(response.json));
  return response.json.deviceId;
}

async function makeFamily(parent, deviceId, names) {
  const created = await api('/family', parent.session, deviceId, 'POST', { name: `Famille ${randomUUID()}` });
  assert.equal(created.status, 201, JSON.stringify(created.json));
  let snapshot = created.json.snapshot;
  const profiles = {};
  for (const name of names) {
    const response = await api('/profiles', parent.session, deviceId, 'POST', {
      displayName: name,
      baseRevision: snapshot.revision,
      level: '6e'
    });
    assert.equal(response.status, 201, JSON.stringify(response.json));
    profiles[name] = response.json.profile.profile_id;
    snapshot = response.json.familySnapshot;
  }
  return { familyId: created.json.family.family_id, profiles, snapshot };
}

async function familySnapshot(parent, deviceId) {
  const response = await api('/family/snapshot', parent.session, deviceId);
  assert.equal(response.status, 200, JSON.stringify(response.json));
  return response.json.snapshot;
}

async function profileRevision(parent, deviceId, profileId) {
  const response = await api(`/profiles/${profileId}/snapshot?format=dec035`, parent.session, deviceId);
  assert.equal(response.status, 200, JSON.stringify(response.json));
  return response.json.snapshot.revision;
}

async function seedQuiz(familyId, profileId, quizId) {
  const questions = [
    { id: 'q1', points: 2, choices: [{ id: 'c1' }, { id: 'c2' }], correctChoiceId: 'c1' },
    { id: 'q2', points: 2, choices: [{ id: 'c3' }, { id: 'c4' }], correctChoiceId: 'c3' }
  ];
  await sql`
    insert into flamquiz.quiz_versions(
      family_id, profile_id, quiz_id, quiz_version, title, subject, level, quiz_type,
      chapter_id, questions, reward
    ) values (
      ${familyId}, ${profileId}, ${quizId}, 'v1', 'Quiz synthétique M184', 'Maths', '6e', 'training',
      'chapter-m184', ${sql.json(questions)}::jsonb,
      ${sql.json({ thresholds: [{ minPercent: 0, stars: 1 }] })}::jsonb
    )
  `;
}

async function completeFixture(parent, deviceId, familyId, profileId, quizId) {
  const baseRevision = await profileRevision(parent, deviceId, profileId);
  const operationId = `op-${randomUUID()}`;
  const attemptId = `attempt-${randomUUID()}`;
  const response = await api(`/profiles/${profileId}/completions`, parent.session, deviceId, 'POST', {
    operationId,
    attemptId,
    quizId,
    quizVersion: 'v1',
    baseRevision,
    answers: [
      { questionId: 'q1', choiceId: 'c1' },
      { questionId: 'q2', choiceId: 'c3' }
    ]
  });
  assert.equal(response.status, 200, JSON.stringify(response.json));
  return { operationId, attemptId };
}

async function seedProfileData(parent, deviceId, family, profileName) {
  const profileId = family.profiles[profileName];
  const quizId = `quiz-${randomUUID()}`;
  await seedQuiz(family.familyId, profileId, quizId);
  const completion = await completeFixture(parent, deviceId, family.familyId, profileId, quizId);
  const document = await api(`/profiles/${profileId}/documents/note`, parent.session, deviceId, 'PUT', {
    data: { id: 'note', text: 'Donnée synthétique M184' },
    baseRevision: 0
  });
  assert.equal(document.status, 200, JSON.stringify(document.json));
  return { profileId, quizId, ...completion };
}

async function seedTargetOnlyData(parent, deviceId, family, fixture) {
  const { profileId, attemptId, operationId } = fixture;
  const conflictOperationId = `op-conflict-${randomUUID()}`;
  const conflictAttemptId = `attempt-conflict-${randomUUID()}`;
  await sql`
    insert into flamquiz.operations(
      family_id, profile_id, operation_id, attempt_id, payload_hash,
      operation_fingerprint, status, conflict_code, revision
    ) values (
      ${family.familyId}, ${profileId}, ${conflictOperationId}, ${conflictAttemptId},
      ${'a'.repeat(64)}, ${'b'.repeat(64)}, 'conflict', 'REVISION_CONFLICT', 90
    )
  `;
  await sql`
    insert into flamquiz.conflicts(
      family_id, profile_id, operation_id, attempt_id, reason,
      base_revision, server_revision, revision, payload_hash, operation_fingerprint
    ) values (
      ${family.familyId}, ${profileId}, ${conflictOperationId}, ${conflictAttemptId}, 'STALE_REVISION',
      0, 0, 90, ${'a'.repeat(64)}, ${'b'.repeat(64)}
    )
  `;
  await sql`
    insert into flamquiz.profile_badges(family_id, profile_id, badge_id, attempt_id)
    values (${family.familyId}, ${profileId}, 'q1', ${attemptId}) on conflict do nothing
  `;
  const revision = await profileRevision(parent, deviceId, profileId);
  const pin = await api(`/profiles/${profileId}/pin/set`, parent.session, deviceId, 'POST', {
    newPin: '2468', confirmNewPin: '2468', baseRevision: revision
  });
  assert.equal(pin.status, 200, JSON.stringify(pin.json));
  await sql`
    insert into flamquiz.ai_generations(
      family_id, profile_id, generation_id, request_hash, status,
      quiz_id, quiz_version, quota_debited
    ) values (
      ${family.familyId}, ${profileId}, ${`gen-${randomUUID()}`}, ${'c'.repeat(64)},
      'completed', ${fixture.quizId}, 'v1', true
    )
  `;
  await sql`
    insert into flamquiz.profile_ai_usage(family_id, profile_id, period_key, debited_units, reserved_units)
    values (${family.familyId}, ${profileId}, 'all', 1, 0)
  `;
  assert.ok(operationId);
}

async function counts(familyId, profileId) {
  const result = {};
  for (const table of PROFILE_TABLES) {
    const rows = await sql.unsafe(
      `select count(*)::int as count from flamquiz.${table} where family_id = $1 and profile_id = $2`,
      [familyId, profileId]
    );
    result[table] = rows[0].count;
  }
  return result;
}

function deletionBody(family, profileName, snapshot, deletionId = randomUUID()) {
  return {
    deletionId,
    displayName: profileName,
    confirmation: PROFILE_DELETION_CONFIRMATION,
    reauthPassword: PARENT_PASSWORD,
    baseRevision: snapshot.revision
  };
}

test.before(async () => {
  const app = createApp({
    sql,
    supabaseUrl: SUPABASE_URL,
    serviceRoleKey: SERVICE_KEY,
    pinPepper: PIN_PEPPER,
    allowedOrigins: [],
    profileDeletionBeforeStage: async (stage, tx) => {
      if (deletionHook) await deletionHook(stage, tx);
    }
  });
  server = app.server;
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  if (server) await new Promise(resolve => server.close(resolve));
  await sql.end();
});

test('M184 L3 parent deletion purges real profile data, preserves sibling, is idempotent and blocks stale devices', async () => {
  const parent = await createParent('authorized');
  const deviceId = await enroll(parent, 'parent-device');
  const secondDevice = await enroll(parent, 'second-device');
  const family = await makeFamily(parent, deviceId, ['Alice', 'Bob']);
  const target = await seedProfileData(parent, deviceId, family, 'Alice');
  const sibling = await seedProfileData(parent, deviceId, family, 'Bob');
  await seedTargetOnlyData(parent, deviceId, family, target);
  const beforeTarget = await counts(family.familyId, target.profileId);
  const beforeSibling = await counts(family.familyId, sibling.profileId);
  for (const table of ['profiles', 'profile_aggregates', 'profile_documents', 'quiz_versions', 'operations', 'attempts', 'reward_events', 'receipts', 'conflicts', 'profile_badges', 'profile_pin_credentials', 'profile_pin_devices', 'ai_generations', 'profile_ai_usage']) {
    assert.ok(beforeTarget[table] > 0, `${table} doit être peuplée avant suppression`);
  }
  const snapshot = await familySnapshot(parent, deviceId);
  const body = deletionBody(family, 'Alice', snapshot);
  const deleted = await api(`/profiles/${target.profileId}/delete`, parent.session, deviceId, 'POST', body);
  assert.equal(deleted.status, 200, JSON.stringify(deleted.json));
  assert.equal(deleted.json.status, 'deleted');
  assert.equal(deleted.json.duplicate, false);
  assert.equal(deleted.json.familyRevision, snapshot.revision + 1);
  assert.deepEqual(deleted.json.familySnapshot.data.profiles.map(profile => profile.profileId), [sibling.profileId]);
  assert.deepEqual(await counts(family.familyId, target.profileId), Object.fromEntries(PROFILE_TABLES.map(table => [table, 0])));
  assert.deepEqual(await counts(family.familyId, sibling.profileId), beforeSibling);
  const tombstones = await sql`select * from flamquiz.profile_deletions where family_id = ${family.familyId} and profile_id = ${target.profileId}`;
  assert.equal(tombstones.length, 1);
  assert.equal(tombstones[0].deleted_by, parent.userId);
  assert.equal(tombstones[0].deletion_id, body.deletionId);

  const duplicate = await api(`/profiles/${target.profileId}/delete`, parent.session, secondDevice, 'POST', body);
  assert.equal(duplicate.status, 200, JSON.stringify(duplicate.json));
  assert.equal(duplicate.json.duplicate, true);
  assert.equal(duplicate.json.familyRevision, snapshot.revision + 1);
  const different = await api(`/profiles/${target.profileId}/delete`, parent.session, secondDevice, 'POST', { ...body, deletionId: randomUUID() });
  assert.equal(different.status, 409);
  assert.equal(different.json.code, 'PROFILE_ALREADY_DELETED');
  assert.equal((await sql`select count(*)::int as n from flamquiz.profile_deletions where family_id = ${family.familyId} and profile_id = ${target.profileId}`)[0].n, 1);

  const staleSnapshot = await api(`/profiles/${target.profileId}/snapshot`, parent.session, secondDevice);
  assert.equal(staleSnapshot.status, 410);
  assert.equal(staleSnapshot.json.code, 'PROFILE_DELETED');
  const staleCompletion = await api(`/profiles/${target.profileId}/completions`, parent.session, secondDevice, 'POST', {
    operationId: `op-stale-${randomUUID()}`,
    attemptId: `attempt-stale-${randomUUID()}`,
    quizId: target.quizId,
    quizVersion: 'v1',
    baseRevision: 0,
    answers: [{ questionId: 'q1', choiceId: 'c1' }, { questionId: 'q2', choiceId: 'c3' }]
  });
  assert.equal(staleCompletion.status, 410);
  assert.equal(staleCompletion.json.code, 'PROFILE_DELETED');
  const staleDocument = await api(`/profiles/${target.profileId}/documents/resurrection`, parent.session, secondDevice, 'PUT', {
    data: { id: 'resurrection', text: 'interdit' }, baseRevision: 0
  });
  assert.equal(staleDocument.status, 410);
  assert.equal(staleDocument.json.code, 'PROFILE_DELETED');
  assert.deepEqual(await counts(family.familyId, target.profileId), Object.fromEntries(PROFILE_TABLES.map(table => [table, 0])));
  const deletions = await api('/family/deletions', parent.session, secondDevice);
  assert.equal(deletions.status, 200);
  assert.deepEqual(deletions.json.deletions.map(entry => entry.profileId), [target.profileId]);
});

test('M184 L3 child and wrong parental reauthentication are refused without deletion', async () => {
  const guest = await createGuest('child');
  const deviceId = await enroll(guest, 'child-device');
  const bootstrap = await api('/guest/bootstrap', guest.session, deviceId, 'POST', { displayName: 'Enfant', level: '6e' });
  assert.equal(bootstrap.status, 201, JSON.stringify(bootstrap.json));
  const profileId = bootstrap.json.profile.profile_id;
  const body = deletionBody({ profiles: { Enfant: profileId } }, 'Enfant', bootstrap.json.snapshot);
  const refused = await api(`/profiles/${profileId}/delete`, guest.session, deviceId, 'POST', body);
  assert.equal(refused.status, 403);
  assert.equal(refused.json.code, 'ADULT_REQUIRED');
  assert.equal((await counts(bootstrap.json.family.family_id, profileId)).profiles, 1);

  const parent = await createParent('wrong-reauth');
  const parentDevice = await enroll(parent, 'parent-device');
  const family = await makeFamily(parent, parentDevice, ['Alice']);
  const snapshot = await familySnapshot(parent, parentDevice);
  const wrong = await api(`/profiles/${family.profiles.Alice}/delete`, parent.session, parentDevice, 'POST', {
    ...deletionBody(family, 'Alice', snapshot), reauthPassword: 'wrong-password'
  });
  assert.equal(wrong.status, 403);
  assert.equal(wrong.json.code, 'REAUTH_FAILED');
  assert.equal((await counts(family.familyId, family.profiles.Alice)).profiles, 1);
});

test('M184 L3 parent from another family cannot delete the target', async () => {
  const owner = await createParent('owner');
  const ownerDevice = await enroll(owner, 'owner-device');
  const family = await makeFamily(owner, ownerDevice, ['Alice']);
  const foreign = await createParent('foreign');
  const foreignDevice = await enroll(foreign, 'foreign-device');
  await makeFamily(foreign, foreignDevice, ['Other']);
  const snapshot = await familySnapshot(foreign, foreignDevice);
  const response = await api(`/profiles/${family.profiles.Alice}/delete`, foreign.session, foreignDevice, 'POST', {
    deletionId: randomUUID(),
    displayName: 'Alice',
    confirmation: PROFILE_DELETION_CONFIRMATION,
    reauthPassword: PARENT_PASSWORD,
    baseRevision: snapshot.revision
  });
  assert.equal(response.status, 403);
  assert.equal(response.json.code, 'PROFILE_FORBIDDEN');
  assert.equal((await counts(family.familyId, family.profiles.Alice)).profiles, 1);
  assert.equal((await sql`select count(*)::int as n from flamquiz.profile_deletions where profile_id = ${family.profiles.Alice}`)[0].n, 0);
});

test('M184 L3 nonexistent profile and wrong displayName are refused', async () => {
  const parent = await createParent('missing');
  const deviceId = await enroll(parent, 'parent-device');
  const family = await makeFamily(parent, deviceId, ['Alice']);
  const snapshot = await familySnapshot(parent, deviceId);
  const missing = await api(`/profiles/${randomUUID()}/delete`, parent.session, deviceId, 'POST', deletionBody(family, 'Alice', snapshot));
  assert.equal(missing.status, 404);
  assert.equal(missing.json.code, 'PROFILE_NOT_FOUND');
  const mismatch = await api(`/profiles/${family.profiles.Alice}/delete`, parent.session, deviceId, 'POST', {
    ...deletionBody(family, 'Alice', snapshot), displayName: 'Bob'
  });
  assert.equal(mismatch.status, 409);
  assert.equal(mismatch.json.code, 'PROFILE_CONFIRMATION_MISMATCH');
  assert.equal((await counts(family.familyId, family.profiles.Alice)).profiles, 1);
});

test('M184 L3 injected server error rolls back every deletion and same request can retry', async () => {
  const parent = await createParent('rollback');
  const deviceId = await enroll(parent, 'parent-device');
  const family = await makeFamily(parent, deviceId, ['Alice', 'Bob']);
  const target = await seedProfileData(parent, deviceId, family, 'Alice');
  await seedTargetOnlyData(parent, deviceId, family, target);
  const before = await counts(family.familyId, target.profileId);
  const snapshot = await familySnapshot(parent, deviceId);
  const body = deletionBody(family, 'Alice', snapshot);
  deletionHook = async stage => {
    if (stage === 'before_commit') throw new Error('injected-m184-failure');
  };
  const failed = await api(`/profiles/${target.profileId}/delete`, parent.session, deviceId, 'POST', body);
  deletionHook = null;
  assert.equal(failed.status, 503, JSON.stringify(failed.json));
  assert.equal(failed.json.code, 'PROFILE_DELETION_FAILED');
  assert.equal(failed.json.retryable, true);
  assert.deepEqual(await counts(family.familyId, target.profileId), before);
  assert.equal((await familySnapshot(parent, deviceId)).revision, snapshot.revision);
  assert.equal((await sql`select count(*)::int as n from flamquiz.profile_deletions where deletion_id = ${body.deletionId}`)[0].n, 0);
  const retry = await api(`/profiles/${target.profileId}/delete`, parent.session, deviceId, 'POST', body);
  assert.equal(retry.status, 200, JSON.stringify(retry.json));
  assert.equal(retry.json.duplicate, false);
  assert.deepEqual(await counts(family.familyId, target.profileId), Object.fromEntries(PROFILE_TABLES.map(table => [table, 0])));
});

test('M184 L3 active generation blocks deletion until it is resolved', async () => {
  const parent = await createParent('active-ai');
  const deviceId = await enroll(parent, 'parent-device');
  const family = await makeFamily(parent, deviceId, ['Alice']);
  const profileId = family.profiles.Alice;
  const generationId = `gen-${randomUUID()}`;
  await sql`
    insert into flamquiz.ai_generations(family_id, profile_id, generation_id, request_hash, status, quiz_id)
    values (${family.familyId}, ${profileId}, ${generationId}, ${'d'.repeat(64)}, 'running', ${`ai-${randomUUID()}`})
  `;
  const snapshot = await familySnapshot(parent, deviceId);
  const body = deletionBody(family, 'Alice', snapshot);
  const refused = await api(`/profiles/${profileId}/delete`, parent.session, deviceId, 'POST', body);
  assert.equal(refused.status, 409);
  assert.equal(refused.json.code, 'PROFILE_OPERATION_IN_PROGRESS');
  assert.equal(refused.json.retryable, true);
  assert.equal((await counts(family.familyId, profileId)).profiles, 1);
  await sql`update flamquiz.ai_generations set status = 'failed_final', finished_at = now() where family_id = ${family.familyId} and profile_id = ${profileId} and generation_id = ${generationId}`;
  const deleted = await api(`/profiles/${profileId}/delete`, parent.session, deviceId, 'POST', body);
  assert.equal(deleted.status, 200, JSON.stringify(deleted.json));
  assert.equal((await counts(family.familyId, profileId)).profiles, 0);
});

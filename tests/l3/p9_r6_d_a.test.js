import assert from 'node:assert/strict';
import test from 'node:test';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createDatabase } from '../../backend/src/db.js';
import { createFamilyInTransaction } from '../../backend/src/family.js';
import {
    DATABASE_URL,
    MAILPIT_URL,
    STANDARD_BASE,
    admin,
    anonymous,
    adult,
    api,
    activateRule,
    bootstrap,
    callbackSession,
    deferred,
    enroll,
    grant,
    mailLink,
    provision,
    scope,
    startCustomApp,
    within
} from './p9_r6_d_a_helpers.mjs';

const sql = createDatabase(DATABASE_URL);
const sqlB = createDatabase(DATABASE_URL);

const nextOperation = operation => ({ ...operation, operationId: randomUUID() });

test.before(async () => {
  const response = await api(STANDARD_BASE, '/health');
  assert.equal(response.status, 200);
  assert.deepEqual(response.body.p9, { active: true, hookConfigured: true, transactional: true });
});

test.after(async () => {
  await sql.end();
  await sqlB.end();
});

test('P9-R6-D-A L3 additive external-call migration applies and rolls back cleanly', async () => {
  const columns = await sql`
    select column_name, column_default, is_nullable
    from information_schema.columns
    where table_schema = 'flamquiz' and table_name = 'conversion_intents'
      and column_name in ('external_call_state', 'external_call_started_at', 'external_call_settled_at')
    order by column_name
  `;
  assert.deepEqual(columns.map(row => row.column_name), [
    'external_call_settled_at',
    'external_call_started_at',
    'external_call_state'
  ]);
  assert.equal(columns.find(row => row.column_name === 'external_call_state').column_default, "'not_started'::text");
  assert.equal(columns.find(row => row.column_name === 'external_call_state').is_nullable, 'NO');
  const constraint = await sql`
    select pg_get_constraintdef(oid) as definition
    from pg_constraint
    where conname = 'conversion_intents_external_call_state_check'
  `;
  assert.equal(constraint.length, 1);
  for (const state of ['not_started', 'in_flight', 'accepted', 'rejected', 'unknown']) {
    assert.ok(constraint[0].definition.includes(state));
  }
  const up = await readFile(new URL('../../backend/supabase/migrations/20261229030000_p9_r6_d_a_conversion_external.sql', import.meta.url), 'utf8');
  const down = `
    alter table flamquiz.conversion_intents drop constraint if exists conversion_intents_external_call_state_check;
    alter table flamquiz.conversion_intents drop column if exists external_call_state;
    alter table flamquiz.conversion_intents drop column if exists external_call_started_at;
    alter table flamquiz.conversion_intents drop column if exists external_call_settled_at;
  `;
  await assert.rejects(sql.begin(async tx => {
    await tx.unsafe(down);
    const dropped = await tx`
      select count(*)::int as count from information_schema.columns
      where table_schema = 'flamquiz' and table_name = 'conversion_intents'
        and column_name like 'external_call_%'
    `;
    assert.equal(dropped[0].count, 0);
    await tx.unsafe(up);
    const restored = await tx`
      select count(*)::int as count from information_schema.columns
      where table_schema = 'flamquiz' and table_name = 'conversion_intents'
        and column_name like 'external_call_%'
    `;
    assert.equal(restored[0].count, 3);
    throw new Error('synthetic migration rollback');
  }), /synthetic migration rollback/);
  const present = await sql`
    select count(*)::int as count from information_schema.columns
    where table_schema = 'flamquiz' and table_name = 'conversion_intents'
      and column_name like 'external_call_%'
  `;
  assert.equal(present[0].count, 3);
});

test('P9-R6-D-A L3 adult provisioning preserves confirmation, reauthentication and revocation guards', async () => {
  const user = await adult('provision');
  const { deviceId } = await enroll(sql, user);
  const missing = await api(STANDARD_BASE, '/account/adult/provision', {
    token: user.session.access_token,
    deviceId,
    method: 'POST',
    body: {}
  });
  assert.equal(missing.status, 403);
  assert.equal(missing.body.code, 'P9_AUTHORIZATION_REQUIRED');
  assert.equal((await sql`select count(*)::int as count from flamquiz.parent_accounts where account_id = ${user.userId}`)[0].count, 0);

  const granted = await provision(sql, user, deviceId);
  assert.equal(granted.response.status, 200, JSON.stringify(granted.response.body));
  assert.equal(granted.response.body.access.kind, 'adult');
  const replay = await api(STANDARD_BASE, '/account/adult/provision', {
    token: user.session.access_token,
    deviceId,
    method: 'POST',
    body: {},
    operation: granted.operation
  });
  assert.equal(replay.status, 200);
  assert.equal((await sql`select count(*)::int as count from flamquiz.parent_accounts where account_id = ${user.userId}`)[0].count, 1);

  const unconfirmed = await adult('unconfirmed');
  const unconfirmedDevice = await enroll(sql, unconfirmed);
  await sql`update auth.users set email_confirmed_at = null where id = ${unconfirmed.userId}`;
  const rejected = await provision(sql, unconfirmed, unconfirmedDevice.deviceId);
  assert.equal(rejected.response.status, 403);
  assert.equal(rejected.response.body.code, 'EMAIL_CONFIRMATION_REQUIRED');
  assert.equal((await sql`select count(*)::int as count from flamquiz.parent_accounts where account_id = ${unconfirmed.userId}`)[0].count, 0);

  const revoked = await adult('revoked');
  const revokedDevice = await enroll(sql, revoked);
  await sql`update flamquiz.session_devices set status = 'revoked', revoked_at = now() where session_id = ${scope(revoked.session.access_token, revoked.userId).sessionId}`;
  const revokedResponse = await provision(sql, revoked, revokedDevice.deviceId);
  assert.equal(revokedResponse.response.status, 401);
  assert.equal(revokedResponse.response.body.code, 'DEVICE_REVOKED');
  assert.equal((await sql`select count(*)::int as count from flamquiz.parent_accounts where account_id = ${revoked.userId}`)[0].count, 0);
});

test('P9-R6-D-A L3 family, profiles and levels preserve CAS, history and rollback', async () => {
  const user = await adult('family');
  const { deviceId } = await enroll(sql, user);
  assert.equal((await provision(sql, user, deviceId)).response.status, 200);
  const missing = await api(STANDARD_BASE, '/family', {
    token: user.session.access_token,
    deviceId,
    method: 'POST',
    body: { name: 'Famille refusée' }
  });
  assert.equal(missing.status, 403);
  assert.equal((await sql`select count(*)::int as count from flamquiz.families where owner_account_id = ${user.userId}`)[0].count, 0);

  const familyOperation = await grant(sql, 'family.create', user.session.access_token, user.userId, { deviceId });
  const mismatch = await api(STANDARD_BASE, '/family', {
    token: user.session.access_token,
    deviceId,
    method: 'POST',
    body: { name: 'Famille R6DA' },
    operation: familyOperation,
    contentHash: '0'.repeat(64)
  });
  assert.equal(mismatch.status, 403);
  assert.equal(mismatch.body.code, 'P9_OPERATION_CONFLICT_CONTENT');
  assert.equal((await sql`select count(*)::int as count from flamquiz.families where owner_account_id = ${user.userId}`)[0].count, 0);
  const family = await api(STANDARD_BASE, '/family', {
    token: user.session.access_token,
    deviceId,
    method: 'POST',
    body: { name: 'Famille R6DA' },
    operation: familyOperation
  });
  assert.equal(family.status, 201, JSON.stringify(family.body));
  const familyId = family.body.family.family_id;
  const familyReplay = await api(STANDARD_BASE, '/family', {
    token: user.session.access_token,
    deviceId,
    method: 'POST',
    body: { name: 'Famille R6DA' },
    operation: familyOperation
  });
  assert.equal(familyReplay.status, 409);
  assert.equal((await sql`select count(*)::int as count from flamquiz.families where owner_account_id = ${user.userId}`)[0].count, 1);

  const profileOperation = await grant(sql, 'profile.create', user.session.access_token, user.userId, { deviceId, familyId });
  const staleProfile = await api(STANDARD_BASE, '/profiles', {
    token: user.session.access_token,
    deviceId,
    method: 'POST',
    body: { displayName: 'Profil stale', baseRevision: 9 },
    operation: profileOperation
  });
  assert.equal(staleProfile.status, 409);
  assert.equal(staleProfile.body.code, 'FAMILY_REVISION_CONFLICT');
  assert.equal((await sql`select count(*)::int as count from flamquiz.p9_decision_operations where operation_id = ${profileOperation.operationId}`)[0].count, 0);
  const validProfileOperation = nextOperation(profileOperation);
  const profile = await api(STANDARD_BASE, '/profiles', {
    token: user.session.access_token,
    deviceId,
    method: 'POST',
    body: { displayName: 'Profil R6DA', baseRevision: 0 },
    operation: validProfileOperation
  });
  assert.equal(profile.status, 201, JSON.stringify(profile.body));
  const profileId = profile.body.profile.profile_id;
  const profileReplay = await api(STANDARD_BASE, '/profiles', {
    token: user.session.access_token,
    deviceId,
    method: 'POST',
    body: { displayName: 'Profil R6DA', baseRevision: 0 },
    operation: validProfileOperation
  });
  assert.equal(profileReplay.status, 409);
  assert.equal((await sql`select count(*)::int as count from flamquiz.profiles where family_id = ${familyId}`)[0].count, 1);

  const quizId = `quiz-${randomUUID()}`;
  const operationId = `operation-${randomUUID()}`;
  const attemptId = `attempt-${randomUUID()}`;
  await sql`
    insert into flamquiz.quiz_versions(
      family_id, profile_id, quiz_id, quiz_version, title, subject, level, quiz_type,
      chapter_id, questions, reward
    ) values (
      ${familyId}, ${profileId}, ${quizId}, 'v1', 'Quiz historique', 'Maths', '6e', 'training',
      'chapter-history', ${sql.json([{ id: 'q1', choices: [{ id: 'c1' }, { id: 'c2' }], correctChoiceId: 'c1' }])}::jsonb,
      ${sql.json({ thresholds: [{ minPercent: 0, stars: 1 }] })}::jsonb
    )
  `;
  await sql`
    insert into flamquiz.operations(
      family_id, profile_id, operation_id, attempt_id, payload_hash, operation_fingerprint, status, revision
    ) values (
      ${familyId}, ${profileId}, ${operationId}, ${attemptId}, ${'a'.repeat(64)}, ${'b'.repeat(64)}, 'applied', 0
    )
  `;
  await sql`
    insert into flamquiz.attempts(
      family_id, profile_id, attempt_id, operation_id, quiz_id, quiz_version, payload_hash, outcome, status
    ) values (
      ${familyId}, ${profileId}, ${attemptId}, ${operationId}, ${quizId}, 'v1', ${'c'.repeat(64)},
      ${sql.json({ earnedPoints: 1, maxScore: 1 })}::jsonb, 'completed'
    )
  `;
  await sql`insert into flamquiz.reward_events(family_id, profile_id, attempt_id, stars) values (${familyId}, ${profileId}, ${attemptId}, 1)`;

  const levelOperation = await grant(sql, 'profile.level.change', user.session.access_token, user.userId, { deviceId, familyId, profileId });
  const invalidLevel = await api(STANDARD_BASE, `/profiles/${profileId}/level`, {
    token: user.session.access_token,
    deviceId,
    method: 'POST',
    body: { level: 'Terminale', baseRevision: 0 },
    operation: levelOperation
  });
  assert.equal(invalidLevel.status, 400);
  assert.equal(invalidLevel.body.code, 'INVALID_OPERATION');
  const staleLevel = await api(STANDARD_BASE, `/profiles/${profileId}/level`, {
    token: user.session.access_token,
    deviceId,
    method: 'POST',
    body: { level: 'Seconde', baseRevision: 9 },
    operation: nextOperation(levelOperation)
  });
  assert.equal(staleLevel.status, 409);
  assert.equal(staleLevel.body.code, 'PROFILE_REVISION_CONFLICT');
  const changed = await api(STANDARD_BASE, `/profiles/${profileId}/level`, {
    token: user.session.access_token,
    deviceId,
    method: 'POST',
    body: { level: 'Seconde', baseRevision: 0 },
    operation: nextOperation(levelOperation)
  });
  assert.equal(changed.status, 200, JSON.stringify(changed.body));
  assert.equal(changed.body.revision, 1);
  assert.equal(changed.body.familyRevision, 2);
  assert.equal(changed.body.unchanged, false);
  const sameOperation = nextOperation(levelOperation);
  const same = await api(STANDARD_BASE, `/profiles/${profileId}/level`, {
    token: user.session.access_token,
    deviceId,
    method: 'POST',
    body: { level: 'Seconde', baseRevision: 1 },
    operation: sameOperation
  });
  assert.equal(same.status, 200);
  assert.equal(same.body.unchanged, true);
  assert.equal(same.body.revision, 1);
  assert.equal(same.body.familyRevision, 2);
  const sameReplay = await api(STANDARD_BASE, `/profiles/${profileId}/level`, {
    token: user.session.access_token,
    deviceId,
    method: 'POST',
    body: { level: 'Seconde', baseRevision: 1 },
    operation: sameOperation
  });
  assert.equal(sameReplay.status, 200);
  assert.equal(sameReplay.body.unchanged, true);
  const wrongScope = await grant(sql, 'profile.level.change', user.session.access_token, user.userId, {
    deviceId,
    familyId,
    profileId: randomUUID()
  });
  await sql`delete from flamquiz.p9_decision_proofs where proof_id = ${levelOperation.proofId}`;
  const scopeRefused = await api(STANDARD_BASE, `/profiles/${profileId}/level`, {
    token: user.session.access_token,
    deviceId,
    method: 'POST',
    body: { level: '6e', baseRevision: 1 },
    operation: wrongScope
  });
  assert.equal(scopeRefused.status, 403);
  assert.equal(scopeRefused.body.details.state, 'required');
  assert.equal((await sql`select level from flamquiz.profiles where profile_id = ${profileId}`)[0].level, 'Seconde');
  const history = await sql`
    select
      (select level from flamquiz.quiz_versions where family_id = ${familyId} and profile_id = ${profileId} and quiz_id = ${quizId}) as quiz_level,
      (select count(*)::int from flamquiz.attempts where family_id = ${familyId} and profile_id = ${profileId}) as attempts,
      (select count(*)::int from flamquiz.reward_events where family_id = ${familyId} and profile_id = ${profileId}) as rewards,
      (select level from flamquiz.profiles where profile_id = ${profileId}) as current_level
  `;
  assert.deepEqual(history[0], { quiz_level: '6e', attempts: 1, rewards: 1, current_level: 'Seconde' });
});

test('P9-R6-D-A L3 concurrent family and profile creation and proof withdrawal are serialized', async t => {
  const user = await adult('concurrency');
  const { deviceId } = await enroll(sql, user);
  assert.equal((await provision(sql, user, deviceId)).response.status, 200);
  const familyOperation = await grant(sql, 'family.create', user.session.access_token, user.userId, { deviceId });
  const familyResponses = await Promise.all([familyOperation, nextOperation(familyOperation)].map(operation => api(STANDARD_BASE, '/family', {
    token: user.session.access_token,
    deviceId,
    method: 'POST',
    body: { name: 'Famille concurrente' },
    operation
  })));
  assert.deepEqual(familyResponses.map(response => response.status).sort((a, b) => a - b), [201, 409]);
  const families = await sql`select family_id from flamquiz.families where owner_account_id = ${user.userId}`;
  assert.equal(families.length, 1);
  const familyId = families[0].family_id;
  const profileOperation = await grant(sql, 'profile.create', user.session.access_token, user.userId, { deviceId, familyId });
  const profileResponses = await Promise.all([profileOperation, nextOperation(profileOperation)].map(operation => api(STANDARD_BASE, '/profiles', {
    token: user.session.access_token,
    deviceId,
    method: 'POST',
    body: { displayName: 'Profil concurrent', baseRevision: 0 },
    operation
  })));
  assert.deepEqual(profileResponses.map(response => response.status).sort((a, b) => a - b), [201, 409]);
  assert.equal((await sql`select count(*)::int as count from flamquiz.profiles where family_id = ${familyId}`)[0].count, 1);

  const witness = await adult('withdrawal');
  const witnessDevice = await enroll(sql, witness);
  assert.equal((await provision(sql, witness, witnessDevice.deviceId)).response.status, 200);
  const custom = await startCustomApp(t, sql);
  const principal = await custom.authenticator.authorize({
    headers: { authorization: `Bearer ${witness.session.access_token}`, 'x-device-id': witnessDevice.deviceId }
  }, undefined, { familyRequired: false });
  const operation = await grant(sql, 'family.create', witness.session.access_token, witness.userId, { deviceId: witnessDevice.deviceId });
  const businessEntered = deferred();
  const allowBusiness = deferred();
  const withdrawalStarted = deferred();
  let settled = false;
  const pending = custom.service.runAuthenticatedTransaction(principal, {
    operationId: operation.operationId,
    operationType: 'family.create',
    ruleVersion: 1,
    content: { name: 'Famille retrait concurrent' }
  }, { deviceId: witnessDevice.deviceId, profileId: null }, async ({ tx, principal: verified }) => {
    businessEntered.resolve();
    await allowBusiness.promise;
    return createFamilyInTransaction(tx, verified, { name: 'Famille retrait concurrent' }, {
      provisionAdult: custom.authenticator.provisionAdultInTransaction
    });
  });
  pending.then(() => { settled = true; }, () => { settled = true; });
  await within(businessEntered.promise, 'family business entered');
  const blocking = sqlB.begin(async tx => {
    withdrawalStarted.resolve();
    await tx`update flamquiz.p9_decision_proofs set state = 'withdrawn' where proof_id = ${operation.proofId}`;
  });
  await within(withdrawalStarted.promise, 'withdrawal started');
  await new Promise(resolve => setTimeout(resolve, 150));
  assert.equal(settled, false);
  allowBusiness.resolve();
  const outcome = await within(pending, 'family mutation commit');
  await within(blocking, 'withdrawal commit');
  assert.equal(outcome.decision.state, 'granted');
  assert.equal((await sql`select count(*)::int as count from flamquiz.families where owner_account_id = ${witness.userId}`)[0].count, 1);
  assert.equal((await sql`select state from flamquiz.p9_decision_proofs where proof_id = ${operation.proofId}`)[0].state, 'withdrawn');
  let laterCalls = 0;
  const later = await custom.service.runAuthenticatedTransaction(principal, {
    operationId: randomUUID(),
    operationType: 'family.create',
    ruleVersion: 1,
    content: { name: 'Famille retrait concurrent' }
  }, { deviceId: witnessDevice.deviceId, profileId: null }, async () => { laterCalls += 1; });
  assert.equal(later.decision.state, 'withdrawn');
  assert.equal(later.result, undefined);
  assert.equal(laterCalls, 0);
  assert.equal((await sql`select count(*)::int as count from flamquiz.families where owner_account_id = ${witness.userId}`)[0].count, 1);
});

test('P9-R6-D-A L3 existing email is rejected without merge and status remains owner-scoped', async () => {
  const existing = await adult('existing-email');
  const guest = await anonymous('existing-guest');
  const { deviceId } = await enroll(sql, guest);
  const bootstrapped = await bootstrap(sql, guest, deviceId);
  const familyId = bootstrapped.body.family.family_id;
  const operation = await grant(sql, 'account.conversion.start', guest.session.access_token, guest.userId, { deviceId, familyId });
  const intentId = randomUUID();
  const rejected = await api(STANDARD_BASE, '/account/conversion/start', {
    token: guest.session.access_token,
    deviceId,
    method: 'POST',
    body: { intentId, email: existing.email },
    operation
  });
  assert.equal(rejected.status, 409, JSON.stringify(rejected.body));
  assert.equal(rejected.body.code, 'EMAIL_EXISTS');
  const rows = await sql`
    select
      (select state from flamquiz.conversion_intents where intent_id = ${intentId}) as intent_state,
      (select external_call_state from flamquiz.conversion_intents where intent_id = ${intentId}) as external_state,
      (select kind from flamquiz.account_identities where account_id = ${guest.userId}) as kind,
      (select state from flamquiz.account_identities where account_id = ${guest.userId}) as account_state,
      (select count(*)::int from flamquiz.parent_accounts where account_id = ${guest.userId}) as parents,
      (select state from flamquiz.guest_ai_allocations where account_id = ${guest.userId}) as allocation_state
  `;
  assert.deepEqual(rows[0], {
    intent_state: 'conversion_rejected_existing_email',
    external_state: 'rejected',
    kind: 'guest',
    account_state: 'conversion_rejected_existing_email',
    parents: 0,
    allocation_state: 'active'
  });
  const current = await admin.auth.getUser(guest.session.access_token);
  assert.equal(current.data.user.id, guest.userId);
  assert.equal(current.data.user.is_anonymous, true);
  const replay = await api(STANDARD_BASE, '/account/conversion/start', {
    token: guest.session.access_token,
    deviceId,
    method: 'POST',
    body: { intentId, email: existing.email },
    operation
  });
  assert.equal(replay.status, 409);
  assert.equal((await sql`select count(*)::int as count from flamquiz.conversion_intents where intent_id = ${intentId}`)[0].count, 1);

  const other = await anonymous('status-other');
  const statusOperation = await grant(sql, 'account.conversion.status', other.session.access_token, other.userId);
  const foreign = await api(STANDARD_BASE, `/account/conversion/status?intent=${intentId}`, {
    token: other.session.access_token,
    operation: statusOperation
  });
  assert.equal(foreign.status, 404);
  assert.equal(foreign.body.code, 'CONVERSION_INTENT_NOT_FOUND');
});

test('P9-R6-D-A L3 real email confirmation, concurrent finalization and credit transfer preserve guest data', async () => {
  const guest = await anonymous('full-conversion');
  const { deviceId } = await enroll(sql, guest);
  const bootstrapped = await bootstrap(sql, guest, deviceId);
  const familyId = bootstrapped.body.family.family_id;
  const profileId = bootstrapped.body.profile.profile_id;
  await sql`update flamquiz.guest_ai_allocations set granted_units = 5, debited_units = 1, reserved_units = 0 where account_id = ${guest.userId}`;
  const email = `r6da-conversion-${randomUUID()}@example.test`;
  const intentId = randomUUID();
  await sql`delete from flamquiz.p9_decision_rules where operation_type = 'account.conversion.start'`;
  const noRule = await api(STANDARD_BASE, '/account/conversion/start', {
    token: guest.session.access_token,
    deviceId,
    method: 'POST',
    body: { intentId, email },
    operation: { operationId: randomUUID(), ruleVersion: 1 }
  });
  assert.equal(noRule.status, 403);
  assert.equal(noRule.body.details.state, 'not_configured');
  const missing = await api(STANDARD_BASE, '/account/conversion/start', {
    token: guest.session.access_token,
    deviceId,
    method: 'POST',
    body: { intentId, email }
  });
  assert.equal(missing.status, 403);
  assert.equal((await sql`select count(*)::int as count from flamquiz.conversion_intents where intent_id = ${intentId}`)[0].count, 0);

  const startOperation = await grant(sql, 'account.conversion.start', guest.session.access_token, guest.userId, { deviceId, familyId });
  const starts = await Promise.all([1, 2].map(() => api(STANDARD_BASE, '/account/conversion/start', {
    token: guest.session.access_token,
    deviceId,
    method: 'POST',
    body: { intentId, email },
    operation: startOperation
  })));
  assert.ok(starts.every(response => response.status === 200), JSON.stringify(starts));
  assert.ok(starts.some(response => response.body.externalCallState === 'accepted'));
  const started = starts.find(response => response.body.externalCallState === 'accepted');
  assert.equal(started.body.state, 'adult_conversion_pending_email_confirmation');
  const startReplay = await api(STANDARD_BASE, '/account/conversion/start', {
    token: guest.session.access_token,
    deviceId,
    method: 'POST',
    body: { intentId, email },
    operation: startOperation
  });
  assert.equal(startReplay.status, 200);
  assert.equal(startReplay.body.duplicate, true);
  assert.equal((await sql`select count(*)::int as count from flamquiz.conversion_intents where intent_id = ${intentId}`)[0].count, 1);
  const messages = await (await fetch(`${MAILPIT_URL}/api/v1/messages`)).json();
  assert.equal((messages.messages || []).filter(message => (message.To || []).some(recipient => recipient.Address?.toLowerCase() === email)).length, 1);
  await activateRule(sql, 'account.conversion.start', { version: 2 });
  const stale = await api(STANDARD_BASE, '/account/conversion/start', {
    token: guest.session.access_token,
    deviceId,
    method: 'POST',
    body: { intentId, email },
    operation: startOperation
  });
  assert.equal(stale.status, 403);
  assert.equal(stale.body.details.state, 'stale');
  assert.equal((await sql`select external_call_state from flamquiz.conversion_intents where intent_id = ${intentId}`)[0].external_call_state, 'accepted');
  await activateRule(sql, 'account.conversion.start', { version: 1 });

  const statusOperation = await grant(sql, 'account.conversion.status', guest.session.access_token, guest.userId, { familyId });
  const pendingStatus = await api(STANDARD_BASE, `/account/conversion/status?intent=${intentId}`, {
    token: guest.session.access_token,
    operation: statusOperation
  });
  assert.equal(pendingStatus.status, 200);
  assert.equal(pendingStatus.body.readyForFinalization, false);
  const earlyOperation = await grant(sql, 'account.conversion.complete', guest.session.access_token, guest.userId, { familyId });
  const early = await api(STANDARD_BASE, '/account/complete-registration', {
    token: guest.session.access_token,
    deviceId,
    method: 'POST',
    body: { intentId },
    operation: earlyOperation
  });
  assert.equal(early.status, 403);
  assert.equal(early.body.code, 'EMAIL_CONFIRMATION_PROOF_REQUIRED');
  assert.equal((await sql`select count(*)::int as count from flamquiz.parent_accounts where account_id = ${guest.userId}`)[0].count, 0);

  const callback = await callbackSession(await mailLink(email));
  assert.equal(callback.intentId, intentId);
  const callbackClaims = JSON.parse(Buffer.from(callback.accessToken.split('.')[1], 'base64url').toString('utf8'));
  assert.equal(callbackClaims.sub, guest.userId);
  assert.equal(callbackClaims.is_anonymous, false);
  assert.ok(callbackClaims.amr.some(entry => entry.method === 'otp'));
  assert.notEqual(callbackClaims.session_id, scope(guest.session.access_token, guest.userId).sessionId);
  const completeOperation = await grant(sql, 'account.conversion.complete', callback.accessToken, guest.userId, { familyId });
  const completions = await Promise.all([1, 2].map(() => api(STANDARD_BASE, '/account/complete-registration', {
    token: callback.accessToken,
    deviceId,
    method: 'POST',
    body: { intentId },
    operation: completeOperation
  })));
  assert.ok(completions.every(response => response.status === 200), JSON.stringify(completions));
  assert.deepEqual(completions.map(response => response.body.duplicate).sort((a, b) => Number(a) - Number(b)), [false, true]);
  assert.ok(completions.every(response => response.body.aiCredit.availableUnits === 4));
  const finalized = await sql`
    select
      (select kind from flamquiz.account_identities where account_id = ${guest.userId}) as kind,
      (select state from flamquiz.account_identities where account_id = ${guest.userId}) as state,
      (select count(*)::int from flamquiz.parent_accounts where account_id = ${guest.userId}) as parents,
      (select state from flamquiz.conversion_intents where intent_id = ${intentId}) as intent_state,
      (select proof_session_id from flamquiz.conversion_intents where intent_id = ${intentId}) as proof_session_id,
      (select state from flamquiz.guest_ai_allocations where account_id = ${guest.userId}) as allocation_state,
      (select transfer_intent_id from flamquiz.guest_ai_allocations where account_id = ${guest.userId}) as transfer_intent_id,
      (select count(*)::int from flamquiz.profiles where family_id = ${familyId} and profile_id = ${profileId}) as profiles,
      (select count(*)::int from flamquiz.session_devices where account_id = ${guest.userId} and session_id = ${scope(guest.session.access_token, guest.userId).sessionId} and status = 'revoked') as old_revocations,
      (select count(*)::int from flamquiz.session_devices where account_id = ${guest.userId} and session_id = ${callbackClaims.session_id} and device_id = ${deviceId} and status = 'active') as callback_registrations
  `;
  assert.deepEqual(finalized[0], {
    kind: 'adult',
    state: 'adult_finalized',
    parents: 1,
    intent_state: 'adult_finalized',
    proof_session_id: callbackClaims.session_id,
    allocation_state: 'transferred',
    transfer_intent_id: intentId,
    profiles: 1,
    old_revocations: 1,
    callback_registrations: 1
  });
  const replay = await api(STANDARD_BASE, '/account/complete-registration', {
    token: callback.accessToken,
    deviceId,
    method: 'POST',
    body: { intentId },
    operation: completeOperation
  });
  assert.equal(replay.status, 200);
  assert.equal(replay.body.duplicate, true);
  assert.equal((await sql`select count(*)::int as count from flamquiz.parent_accounts where account_id = ${guest.userId}`)[0].count, 1);
  const oldRead = await api(STANDARD_BASE, '/family/snapshot', { token: guest.session.access_token, deviceId });
  assert.equal(oldRead.status, 401);
});

test('P9-R6-D-A L3 uncertain Auth outcome is durable and reconciles without a second mutation', async t => {
  const guest = await anonymous('uncertain');
  const { deviceId } = await enroll(sql, guest);
  const bootstrapped = await bootstrap(sql, guest, deviceId);
  const familyId = bootstrapped.body.family.family_id;
  let mode = 'before';
  let authGetCalls = 0;
  let authPutCalls = 0;
  const fetchImpl = async (input, init = {}) => {
    const rawUrl = typeof input === 'string' || input instanceof URL ? input : input.url;
    const url = new URL(rawUrl);
    const method = String(init.method || input.method || 'GET').toUpperCase();
    if (url.pathname === '/auth/v1/user' && method === 'GET') {
      authGetCalls += 1;
      if (mode === 'before' && authGetCalls >= 2) throw new Error('synthetic interruption before Auth read');
    }
    if (url.pathname === '/auth/v1/user' && method === 'PUT') {
      authPutCalls += 1;
      if (mode === 'lost') {
        const response = await globalThis.fetch(input, init);
        await response.arrayBuffer();
        throw new Error('synthetic lost Auth response');
      }
    }
    return globalThis.fetch(input, init);
  };
  const custom = await startCustomApp(t, sql, fetchImpl);
  const email = `r6da-uncertain-${randomUUID()}@example.test`;
  const intentId = randomUUID();
  const operation = await grant(sql, 'account.conversion.start', guest.session.access_token, guest.userId, { deviceId, familyId });
  const interrupted = await api(custom.base, '/account/conversion/start', {
    token: guest.session.access_token,
    deviceId,
    method: 'POST',
    body: { intentId, email },
    operation
  });
  assert.equal(interrupted.status, 502, JSON.stringify(interrupted.body));
  assert.equal(interrupted.body.code, 'AUTH_CONVERSION_OUTCOME_UNKNOWN');
  assert.equal(interrupted.body.details.reconciliationRequired, true);
  assert.equal(authPutCalls, 0);
  let row = (await sql`select state, external_call_state, external_call_started_at, external_call_settled_at from flamquiz.conversion_intents where intent_id = ${intentId}`)[0];
  assert.equal(row.state, 'conversion_intent_created');
  assert.equal(row.external_call_state, 'unknown');
  assert.ok(row.external_call_started_at);
  assert.ok(row.external_call_settled_at);
  assert.equal((await sql`select state from flamquiz.account_identities where account_id = ${guest.userId}`)[0].state, 'guest_active');

  mode = 'normal';
  const unreconciled = await api(custom.base, '/account/conversion/start', {
    token: guest.session.access_token,
    deviceId,
    method: 'POST',
    body: { intentId, email },
    operation
  });
  assert.equal(unreconciled.status, 502);
  assert.equal(unreconciled.body.code, 'AUTH_CONVERSION_OUTCOME_UNKNOWN');
  assert.equal(authPutCalls, 0);

  mode = 'lost';
  const lost = await api(custom.base, '/account/conversion/start', {
    token: guest.session.access_token,
    deviceId,
    method: 'POST',
    body: { intentId, email, resend: true },
    operation: nextOperation(operation)
  });
  assert.equal(lost.status, 502, JSON.stringify(lost.body));
  assert.equal(lost.body.code, 'AUTH_CONVERSION_OUTCOME_UNKNOWN');
  assert.equal(authPutCalls, 1);
  const current = await admin.auth.getUser(guest.session.access_token);
  const currentEmail = current.data.user.email?.toLowerCase();
  const pendingEmail = current.data.user.new_email?.toLowerCase();
  assert.ok(currentEmail === email || pendingEmail === email);
  row = (await sql`select state, external_call_state from flamquiz.conversion_intents where intent_id = ${intentId}`)[0];
  assert.deepEqual(row, { state: 'conversion_intent_created', external_call_state: 'unknown' });

  mode = 'normal';
  const reconciled = await api(custom.base, '/account/conversion/start', {
    token: guest.session.access_token,
    deviceId,
    method: 'POST',
    body: { intentId, email },
    operation
  });
  assert.equal(reconciled.status, 200, JSON.stringify(reconciled.body));
  assert.equal(reconciled.body.state, 'adult_conversion_pending_email_confirmation');
  assert.equal(reconciled.body.externalCallState, 'accepted');
  assert.equal(reconciled.body.duplicate, true);
  assert.equal(authPutCalls, 1);
  await sql`
    update flamquiz.conversion_intents
    set state = 'conversion_intent_created', external_call_state = 'in_flight', external_call_settled_at = null
    where intent_id = ${intentId}
  `;
  const crashRecovered = await api(custom.base, '/account/conversion/start', {
    token: guest.session.access_token,
    deviceId,
    method: 'POST',
    body: { intentId, email },
    operation
  });
  assert.equal(crashRecovered.status, 200, JSON.stringify(crashRecovered.body));
  assert.equal(crashRecovered.body.externalCallState, 'accepted');
  assert.equal(authPutCalls, 1);
  const replay = await api(custom.base, '/account/conversion/start', {
    token: guest.session.access_token,
    deviceId,
    method: 'POST',
    body: { intentId, email },
    operation
  });
  assert.equal(replay.status, 200);
  assert.equal(replay.body.duplicate, true);
  assert.equal(authPutCalls, 1);
  assert.equal((await sql`select count(*)::int as count from flamquiz.parent_accounts where account_id = ${guest.userId}`)[0].count, 0);
  assert.equal((await sql`select state from flamquiz.guest_ai_allocations where account_id = ${guest.userId}`)[0].state, 'active');
});

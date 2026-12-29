import assert from 'node:assert/strict';
import test from 'node:test';
import { randomUUID } from 'node:crypto';
import { createDatabase } from '../../backend/src/db.js';
import {
  DATABASE_URL,
  activateRule,
  adult,
  api,
  createFamily,
  createProfile,
  enroll,
  generationBody,
  generationRow,
  grant,
  makeProvider,
  p9OperationCount,
  publicationCount,
  startApp,
  usageRow
} from './p9_r6_d_b_helpers.mjs';

const sql = createDatabase(DATABASE_URL);

test.after(async () => {
  await sql.end();
});

async function fixture(t, label, options = {}) {
  const provider = makeProvider();
  const app = await startApp(t, sql, provider, options);
  const user = await adult(label);
  const { deviceId } = await enroll(sql, user, app.base);
  const family = await createFamily(sql, user, deviceId, app.base, label);
  return { provider, app, user, deviceId, ...family };
}

async function waitForStatus(familyId, profileId, generationId, status) {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const row = await generationRow(sql, familyId, profileId, generationId);
    if (row?.status === status) return row;
    await new Promise(resolve => setTimeout(resolve, 20));
  }
  throw new Error(`generation ${generationId} did not reach ${status}`);
}

async function waitForLeaseExpiry(familyId, profileId, generationId) {
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const rows = await sql`
      select (lease_expires_at is null or lease_expires_at <= clock_timestamp()) as expired
      from flamquiz.ai_generations
      where family_id = ${familyId} and profile_id = ${profileId} and generation_id = ${generationId}
    `;
    if (rows[0]?.expired === true) return;
    await new Promise(resolve => setTimeout(resolve, 20));
  }
  throw new Error(`generation ${generationId} lease did not expire`);
}

test('P9-R6-D-B L3 granted generation, replay, read, quota and profile isolation', async t => {
  const { provider, app, user, deviceId, familyId, profileId, revision } = await fixture(t, 'granted');
  const token = user.session.access_token;
  const body = generationBody('gen-r6db-granted');
  const missing = await api(app.base, `/profiles/${profileId}/ai/quiz`, {
    token,
    deviceId,
    method: 'POST',
    body,
    operation: { operationId: randomUUID(), ruleVersion: 1 }
  });
  assert.equal(missing.status, 403);
  assert.equal(missing.body.details.state, 'not_configured');
  assert.equal(provider.state.calls, 0);
  assert.equal(await generationRow(sql, familyId, profileId, body.generationId), null);

  const operation = await grant(sql, 'ai.generation.start', token, user.userId, { deviceId, familyId, profileId });
  const created = await api(app.base, `/profiles/${profileId}/ai/quiz`, {
    token, deviceId, method: 'POST', body, operation
  });
  assert.equal(created.status, 200, JSON.stringify(created.body));
  assert.equal(created.body.generation.status, 'completed');
  assert.equal(created.body.quiz.questions.length, 8);
  assert.equal(provider.state.calls, 1);
  assert.equal((await usageRow(sql, familyId, profileId)).debited_units, 1);
  assert.equal((await usageRow(sql, familyId, profileId)).reserved_units, 0);
  assert.equal(await publicationCount(sql, familyId, profileId), 1);
  assert.equal(await p9OperationCount(sql, operation.operationId), 1);

  const replay = await api(app.base, `/profiles/${profileId}/ai/quiz`, {
    token, deviceId, method: 'POST', body, operation
  });
  assert.equal(replay.status, 200, JSON.stringify(replay.body));
  assert.equal(replay.body.duplicate, true);
  assert.equal(replay.body.quiz.quizId, created.body.quiz.quizId);
  assert.equal(provider.state.calls, 1);
  assert.equal((await usageRow(sql, familyId, profileId)).debited_units, 1);
  assert.equal(await publicationCount(sql, familyId, profileId), 1);
  assert.equal(await p9OperationCount(sql, operation.operationId), 1);

  const readMissing = await api(app.base, `/profiles/${profileId}/ai/quiz/${body.generationId}`, {
    token,
    deviceId,
    operation: { operationId: randomUUID(), ruleVersion: 1 }
  });
  assert.equal(readMissing.status, 403);
  const readOperation = await grant(sql, 'ai.generation.read', token, user.userId, { deviceId, familyId, profileId });
  const read = await api(app.base, `/profiles/${profileId}/ai/quiz/${body.generationId}`, {
    token, deviceId, operation: readOperation
  });
  assert.equal(read.status, 200, JSON.stringify(read.body));
  assert.equal(read.body.quiz.quizId, created.body.quiz.quizId);

  const quotaOperation = await grant(sql, 'ai.quota.read', token, user.userId, { deviceId, familyId, profileId });
  const quota = await api(app.base, `/profiles/${profileId}/ai/quota`, {
    token, deviceId, operation: quotaOperation
  });
  assert.equal(quota.status, 200, JSON.stringify(quota.body));
  assert.equal(quota.body.quota.debitedUnits, 1);
  assert.equal(quota.body.quota.reservedUnits, 0);

  const other = await createProfile(sql, user, deviceId, familyId, revision, app.base, 'other', 2);
  const otherRead = await grant(sql, 'ai.generation.read', token, user.userId, {
    deviceId, familyId, profileId: other.profileId
  });
  const isolated = await api(app.base, `/profiles/${other.profileId}/ai/quiz/${body.generationId}`, {
    token, deviceId, operation: otherRead
  });
  assert.equal(isolated.status, 404);
  assert.equal(isolated.body.code, 'AI_GENERATION_NOT_FOUND');
  assert.equal(provider.state.calls, 1);
});

test('P9-R6-D-B L3 provider failure, uncertain outcome and restart reconciliation preserve quota', async t => {
  const { provider, app, user, deviceId, familyId, profileId } = await fixture(t, 'recovery', { leaseMs: 2000, heartbeatMs: 100 });
  const token = user.session.access_token;
  const firstOperation = await grant(sql, 'ai.generation.start', token, user.userId, { deviceId, familyId, profileId });
  const firstBody = generationBody('gen-r6db-retry');
  provider.state.behavior = '500';
  const failed = await api(app.base, `/profiles/${profileId}/ai/quiz`, {
    token, deviceId, method: 'POST', body: firstBody, operation: firstOperation
  });
  assert.equal(failed.status, 502);
  assert.equal(failed.body.code, 'AI_PROVIDER_UNAVAILABLE');
  assert.equal((await generationRow(sql, familyId, profileId, firstBody.generationId)).status, 'failed_retryable');
  assert.deepEqual(await usageRow(sql, familyId, profileId), { debited_units: 0, reserved_units: 0 });
  assert.equal(provider.state.calls, 1);

  provider.state.behavior = 'ok';
  const retried = await api(app.base, `/profiles/${profileId}/ai/quiz`, {
    token, deviceId, method: 'POST', body: firstBody, operation: firstOperation
  });
  assert.equal(retried.status, 200, JSON.stringify(retried.body));
  assert.equal(provider.state.calls, 2);
  assert.equal((await usageRow(sql, familyId, profileId)).debited_units, 1);
  assert.equal(await publicationCount(sql, familyId, profileId), 1);

  const secondOperation = await grant(sql, 'ai.generation.start', token, user.userId, {
    deviceId, familyId, profileId
  }, { version: 2 });
  const secondBody = generationBody('gen-r6db-unknown');
  provider.state.behavior = 'hang';
  const controller = new AbortController();
  const abortTimer = setTimeout(() => controller.abort(), 50);
  await assert.rejects(api(app.base, `/profiles/${profileId}/ai/quiz`, {
    token,
    deviceId,
    method: 'POST',
    body: secondBody,
    operation: secondOperation,
    signal: controller.signal
  }));
  clearTimeout(abortTimer);
  await waitForStatus(familyId, profileId, secondBody.generationId, 'outcome_unknown');
  assert.equal((await usageRow(sql, familyId, profileId)).reserved_units, 1);
  const callsAfterAbort = provider.state.calls;
  provider.state.behavior = 'ok';
  if (provider.state.hangReject) provider.state.hangReject(new Error('released'));
  const unknown = await api(app.base, `/profiles/${profileId}/ai/quiz`, {
    token, deviceId, method: 'POST', body: secondBody, operation: secondOperation
  });
  assert.equal(unknown.status, 409);
  assert.equal(unknown.body.code, 'AI_GENERATION_OUTCOME_UNKNOWN');
  assert.equal(provider.state.calls, callsAfterAbort);
  assert.equal((await usageRow(sql, familyId, profileId)).reserved_units, 1);

  const deferred = await app.app.reconcileAiGenerations();
  assert.equal(deferred.reconciled, 0);
  assert.equal((await generationRow(sql, familyId, profileId, secondBody.generationId)).status, 'outcome_unknown');
  assert.equal((await usageRow(sql, familyId, profileId)).reserved_units, 1);
  await waitForLeaseExpiry(familyId, profileId, secondBody.generationId);
  const reconciled = await app.app.reconcileAiGenerations();
  assert.ok(reconciled.reconciled >= 1);
  assert.equal((await generationRow(sql, familyId, profileId, secondBody.generationId)).status, 'failed_retryable');
  assert.equal((await usageRow(sql, familyId, profileId)).reserved_units, 0);
  const recovered = await api(app.base, `/profiles/${profileId}/ai/quiz`, {
    token, deviceId, method: 'POST', body: secondBody, operation: secondOperation
  });
  assert.equal(recovered.status, 200, JSON.stringify(recovered.body));
  assert.equal(provider.state.calls, callsAfterAbort + 1);
  assert.equal((await usageRow(sql, familyId, profileId)).debited_units, 2);
  assert.equal((await usageRow(sql, familyId, profileId)).reserved_units, 0);
  assert.equal(await publicationCount(sql, familyId, profileId), 2);
});

test('P9-R6-D-B L3 withdrawal before finalization prevents publication and debit', async t => {
  const { provider, app, user, deviceId, familyId, profileId } = await fixture(t, 'withdrawn');
  const token = user.session.access_token;
  const operation = await grant(sql, 'ai.generation.start', token, user.userId, { deviceId, familyId, profileId });
  const body = generationBody('gen-r6db-withdrawn');
  provider.state.onCall = async () => {
    await sql`update flamquiz.p9_decision_proofs set state = 'withdrawn' where proof_id = ${operation.proofId}`;
  };
  const response = await api(app.base, `/profiles/${profileId}/ai/quiz`, {
    token, deviceId, method: 'POST', body, operation
  });
  assert.equal(response.status, 403);
  assert.equal(response.body.code, 'P9_AUTHORIZATION_REFUSED');
  assert.equal(response.body.details.state, 'withdrawn');
  assert.equal(provider.state.calls, 1);
  const row = await generationRow(sql, familyId, profileId, body.generationId);
  assert.equal(row.status, 'failed_final');
  assert.equal(row.provider_code, 'P9_AUTHORIZATION_REFUSED');
  assert.equal(row.quota_debited, false);
  assert.equal(await publicationCount(sql, familyId, profileId), 0);
  assert.deepEqual(await usageRow(sql, familyId, profileId), { debited_units: 0, reserved_units: 0 });
});

test('P9-R6-D-B L3 profile level change during provider call blocks stale publication', async t => {
  const { provider, app, user, deviceId, familyId, profileId } = await fixture(t, 'level-change');
  const token = user.session.access_token;
  const operation = await grant(sql, 'ai.generation.start', token, user.userId, { deviceId, familyId, profileId });
  const levelOperation = await grant(sql, 'profile.level.change', token, user.userId, { deviceId, familyId, profileId });
  const body = generationBody('gen-r6db-level-change');
  provider.state.onCall = async () => {
    provider.state.onCall = null;
    const changed = await api(app.base, `/profiles/${profileId}/level`, {
      token,
      deviceId,
      method: 'POST',
      body: { level: 'Seconde', baseRevision: 0 },
      operation: levelOperation
    });
    assert.equal(changed.status, 200, JSON.stringify(changed.body));
  };
  const response = await api(app.base, `/profiles/${profileId}/ai/quiz`, {
    token, deviceId, method: 'POST', body, operation
  });
  assert.equal(response.status, 409);
  assert.equal(response.body.code, 'AI_LEVEL_CONFLICT');
  assert.equal(provider.state.calls, 1);
  const row = await generationRow(sql, familyId, profileId, body.generationId);
  assert.equal(row.status, 'failed_final');
  assert.equal(row.provider_code, 'AI_LEVEL_CONFLICT');
  assert.equal(row.quota_debited, false);
  assert.equal(await publicationCount(sql, familyId, profileId), 0);
  assert.deepEqual(await usageRow(sql, familyId, profileId), { debited_units: 0, reserved_units: 0 });
});

test('P9-R6-D-B L3 bad hash, stale rule and revoked session never call provider', async t => {
  const { provider, app, user, deviceId, familyId, profileId } = await fixture(t, 'refused');
  const token = user.session.access_token;
  const body = generationBody('gen-r6db-refused');
  const operation = await grant(sql, 'ai.generation.start', token, user.userId, { deviceId, familyId, profileId });
  const mismatch = await api(app.base, `/profiles/${profileId}/ai/quiz`, {
    token,
    deviceId,
    method: 'POST',
    body,
    operation,
    contentHash: '0'.repeat(64)
  });
  assert.equal(mismatch.status, 403);
  assert.equal(mismatch.body.code, 'P9_OPERATION_CONFLICT_CONTENT');
  assert.equal(provider.state.calls, 0);
  assert.equal(await generationRow(sql, familyId, profileId, body.generationId), null);

  await activateRule(sql, 'ai.generation.start', { version: 2 });
  const stale = await api(app.base, `/profiles/${profileId}/ai/quiz`, {
    token, deviceId, method: 'POST', body, operation
  });
  assert.equal(stale.status, 403);
  assert.equal(stale.body.details.state, 'stale');
  assert.equal(provider.state.calls, 0);
  assert.equal(await generationRow(sql, familyId, profileId, body.generationId), null);

  const current = await grant(sql, 'ai.generation.start', token, user.userId, {
    deviceId, familyId, profileId
  }, { version: 2 });
  await sql`update flamquiz.session_devices set status = 'revoked', revoked_at = now()
    where session_id = (select session_id from flamquiz.session_devices where device_id = ${deviceId} limit 1)`;
  const revoked = await api(app.base, `/profiles/${profileId}/ai/quiz`, {
    token, deviceId, method: 'POST', body, operation: current
  });
  assert.equal(revoked.status, 401);
  assert.equal(revoked.body.code, 'DEVICE_REVOKED');
  assert.equal(provider.state.calls, 0);
  assert.equal(await generationRow(sql, familyId, profileId, body.generationId), null);
});

test('P9-R6-D-B.1 L3 owned technical failure cleanup survives device revocation without publication', async t => {
  const { provider, app, user, deviceId, familyId, profileId } = await fixture(t, 'cleanup-revoked-failure');
  const token = user.session.access_token;
  const operation = await grant(sql, 'ai.generation.start', token, user.userId, { deviceId, familyId, profileId });
  const body = generationBody('gen-r6db1-cleanup-failure');
  provider.state.behavior = '500';
  provider.state.onCall = async () => {
    await sql`update flamquiz.session_devices set status = 'revoked', revoked_at = now() where device_id = ${deviceId}`;
  };
  const response = await api(app.base, `/profiles/${profileId}/ai/quiz`, {
    token, deviceId, method: 'POST', body, operation
  });
  assert.equal(response.status, 502, JSON.stringify(response.body));
  const row = await generationRow(sql, familyId, profileId, body.generationId);
  assert.equal(row.status, 'failed_retryable');
  assert.equal(row.quota_released, true);
  assert.equal(row.quota_debited, false);
  assert.equal(row.owner_token, null);
  assert.equal(await publicationCount(sql, familyId, profileId), 0);
  assert.deepEqual(await usageRow(sql, familyId, profileId), { debited_units: 0, reserved_units: 0 });
});

test('P9-R6-D-B.1 L3 owned unusable-source cleanup survives device revocation without publication', async t => {
  const { provider, app, user, deviceId, familyId, profileId } = await fixture(t, 'cleanup-revoked-unusable');
  const token = user.session.access_token;
  const operation = await grant(sql, 'ai.generation.start', token, user.userId, { deviceId, familyId, profileId });
  const body = generationBody('gen-r6db1-cleanup-unusable');
  provider.state.behavior = 'unusable';
  provider.state.onCall = async () => {
    await sql`update flamquiz.session_devices set status = 'revoked', revoked_at = now() where device_id = ${deviceId}`;
  };
  const response = await api(app.base, `/profiles/${profileId}/ai/quiz`, {
    token, deviceId, method: 'POST', body, operation
  });
  assert.equal(response.status, 422, JSON.stringify(response.body));
  const row = await generationRow(sql, familyId, profileId, body.generationId);
  assert.equal(row.status, 'unusable_source');
  assert.equal(row.quota_released, true);
  assert.equal(row.quota_debited, false);
  assert.equal(row.owner_token, null);
  assert.equal(await publicationCount(sql, familyId, profileId), 0);
  assert.deepEqual(await usageRow(sql, familyId, profileId), { debited_units: 0, reserved_units: 0 });
});

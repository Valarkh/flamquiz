import { createHash } from 'node:crypto';
import { canonicalize, hashCanonical } from '../../prototype-local/m153-quiz-completion/src/canonical.js';
import { createSnapshot, validateSnapshot as validateM153Snapshot } from '../../prototype-local/m153-quiz-completion/src/model.js';
import { revisionFromClient, revisionFromDatabase } from './db.js';
import { HttpError, assert } from './http.js';

function isoTimestamp(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) throw new Error('database timestamp is invalid');
  return date.toISOString();
}

export const hashPort = {
  async sha256(text) {
    return createHash('sha256').update(text, 'utf8').digest('hex');
  }
};

export function historicalState(scope, revision, rows) {
  return {
    familyId: scope.familyId,
    profileId: scope.profileId,
    revision: revisionFromDatabase(revision),
    operations: {},
    attempts: {},
    receipts: {},
    conflicts: rows.conflicts,
    history: rows.history,
    rewardEvents: rows.rewardEvents,
    projection: rows.projection
  };
}

export async function makeSnapshots(state, rows) {
  const scope = { familyId: state.familyId, profileId: state.profileId };
  const historical = await createSnapshot(hashPort, historicalState(scope, state.revision, rows), scope);
  const decScope = { type: 'profile', familyId: scope.familyId, profileId: scope.profileId };
  const dec035 = {
    source: 'server',
    scope: decScope,
    revision: revisionFromClient(historical.revision),
    data: historical.data,
    payloadHash: await hashCanonical(hashPort, {
      scope: decScope,
      revision: historical.revision,
      data: historical.data
    })
  };
  return { dec035, m153: historical };
}

export async function validateDec035Snapshot(snapshot, expectedScope) {
  assert(snapshot && typeof snapshot === 'object', 400, 'SERVER_RESPONSE_INVALID', 'snapshot required');
  assert(snapshot.source === 'server', 400, 'SERVER_RESPONSE_INVALID', 'invalid snapshot source');
  assert(snapshot.scope?.type === 'profile', 400, 'SERVER_RESPONSE_INVALID', 'invalid snapshot scope');
  assert(snapshot.scope.familyId === expectedScope.familyId && snapshot.scope.profileId === expectedScope.profileId, 403, 'SNAPSHOT_FOREIGN', 'snapshot scope mismatch');
  revisionFromClient(snapshot.revision);
  const expected = await hashCanonical(hashPort, {
    scope: snapshot.scope,
    revision: snapshot.revision,
    data: snapshot.data
  });
  assert(snapshot.payloadHash === expected, 400, 'SERVER_RESPONSE_INVALID', 'snapshot payloadHash mismatch');
  return snapshot;
}

export async function validateHistoricalSnapshot(snapshot, expectedScope) {
  try {
    return await validateM153Snapshot(snapshot, expectedScope, hashPort);
  } catch (error) {
    throw new HttpError(400, error.code || 'SERVER_RESPONSE_INVALID', error.message);
  }
}

export function canonicalForTest(value) {
  return canonicalize(value);
}

export async function buildFamilySnapshot(sql, familyId) {
  const aggregates = await sql`
    select revision from flamquiz.family_aggregates where family_id = ${familyId}
  `;
  assert(aggregates[0], 404, 'FAMILY_NOT_FOUND', 'family aggregate not found');
  const revision = revisionFromDatabase(aggregates[0].revision);
  const profiles = await sql`
    select p.profile_id, p.display_name, p.status, p.created_at,
           c.pin_enabled, c.pin_revision
    from flamquiz.profiles p
    left join flamquiz.profile_pin_credentials c
      on c.family_id = p.family_id and c.profile_id = p.profile_id
    where p.family_id = ${familyId}
    order by p.created_at, p.profile_id
  `;
  const scope = { type: 'family', familyId };
  const data = {
    familyId,
    profiles: profiles.map((profile) => ({
      profileId: profile.profile_id,
      displayName: profile.display_name,
      status: profile.status,
      createdAt: isoTimestamp(profile.created_at),
      pinEnabled: profile.pin_enabled === true,
      pinRevision: revisionFromDatabase(profile.pin_revision ?? 0)
    }))
  };
  const payloadHash = await hashCanonical(hashPort, { scope, revision, data });
  return { source: 'server', scope, revision, data, payloadHash };
}

export async function buildProfileRows(sql, familyId, profileId) {
  const aggregateRows = await sql`
    select revision, projection from flamquiz.profile_aggregates
    where family_id = ${familyId} and profile_id = ${profileId}
  `;
  const attemptRows = await sql`
    select a.attempt_id, a.operation_id, a.quiz_id, a.quiz_version, a.payload_hash,
           a.outcome, a.status, a.created_at, o.revision as operation_revision
    from flamquiz.attempts a
    join flamquiz.operations o
      on o.family_id = a.family_id and o.profile_id = a.profile_id and o.operation_id = a.operation_id
    where a.family_id = ${familyId} and a.profile_id = ${profileId}
    order by a.created_at, a.attempt_id
  `;
  const rewardRows = await sql`
    select r.attempt_id, r.stars, r.record_bonus, r.new_record, r.created_at, a.operation_id, a.quiz_id,
           o.revision as operation_revision
    from flamquiz.reward_events r
    join flamquiz.attempts a
      on a.family_id = r.family_id and a.profile_id = r.profile_id and a.attempt_id = r.attempt_id
    join flamquiz.operations o
      on o.family_id = a.family_id and o.profile_id = a.profile_id and o.operation_id = a.operation_id
    where r.family_id = ${familyId} and r.profile_id = ${profileId}
    order by r.created_at, r.reward_event_id
  `;
  const conflictRows = await sql`
    select conflict_id, operation_id, attempt_id, reason, base_revision, server_revision, revision, payload_hash, operation_fingerprint, created_at
    from flamquiz.conflicts
    where family_id = ${familyId} and profile_id = ${profileId}
    order by created_at, conflict_id
  `;
  assert(aggregateRows[0], 404, 'PROFILE_NOT_FOUND', 'profile aggregate not found');
  const history = attemptRows.map((row) => ({
    familyId,
    profileId,
    attemptId: row.attempt_id,
    operationId: row.operation_id,
    quizId: row.quiz_id,
    quizVersion: row.quiz_version,
    chapterId: row.outcome.chapterId,
    status: row.status,
    percent: Number(row.outcome.percent),
    earnedPoints: Number(row.outcome.earnedPoints),
    maxScore: Number(row.outcome.maxScore),
    newRecord: row.outcome.newRecord === true,
    payloadHash: row.payload_hash,
    revision: revisionFromDatabase(row.operation_revision),
    createdAt: isoTimestamp(row.created_at)
  }));
  const rewardEvents = rewardRows.map((row) => ({
    familyId,
    profileId,
    eventKey: `quiz-completion:${row.attempt_id}`,
    attemptId: row.attempt_id,
    operationId: row.operation_id,
    quizId: row.quiz_id,
    stars: Number(row.stars),
    recordBonus: row.record_bonus === true,
    newRecord: row.new_record === true,
    revision: revisionFromDatabase(row.operation_revision),
    createdAt: isoTimestamp(row.created_at)
  }));
  const conflicts = conflictRows.map((row) => ({
    familyId,
    profileId,
    conflictId: row.conflict_id,
    operationId: row.operation_id,
    attemptId: row.attempt_id,
    reason: row.reason,
    code: row.reason === 'STALE_REVISION' ? 'REVISION_CONFLICT' : 'ATTEMPT_ID_CONFLICT',
    baseRevision: revisionFromDatabase(row.base_revision),
    serverRevision: revisionFromDatabase(row.server_revision),
    revision: revisionFromDatabase(row.revision),
    payloadHash: row.payload_hash,
    operationFingerprint: row.operation_fingerprint,
    createdAt: isoTimestamp(row.created_at)
  }));
  return {
    revision: revisionFromDatabase(aggregateRows[0].revision),
    projection: aggregateRows[0].projection,
    history,
    rewardEvents,
    conflicts
  };
}

export async function buildProfileSnapshots(sql, familyId, profileId) {
  const rows = await buildProfileRows(sql, familyId, profileId);
  const state = {
    familyId,
    profileId,
    revision: rows.revision,
    history: rows.history,
    rewardEvents: rows.rewardEvents,
    conflicts: rows.conflicts,
    projection: rows.projection
  };
  return { rows, snapshots: await makeSnapshots(state, rows) };
}

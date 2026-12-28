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
    select profile_id, display_name, status, created_at
    from flamquiz.profiles
    where family_id = ${familyId}
    order by created_at, profile_id
  `;
  const scope = { type: 'family', familyId };
  const data = {
    familyId,
    profiles: profiles.map((profile) => ({
      profileId: profile.profile_id,
      displayName: profile.display_name,
      status: profile.status,
      createdAt: isoTimestamp(profile.created_at)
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
    select attempt_id, operation_id, quiz_id, quiz_version, payload_hash, outcome, status, created_at
    from flamquiz.attempts
    where family_id = ${familyId} and profile_id = ${profileId}
    order by created_at, attempt_id
  `;
  const rewardRows = await sql`
    select attempt_id, stars, created_at
    from flamquiz.reward_events
    where family_id = ${familyId} and profile_id = ${profileId}
    order by created_at, reward_event_id
  `;
  const conflictRows = await sql`
    select conflict_id, operation_id, attempt_id, reason, base_revision, server_revision, revision, payload_hash, operation_fingerprint, created_at
    from flamquiz.conflicts
    where family_id = ${familyId} and profile_id = ${profileId}
    order by created_at, conflict_id
  `;
  assert(aggregateRows[0], 404, 'PROFILE_NOT_FOUND', 'profile aggregate not found');
  const history = attemptRows.map((row) => ({
    attemptId: row.attempt_id,
    operationId: row.operation_id,
    quizId: row.quiz_id,
    quizVersion: row.quiz_version,
    chapterId: row.outcome.chapterId,
    status: row.status,
    percent: Number(row.outcome.percent),
    earnedPoints: Number(row.outcome.earnedPoints),
    maxScore: Number(row.outcome.maxScore),
    payloadHash: row.payload_hash,
    createdAt: isoTimestamp(row.created_at)
  }));
  const rewardEvents = rewardRows.map((row) => ({
    attemptId: row.attempt_id,
    stars: Number(row.stars),
    createdAt: isoTimestamp(row.created_at)
  }));
  const conflicts = conflictRows.map((row) => ({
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

import { createHash } from 'node:crypto';
import { canonicalize, hashCanonical } from '../../prototype-local/m153-quiz-completion/src/canonical.js';
import { createSnapshot, validateSnapshot as validateM153Snapshot } from '../../prototype-local/m153-quiz-completion/src/model.js';
import { revisionFromClient, revisionFromDatabase } from './db.js';
import { HttpError, assert } from './http.js';
import { buildProgressionProjection } from './progression.js';
import { LESSON_CATALOGUE } from './lesson-catalogue.js';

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
    projection: rows.projection,
    progression: rows.progression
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
  assert(snapshot.data && typeof snapshot.data === 'object' && !Array.isArray(snapshot.data), 400, 'SERVER_RESPONSE_INVALID', 'invalid snapshot data');
  assert(snapshot.data.familyId === expectedScope.familyId && snapshot.data.profileId === expectedScope.profileId, 403, 'SNAPSHOT_FOREIGN', 'snapshot data scope mismatch');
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
    select p.profile_id, p.display_name, p.status, p.created_at, p.level,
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
      level: typeof profile.level === 'string' ? profile.level : '6e',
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
           a.outcome, a.status, a.created_at, o.revision as operation_revision,
           coalesce(q.lesson_id, c.lesson_id) as lesson_id,
           coalesce(q.quiz_type, c.quiz_type) as quiz_type,
           coalesce(q.subject, c.subject) as subject,
           coalesce(q.chapter_id, c.chapter_id) as chapter_id,
           coalesce(q.level, c.level) as quiz_level
    from flamquiz.attempts a
    join flamquiz.operations o
      on o.family_id = a.family_id and o.profile_id = a.profile_id and o.operation_id = a.operation_id
    left join flamquiz.quiz_versions q
      on a.quiz_id not like 'catalogue-%'
     and q.family_id = a.family_id and q.profile_id = a.profile_id
     and q.quiz_id = a.quiz_id and q.quiz_version = a.quiz_version
    left join flamquiz.catalogue_quiz_authorizations c
      on a.quiz_id like 'catalogue-%'
     and c.quiz_id = a.quiz_id and c.quiz_version = a.quiz_version
    where a.family_id = ${familyId} and a.profile_id = ${profileId}
    order by a.created_at, a.attempt_id
  `;
  // M165.1 — niveau courant contrôlé serveur et badges acquis persistants.
  const profileRows = await sql`
    select level from flamquiz.profiles where family_id = ${familyId} and profile_id = ${profileId}
  `;
  const badgeRows = await sql`
    select badge_id from flamquiz.profile_badges where family_id = ${familyId} and profile_id = ${profileId}
    order by badge_id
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
  // M165 — projection pédagogique recalculée à chaque lecture, exclusivement à partir des
  // tentatives vérifiées (attempts joined to operations), des versions immuables (quiz_versions)
  // et des récompenses calculées par le serveur (reward_events). Aucune valeur client n'intervient.
  // M165.1 — les compteurs portent uniquement sur le NIVEAU COURANT du profil (colonne serveur) :
  // un changement de niveau isole les compteurs sans effacer l'historique des anciens niveaux.
  const profileLevel = typeof profileRows[0]?.level === 'string' ? profileRows[0].level : '6e';
  const starsByAttempt = new Map(rewardEvents.map(event => [event.attemptId, event.stars]));
  const progression = buildProgressionProjection({
    attempts: attemptRows.filter(row => row.quiz_level === profileLevel).map(row => ({
      attemptId: row.attempt_id,
      quizId: row.quiz_id,
      quizType: typeof row.quiz_type === 'string' ? row.quiz_type : 'photo',
      lessonId: typeof row.lesson_id === 'string' ? row.lesson_id : null,
      subjectId: typeof row.subject === 'string' ? row.subject : '',
      chapterId: typeof row.chapter_id === 'string' ? row.chapter_id : '',
      createdAt: isoTimestamp(row.created_at),
      outcome: {
        earnedPoints: Number(row.outcome.earnedPoints),
        maxScore: Number(row.outcome.maxScore)
      },
      stars: starsByAttempt.get(row.attempt_id) ?? 0,
      newRecord: row.outcome.newRecord === true
    })),
    lessonCatalogue: LESSON_CATALOGUE.filter(lesson => lesson.level === profileLevel),
    acquiredBadges: badgeRows.map(row => row.badge_id)
  });
  return {
    revision: revisionFromDatabase(aggregateRows[0].revision),
    projection: aggregateRows[0].projection,
    progression,
    level: profileLevel,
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

import { createHash } from 'node:crypto';
import { hashCanonical } from '../../prototype-local/m153-quiz-completion/src/canonical.js';
import {
  computeQuizOutcome,
  normalizeCompletion,
  rebuildProjection
} from '../../prototype-local/m153-quiz-completion/src/model.js';
import { revisionFromClient, revisionFromDatabase } from './db.js';
import { lockActiveSession } from './auth.js';
import { HttpError, assert } from './http.js';
import { buildProfileRows, buildProfileSnapshots } from './snapshots.js';

const hashPort = {
  async sha256(value) {
    return createHash('sha256').update(value, 'utf8').digest('hex');
  }
};

function mapReceipt(row) {
  return {
    receiptId: row.receipt_id,
    familyId: row.family_id,
    profileId: row.profile_id,
    operationId: row.operation_id,
    attemptId: row.attempt_id,
    status: row.status,
    revision: revisionFromDatabase(row.revision),
    payloadHash: row.payload_hash,
    operationFingerprint: row.operation_fingerprint,
    createdAt: row.created_at
  };
}

function conflictCode(reason) {
  return reason === 'STALE_REVISION' ? 'REVISION_CONFLICT' : 'ATTEMPT_ID_CONFLICT';
}

function mapConflict(row) {
  return {
    conflictId: row.conflict_id,
    operationId: row.operation_id,
    attemptId: row.attempt_id,
    reason: row.reason,
    code: conflictCode(row.reason),
    baseRevision: revisionFromDatabase(row.base_revision),
    serverRevision: revisionFromDatabase(row.server_revision),
    revision: revisionFromDatabase(row.revision),
    payloadHash: row.payload_hash,
    operationFingerprint: row.operation_fingerprint,
    createdAt: row.created_at
  };
}

function retryableTransactionError(error) {
  return ['40001', '40P01'].includes(error?.code);
}

export function calculateRewardStars({
  bonus = false,
  dailyRewardAlreadyGranted = false,
  percent,
  earnedPoints,
  previousBestEarnedPoints = null
}) {
  assert(Number.isFinite(percent) && percent >= 0 && percent <= 100, 400, 'INVALID_REWARD_INPUT', 'percent is invalid');
  assert(Number.isSafeInteger(earnedPoints) && earnedPoints >= 0, 400, 'INVALID_REWARD_INPUT', 'earnedPoints is invalid');
  assert(previousBestEarnedPoints === null || (Number.isSafeInteger(previousBestEarnedPoints) && previousBestEarnedPoints >= 0), 400, 'INVALID_REWARD_INPUT', 'previous best score is invalid');
  const newRecord = !bonus && previousBestEarnedPoints !== null && earnedPoints > previousBestEarnedPoints;
  if (bonus || dailyRewardAlreadyGranted) return { stars: 0, recordBonus: false, newRecord };
  const recordBonus = newRecord;
  return {
    stars: 1 + (percent >= 75 ? 1 : 0) + (recordBonus ? 1 : 0),
    recordBonus,
    newRecord
  };
}

async function currentSnapshot(tx, familyId, profileId) {
  const { snapshots } = await buildProfileSnapshots(tx, familyId, profileId);
  return snapshots;
}

export async function completeQuiz(sql, principal, input, { failAfterReceipt = false, rewardTimeZone = 'Europe/Paris', tx: outerTx = null } = {}) {
  assert(input && typeof input === 'object' && !Array.isArray(input), 400, 'INVALID_OPERATION', 'completion body must be an object');
  if (Object.hasOwn(input, 'sessionToken')) {
    assert(input.sessionToken === principal.token, 401, 'SESSION_INVALID', 'body sessionToken does not match authenticated bearer token');
  }
  // M153's legacy validator accepts a bounded marker, not a live JWT. Supabase
  // Auth has already verified the real bearer token and the transaction below
  // re-locks the server-side session/device registry before any mutation.
  const operation = normalizeCompletion(
    { ...input, sessionToken: 'verified-by-supabase' },
    principal,
    { server: true }
  );
  const payloadHash = await hashCanonical(hashPort, operation.business);
  // This is the exact M153 fingerprint contract. baseRevision is intentionally
  // excluded so the same pending operation can be rebased and retried.
  const operationFingerprint = await hashCanonical(hashPort, {
    operationId: operation.operationId,
    business: operation.business
  });

  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const execute = async (tx) => {
        await lockActiveSession(tx, principal);
        const aggregateRows = await tx`
          select revision, projection
          from flamquiz.profile_aggregates
          where family_id = ${principal.familyId} and profile_id = ${principal.profileId}
          for update
        `;
        assert(aggregateRows[0], 404, 'PROFILE_NOT_FOUND', 'profile aggregate not found');
        const currentRevision = revisionFromDatabase(aggregateRows[0].revision);
        revisionFromClient(currentRevision);

        const priorOperations = await tx`
          select operation_id, attempt_id, payload_hash, operation_fingerprint,
                 status, conflict_code, revision
          from flamquiz.operations
          where family_id = ${principal.familyId}
            and profile_id = ${principal.profileId}
            and operation_id = ${operation.operationId}
        `;
        let rebasing = false;
        if (priorOperations[0]) {
          const prior = priorOperations[0];
          if (prior.operation_fingerprint !== operationFingerprint) {
            const conflictRows = await tx`
              select conflict_id
              from flamquiz.conflicts
              where family_id = ${principal.familyId} and profile_id = ${principal.profileId}
                and operation_id = ${operation.operationId}
              order by revision desc, created_at desc
              limit 1
            `;
            return {
              status: 'conflict',
              code: 'OPERATION_ID_CONFLICT',
              retryable: false,
              duplicateOperation: false,
              conflictId: conflictRows[0]?.conflict_id || null,
              snapshots: await currentSnapshot(tx, principal.familyId, principal.profileId)
            };
          }
          if (prior.status === 'conflict') {
            const conflictRows = await tx`
              select conflict_id, operation_id, attempt_id, reason, base_revision,
                     server_revision, revision, payload_hash, operation_fingerprint, created_at
              from flamquiz.conflicts
              where family_id = ${principal.familyId} and profile_id = ${principal.profileId}
                and operation_id = ${operation.operationId}
              order by revision desc, created_at desc
              limit 1
            `;
            assert(conflictRows[0], 500, 'CONFLICT_RECORD_MISSING', 'conflicted operation has no conflict record');
            if (prior.conflict_code !== 'REVISION_CONFLICT' || operation.baseRevision !== currentRevision) {
              const conflict = mapConflict(conflictRows[0]);
              return {
                status: 'conflict',
                code: conflict.code,
                retryable: prior.conflict_code === 'REVISION_CONFLICT',
                duplicateOperation: true,
                conflictId: conflict.conflictId,
                conflict,
                snapshots: await currentSnapshot(tx, principal.familyId, principal.profileId)
              };
            }
            rebasing = true;
          } else {
            const receiptRows = await tx`
              select * from flamquiz.receipts
              where family_id = ${principal.familyId} and profile_id = ${principal.profileId}
                and operation_id = ${operation.operationId}
            `;
            assert(receiptRows[0], 500, 'RECEIPT_MISSING', 'applied operation has no durable receipt');
            return {
              status: 'applied',
              duplicateOperation: true,
              receipt: mapReceipt(receiptRows[0]),
              snapshots: await currentSnapshot(tx, principal.familyId, principal.profileId)
            };
          }
        }

        const priorAttempts = await tx`
          select r.receipt_id, r.family_id, r.profile_id, r.operation_id, r.attempt_id,
                 r.status, r.revision, r.payload_hash, r.operation_fingerprint, r.created_at,
                 a.payload_hash as attempt_payload_hash
          from flamquiz.attempts a
          join flamquiz.receipts r
            on r.family_id = a.family_id and r.profile_id = a.profile_id and r.operation_id = a.operation_id
          where a.family_id = ${principal.familyId}
            and a.profile_id = ${principal.profileId}
            and a.attempt_id = ${operation.attemptId}
        `;
        if (priorAttempts[0]) {
          const prior = priorAttempts[0];
          if (prior.attempt_payload_hash === payloadHash) {
            return {
              status: 'applied',
              duplicateAttempt: true,
              receipt: mapReceipt(prior),
              snapshots: await currentSnapshot(tx, principal.familyId, principal.profileId)
            };
          }
          const collisionRevision = currentRevision + 1;
          assert(Number.isSafeInteger(collisionRevision), 507, 'REVISION_EXHAUSTED', 'profile revision limit reached');
          if (rebasing) {
            const updated = await tx`
              update flamquiz.operations
              set conflict_code = 'ATTEMPT_ID_CONFLICT', revision = ${collisionRevision}
              where family_id = ${principal.familyId} and profile_id = ${principal.profileId}
                and operation_id = ${operation.operationId}
                and status = 'conflict' and conflict_code = 'REVISION_CONFLICT'
              returning operation_id
            `;
            assert(updated.length === 1, 409, 'OPERATION_REBASE_CONFLICT', 'operation could not be converted to an attempt conflict');
          } else {
            await tx`
              insert into flamquiz.operations(
                family_id, profile_id, operation_id, attempt_id, payload_hash,
                operation_fingerprint, status, conflict_code, revision
              ) values (
                ${principal.familyId}, ${principal.profileId}, ${operation.operationId},
                ${operation.attemptId}, ${payloadHash}, ${operationFingerprint},
                'conflict', 'ATTEMPT_ID_CONFLICT', ${collisionRevision}
              )
            `;
          }
          const conflicts = await tx`
            insert into flamquiz.conflicts(
              family_id, profile_id, operation_id, attempt_id, reason,
              base_revision, server_revision, revision, payload_hash, operation_fingerprint
            ) values (
              ${principal.familyId}, ${principal.profileId}, ${operation.operationId},
              ${operation.attemptId}, 'ATTEMPT_COLLISION', ${operation.baseRevision},
              ${currentRevision}, ${collisionRevision}, ${payloadHash}, ${operationFingerprint}
            )
            returning conflict_id, operation_id, attempt_id, reason, base_revision,
                      server_revision, revision, payload_hash, operation_fingerprint, created_at
          `;
          const cas = await tx`
            update flamquiz.profile_aggregates
            set revision = ${collisionRevision}
            where family_id = ${principal.familyId}
              and profile_id = ${principal.profileId}
              and revision = ${currentRevision}
            returning revision
          `;
          assert(cas.length === 1, 409, 'REVISION_CAS_FAILED', 'profile revision changed during collision persistence');
          const conflict = mapConflict(conflicts[0]);
          return {
            status: 'conflict',
            code: conflict.code,
            retryable: false,
            duplicateOperation: false,
            conflictId: conflict.conflictId,
            conflict,
            snapshots: await currentSnapshot(tx, principal.familyId, principal.profileId)
          };
        }

        const nextRevision = currentRevision + 1;
        assert(Number.isSafeInteger(nextRevision), 507, 'REVISION_EXHAUSTED', 'profile revision limit reached');

        if (operation.baseRevision !== currentRevision) {
          await tx`
            insert into flamquiz.operations(
              family_id, profile_id, operation_id, attempt_id, payload_hash,
              operation_fingerprint, status, conflict_code, revision
            ) values (
              ${principal.familyId}, ${principal.profileId}, ${operation.operationId},
              ${operation.attemptId}, ${payloadHash}, ${operationFingerprint},
              'conflict', 'REVISION_CONFLICT', ${nextRevision}
            )
          `;
          const conflicts = await tx`
            insert into flamquiz.conflicts(
              family_id, profile_id, operation_id, attempt_id, reason,
              base_revision, server_revision, revision, payload_hash, operation_fingerprint
            ) values (
              ${principal.familyId}, ${principal.profileId}, ${operation.operationId},
              ${operation.attemptId}, 'STALE_REVISION', ${operation.baseRevision},
              ${currentRevision}, ${nextRevision}, ${payloadHash}, ${operationFingerprint}
            )
            returning conflict_id, operation_id, attempt_id, reason, base_revision,
                      server_revision, revision, payload_hash, operation_fingerprint, created_at
          `;
          const cas = await tx`
            update flamquiz.profile_aggregates
            set revision = ${nextRevision}
            where family_id = ${principal.familyId}
              and profile_id = ${principal.profileId}
              and revision = ${currentRevision}
            returning revision
          `;
          assert(cas.length === 1, 409, 'REVISION_CAS_FAILED', 'profile revision changed during conflict persistence');
          const conflict = mapConflict(conflicts[0]);
          return {
            status: 'conflict',
            code: conflict.code,
            retryable: true,
            duplicateOperation: false,
            conflictId: conflict.conflictId,
            conflict,
            snapshots: await currentSnapshot(tx, principal.familyId, principal.profileId)
          };
        }

        const quizRows = await tx`
          select quiz_id, quiz_version, family_id, profile_id, chapter_id, questions, reward
          from flamquiz.quiz_versions
          where family_id = ${principal.familyId}
            and profile_id = ${principal.profileId}
            and quiz_id = ${operation.quizId}
            and quiz_version = ${operation.quizVersion}
        `;
        assert(quizRows[0], 404, 'QUIZ_NOT_FOUND', 'authorized immutable quiz version not found');
        const quizRow = quizRows[0];
        const outcome = computeQuizOutcome({
          id: quizRow.quiz_id,
          version: quizRow.quiz_version,
          familyId: quizRow.family_id,
          profileId: quizRow.profile_id,
          chapterId: quizRow.chapter_id,
          questions: quizRow.questions,
          reward: quizRow.reward
        }, operation.business);

        let timeZoneValid = true;
        try {
          new Intl.DateTimeFormat('en-US', { timeZone: rewardTimeZone }).format(new Date());
        } catch {
          timeZoneValid = false;
        }
        assert(timeZoneValid, 500, 'REWARD_TIME_ZONE_INVALID', 'server reward time zone is invalid');
        const rewardDayRows = await tx`
          select (now() at time zone ${rewardTimeZone})::date as reward_day
        `;
        const rewardDay = rewardDayRows[0].reward_day;
        const rewardStateRows = await tx`
          select
            exists(
              select 1 from flamquiz.reward_events
              where family_id = ${principal.familyId}
                and profile_id = ${principal.profileId}
                and quiz_id = ${operation.quizId}
                and reward_day = ${rewardDay}
                and stars > 0
            ) as daily_reward_already_granted,
            (
              select max((a.outcome->>'earnedPoints')::integer)
              from flamquiz.attempts a
              join flamquiz.quiz_versions q
                on q.family_id = a.family_id
                and q.profile_id = a.profile_id
                and q.quiz_id = a.quiz_id
                and q.quiz_version = a.quiz_version
              where a.family_id = ${principal.familyId}
                and a.profile_id = ${principal.profileId}
                and a.quiz_id = ${operation.quizId}
                and coalesce((q.reward->>'bonus')::boolean, false) = false
            ) as previous_best_earned_points
        `;
        const reward = calculateRewardStars({
          bonus: quizRow.reward?.bonus === true,
          dailyRewardAlreadyGranted: rewardStateRows[0].daily_reward_already_granted === true,
          percent: outcome.percent,
          earnedPoints: outcome.earnedPoints,
          previousBestEarnedPoints: rewardStateRows[0].previous_best_earned_points === null
            ? null
            : Number(rewardStateRows[0].previous_best_earned_points)
        });
        outcome.stars = reward.stars;
        outcome.newRecord = reward.newRecord;

        if (rebasing) {
          const updated = await tx`
            update flamquiz.operations
            set status = 'applied', conflict_code = null, revision = ${nextRevision}
            where family_id = ${principal.familyId} and profile_id = ${principal.profileId}
              and operation_id = ${operation.operationId}
              and status = 'conflict' and conflict_code = 'REVISION_CONFLICT'
            returning operation_id
          `;
          assert(updated.length === 1, 409, 'OPERATION_REBASE_CONFLICT', 'operation could not be applied after rebase');
        } else {
          await tx`
            insert into flamquiz.operations(
              family_id, profile_id, operation_id, attempt_id, payload_hash,
              operation_fingerprint, status, conflict_code, revision
            ) values (
              ${principal.familyId}, ${principal.profileId}, ${operation.operationId},
              ${operation.attemptId}, ${payloadHash}, ${operationFingerprint},
              'applied', null, ${nextRevision}
            )
          `;
        }
        await tx`
          insert into flamquiz.attempts(
            family_id, profile_id, attempt_id, operation_id, quiz_id,
            quiz_version, payload_hash, outcome, status
          ) values (
            ${principal.familyId}, ${principal.profileId}, ${operation.attemptId},
            ${operation.operationId}, ${operation.quizId}, ${operation.quizVersion},
            ${payloadHash}, ${tx.json(outcome)}::jsonb, 'completed'
          )
        `;
        await tx`
          insert into flamquiz.reward_events(
            family_id, profile_id, attempt_id, quiz_id, reward_day, stars, record_bonus, new_record
          ) values (
            ${principal.familyId}, ${principal.profileId}, ${operation.attemptId},
            ${operation.quizId}, ${rewardDay}, ${outcome.stars}, ${reward.recordBonus}, ${reward.newRecord}
          )
        `;

        const rowsBeforeProjection = await buildProfileRows(tx, principal.familyId, principal.profileId);
        const projectionState = {
          familyId: principal.familyId,
          profileId: principal.profileId,
          revision: nextRevision,
          history: rowsBeforeProjection.history,
          rewardEvents: rowsBeforeProjection.rewardEvents,
          conflicts: rowsBeforeProjection.conflicts,
          projection: rowsBeforeProjection.projection
        };
        const projection = rebuildProjection(projectionState);
        // M165.1 — acquisition PERMANENTE des badges éligibles (base current), dans la même
        // transaction que la complétion. Un badge acquis n'est jamais retiré, même si la
        // progression courante repasse sous le seuil ; rien n'est attribué rétroactivement
        // sur la seule base du meilleur score de tous les temps.
        const progressionRows = rowsBeforeProjection.progression;
        const alreadyAcquired = new Set(progressionRows.acquiredBadges);
        for (const badgeId of progressionRows.eligibleBadges) {
          if (alreadyAcquired.has(badgeId)) continue;
          await tx`
            insert into flamquiz.profile_badges(family_id, profile_id, badge_id, attempt_id)
            values (${principal.familyId}, ${principal.profileId}, ${badgeId}, ${operation.attemptId})
            on conflict do nothing
          `;
        }
        const cas = await tx`
          update flamquiz.profile_aggregates
          set revision = ${nextRevision}, projection = ${tx.json(projection)}::jsonb
          where family_id = ${principal.familyId}
            and profile_id = ${principal.profileId}
            and revision = ${currentRevision}
          returning revision
        `;
        assert(cas.length === 1, 409, 'REVISION_CAS_FAILED', 'profile revision changed during completion');

        const receipts = await tx`
          insert into flamquiz.receipts(
            family_id, profile_id, operation_id, attempt_id, status,
            revision, payload_hash, operation_fingerprint
          ) values (
            ${principal.familyId}, ${principal.profileId}, ${operation.operationId},
            ${operation.attemptId}, 'applied', ${nextRevision}, ${payloadHash}, ${operationFingerprint}
          )
          returning *
        `;
        if (failAfterReceipt) {
          const error = new Error('injected failure after receipt insert');
          error.code = 'M159_INJECTED_ROLLBACK';
          throw error;
        }
        return {
          status: 'applied',
          duplicateOperation: false,
          duplicateAttempt: false,
          outcome,
          receipt: mapReceipt(receipts[0]),
          snapshots: await currentSnapshot(tx, principal.familyId, principal.profileId)
        };
      };
      return outerTx ? await execute(outerTx) : await sql.begin(execute);
    } catch (error) {
      if (error?.code === 'M159_INJECTED_ROLLBACK') throw error;
      if (!outerTx && retryableTransactionError(error) && attempt < 2) continue;
      if (error?.code === '23505') {
        throw new HttpError(409, 'IDEMPOTENCY_COLLISION', 'operation or attempt identifier collision');
      }
      throw error;
    }
  }
  throw new HttpError(503, 'TRANSACTION_RETRY_EXHAUSTED', 'transaction could not be completed', { retryable: true });
}

export async function profileSnapshot(sql, principal, format = 'dec035') {
  const { snapshots } = await buildProfileSnapshots(sql, principal.familyId, principal.profileId);
  if (format === 'm153') return snapshots.m153;
  assert(format === 'dec035', 400, 'INVALID_SNAPSHOT_FORMAT', 'snapshot format must be dec035 or m153');
  return snapshots.dec035;
}

export async function completionOperationStatus(sql, principal, input) {
  assert(input && typeof input === 'object' && !Array.isArray(input), 400, 'INVALID_OPERATION', 'completion status body must be an object');
  const operation = normalizeCompletion({
    operationId: input.operationId,
    attemptId: input.attemptId,
    quizId: input.quizId,
    quizVersion: input.quizVersion,
    answers: input.answers,
    familyId: principal.familyId,
    profileId: principal.profileId,
    sessionToken: 'verified-by-supabase',
    baseRevision: 0
  }, principal, { server: true });
  const payloadHash = await hashCanonical(hashPort, operation.business);
  const operationFingerprint = await hashCanonical(hashPort, {
    operationId: operation.operationId,
    business: operation.business
  });
  assert(input.expectedPayloadHash === payloadHash, 409, 'OPERATION_ID_CONFLICT', 'completion payload fingerprint does not match');
  assert(input.expectedOperationFingerprint === operationFingerprint, 409, 'OPERATION_ID_CONFLICT', 'completion operation fingerprint does not match');
  const operations = await sql`
    select * from flamquiz.operations
    where family_id = ${principal.familyId}
      and profile_id = ${principal.profileId}
      and operation_id = ${operation.operationId}
  `;
  assert(operations.length <= 1, 500, 'OPERATION_STATUS_AMBIGUOUS', 'operation status is ambiguous');
  const current = operations[0];
  if (!current) {
    const attempts = await sql`
      select attempt_id from flamquiz.attempts
      where family_id = ${principal.familyId}
        and profile_id = ${principal.profileId}
        and attempt_id = ${operation.attemptId}
    `;
    assert(!attempts[0], 409, 'ATTEMPT_ID_CONFLICT', 'attempt identifier belongs to another operation');
    return { status: 'not_found' };
  }
  assert(current.attempt_id === operation.attemptId
    && current.payload_hash === payloadHash
    && current.operation_fingerprint === operationFingerprint,
  409, 'OPERATION_ID_CONFLICT', 'operation identifier belongs to different content');
  if (current.status === 'applied') {
    const receipts = await sql`
      select * from flamquiz.receipts
      where family_id = ${principal.familyId}
        and profile_id = ${principal.profileId}
        and operation_id = ${operation.operationId}
    `;
    assert(receipts.length === 1, 500, 'RECEIPT_MISSING', 'applied operation has no durable receipt');
    return {
      status: 'completed',
      receipt: mapReceipt(receipts[0]),
      snapshot: (await currentSnapshot(sql, principal.familyId, principal.profileId)).m153
    };
  }
  assert(current.status === 'conflict', 409, 'OPERATION_STATUS_AMBIGUOUS', 'operation status requires reconciliation');
  const conflicts = await sql`
    select * from flamquiz.conflicts
    where family_id = ${principal.familyId}
      and profile_id = ${principal.profileId}
      and operation_id = ${operation.operationId}
    order by revision desc, created_at desc
    limit 1
  `;
  assert(conflicts[0], 500, 'CONFLICT_RECORD_MISSING', 'conflicted operation has no conflict record');
  const conflict = mapConflict(conflicts[0]);
  return {
    status: 'conflict',
    code: conflict.code,
    conflictId: conflict.conflictId,
    conflict,
    snapshot: (await currentSnapshot(sql, principal.familyId, principal.profileId)).m153
  };
}

export async function attemptResult(sql, principal, attemptId) {
  assert(typeof attemptId === 'string' && attemptId.length > 0 && attemptId.length <= 128, 400, 'INVALID_OPERATION', 'attemptId is invalid');
  const rows = await sql`
    select a.attempt_id, a.operation_id, a.quiz_id, a.quiz_version, a.payload_hash,
           a.outcome, a.created_at, r.revision, r.status as receipt_status
    from flamquiz.attempts a
    join flamquiz.receipts r
      on r.family_id = a.family_id and r.profile_id = a.profile_id and r.operation_id = a.operation_id
    where a.family_id = ${principal.familyId}
      and a.profile_id = ${principal.profileId}
      and a.attempt_id = ${attemptId}
  `;
  assert(rows[0], 404, 'ATTEMPT_NOT_FOUND', 'attempt not found');
  return {
    attemptId: rows[0].attempt_id,
    operationId: rows[0].operation_id,
    quizId: rows[0].quiz_id,
    quizVersion: rows[0].quiz_version,
    payloadHash: rows[0].payload_hash,
    outcome: rows[0].outcome,
    revision: revisionFromDatabase(rows[0].revision),
    status: rows[0].receipt_status,
    createdAt: rows[0].created_at
  };
}

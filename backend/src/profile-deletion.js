import { createHash } from 'node:crypto';
import { lockActiveSession } from './auth.js';
import { revisionFromClient, revisionFromDatabase } from './db.js';
import { assert, HttpError } from './http.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ACTIVE_GENERATIONS = ['accepted', 'running', 'outcome_unknown'];

export const PROFILE_DELETION_CONFIRMATION = 'CONFIRM-SUPPRESSION-PROFIL';

function isoTimestamp(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) throw new Error('database timestamp is invalid');
  return date.toISOString();
}

function deletionView(row) {
  return {
    deletionId: row.deletion_id,
    familyId: row.family_id,
    profileId: row.profile_id,
    familyRevision: revisionFromDatabase(row.family_revision),
    deletedAt: isoTimestamp(row.created_at)
  };
}

function requestHash(principal, profileId, body, baseRevision) {
  return createHash('sha256').update(JSON.stringify({
    familyId: principal.familyId,
    profileId,
    displayName: body.displayName,
    confirmation: body.confirmation,
    baseRevision
  })).digest('hex');
}

export async function listProfileDeletions(sql, familyId) {
  const rows = await sql`
    select deletion_id, family_id, profile_id, family_revision, created_at
    from flamquiz.profile_deletions
    where family_id = ${familyId}
    order by created_at, profile_id
  `;
  return rows.map(deletionView);
}

export function createProfileDeletionService({ sql, reauthParent, beforeStage = async () => {} }) {
  assert(typeof beforeStage === 'function', 500, 'PROFILE_DELETION_NOT_CONFIGURED', 'deletion stage hook is invalid');

  async function deleteProfile(principal, profileId, body = {}) {
    assert(typeof profileId === 'string' && UUID.test(profileId), 404, 'PROFILE_NOT_FOUND', 'profile not found');
    assert(body && typeof body === 'object' && !Array.isArray(body), 400, 'INVALID_OPERATION', 'request body is invalid');
    assert(typeof body.deletionId === 'string' && UUID.test(body.deletionId), 400, 'DELETION_ID_INVALID', 'deletionId is invalid');
    assert(body.confirmation === PROFILE_DELETION_CONFIRMATION, 400, 'PROFILE_CONFIRMATION_REQUIRED', 'explicit profile deletion confirmation required');
    assert(typeof body.displayName === 'string' && body.displayName.length >= 1 && body.displayName.length <= 80, 400, 'PROFILE_CONFIRMATION_MISMATCH', 'profile displayName confirmation is invalid');
    assert(typeof body.reauthPassword === 'string' && body.reauthPassword.length > 0 && body.reauthPassword.length <= 256, 403, 'REAUTH_FAILED', 'parental reauthentication failed');
    const baseRevision = revisionFromClient(body.baseRevision);
    const hash = requestHash(principal, profileId, body, baseRevision);
    assert(typeof reauthParent === 'function', 503, 'PROFILE_DELETION_NOT_CONFIGURED', 'parental reauthentication is not configured');
    const reauthOk = await reauthParent(principal, body.reauthPassword);
    assert(reauthOk === true, 403, 'REAUTH_FAILED', 'parental reauthentication failed');

    try {
      return await sql.begin(async tx => {
        await lockActiveSession(tx, principal);
        await tx`select pg_advisory_xact_lock(hashtextextended(${profileId}, 184))`;
        await beforeStage('identity_lock', tx);

        const byId = await tx`
          select * from flamquiz.profile_deletions where deletion_id = ${body.deletionId} for update
        `;
        if (byId[0]) {
          assert(byId[0].family_id === principal.familyId
            && byId[0].profile_id === profileId
            && byId[0].deleted_by === principal.accountId
            && byId[0].request_hash === hash,
          409, 'DELETION_ID_CONFLICT', 'deletionId was already used for a different request');
          const current = await tx`
            select revision from flamquiz.family_aggregates where family_id = ${principal.familyId}
          `;
          assert(current[0], 404, 'FAMILY_NOT_FOUND', 'family aggregate not found');
          return {
            duplicate: true,
            deletion: deletionView(byId[0]),
            familyRevision: revisionFromDatabase(current[0].revision),
            counts: {}
          };
        }

        const existing = await tx`
          select * from flamquiz.profile_deletions
          where family_id = ${principal.familyId} and profile_id = ${profileId} for update
        `;
        assert(!existing[0], 409, 'PROFILE_ALREADY_DELETED', 'profile is already deleted', {
          details: existing[0] ? { familyRevision: revisionFromDatabase(existing[0].family_revision) } : undefined
        });

        const targets = await tx`
          select profile_id, family_id, display_name, status from flamquiz.profiles where profile_id = ${profileId}
        `;
        assert(targets[0], 404, 'PROFILE_NOT_FOUND', 'profile not found');
        assert(targets[0].family_id === principal.familyId, 403, 'PROFILE_FORBIDDEN', 'profile belongs to another family');

        const aggregates = await tx`
          select revision from flamquiz.profile_aggregates
          where family_id = ${principal.familyId} and profile_id = ${profileId} for update
        `;
        assert(aggregates[0], 409, 'PROFILE_STATE_INCONSISTENT', 'profile aggregate is missing');
        const families = await tx`
          select revision from flamquiz.family_aggregates where family_id = ${principal.familyId} for update
        `;
        assert(families[0], 404, 'FAMILY_NOT_FOUND', 'family aggregate not found');
        const currentRevision = revisionFromDatabase(families[0].revision);
        assert(baseRevision === currentRevision, 409, 'FAMILY_REVISION_CONFLICT', 'family snapshot is stale', {
          details: { baseRevision, currentRevision }
        });
        const lockedTargets = await tx`
          select profile_id, family_id, display_name, status from flamquiz.profiles
          where family_id = ${principal.familyId} and profile_id = ${profileId} for update
        `;
        assert(lockedTargets[0], 404, 'PROFILE_NOT_FOUND', 'profile not found');
        assert(lockedTargets[0].display_name === body.displayName, 409, 'PROFILE_CONFIRMATION_MISMATCH', 'profile displayName does not match the confirmation');
        await beforeStage('scope_lock', tx);

        const active = await tx`
          select generation_id from flamquiz.ai_generations
          where family_id = ${principal.familyId} and profile_id = ${profileId}
            and status in (${ACTIVE_GENERATIONS[0]}, ${ACTIVE_GENERATIONS[1]}, ${ACTIVE_GENERATIONS[2]})
          for update
        `;
        const usage = await tx`
          select reserved_units from flamquiz.profile_ai_usage
          where family_id = ${principal.familyId} and profile_id = ${profileId} for update
        `;
        const allocations = await tx`
          select reserved_units, transfer_reserved_units from flamquiz.guest_ai_allocations
          where family_id = ${principal.familyId} and profile_id = ${profileId} for update
        `;
        const reserved = usage.reduce((total, row) => total + Number(row.reserved_units || 0), 0)
          + allocations.reduce((total, row) => total + Number(row.reserved_units || 0) + Number(row.transfer_reserved_units || 0), 0);
        assert(active.length === 0 && reserved === 0, 409, 'PROFILE_OPERATION_IN_PROGRESS', 'profile operation must be resolved before deletion', {
          retryable: true,
          details: { generationId: active[0]?.generation_id || null }
        });

        const shared = await tx`
          select s.submission_id as id from flamquiz.catalogue_submissions s
          join flamquiz.quiz_versions q
            on q.quiz_id = s.source_quiz_id and q.quiz_version = s.source_quiz_version
          where q.family_id = ${principal.familyId} and q.profile_id = ${profileId}
          union
          select c.contribution_id as id from flamquiz.catalogue_contributions c
          join flamquiz.quiz_versions q
            on q.quiz_id = c.source_quiz_id and q.quiz_version = c.source_quiz_version
          where q.family_id = ${principal.familyId} and q.profile_id = ${profileId}
          limit 1
        `;
        assert(!shared[0], 409, 'PROFILE_SHARED_CONTENT_PRESENT', 'shared editorial content requires a separate review before profile deletion');

        const nextRevision = currentRevision + 1;
        assert(Number.isSafeInteger(nextRevision), 507, 'REVISION_EXHAUSTED', 'family revision limit reached');
        const inserted = await tx`
          insert into flamquiz.profile_deletions(
            deletion_id, family_id, profile_id, deleted_by, request_hash, family_revision
          ) values (
            ${body.deletionId}, ${principal.familyId}, ${profileId}, ${principal.accountId}, ${hash}, ${nextRevision}
          ) returning *
        `;
        await tx`select set_config('flamquiz.allow_purge', 'on', true)`;
        const counts = {};
        async function remove(stage, query) {
          await beforeStage(stage, tx);
          const rows = await query();
          counts[stage] = rows.length;
        }

        await remove('reward_events', () => tx`delete from flamquiz.reward_events where family_id = ${principal.familyId} and profile_id = ${profileId} returning reward_event_id`);
        await remove('receipts', () => tx`delete from flamquiz.receipts where family_id = ${principal.familyId} and profile_id = ${profileId} returning receipt_id`);
        await remove('conflicts', () => tx`delete from flamquiz.conflicts where family_id = ${principal.familyId} and profile_id = ${profileId} returning conflict_id`);
        await remove('profile_badges', () => tx`delete from flamquiz.profile_badges where family_id = ${principal.familyId} and profile_id = ${profileId} returning badge_id`);
        await remove('attempts', () => tx`delete from flamquiz.attempts where family_id = ${principal.familyId} and profile_id = ${profileId} returning attempt_id`);
        await remove('operations', () => tx`delete from flamquiz.operations where family_id = ${principal.familyId} and profile_id = ${profileId} returning operation_id`);
        await remove('ai_generations', () => tx`delete from flamquiz.ai_generations where family_id = ${principal.familyId} and profile_id = ${profileId} returning generation_id`);
        await remove('profile_ai_usage', () => tx`delete from flamquiz.profile_ai_usage where family_id = ${principal.familyId} and profile_id = ${profileId} returning family_id`);
        await remove('profile_pin_devices', () => tx`delete from flamquiz.profile_pin_devices where family_id = ${principal.familyId} and profile_id = ${profileId} returning family_id`);
        await remove('profile_pin_credentials', () => tx`delete from flamquiz.profile_pin_credentials where family_id = ${principal.familyId} and profile_id = ${profileId} returning family_id`);
        await remove('profile_documents', () => tx`delete from flamquiz.profile_documents where family_id = ${principal.familyId} and profile_id = ${profileId} returning document_id`);
        await remove('quiz_versions', () => tx`delete from flamquiz.quiz_versions where family_id = ${principal.familyId} and profile_id = ${profileId} returning quiz_id`);
        await remove('profile_aggregates', () => tx`delete from flamquiz.profile_aggregates where family_id = ${principal.familyId} and profile_id = ${profileId} returning profile_id`);
        await remove('guest_ai_allocations', () => tx`delete from flamquiz.guest_ai_allocations where family_id = ${principal.familyId} and profile_id = ${profileId} returning account_id`);
        await remove('guest_profiles', () => tx`delete from flamquiz.guest_profiles where family_id = ${principal.familyId} and profile_id = ${profileId} returning account_id`);
        await remove('profiles', () => tx`delete from flamquiz.profiles where family_id = ${principal.familyId} and profile_id = ${profileId} returning profile_id`);
        assert(counts.profiles === 1, 409, 'PROFILE_STATE_INCONSISTENT', 'profile deletion did not remove exactly one profile');
        const cas = await tx`
          update flamquiz.family_aggregates set revision = ${nextRevision}
          where family_id = ${principal.familyId} and revision = ${currentRevision} returning revision
        `;
        assert(cas.length === 1, 409, 'FAMILY_REVISION_CAS_FAILED', 'family revision changed during profile deletion');
        await beforeStage('before_commit', tx);
        return { duplicate: false, deletion: deletionView(inserted[0]), familyRevision: nextRevision, counts };
      });
    } catch (error) {
      if (error instanceof HttpError) throw error;
      throw new HttpError(503, 'PROFILE_DELETION_FAILED', 'profile deletion failed; no partial deletion was committed', { retryable: true });
    }
  }

  return Object.freeze({ deleteProfile });
}

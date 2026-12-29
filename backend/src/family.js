import { lockAccount, lockActiveSession } from './auth.js';
import { revisionFromClient, revisionFromDatabase } from './db.js';
import { assert } from './http.js';

export const PROFILE_LEVELS = new Set(['6e', 'Seconde']);

export async function createFamilyInTransaction(tx, principal, body, { provisionAdult }) {
  assert(principal.kind !== 'guest', 403, 'GUEST_MANAGEMENT_FORBIDDEN', 'guest identities cannot manage a parental family');
  assert(!principal.familyId, 409, 'FAMILY_ALREADY_EXISTS', 'authenticated account already owns a family');
  assert(typeof body.name === 'string' && body.name.trim().length >= 1 && body.name.trim().length <= 100, 400, 'INVALID_OPERATION', 'family name is invalid');
  await lockAccount(tx, principal.accountId);
  await lockActiveSession(tx, principal);
  await provisionAdult(tx, principal);
  const existing = await tx`select family_id from flamquiz.families where owner_account_id = ${principal.accountId} for update`;
  assert(!existing[0], 409, 'FAMILY_ALREADY_EXISTS', 'authenticated account already owns a family');
  const families = await tx`
    insert into flamquiz.families(owner_account_id, name)
    values (${principal.accountId}, ${body.name.trim()})
    returning family_id, name, created_at
  `;
  const family = families[0];
  await tx`insert into flamquiz.family_aggregates(family_id, revision) values (${family.family_id}, 0)`;
  return family;
}

export async function createProfileInTransaction(tx, principal, body) {
  assert(typeof body.displayName === 'string' && body.displayName.trim().length >= 1 && body.displayName.trim().length <= 80, 400, 'INVALID_OPERATION', 'profile displayName is invalid');
  const level = body.level === undefined ? '6e' : body.level;
  assert(PROFILE_LEVELS.has(level), 400, 'INVALID_OPERATION', 'profile level is invalid');
  const baseRevision = revisionFromClient(body.baseRevision);
  await lockActiveSession(tx, principal);
  const aggregateRows = await tx`
    select revision from flamquiz.family_aggregates
    where family_id = ${principal.familyId}
    for update
  `;
  assert(aggregateRows[0], 404, 'FAMILY_NOT_FOUND', 'family aggregate not found');
  const currentRevision = revisionFromDatabase(aggregateRows[0].revision);
  assert(baseRevision === currentRevision, 409, 'FAMILY_REVISION_CONFLICT', 'family snapshot is stale', {
    details: { baseRevision, currentRevision }
  });
  const nextRevision = currentRevision + 1;
  assert(Number.isSafeInteger(nextRevision) && nextRevision <= Number.MAX_SAFE_INTEGER, 507, 'REVISION_EXHAUSTED', 'family revision limit reached');
  const rows = await tx`
    insert into flamquiz.profiles(family_id, display_name, level)
    values (${principal.familyId}, ${body.displayName.trim()}, ${level})
    returning profile_id, family_id, display_name, status, level, created_at
  `;
  const created = rows[0];
  await tx`insert into flamquiz.profile_aggregates(family_id, profile_id, revision) values (${principal.familyId}, ${created.profile_id}, 0)`;
  const cas = await tx`
    update flamquiz.family_aggregates
    set revision = ${nextRevision}
    where family_id = ${principal.familyId} and revision = ${currentRevision}
    returning revision
  `;
  assert(cas.length === 1, 409, 'FAMILY_REVISION_CAS_FAILED', 'family revision changed during profile creation');
  return created;
}

export async function setProfileLevelInTransaction(tx, principal, body) {
  const profileId = principal.profileId;
  assert(PROFILE_LEVELS.has(body.level), 400, 'INVALID_OPERATION', 'profile level is invalid');
  const baseRevision = revisionFromClient(body.baseRevision);
  await lockActiveSession(tx, principal);
  const aggregateRows = await tx`
    select revision, projection from flamquiz.profile_aggregates
    where family_id = ${principal.familyId} and profile_id = ${profileId}
    for update
  `;
  assert(aggregateRows[0], 404, 'PROFILE_NOT_FOUND', 'profile aggregate not found');
  const currentRevision = revisionFromDatabase(aggregateRows[0].revision);
  assert(baseRevision === currentRevision, 409, 'PROFILE_REVISION_CONFLICT', 'profile snapshot is stale', {
    details: { baseRevision, currentRevision }
  });
  const familyRows = await tx`
    select revision from flamquiz.family_aggregates
    where family_id = ${principal.familyId}
    for update
  `;
  assert(familyRows[0], 404, 'FAMILY_NOT_FOUND', 'family aggregate not found');
  const familyRevision = revisionFromDatabase(familyRows[0].revision);
  const currentRows = await tx`
    select level from flamquiz.profiles
    where family_id = ${principal.familyId} and profile_id = ${profileId}
    for update
  `;
  assert(currentRows[0], 404, 'PROFILE_NOT_FOUND', 'profile not found');
  if (currentRows[0].level === body.level) {
    return { level: currentRows[0].level, revision: currentRevision, familyRevision, unchanged: true };
  }
  const nextRevision = currentRevision + 1;
  const nextFamilyRevision = familyRevision + 1;
  assert(Number.isSafeInteger(nextRevision) && nextRevision <= Number.MAX_SAFE_INTEGER
    && Number.isSafeInteger(nextFamilyRevision) && nextFamilyRevision <= Number.MAX_SAFE_INTEGER,
  507, 'REVISION_EXHAUSTED', 'profile or family revision limit reached');
  const updated = await tx`
    update flamquiz.profiles
    set level = ${body.level}
    where family_id = ${principal.familyId} and profile_id = ${profileId}
    returning level
  `;
  assert(updated.length === 1, 404, 'PROFILE_NOT_FOUND', 'profile not found');
  const cas = await tx`
    update flamquiz.profile_aggregates
    set revision = ${nextRevision}
    where family_id = ${principal.familyId} and profile_id = ${profileId} and revision = ${currentRevision}
    returning revision
  `;
  assert(cas.length === 1, 409, 'REVISION_CAS_FAILED', 'profile revision changed during level change');
  const familyCas = await tx`
    update flamquiz.family_aggregates
    set revision = ${nextFamilyRevision}
    where family_id = ${principal.familyId} and revision = ${familyRevision}
    returning revision
  `;
  assert(familyCas.length === 1, 409, 'REVISION_CAS_FAILED', 'family revision changed during level change');
  return { level: updated[0].level, revision: nextRevision, familyRevision: nextFamilyRevision, unchanged: false };
}

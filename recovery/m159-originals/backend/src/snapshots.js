import { createHash } from 'node:crypto';
import { canonicalize, hashCanonical } from '../../prototype-local/m153-quiz-completion/src/canonical.js';
import { createSnapshot, validateSnapshot as validateM153Snapshot } from '../../prototype-local/m153-quiz-completion/src/model.js';
import { revisionFromClient, revisionFromDatabase } from './db.js';
import { HttpError, assert } from './http.js';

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
  const dec035 = {
    source: 'server',
    scope: { type: 'profile', familyId: scope.familyId, profileId: scope.profileId },
    revision: revisionFromClient(historical.revision),
    data: historical.data,
    payloadHash: await hashCanonical(hashPort, {
      scope: { type: 'profile', familyId: scope.familyId, profileId: scope.profileId },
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

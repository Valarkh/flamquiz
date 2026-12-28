import test from 'node:test';
import assert from 'node:assert/strict';
import { applySnapshotToLocal, emptyLocalState } from '../src/model.js';
import { createLocalStore } from '../src/simulated-adapters.js';
import {
  FAMILY,
  OTHER_PROFILE,
  PROFILE,
  createHarness,
  createLocalHarness,
  localScope,
  makeQuiz,
  makeSnapshot,
  offlineInput
} from './helpers.js';

const serverScope = { familyId: FAMILY, profileId: PROFILE };
const hasCode = (code) => (error) => {
  assert.equal(error.code, code);
  return true;
};

test('duplicateAttempt est acquitté sur un second appareil sans double effet puis rejoué localement', async () => {
  const h = createHarness();
  const first = createLocalHarness(h, localScope({ installationId: 'installation-a' }));
  const second = createLocalHarness(h, localScope({ installationId: 'installation-b' }));
  await first.core.completeOffline(offlineInput({ operationId: 'op-device-a', attemptId: 'attempt-shared' }));
  await second.core.completeOffline(offlineInput({ operationId: 'op-device-b', attemptId: 'attempt-shared' }));

  const firstReport = await first.core.synchronize({ sessionToken: 'session-alice' });
  assert.deepEqual(firstReport.acknowledged, ['op-device-a']);
  const secondReport = await second.core.synchronize({ sessionToken: 'session-alice-2' });
  assert.deepEqual(secondReport.acknowledged, ['op-device-b']);

  const server = await h.store.inspect(serverScope);
  assert.equal(server.revision, 1);
  assert.equal(server.history.length, 1);
  assert.equal(server.rewardEvents.length, 1);
  const secondState = await second.store.inspect(second.scope);
  assert.equal(secondState.outbox.length, 0);
  assert.equal(secondState.receipts['op-device-b'].operationId, 'op-device-a');
  assert.equal(secondState.receipts['op-device-b'].duplicateAttempt, true);

  const localReplay = await second.core.completeOffline(offlineInput({ operationId: 'op-device-b', attemptId: 'attempt-shared' }));
  assert.equal(localReplay.duplicate, true);
  assert.equal(localReplay.remoteStatus, 'confirmed');
  assert.equal((await second.store.inspect(second.scope)).outbox.length, 0);

  const firstReplay = await first.core.completeOffline(offlineInput({ operationId: 'op-device-a', attemptId: 'attempt-shared' }));
  assert.equal(firstReplay.duplicate, true);
  assert.equal(firstReplay.remoteStatus, 'confirmed');
});

test('deux snapshots différents à la même révision sont quarantainés sans écrasement', async () => {
  const h = createHarness();
  const scope = localScope();
  const state = emptyLocalState();
  const first = await makeSnapshot(h.hash, scope, 12, 'version-a');
  const second = await makeSnapshot(h.hash, scope, 12, 'version-b');
  assert.equal(applySnapshotToLocal(state, first), 'applied');
  assert.equal(applySnapshotToLocal(state, second), 'conflict');
  assert.equal(state.cache.data.marker, 'version-a');
  assert.equal(state.quarantine.length, 1);
  assert.equal(state.quarantine[0].preserved.data.marker, 'version-a');
  assert.equal(state.quarantine[0].rejected.data.marker, 'version-b');
});

test('réponse d’erreur avec snapshot ancien est refusée sans changer pending', async () => {
  const h = createHarness();
  const local = createLocalHarness(h);
  await local.core.completeOffline(offlineInput());
  local.core.server = {
    async restore() {
      return await makeSnapshot(h.hash, local.scope, 12, 'current');
    },
    async send() {
      return {
        ok: false,
        duplicate: false,
        code: 'REVISION_CONFLICT',
        retryable: true,
        snapshot: await makeSnapshot(h.hash, local.scope, 10, 'stale')
      };
    }
  };
  await assert.rejects(local.core.synchronize({ sessionToken: 'session-alice' }), hasCode('SERVER_RESPONSE_INVALID'));
  const state = await local.store.inspect(local.scope);
  assert.equal(state.outbox.length, 1);
  assert.equal(state.outbox[0].status, 'pending');
  assert.equal(state.cache.revision, 12);
  assert.equal(Object.keys(state.receipts).length, 0);
});

test('changement de profil sur installation partagée conserve le profil origine de chaque opération', async () => {
  const h = createHarness({
    quizzes: [makeQuiz(), makeQuiz({ profileId: OTHER_PROFILE, chapterId: 'chapter-b' })]
  });
  const store = createLocalStore();
  const aliceScope = localScope({ installationId: 'installation-shared', profileId: PROFILE });
  const bobScope = localScope({ installationId: 'installation-shared', profileId: OTHER_PROFILE });
  const alice = createLocalHarness(h, aliceScope, store);
  const bob = createLocalHarness(h, bobScope, store);

  await alice.core.completeOffline(offlineInput({
    operationId: 'op-alice', attemptId: 'attempt-alice', profileId: PROFILE
  }));
  await bob.core.completeOffline(offlineInput({
    operationId: 'op-bob', attemptId: 'attempt-bob', profileId: OTHER_PROFILE
  }));
  await bob.core.synchronize({ sessionToken: 'session-bob' });
  await alice.core.synchronize({ sessionToken: 'session-alice' });

  const aliceServer = await h.store.inspect({ familyId: FAMILY, profileId: PROFILE });
  const bobServer = await h.store.inspect({ familyId: FAMILY, profileId: OTHER_PROFILE });
  assert.deepEqual(aliceServer.history.map((entry) => entry.attemptId), ['attempt-alice']);
  assert.deepEqual(bobServer.history.map((entry) => entry.attemptId), ['attempt-bob']);
  assert.equal(aliceServer.history[0].profileId, PROFILE);
  assert.equal(bobServer.history[0].profileId, OTHER_PROFILE);
  assert.equal(aliceServer.history[0].chapterId, 'chapter-1');
  assert.equal(bobServer.history[0].chapterId, 'chapter-b');

  const aliceLocal = await store.inspect(aliceScope);
  const bobLocal = await store.inspect(bobScope);
  assert.equal(aliceLocal.cache.profileId, PROFILE);
  assert.equal(bobLocal.cache.profileId, OTHER_PROFILE);
  assert.equal(aliceLocal.outbox.length, 0);
  assert.equal(bobLocal.outbox.length, 0);
});

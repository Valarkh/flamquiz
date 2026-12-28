import test from 'node:test';
import assert from 'node:assert/strict';
import { OfflineQuizCompletionCore } from '../src/offline-core.js';
import { QuizCompletionServer } from '../src/server-service.js';
import { createLocalStore } from '../src/simulated-adapters.js';
import {
  FAMILY,
  PROFILE,
  createHarness,
  createLocalHarness,
  localScope,
  mixedAnswers,
  offlineInput,
  serverInput
} from './helpers.js';

const serverScope = { familyId: FAMILY, profileId: PROFILE };

test('deux onglets simulés partageant le stockage préservent leurs deux opérations', async () => {
  const h = createHarness();
  const store = createLocalStore();
  const scope = localScope();
  const first = new OfflineQuizCompletionCore({ store, server: h.gateway, hash: h.hash, scope });
  const second = new OfflineQuizCompletionCore({ store, server: h.gateway, hash: h.hash, scope });
  await Promise.all([
    first.completeOffline(offlineInput({ operationId: 'op-tab-a', attemptId: 'attempt-tab-a' })),
    second.completeOffline(offlineInput({ operationId: 'op-tab-b', attemptId: 'attempt-tab-b' }))
  ]);
  const state = await store.inspect(scope);
  assert.equal(state.outbox.length, 2);
  assert.deepEqual(state.outbox.map((entry) => entry.operationId).sort(), ['op-tab-a', 'op-tab-b']);
  assert.deepEqual(state.outbox.map((entry) => entry.sequence).sort(), [1, 2]);
});

test('deux onglets avec le même operationId et des contenus différents ne perdent pas l’original', async () => {
  const h = createHarness();
  const store = createLocalStore();
  const scope = localScope();
  const first = new OfflineQuizCompletionCore({ store, server: h.gateway, hash: h.hash, scope });
  const second = new OfflineQuizCompletionCore({ store, server: h.gateway, hash: h.hash, scope });
  const results = await Promise.allSettled([
    first.completeOffline(offlineInput({ operationId: 'op-shared', attemptId: 'attempt-shared' })),
    second.completeOffline(offlineInput({ operationId: 'op-shared', attemptId: 'attempt-shared', answers: mixedAnswers() }))
  ]);
  assert.equal(results.filter((entry) => entry.status === 'fulfilled').length, 1);
  const rejected = results.find((entry) => entry.status === 'rejected');
  assert.equal(rejected.reason.code, 'OPERATION_ID_CONFLICT');
  assert.equal((await store.inspect(scope)).outbox.length, 1);
});

test('deux instances serveur avec le même operationId ne créent ni double effet ni erreur brute', async () => {
  const h = createHarness();
  const other = new QuizCompletionServer({
    authorization: h.authorization,
    catalog: h.catalog,
    store: h.store,
    hash: h.hash,
    clock: h.clock,
    ids: h.ids
  });
  const responses = await Promise.all([
    h.service.apply(serverInput({ operationId: 'op-shared', attemptId: 'attempt-shared' })),
    other.apply(serverInput({ operationId: 'op-shared', attemptId: 'attempt-shared', answers: mixedAnswers() }))
  ]);
  assert.equal(responses.filter((entry) => entry.ok).length, 1);
  assert.equal(responses.find((entry) => !entry.ok).code, 'OPERATION_ID_CONFLICT');
  const state = await h.store.inspect(serverScope);
  assert.equal(state.revision, 1);
  assert.equal(state.history.length, 1);
  assert.equal(state.rewardEvents.length, 1);
});

test('rejeu concurrent strictement identique reste idempotent', async () => {
  const h = createHarness();
  const other = new QuizCompletionServer({
    authorization: h.authorization,
    catalog: h.catalog,
    store: h.store,
    hash: h.hash,
    clock: h.clock,
    ids: h.ids
  });
  const input = serverInput({ operationId: 'op-shared', attemptId: 'attempt-shared' });
  const responses = await Promise.all([h.service.apply(input), other.apply(input)]);
  assert.equal(responses.every((entry) => entry.ok), true);
  assert.equal(responses.filter((entry) => entry.duplicate).length, 1);
  const state = await h.store.inspect(serverScope);
  assert.equal(state.revision, 1);
  assert.equal(state.history.length, 1);
  assert.equal(state.rewardEvents.length, 1);
});

test('deux appareils restaurent puis envoient en concurrence sans perte ni double comptage', async () => {
  const h = createHarness();
  const first = createLocalHarness(h, localScope({ installationId: 'installation-a' }));
  const second = createLocalHarness(h, localScope({ installationId: 'installation-b' }));
  await first.core.completeOffline(offlineInput({ operationId: 'op-device-a', attemptId: 'attempt-device-a' }));
  await second.core.completeOffline(offlineInput({ operationId: 'op-device-b', attemptId: 'attempt-device-b' }));

  let arrivals = 0;
  let release;
  const barrier = new Promise((resolve) => { release = resolve; });
  const concurrentGateway = {
    async restore(input) {
      return await h.gateway.restore(input);
    },
    async send(input) {
      arrivals += 1;
      if (arrivals === 2) release();
      await barrier;
      return await h.gateway.send(input);
    }
  };
  first.core.server = concurrentGateway;
  second.core.server = concurrentGateway;

  const reports = await Promise.all([
    first.core.synchronize({ sessionToken: 'session-alice' }),
    second.core.synchronize({ sessionToken: 'session-alice-2' })
  ]);
  assert.equal(arrivals, 2);
  const winner = reports.find((report) => report.acknowledged.length === 1);
  const loser = reports.find((report) => report.conflicts.length === 1);
  assert.ok(winner);
  assert.ok(loser);
  assert.equal(loser.conflicts[0].code, 'REVISION_CONFLICT');
  let server = await h.store.inspect(serverScope);
  assert.equal(server.revision, 2);
  assert.equal(server.history.length, 1);
  assert.equal(server.conflicts.length, 1);

  const loserCore = reports[0] === loser ? first.core : second.core;
  loserCore.server = h.gateway;
  const recovered = await loserCore.synchronize({ sessionToken: 'session-alice' });
  assert.equal(recovered.acknowledged.length, 1);
  server = await h.store.inspect(serverScope);
  assert.equal(server.revision, 3);
  assert.equal(server.history.length, 2);
  assert.equal(server.rewardEvents.length, 2);
  assert.equal(server.projection.starsTotal, 4);
  assert.equal((await first.store.inspect(first.scope)).outbox.length, 0);
  assert.equal((await second.store.inspect(second.scope)).outbox.length, 0);
});

test('deux opérations du même appareil sont rejouées dans l’ordre avec la révision ACK', async () => {
  const h = createHarness();
  const local = createLocalHarness(h);
  await local.core.completeOffline(offlineInput({ operationId: 'op-sequence-1', attemptId: 'attempt-sequence-1' }));
  await local.core.completeOffline(offlineInput({ operationId: 'op-sequence-2', attemptId: 'attempt-sequence-2' }));
  const bases = [];
  local.core.server = {
    async restore(input) {
      return await h.gateway.restore(input);
    },
    async send(input) {
      bases.push(input.baseRevision);
      return await h.gateway.send(input);
    }
  };
  const report = await local.core.synchronize({ sessionToken: 'session-alice' });
  assert.deepEqual(bases, [0, 1]);
  assert.deepEqual(report.acknowledged, ['op-sequence-1', 'op-sequence-2']);
  const server = await h.store.inspect(serverScope);
  assert.equal(server.revision, 2);
  assert.equal(server.history.length, 2);
  assert.deepEqual(server.history.map((entry) => entry.operationId), ['op-sequence-1', 'op-sequence-2']);
  assert.equal((await local.store.inspect(local.scope)).outbox.length, 0);
});

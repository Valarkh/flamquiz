import test from 'node:test';
import assert from 'node:assert/strict';
import { OfflineQuizCompletionCore } from '../src/offline-core.js';
import { applySnapshotToLocal, emptyLocalState } from '../src/model.js';
import {
  FAMILY,
  PROFILE,
  correctAnswers,
  createHarness,
  createLocalHarness,
  localScope,
  makeSnapshot,
  mixedAnswers,
  offlineInput,
  serverInput
} from './helpers.js';

const scope = { familyId: FAMILY, profileId: PROFILE };
const hasCode = (code) => (error) => {
  assert.equal(error.code, code);
  return true;
};

function recordingGateway(h, calls) {
  return {
    async restore(input) {
      calls.push({ type: 'restore' });
      return await h.gateway.restore(input);
    },
    async send(input) {
      calls.push({ type: 'send', baseRevision: input.baseRevision });
      return await h.gateway.send(input);
    }
  };
}

test('fin hors ligne est durable et explicitement en attente, sans effet serveur', async () => {
  const h = createHarness();
  const local = createLocalHarness(h);
  const result = await local.core.completeOffline(offlineInput());
  assert.equal(result.localDurable, true);
  assert.equal(result.remoteStatus, 'pending');
  const state = await local.store.inspect(local.scope);
  assert.equal(state.outbox.length, 1);
  assert.equal(state.outbox[0].status, 'pending');
  assert.equal(state.outbox[0].baseRevision, 0);
  assert.equal((await h.store.inspect(scope)).revision, 0);
});

for (const point of ['after-enqueue', 'before-commit']) {
  test(`échec local ${point} ne retourne aucun succès et ne laisse aucun état partiel`, async () => {
    const h = createHarness();
    const local = createLocalHarness(h);
    local.store.failPoints.add(point);
    await assert.rejects(local.core.completeOffline(offlineInput()), hasCode('INJECTED_FAILURE'));
    const state = await local.store.inspect(local.scope);
    assert.equal(state.outbox.length, 0);
    assert.equal(state.nextSequence, 1);
    assert.equal(state.cache, null);
  });
}

test('doublons locaux par opération et tentative sont dédupliqués sans écrasement', async () => {
  const h = createHarness();
  const local = createLocalHarness(h);
  await local.core.completeOffline(offlineInput());
  const sameAttempt = await local.core.completeOffline(offlineInput({ operationId: 'op-local-2' }));
  assert.equal(sameAttempt.duplicateAttempt, true);
  assert.equal(sameAttempt.operationId, 'op-local-1');
  await assert.rejects(local.core.completeOffline(offlineInput({ answers: mixedAnswers() })), hasCode('OPERATION_ID_CONFLICT'));
  await assert.rejects(local.core.completeOffline(offlineInput({ operationId: 'op-local-2', answers: mixedAnswers() })), hasCode('ATTEMPT_ID_CONFLICT'));
  const state = await local.store.inspect(local.scope);
  assert.equal(state.outbox.length, 1);
  assert.deepEqual(state.outbox[0].business.answers, correctAnswers());
});

test('redémarrage avant synchronisation conserve outbox et restaure avant envoi', async () => {
  const h = createHarness();
  const local = createLocalHarness(h);
  await local.core.completeOffline(offlineInput());
  const calls = [];
  const restarted = new OfflineQuizCompletionCore({
    store: local.store,
    server: recordingGateway(h, calls),
    hash: h.hash,
    scope: local.scope
  });
  const report = await restarted.synchronize({ sessionToken: 'session-alice' });
  assert.deepEqual(calls.map((call) => call.type), ['restore', 'send']);
  assert.equal(calls[1].baseRevision, 0);
  assert.deepEqual(report.acknowledged, ['op-local-1']);
  assert.equal((await h.store.inspect(scope)).history.length, 1);
  assert.equal((await local.store.inspect(local.scope)).outbox.length, 0);
});

test('perte de réponse après commit puis rejeu ne crée aucun double effet', async () => {
  const h = createHarness();
  const local = createLocalHarness(h);
  await local.core.completeOffline(offlineInput());
  local.core.server = {
    async restore(input) {
      return await h.gateway.restore(input);
    },
    async send(input) {
      await h.gateway.send(input);
      throw new Error('response lost');
    }
  };
  await assert.rejects(local.core.synchronize({ sessionToken: 'session-alice' }), hasCode('NETWORK_UNAVAILABLE'));
  assert.equal((await h.store.inspect(scope)).history.length, 1);
  assert.equal((await local.store.inspect(local.scope)).outbox.length, 1);

  local.core.server = h.gateway;
  const report = await local.core.synchronize({ sessionToken: 'session-alice' });
  assert.deepEqual(report.acknowledged, ['op-local-1']);
  const server = await h.store.inspect(scope);
  assert.equal(server.revision, 1);
  assert.equal(server.history.length, 1);
  assert.equal(server.rewardEvents.length, 1);
  const localState = await local.store.inspect(local.scope);
  assert.equal(localState.outbox.length, 0);
  assert.equal(Object.keys(localState.receipts).length, 1);
});

test('snapshots 12 puis 10 ne font jamais régresser la projection locale', async () => {
  const h = createHarness();
  const localScopeValue = localScope();
  const state = emptyLocalState();
  const twelve = await makeSnapshot(h.hash, localScopeValue, 12, 'recent');
  const ten = await makeSnapshot(h.hash, localScopeValue, 10, 'old');
  assert.equal(applySnapshotToLocal(state, twelve), 'applied');
  assert.equal(applySnapshotToLocal(state, ten), 'stale');
  assert.equal(state.cache.revision, 12);
  assert.equal(state.cache.data.marker, 'recent');
});

test('ancienne outbox est rebasée après restauration et ne remplace pas le serveur', async () => {
  const h = createHarness();
  await h.service.apply(serverInput({ operationId: 'op-server', attemptId: 'attempt-server' }));
  const local = createLocalHarness(h);
  await local.core.completeOffline(offlineInput());
  const calls = [];
  local.core.server = recordingGateway(h, calls);
  const report = await local.core.synchronize({ sessionToken: 'session-alice' });
  assert.deepEqual(calls.map((call) => call.type), ['restore', 'send']);
  assert.equal(calls[1].baseRevision, 1);
  assert.equal(report.restoredRevision, 1);
  assert.equal(report.cacheRevision, 2);
  const server = await h.store.inspect(scope);
  assert.equal(server.revision, 2);
  assert.equal(server.history.length, 2);
  assert.deepEqual(server.history.map((entry) => entry.attemptId), ['attempt-server', 'attempt-local-1']);
});

test('nouvel appareil au cache vide restauré serveur sans aucun envoi', async () => {
  const h = createHarness();
  await h.service.apply(serverInput());
  const local = createLocalHarness(h);
  const calls = [];
  local.core.server = recordingGateway(h, calls);
  const report = await local.core.synchronize({ sessionToken: 'session-alice' });
  assert.deepEqual(calls.map((call) => call.type), ['restore']);
  assert.equal(report.cacheRevision, 1);
  assert.equal(report.pending, 0);
  const state = await local.store.inspect(local.scope);
  assert.equal(state.cache.data.history.length, 1);
  assert.equal(state.outbox.length, 0);
});

test('conflit attemptId conserve la copie locale et ne retente pas automatiquement', async () => {
  const h = createHarness();
  await h.service.apply(serverInput({ operationId: 'op-server', attemptId: 'attempt-shared' }));
  const local = createLocalHarness(h);
  await local.core.completeOffline(offlineInput({
    operationId: 'op-local',
    attemptId: 'attempt-shared',
    answers: mixedAnswers()
  }));
  const calls = [];
  local.core.server = recordingGateway(h, calls);
  const report = await local.core.synchronize({ sessionToken: 'session-alice' });
  assert.equal(report.conflicts[0].code, 'ATTEMPT_ID_CONFLICT');
  let state = await local.store.inspect(local.scope);
  assert.equal(state.outbox.length, 1);
  assert.equal(state.outbox[0].status, 'conflict');
  assert.equal(state.cache.revision, 2);
  assert.equal((await h.store.inspect(scope)).history.length, 1);

  const second = await local.core.synchronize({ sessionToken: 'session-alice' });
  assert.equal(second.preserved[0].code, 'ATTEMPT_ID_CONFLICT');
  assert.equal(calls.filter((call) => call.type === 'send').length, 1);
  state = await local.store.inspect(local.scope);
  assert.equal(state.outbox.length, 1);
  assert.deepEqual(state.outbox[0].business.answers, mixedAnswers());
});

test('conflit de révision conserve la copie puis rebase et rejoue avec succès', async () => {
  const h = createHarness();
  const local = createLocalHarness(h);
  await local.core.completeOffline(offlineInput());
  let first = true;
  local.core.server = {
    async restore(input) {
      return await h.gateway.restore(input);
    },
    async send(input) {
      if (first) {
        first = false;
        await h.service.apply(serverInput({ operationId: 'op-other', attemptId: 'attempt-other', baseRevision: 0 }));
      }
      return await h.gateway.send(input);
    }
  };
  const conflict = await local.core.synchronize({ sessionToken: 'session-alice' });
  assert.equal(conflict.conflicts[0].code, 'REVISION_CONFLICT');
  let localState = await local.store.inspect(local.scope);
  assert.equal(localState.outbox.length, 1);
  assert.equal(localState.outbox[0].status, 'revision-conflict');

  local.core.server = h.gateway;
  const recovered = await local.core.synchronize({ sessionToken: 'session-alice' });
  assert.deepEqual(recovered.acknowledged, ['op-local-1']);
  localState = await local.store.inspect(local.scope);
  assert.equal(localState.outbox.length, 0);
  assert.equal(localState.conflicts.some((entry) => entry.code === 'REVISION_CONFLICT'), true);
  const server = await h.store.inspect(scope);
  assert.equal(server.revision, 3);
  assert.equal(server.history.length, 2);
  assert.equal(server.conflicts.length, 1);
});

test('ACK ciblé ne supprime ni opération plus récente ni conflit existant', async () => {
  const h = createHarness();
  const local = createLocalHarness(h);
  await local.core.completeOffline(offlineInput({ operationId: 'op-a', attemptId: 'attempt-a' }));
  await local.core.completeOffline(offlineInput({ operationId: 'op-b', attemptId: 'attempt-b' }));
  await local.core.completeOffline(offlineInput({ operationId: 'op-c', attemptId: 'attempt-c' }));
  await local.store.transaction(local.scope, (tx) => {
    tx.state.outbox[1].status = 'conflict';
    tx.state.outbox[1].conflictCode = 'ATTEMPT_ID_CONFLICT';
  });
  const response = await h.gateway.send(serverInput({ operationId: 'op-a', attemptId: 'attempt-a', baseRevision: 0 }));
  const outcome = await local.core.applyReceipt(response.receipt, { snapshot: response.snapshot });
  assert.equal(outcome.status, 'acked');
  const state = await local.store.inspect(local.scope);
  assert.deepEqual(state.outbox.map((entry) => entry.operationId), ['op-b', 'op-c']);
  assert.equal(state.outbox[0].status, 'conflict');
  assert.equal(state.outbox[1].status, 'pending');
  assert.equal(Object.keys(state.receipts).length, 1);
  assert.equal(state.receipts['op-a'].attemptId, 'attempt-a');
});

test('snapshot serveur incohérent ne produit aucun ACK et conserve pending', async () => {
  const h = createHarness();
  const local = createLocalHarness(h);
  await local.core.completeOffline(offlineInput());
  local.core.server = {
    async restore(input) {
      return await h.gateway.restore(input);
    },
    async send(input) {
      const response = await h.gateway.send(input);
      response.snapshot.payloadHash = '0'.repeat(64);
      return response;
    }
  };
  await assert.rejects(local.core.synchronize({ sessionToken: 'session-alice' }), hasCode('SERVER_RESPONSE_INVALID'));
  const state = await local.store.inspect(local.scope);
  assert.equal(state.outbox.length, 1);
  assert.equal(state.outbox[0].status, 'pending');
  assert.equal(Object.keys(state.receipts).length, 0);
});

test('reçu incohérent est refusé et rollback aussi le snapshot associé', async () => {
  const h = createHarness();
  const local = createLocalHarness(h);
  await local.core.completeOffline(offlineInput());
  local.core.server = {
    async restore(input) {
      return await h.gateway.restore(input);
    },
    async send(input) {
      const response = await h.gateway.send(input);
      response.receipt = { ...response.receipt, operationId: 'other-operation' };
      return response;
    }
  };
  await assert.rejects(local.core.synchronize({ sessionToken: 'session-alice' }), hasCode('RECEIPT_MISMATCH'));
  const state = await local.store.inspect(local.scope);
  assert.equal(state.outbox.length, 1);
  assert.equal(state.outbox[0].status, 'pending');
  assert.equal(Object.keys(state.receipts).length, 0);
  assert.equal(state.cache.revision, 0);
});

test('cache local plus récent que le serveur bloque tout envoi sans écrasement', async () => {
  const h = createHarness();
  const local = createLocalHarness(h);
  const localState = emptyLocalState();
  localState.cache = await makeSnapshot(h.hash, local.scope, 12, 'local-newer');
  await local.store.seed(local.scope, localState);
  let sends = 0;
  local.core.server = {
    async restore() {
      return await makeSnapshot(h.hash, local.scope, 10, 'server-older');
    },
    async send() {
      sends += 1;
      throw new Error('must not send');
    }
  };
  await assert.rejects(local.core.synchronize({ sessionToken: 'session-alice' }), hasCode('SERVER_REVISION_REGRESSION'));
  assert.equal(sends, 0);
  assert.equal((await local.store.inspect(local.scope)).cache.revision, 12);
});

test('rejet métier conserve la copie locale avec son statut', async () => {
  const h = createHarness();
  const local = createLocalHarness(h);
  await local.core.completeOffline(offlineInput({ quizId: 'missing' }));
  const report = await local.core.synchronize({ sessionToken: 'session-alice' });
  assert.equal(report.preserved[0].code, 'QUIZ_NOT_FOUND');
  const state = await local.store.inspect(local.scope);
  assert.equal(state.outbox.length, 1);
  assert.equal(state.outbox[0].status, 'rejected');
  assert.equal(state.outbox[0].conflictCode, 'QUIZ_NOT_FOUND');
});

test('stockage local non atomique est refusé par le contrat', async () => {
  const h = createHarness();
  assert.throws(() => new OfflineQuizCompletionCore({
    store: { atomic: false },
    server: h.gateway,
    hash: h.hash,
    scope: localScope()
  }), hasCode('LOCAL_TRANSACTION_REQUIRED'));
});

test('synchronisation invalidée pendant la restauration ne déclenche aucun envoi serveur', async () => {
  const h = createHarness();
  const local = createLocalHarness(h);
  await local.core.completeOffline(offlineInput());
  let releaseRestore;
  let markRestoreStarted;
  const restoreGate = new Promise(resolve => { releaseRestore = resolve; });
  const restoreStarted = new Promise(resolve => { markRestoreStarted = resolve; });
  let active = true;
  let sends = 0;
  const server = {
    async restore(input) {
      markRestoreStarted();
      await restoreGate;
      return h.gateway.restore(input);
    },
    async send(input) {
      sends += 1;
      return h.gateway.send(input);
    }
  };
  const core = new OfflineQuizCompletionCore({ store: local.store, server, hash: h.hash, scope: local.scope });
  const pending = core.synchronize({ sessionToken: 'session-alice', isCurrent: () => active });
  await restoreStarted;
  active = false;
  releaseRestore();
  const report = await pending;
  assert.equal(report.cancelled, true);
  assert.equal(sends, 0, 'aucune complétion ne part après invalidation du profil');
  assert.equal((await h.store.inspect(scope)).history.length, 0);
  const localState = await local.store.inspect(local.scope);
  assert.equal(localState.outbox.length, 1);
  assert.equal(localState.outbox[0].status, 'pending');
});

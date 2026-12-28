import assert from 'node:assert/strict';
import { STORE_NAMES } from '../src/indexeddb-store.js';
import {
  FAMILY,
  OTHER_PROFILE,
  PROFILE,
  correctAnswers,
  defaultSessions,
  localScope,
  makeQuiz,
  mixedAnswers,
  offlineInput,
  serverInput
} from '../harness/fixtures.js';

const API_PATH = '/prototype-local/m153-l2/harness/browser-api.js';

async function invoke(page, action, args = {}) {
  const response = await page.evaluate(async ({ action: nextAction, args: nextArgs, apiPath }) => {
    const { invoke: browserInvoke } = await import(apiPath);
    return await browserInvoke(nextAction, nextArgs);
  }, { action, args, apiPath: API_PATH });
  if (!response.ok) {
    const error = new Error(response.error.message);
    Object.assign(error, response.error);
    throw error;
  }
  return response.value;
}

async function expectCode(promise, code) {
  try {
    await promise;
  } catch (error) {
    assert.equal(error.code, code, error.message);
    return error;
  }
  assert.fail(`Expected error ${code}`);
}

export async function executeTests({ getPage, newPage, closePage, restart, baseURL, browserVersion }) {
  const results = [];
  let sequence = 0;
  let testNumber = 0;

  async function setup({ profileId = PROFILE, quizzes, sessions = defaultSessions() } = {}) {
    sequence += 1;
    const serverId = `server-${sequence}`;
    const localId = `local-${sequence}`;
    const scope = localScope({ installationId: `installation-${sequence}`, profileId });
    const page = getPage();
    await invoke(page, 'createServer', {
      id: serverId,
      quizzes: quizzes ?? [makeQuiz({ profileId })],
      sessions
    });
    const info = await invoke(page, 'createLocal', { id: localId, serverId, scope });
    return { sequence, serverId, localId, scope, page, info, serverScope: { familyId: scope.familyId, profileId: scope.profileId } };
  }

  async function attach(secondPage, setupValue, suffix) {
    await invoke(secondPage, 'createServer', {
      id: setupValue.serverId,
      quizzes: [makeQuiz({ profileId: setupValue.scope.profileId })],
      sessions: defaultSessions()
    });
    const localId = `${setupValue.localId}-${suffix}`;
    await invoke(secondPage, 'createLocal', { id: localId, serverId: setupValue.serverId, scope: setupValue.scope });
    return localId;
  }

  async function withSecondPage(setupValue, callback) {
    const secondPage = await newPage();
    try {
      return await callback(secondPage);
    } finally {
      await closePage(secondPage);
    }
  }

  async function test(name, callback) {
    testNumber += 1;
    const started = Date.now();
    try {
      const details = await callback();
      results.push({ number: testNumber, name, status: 'passed', durationMs: Date.now() - started, details: details ?? null });
      console.log(`ok ${testNumber} - ${name}`);
    } catch (error) {
      results.push({
        number: testNumber,
        name,
        status: 'failed',
        durationMs: Date.now() - started,
        error: { code: error.code ?? 'ASSERTION', message: error.message, stack: error.stack }
      });
      console.error(`not ok ${testNumber} - ${name}: ${error.message}`);
    }
  }

  await test('Origine loopback sécurisée et API IndexedDB réelle', async () => {
    const page = getPage();
    const capabilities = await invoke(page, 'capabilities');
    assert.equal(capabilities.isSecureContext, true);
    assert.equal(capabilities.indexedDBOpenType, 'function');
    assert.equal(new URL(page.url()).origin, baseURL);
    return { ...capabilities, origin: baseURL, browserVersion };
  });

  await test('01 — Atomicité et rollback de transactions readwrite', async () => {
    const s = await setup();
    await invoke(s.page, 'setFaults', { id: s.localId, failPoints: ['after-enqueue'] });
    await expectCode(invoke(s.page, 'complete', { id: s.localId, input: offlineInput() }), 'INJECTED_FAILURE');
    let state = await invoke(s.page, 'inspectLocal', { id: s.localId });
    assert.equal(state.outbox.length, 0);
    assert.equal(state.nextSequence, 1);
    await invoke(s.page, 'setFaults', { id: s.localId, failPoints: [], abortAfterWrites: true });
    await expectCode(invoke(s.page, 'complete', { id: s.localId, input: offlineInput() }), 'INJECTED_FAILURE');
    state = await invoke(s.page, 'inspectLocal', { id: s.localId });
    assert.equal(state.outbox.length, 0);
    assert.equal(state.nextSequence, 1);
    await invoke(s.page, 'setFaults', { id: s.localId, abortAfterWrites: false });
    const completed = await invoke(s.page, 'complete', { id: s.localId, input: offlineInput() });
    assert.equal(completed.localDurable, true);
    const info = await invoke(s.page, 'localInfo', { id: s.localId });
    assert.equal(info.lastTransaction.mode, 'readwrite');
    assert.deepEqual(info.lastTransaction.storeNames, STORE_NAMES);
    assert.deepEqual(info.storeNames.sort(), [...STORE_NAMES].sort());
    state = await invoke(s.page, 'inspectLocal', { id: s.localId });
    assert.equal(state.outbox.length, 1);
    assert.equal(state.nextSequence, 2);
    return { rollback: 'aucun état partiel après callback et après écritures', finalOutbox: state.outbox.length, nextSequence: state.nextSequence, transaction: info.lastTransaction };
  });

  await test('02 — Fermeture puis réouverture de la base', async () => {
    const s = await setup();
    await invoke(s.page, 'complete', { id: s.localId, input: offlineInput() });
    await invoke(s.page, 'closeLocal', { id: s.localId });
    await expectCode(invoke(s.page, 'inspectLocal', { id: s.localId }), 'STORAGE_CLOSED');
    const reopenedId = `${s.localId}-reopened`;
    await invoke(s.page, 'createLocal', { id: reopenedId, serverId: s.serverId, scope: s.scope });
    const state = await invoke(s.page, 'inspectLocal', { id: reopenedId });
    assert.equal(state.outbox.length, 1);
    const duplicate = await invoke(s.page, 'complete', { id: reopenedId, input: offlineInput() });
    assert.equal(duplicate.duplicate, true);
    assert.equal((await invoke(s.page, 'inspectLocal', { id: reopenedId })).outbox.length, 1);
    return { preservedOperations: state.outbox.length, duplicate: duplicate.duplicate };
  });

  await test('03 — Conservation après fermeture et redémarrage du navigateur', async () => {
    const s = await setup();
    await invoke(s.page, 'complete', { id: s.localId, input: offlineInput() });
    const before = await invoke(s.page, 'inspectLocal', { id: s.localId });
    await restart();
    const page = getPage();
    await invoke(page, 'createServer', { id: s.serverId, quizzes: [makeQuiz()], sessions: defaultSessions() });
    await invoke(page, 'createLocal', { id: s.localId, serverId: s.serverId, scope: s.scope });
    const after = await invoke(page, 'inspectLocal', { id: s.localId });
    assert.deepEqual(after.outbox, before.outbox);
    assert.equal(after.nextSequence, before.nextSequence);
    assert.equal(after.outbox.length, 1);
    const synchronized = await invoke(page, 'synchronize', { id: s.localId, sessionToken: 'session-alice' });
    assert.deepEqual(synchronized.acknowledged, ['op-local-1']);
    const beforeSecondRestart = await invoke(page, 'inspectLocal', { id: s.localId });
    assert.equal(beforeSecondRestart.outbox.length, 0);
    assert.equal(Object.keys(beforeSecondRestart.receipts).length, 1);
    await restart();
    const restartedPage = getPage();
    await invoke(restartedPage, 'createServer', { id: s.serverId, quizzes: [makeQuiz()], sessions: defaultSessions() });
    await invoke(restartedPage, 'createLocal', { id: s.localId, serverId: s.serverId, scope: s.scope });
    const afterSecondRestart = await invoke(restartedPage, 'inspectLocal', { id: s.localId });
    assert.deepEqual(afterSecondRestart.receipts, beforeSecondRestart.receipts);
    assert.deepEqual(afterSecondRestart.cache, beforeSecondRestart.cache);
    assert.equal(afterSecondRestart.outbox.length, 0);
    return { browserVersion, preservedPendingOperations: after.outbox.length, preservedReceipts: Object.keys(afterSecondRestart.receipts).length, preservedCacheRevision: afterSecondRestart.cache.revision, restarts: 2 };
  });

  await test('04 — Deux onglets concurrents sur la même base', async () => {
    const s = await setup();
    await withSecondPage(s, async (secondPage) => {
      const secondLocal = await attach(secondPage, s, 'tab-b');
      await Promise.all([
        invoke(s.page, 'complete', { id: s.localId, input: offlineInput({ operationId: 'op-tab-a', attemptId: 'attempt-tab-a' }) }),
        invoke(secondPage, 'complete', { id: secondLocal, input: offlineInput({ operationId: 'op-tab-b', attemptId: 'attempt-tab-b' }) })
      ]);
      const state = await invoke(s.page, 'inspectLocal', { id: s.localId });
      assert.equal(state.outbox.length, 2);
      assert.deepEqual(state.outbox.map((entry) => entry.sequence), [1, 2]);
      assert.deepEqual(state.outbox.map((entry) => entry.operationId).sort(), ['op-tab-a', 'op-tab-b']);
      return { operationIds: state.outbox.map((entry) => entry.operationId), sequences: state.outbox.map((entry) => entry.sequence) };
    });
    const state = await invoke(s.page, 'inspectLocal', { id: s.localId });
    return { operationIds: state.outbox.map((entry) => entry.operationId), sequences: state.outbox.map((entry) => entry.sequence), pages: 2 };
  });

  await test('05 — Enqueue simultané et prévention des doublons', async () => {
    const s = await setup();
    return await withSecondPage(s, async (secondPage) => {
      const secondLocal = await attach(secondPage, s, 'duplicate');
      const input = offlineInput({ operationId: 'op-duplicate', attemptId: 'attempt-duplicate' });
      const values = await Promise.all([
        invoke(s.page, 'complete', { id: s.localId, input }),
        invoke(secondPage, 'complete', { id: secondLocal, input })
      ]);
      assert.equal(values.filter((entry) => entry.duplicate).length, 1);
      assert.equal(values.filter((entry) => !entry.duplicate).length, 1);
      const state = await invoke(s.page, 'inspectLocal', { id: s.localId });
      assert.equal(state.outbox.length, 1);
      assert.equal(state.nextSequence, 2);
      return { results: values.map((entry) => ({ duplicate: entry.duplicate, sequence: entry.sequence })), outbox: state.outbox.length, nextSequence: state.nextSequence };
    });
  });

  await test('06 — Collision d’identifiants et détection des incohérences', async () => {
    const s = await setup();
    return await withSecondPage(s, async (secondPage) => {
      const secondLocal = await attach(secondPage, s, 'collision');
      const settled = await Promise.allSettled([
        invoke(s.page, 'complete', { id: s.localId, input: offlineInput({ operationId: 'op-shared', attemptId: 'attempt-shared', answers: correctAnswers() }) }),
        invoke(secondPage, 'complete', { id: secondLocal, input: offlineInput({ operationId: 'op-shared', attemptId: 'attempt-shared', answers: mixedAnswers() }) })
      ]);
      assert.equal(settled.filter((entry) => entry.status === 'fulfilled').length, 1);
      const rejected = settled.find((entry) => entry.status === 'rejected');
      assert.equal(rejected.reason.code, 'OPERATION_ID_CONFLICT');
      const winner = settled.findIndex((entry) => entry.status === 'fulfilled');
      const expectedAnswers = winner === 0 ? correctAnswers() : mixedAnswers();
      let state = await invoke(s.page, 'inspectLocal', { id: s.localId });
      assert.equal(state.outbox.length, 1);
      assert.deepEqual(state.outbox[0].business.answers, expectedAnswers);
      await expectCode(invoke(s.page, 'complete', {
        id: s.localId,
        input: offlineInput({ operationId: 'op-other', attemptId: 'attempt-shared', answers: mixedAnswers() })
      }), 'ATTEMPT_ID_CONFLICT');
      state = await invoke(s.page, 'inspectLocal', { id: s.localId });
      assert.equal(state.outbox.length, 1);
      assert.deepEqual(state.outbox[0].business.answers, expectedAnswers);
      return { collision: rejected.reason.code, attemptCollision: 'ATTEMPT_ID_CONFLICT', preservedOperation: state.outbox[0].operationId, preservedAnswers: state.outbox[0].business.answers };
    });
  });

  await test('07 — Restauration serveur avant replay local et rebase initial', async () => {
    const s = await setup();
    await invoke(s.page, 'serverApply', { id: s.serverId, input: serverInput({ operationId: 'op-server', attemptId: 'attempt-server', baseRevision: 0 }) });
    await invoke(s.page, 'complete', { id: s.localId, input: offlineInput() });
    const report = await invoke(s.page, 'synchronize', { id: s.localId, sessionToken: 'session-alice' });
    const calls = await invoke(s.page, 'gatewayCalls', { id: s.serverId });
    assert.deepEqual(calls.map((entry) => entry.type), ['restore', 'send']);
    assert.equal(calls[1].baseRevision, 1);
    assert.deepEqual(report.acknowledged, ['op-local-1']);
    const server = await invoke(s.page, 'inspectServer', { id: s.serverId, scope: s.serverScope });
    const local = await invoke(s.page, 'inspectLocal', { id: s.localId });
    assert.equal(server.revision, 2);
    assert.equal(server.history.length, 2);
    assert.equal(local.cache.revision, 2);
    assert.equal(local.outbox.length, 0);
    return { calls, restoredRevision: report.restoredRevision, cacheRevision: report.cacheRevision, serverHistory: server.history.length };
  });

  await test('08 — Conflit de révision puis rebase contrôlé après état plus récent', async () => {
    const s = await setup();
    await invoke(s.page, 'complete', { id: s.localId, input: offlineInput() });
    await invoke(s.page, 'setGatewayMode', {
      id: s.serverId,
      mode: { type: 'advance-next-send', input: serverInput({ operationId: 'op-other', attemptId: 'attempt-other', baseRevision: 0 }) }
    });
    const conflict = await invoke(s.page, 'synchronize', { id: s.localId, sessionToken: 'session-alice' });
    assert.equal(conflict.conflicts[0].code, 'REVISION_CONFLICT');
    let local = await invoke(s.page, 'inspectLocal', { id: s.localId });
    assert.equal(local.outbox[0].status, 'revision-conflict');
    assert.equal(local.conflicts.length, 1);
    await invoke(s.page, 'setGatewayMode', { id: s.serverId, mode: { type: 'default' } });
    const recovered = await invoke(s.page, 'synchronize', { id: s.localId, sessionToken: 'session-alice' });
    assert.deepEqual(recovered.acknowledged, ['op-local-1']);
    const calls = await invoke(s.page, 'gatewayCalls', { id: s.serverId });
    assert.deepEqual(calls.map((entry) => entry.type), ['restore', 'send', 'restore', 'send']);
    assert.deepEqual(calls.filter((entry) => entry.type === 'send').map((entry) => entry.baseRevision), [0, 2]);
    local = await invoke(s.page, 'inspectLocal', { id: s.localId });
    const server = await invoke(s.page, 'inspectServer', { id: s.serverId, scope: s.serverScope });
    assert.equal(local.outbox.length, 0);
    assert.equal(local.conflicts.some((entry) => entry.code === 'REVISION_CONFLICT'), true);
    assert.equal(server.revision, 3);
    assert.equal(server.history.length, 2);
    assert.equal(server.conflicts.length, 1);
    return { calls, preservedConflicts: local.conflicts.length, serverRevision: server.revision, serverHistory: server.history.length };
  });

  await test('09A — Conservation des conflits sans retry automatique', async () => {
    const s = await setup();
    await invoke(s.page, 'serverApply', { id: s.serverId, input: serverInput({ operationId: 'op-server', attemptId: 'attempt-shared', baseRevision: 0 }) });
    await invoke(s.page, 'complete', { id: s.localId, input: offlineInput({ operationId: 'op-local', attemptId: 'attempt-shared', answers: mixedAnswers() }) });
    const first = await invoke(s.page, 'synchronize', { id: s.localId, sessionToken: 'session-alice' });
    assert.equal(first.conflicts[0].code, 'ATTEMPT_ID_CONFLICT');
    const second = await invoke(s.page, 'synchronize', { id: s.localId, sessionToken: 'session-alice' });
    assert.equal(second.preserved[0].code, 'ATTEMPT_ID_CONFLICT');
    const calls = await invoke(s.page, 'gatewayCalls', { id: s.serverId });
    assert.equal(calls.filter((entry) => entry.type === 'send').length, 1);
    const local = await invoke(s.page, 'inspectLocal', { id: s.localId });
    assert.equal(local.outbox.length, 1);
    assert.equal(local.outbox[0].status, 'conflict');
    assert.deepEqual(local.outbox[0].business.answers, mixedAnswers());
    assert.equal(local.conflicts.length, 1);
    return { sendCount: 1, status: local.outbox[0].status, preservedConflicts: local.conflicts.length, answers: local.outbox[0].business.answers };
  });

  await test('09B — Snapshot de même révision avec hash différent mis en quarantaine', async () => {
    const s = await setup();
    await invoke(s.page, 'complete', { id: s.localId, input: offlineInput() });
    await invoke(s.page, 'seedSnapshot', { id: s.localId, revision: 7, marker: 'local' });
    await invoke(s.page, 'setGatewayMode', {
      id: s.serverId,
      mode: { type: 'custom-restore', scope: s.serverScope, revision: 7, marker: 'server' }
    });
    await expectCode(invoke(s.page, 'synchronize', { id: s.localId, sessionToken: 'session-alice' }), 'SNAPSHOT_CONFLICT');
    const calls = await invoke(s.page, 'gatewayCalls', { id: s.serverId });
    assert.equal(calls.filter((entry) => entry.type === 'send').length, 0);
    const local = await invoke(s.page, 'inspectLocal', { id: s.localId });
    assert.equal(local.cache.data.marker, 'local');
    assert.equal(local.quarantine.length, 1);
    assert.equal(local.quarantine[0].preserved.data.marker, 'local');
    assert.equal(local.quarantine[0].rejected.data.marker, 'server');
    assert.equal(local.outbox[0].status, 'pending');
    return { sendCount: 0, cacheMarker: local.cache.data.marker, quarantine: local.quarantine.length, outboxStatus: local.outbox[0].status };
  });

  await test('10 — ACK ciblé et reçu incohérent sans suppression collatérale', async () => {
    const s = await setup();
    for (const id of ['a', 'b', 'c']) {
      await invoke(s.page, 'complete', { id: s.localId, input: offlineInput({ operationId: `op-${id}`, attemptId: `attempt-${id}` }) });
    }
    await invoke(s.page, 'markConflict', { id: s.localId, operationId: 'op-b', status: 'conflict', code: 'ATTEMPT_ID_CONFLICT' });
    const response = await invoke(s.page, 'serverApply', { id: s.serverId, input: serverInput({ operationId: 'op-a', attemptId: 'attempt-a', baseRevision: 0 }) });
    const outcome = await invoke(s.page, 'applyReceipt', { id: s.localId, receipt: response.receipt, snapshot: response.snapshot });
    assert.equal(outcome.status, 'acked');
    let local = await invoke(s.page, 'inspectLocal', { id: s.localId });
    assert.deepEqual(local.outbox.map((entry) => entry.operationId), ['op-b', 'op-c']);
    assert.equal(local.outbox[0].status, 'conflict');
    assert.equal(local.outbox[1].status, 'pending');
    assert.deepEqual(Object.keys(local.receipts), ['op-a']);
    await expectCode(invoke(s.page, 'applyReceipt', {
      id: s.localId,
      receipt: { ...response.receipt, operationId: 'op-c' },
      snapshot: response.snapshot
    }), 'RECEIPT_MISMATCH');
    local = await invoke(s.page, 'inspectLocal', { id: s.localId });
    assert.deepEqual(local.outbox.map((entry) => entry.operationId), ['op-b', 'op-c']);
    assert.deepEqual(Object.keys(local.receipts), ['op-a']);
    return { acknowledged: 'op-a', preservedOutbox: local.outbox.map((entry) => ({ operationId: entry.operationId, status: entry.status })), receipts: Object.keys(local.receipts), mismatchedReceipt: 'RECEIPT_MISMATCH' };
  });

  await test('11 — Changement de profil sans mélange des bases ni des données', async () => {
    const s = await setup({ quizzes: [makeQuiz({ profileId: PROFILE }), makeQuiz({ profileId: OTHER_PROFILE })] });
    const bobScope = localScope({ installationId: s.scope.installationId, profileId: OTHER_PROFILE });
    const bobId = `${s.localId}-bob`;
    const aliceInfo = await invoke(s.page, 'localInfo', { id: s.localId });
    const bobInfo = await invoke(s.page, 'createLocal', { id: bobId, serverId: s.serverId, scope: bobScope });
    assert.notEqual(aliceInfo.databaseName, bobInfo.databaseName);
    await invoke(s.page, 'complete', { id: s.localId, input: offlineInput({ operationId: 'op-shared', attemptId: 'attempt-shared', answers: correctAnswers() }) });
    await invoke(s.page, 'complete', { id: bobId, input: offlineInput({ operationId: 'op-shared', attemptId: 'attempt-shared', profileId: OTHER_PROFILE, answers: mixedAnswers() }) });
    let alice = await invoke(s.page, 'inspectLocal', { id: s.localId });
    let bob = await invoke(s.page, 'inspectLocal', { id: bobId });
    assert.equal(alice.outbox.length, 1);
    assert.equal(bob.outbox.length, 1);
    assert.equal(alice.outbox[0].business.profileId, PROFILE);
    assert.equal(bob.outbox[0].business.profileId, OTHER_PROFILE);
    await invoke(s.page, 'synchronize', { id: s.localId, sessionToken: 'session-alice' });
    bob = await invoke(s.page, 'inspectLocal', { id: bobId });
    assert.equal(bob.outbox.length, 1);
    assert.equal(bob.outbox[0].status, 'pending');
    await invoke(s.page, 'synchronize', { id: bobId, sessionToken: 'session-bob' });
    alice = await invoke(s.page, 'inspectLocal', { id: s.localId });
    bob = await invoke(s.page, 'inspectLocal', { id: bobId });
    assert.equal(alice.cache.profileId, PROFILE);
    assert.equal(bob.cache.profileId, OTHER_PROFILE);
    assert.equal(alice.outbox.length, 0);
    assert.equal(bob.outbox.length, 0);
    return { distinctDatabases: true, aliceProfile: alice.cache.profileId, bobProfile: bob.cache.profileId, aliceOutbox: alice.outbox.length, bobOutbox: bob.outbox.length };
  });

  await test('12 — Prévention du double effet après perte de réponse et rejeu', async () => {
    const s = await setup();
    await invoke(s.page, 'complete', { id: s.localId, input: offlineInput() });
    await invoke(s.page, 'setGatewayMode', { id: s.serverId, mode: { type: 'lose-next-response' } });
    await expectCode(invoke(s.page, 'synchronize', { id: s.localId, sessionToken: 'session-alice' }), 'NETWORK_UNAVAILABLE');
    let server = await invoke(s.page, 'inspectServer', { id: s.serverId, scope: s.serverScope });
    let local = await invoke(s.page, 'inspectLocal', { id: s.localId });
    assert.equal(server.revision, 1);
    assert.equal(server.history.length, 1);
    assert.equal(server.rewardEvents.length, 1);
    assert.equal(local.outbox.length, 1);
    assert.equal(Object.keys(local.receipts).length, 0);
    await invoke(s.page, 'setGatewayMode', { id: s.serverId, mode: { type: 'default' } });
    const replay = await invoke(s.page, 'synchronize', { id: s.localId, sessionToken: 'session-alice' });
    assert.deepEqual(replay.acknowledged, ['op-local-1']);
    server = await invoke(s.page, 'inspectServer', { id: s.serverId, scope: s.serverScope });
    local = await invoke(s.page, 'inspectLocal', { id: s.localId });
    assert.equal(server.revision, 1);
    assert.equal(server.history.length, 1);
    assert.equal(server.rewardEvents.length, 1);
    assert.equal(local.outbox.length, 0);
    assert.equal(Object.keys(local.receipts).length, 1);
    const duplicateLocal = await invoke(s.page, 'complete', { id: s.localId, input: offlineInput({ operationId: 'op-new-transport' }) });
    assert.equal(duplicateLocal.duplicateAttempt, true);
    const duplicateServer = await invoke(s.page, 'serverApply', { id: s.serverId, input: serverInput({ operationId: 'op-new-transport', attemptId: 'attempt-local-1', baseRevision: 1 }) });
    assert.equal(duplicateServer.duplicateAttempt, true);
    assert.equal((await invoke(s.page, 'inspectServer', { id: s.serverId, scope: s.serverScope })).history.length, 1);
    return { serverRevision: server.revision, history: server.history.length, rewardEvents: server.rewardEvents.length, localReceipts: Object.keys(local.receipts).length, duplicateAttempt: duplicateServer.duplicateAttempt };
  });

  await test('13 — Quota injecté, corruption, base bloquée, versionchange et interruption', async () => {
    const quota = await setup();
    await invoke(quota.page, 'setFaults', { id: quota.localId, requestErrorName: 'QuotaExceededError' });
    await expectCode(invoke(quota.page, 'complete', { id: quota.localId, input: offlineInput() }), 'STORAGE_QUOTA_EXCEEDED');
    let quotaState = await invoke(quota.page, 'inspectLocal', { id: quota.localId });
    assert.equal(quotaState.outbox.length, 0);
    assert.equal(quotaState.nextSequence, 1);
    await invoke(quota.page, 'setFaults', { id: quota.localId, requestErrorName: null });

    const corruption = await setup();
    await invoke(corruption.page, 'complete', { id: corruption.localId, input: offlineInput() });
    const rawBefore = await invoke(corruption.page, 'rawInspect', { id: corruption.localId });
    const validMeta = rawBefore.meta[0];
    await invoke(corruption.page, 'rawWriteMeta', { id: corruption.localId, record: { ...validMeta, nextSequence: 'broken' } });
    await expectCode(invoke(corruption.page, 'inspectLocal', { id: corruption.localId }), 'STORAGE_CORRUPT');
    const rawCorrupted = await invoke(corruption.page, 'rawInspect', { id: corruption.localId });
    assert.equal(rawCorrupted.outbox.length, 1);
    await invoke(corruption.page, 'rawWriteMeta', { id: corruption.localId, record: validMeta });
    assert.equal((await invoke(corruption.page, 'inspectLocal', { id: corruption.localId })).outbox.length, 1);

    const blocked = await setup();
    await invoke(blocked.page, 'complete', { id: blocked.localId, input: offlineInput() });
    await invoke(blocked.page, 'rawOpen', { key: 'blocker', id: blocked.localId, version: 1 });
    const versionTwoId = `${blocked.localId}-v2`;
    await expectCode(invoke(blocked.page, 'createLocal', { id: versionTwoId, serverId: blocked.serverId, scope: blocked.scope, version: 2 }), 'STORAGE_BLOCKED');
    await invoke(blocked.page, 'rawClose', { key: 'blocker' });
    await new Promise((resolve) => setTimeout(resolve, 100));
    await invoke(blocked.page, 'createLocal', { id: versionTwoId, serverId: blocked.serverId, scope: blocked.scope, version: 2 });
    const originalInfo = await invoke(blocked.page, 'localInfo', { id: blocked.localId });
    assert.equal(originalInfo.closedReason, 'versionchange');
    await expectCode(invoke(blocked.page, 'inspectLocal', { id: blocked.localId }), 'STORAGE_VERSION_CHANGE');
    assert.equal(await invoke(blocked.page, 'rawUpgrade', { id: versionTwoId, version: 3 }), 3);
    const versionTwoInfo = await invoke(blocked.page, 'localInfo', { id: versionTwoId });
    assert.equal(versionTwoInfo.closedReason, 'versionchange');
    await expectCode(invoke(blocked.page, 'inspectLocal', { id: versionTwoId }), 'STORAGE_VERSION_CHANGE');
    const versionThreeId = `${blocked.localId}-v3`;
    await invoke(blocked.page, 'createLocal', { id: versionThreeId, serverId: blocked.serverId, scope: blocked.scope, version: 3 });
    const preserved = await invoke(blocked.page, 'inspectLocal', { id: versionThreeId });
    assert.equal(preserved.outbox.length, 1);
    return {
      quota: { code: 'STORAGE_QUOTA_EXCEEDED', outbox: quotaState.outbox.length, injected: true },
      corruption: { code: 'STORAGE_CORRUPT', preservedRawOutbox: rawCorrupted.outbox.length, repaired: true },
      blocked: { code: 'STORAGE_BLOCKED', originalClosedReason: originalInfo.closedReason, versionTwoClosedReason: versionTwoInfo.closedReason, preservedAfterV3: preserved.outbox.length }
    };
  });

  return results;
}

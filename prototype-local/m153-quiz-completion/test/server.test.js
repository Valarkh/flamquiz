import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyServerState, validateSnapshot } from '../src/model.js';
import {
  FAMILY,
  OTHER_FAMILY,
  OTHER_PROFILE,
  PROFILE,
  correctAnswers,
  createHarness,
  makeQuiz,
  mixedAnswers,
  serverInput,
  wrongAnswers
} from './helpers.js';

const scope = { familyId: FAMILY, profileId: PROFILE };
const hasCode = (code) => (error) => {
  assert.equal(error.code, code);
  return true;
};

test('acceptation serveur calcule résultat, étoiles, progression, révision et reçu ensemble', async () => {
  const h = createHarness();
  const response = await h.service.apply(serverInput());
  assert.equal(response.ok, true);
  assert.equal(response.duplicate, false);
  assert.equal(response.receipt.revision, 1);
  assert.equal(response.snapshot.revision, 1);
  const state = await h.store.inspect(scope);
  assert.equal(state.revision, 1);
  assert.equal(state.history.length, 1);
  assert.equal(state.history[0].earnedPoints, 2);
  assert.equal(state.history[0].maxScore, 2);
  assert.equal(state.history[0].percent, 100);
  assert.equal(state.rewardEvents.length, 1);
  assert.equal(state.rewardEvents[0].stars, 2);
  assert.equal(state.projection.starsTotal, 2);
  assert.deepEqual(state.projection.completedQuizIds, ['quiz-1']);
  assert.equal(state.projection.bestPercentByQuiz['quiz-1'], 100);
  assert.equal(state.projection.chapterAverages['chapter-1'], 100);
  assert.equal(state.receipts['op-1'].attemptId, 'attempt-1');
});

test('rejeu strictement identique retourne le même reçu sans double écriture', async () => {
  const h = createHarness();
  const first = await h.service.apply(serverInput());
  const replay = await h.service.apply(serverInput());
  assert.equal(replay.ok, true);
  assert.equal(replay.duplicate, true);
  assert.deepEqual(replay.receipt, first.receipt);
  const state = await h.store.inspect(scope);
  assert.equal(state.revision, 1);
  assert.equal(state.history.length, 1);
  assert.equal(state.rewardEvents.length, 1);
  assert.equal(Object.keys(state.operations).length, 1);
});

test('même attemptId et contenu avec autre operationId dédoublonne par identité métier', async () => {
  const h = createHarness();
  const first = await h.service.apply(serverInput());
  const replay = await h.service.apply(serverInput({ operationId: 'op-2', baseRevision: 1 }));
  assert.equal(replay.ok, true);
  assert.equal(replay.duplicateAttempt, true);
  assert.deepEqual(replay.receipt, first.receipt);
  const state = await h.store.inspect(scope);
  assert.equal(state.revision, 1);
  assert.equal(state.history.length, 1);
  assert.equal(state.rewardEvents.length, 1);
  assert.equal(Object.keys(state.operations).length, 1);
});

test('même attemptId avec contenu différent produit un conflit persistant sans double résultat', async () => {
  const h = createHarness();
  await h.service.apply(serverInput());
  const changed = serverInput({ operationId: 'op-2', answers: mixedAnswers(), baseRevision: 1 });
  const conflict = await h.service.apply(changed);
  assert.equal(conflict.ok, false);
  assert.equal(conflict.code, 'ATTEMPT_ID_CONFLICT');
  const replay = await h.service.apply(changed);
  assert.equal(replay.duplicate, true);
  assert.equal(replay.conflictId, conflict.conflictId);
  const state = await h.store.inspect(scope);
  assert.equal(state.revision, 2);
  assert.equal(state.history.length, 1);
  assert.equal(state.rewardEvents.length, 1);
  assert.equal(state.conflicts.length, 1);
});

test('collision operationId est typée et ne crée ni trou de révision ni erreur brute', async () => {
  const h = createHarness();
  await h.service.apply(serverInput());
  const collision = await h.service.apply(serverInput({ answers: mixedAnswers(), baseRevision: 1 }));
  assert.equal(collision.ok, false);
  assert.equal(collision.code, 'OPERATION_ID_CONFLICT');
  const state = await h.store.inspect(scope);
  assert.equal(state.revision, 1);
  assert.equal(state.history.length, 1);
  assert.equal(state.conflicts.length, 0);
  assert.equal(Object.keys(state.operations).length, 1);
});

test('score 999 et récompenses déclarées par le client sont refusés sans écriture', async () => {
  const h = createHarness();
  await assert.rejects(h.service.apply(serverInput({ score: 999 })), hasCode('CLIENT_REWARD_FORBIDDEN'));
  await assert.rejects(h.service.apply(serverInput({ starsAwarded: 999 })), hasCode('CLIENT_REWARD_FORBIDDEN'));
  const state = await h.store.inspect(scope);
  assert.equal(state.revision, 0);
  assert.equal(state.history.length, 0);
  assert.equal(state.projection.starsTotal, 0);
});

test('quiz inexistant est refusé sans révision ni résultat', async () => {
  const h = createHarness();
  const response = await h.service.apply(serverInput({ quizId: 'missing' }));
  assert.equal(response.ok, false);
  assert.equal(response.code, 'QUIZ_NOT_FOUND');
  const state = await h.store.inspect(scope);
  assert.equal(state.revision, 0);
  assert.equal(state.history.length, 0);
});

test('réponses dupliquées, inconnues ou incomplètes sont refusées', async () => {
  const h = createHarness();
  await assert.rejects(h.service.apply(serverInput({
    answers: [correctAnswers()[0], correctAnswers()[0]]
  })), hasCode('INVALID_ANSWERS'));
  const unknown = await h.service.apply(serverInput({
    answers: [{ questionId: 'q1', choiceId: 'unknown' }, correctAnswers()[1]]
  }));
  assert.equal(unknown.ok, false);
  assert.equal(unknown.code, 'INVALID_ANSWERS');
  const incomplete = await h.service.apply(serverInput({ answers: [correctAnswers()[0]] }));
  assert.equal(incomplete.ok, false);
  assert.equal(incomplete.code, 'INVALID_ANSWERS');
  const state = await h.store.inspect(scope);
  assert.equal(state.revision, 0);
  assert.equal(state.history.length, 0);
});

test('session étrangère et familyId falsifié sont refusés sans divulgation ni écriture', async () => {
  const h = createHarness();
  await assert.rejects(h.service.apply(serverInput({ sessionToken: 'session-other' })), hasCode('FORBIDDEN'));
  await assert.rejects(h.service.apply(serverInput({ familyId: OTHER_FAMILY })), hasCode('FORBIDDEN'));
  const state = await h.store.inspect(scope);
  assert.equal(state.revision, 0);
  assert.equal(state.history.length, 0);
});

test('mêmes identifiants de quiz et tentative dans deux profils restent isolés', async () => {
  const h = createHarness({ quizzes: [makeQuiz(), makeQuiz({ profileId: OTHER_PROFILE })] });
  const alice = await h.service.apply(serverInput({ operationId: 'shared-op', attemptId: 'shared-attempt' }));
  const bob = await h.service.apply(serverInput({
    operationId: 'shared-op',
    attemptId: 'shared-attempt',
    profileId: OTHER_PROFILE,
    sessionToken: 'session-bob'
  }));
  assert.equal(alice.ok, true);
  assert.equal(bob.ok, true);
  const aliceState = await h.store.inspect(scope);
  const bobState = await h.store.inspect({ familyId: FAMILY, profileId: OTHER_PROFILE });
  assert.equal(aliceState.revision, 1);
  assert.equal(bobState.revision, 1);
  assert.equal(aliceState.history.length, 1);
  assert.equal(bobState.history.length, 1);
});

test('conflit de révision rejoué avec le même ID puis opération acceptée après rebase', async () => {
  const h = createHarness();
  await h.service.apply(serverInput());
  const stale = serverInput({ operationId: 'op-2', attemptId: 'attempt-2', baseRevision: 0 });
  const conflict = await h.service.apply(stale);
  assert.equal(conflict.ok, false);
  assert.equal(conflict.code, 'REVISION_CONFLICT');
  assert.equal(conflict.snapshot.revision, 2);
  const replay = await h.service.apply(stale);
  assert.equal(replay.duplicate, true);
  assert.equal(replay.conflictId, conflict.conflictId);
  assert.equal(replay.snapshot.revision, 2);
  const rebased = await h.service.apply({ ...stale, baseRevision: 2 });
  assert.equal(rebased.ok, true);
  assert.equal(rebased.receipt.revision, 3);
  const state = await h.store.inspect(scope);
  assert.equal(state.revision, 3);
  assert.equal(state.history.length, 2);
  assert.equal(state.conflicts.length, 1);
});

for (const point of ['before-validation', 'after-history', 'after-rewards', 'after-projection', 'after-revision', 'after-receipt', 'after-snapshot', 'before-commit']) {
  test(`rollback complet après injection ${point}`, async () => {
    const h = createHarness();
    h.store.failPoints.add(point);
    await assert.rejects(h.service.apply(serverInput()), hasCode('INJECTED_FAILURE'));
    const state = await h.store.inspect(scope);
    assert.equal(state.revision, 0);
    assert.equal(state.history.length, 0);
    assert.equal(state.rewardEvents.length, 0);
    assert.equal(state.projection.starsTotal, 0);
    assert.deepEqual(state.operations, {});
    assert.deepEqual(state.attempts, {});
    assert.deepEqual(state.receipts, {});
  });
}

test('projection respecte meilleur quiz, poids égal, historique et exclusion des incomplètes', async () => {
  const quizB = makeQuiz({
    id: 'quiz-b',
    questions: ['q1', 'q2', 'q3', 'q4'].map((id) => ({
      id,
      points: 1,
      choices: [{ id: 'a' }, { id: 'b' }],
      correctChoiceId: 'a'
    }))
  });
  const h = createHarness({ quizzes: [makeQuiz(), quizB] });
  const seeded = emptyServerState(scope);
  seeded.history.push({
    familyId: FAMILY,
    profileId: PROFILE,
    attemptId: 'incomplete-attempt',
    operationId: 'incomplete-op',
    quizId: 'quiz-incomplete',
    quizVersion: 'v1',
    chapterId: 'chapter-1',
    status: 'incomplete',
    earnedPoints: 0,
    maxScore: 2,
    percent: 0,
    payloadHash: 'incomplete'
  });
  await h.store.seed(scope, seeded);

  assert.equal((await h.service.apply(serverInput({ answers: mixedAnswers() }))).ok, true);
  const answersB = ['q1', 'q2', 'q3', 'q4'].map((questionId) => ({ questionId, choiceId: 'a' }));
  assert.equal((await h.service.apply(serverInput({
    operationId: 'op-b', attemptId: 'attempt-b', quizId: 'quiz-b', answers: answersB, baseRevision: 1
  }))).ok, true);
  let state = await h.store.inspect(scope);
  assert.equal(state.projection.bestPercentByQuiz['quiz-1'], 50);
  assert.equal(state.projection.bestPercentByQuiz['quiz-b'], 100);
  assert.equal(state.projection.chapterAverages['chapter-1'], 75);
  assert.equal(state.projection.completedQuizIds.includes('quiz-incomplete'), false);
  assert.equal(state.history.length, 3);

  assert.equal((await h.service.apply(serverInput({
    operationId: 'op-a2', attemptId: 'attempt-a2', baseRevision: 2
  }))).ok, true);
  assert.equal((await h.service.apply(serverInput({
    operationId: 'op-a3', attemptId: 'attempt-a3', answers: wrongAnswers(), baseRevision: 3
  }))).ok, true);
  state = await h.store.inspect(scope);
  assert.equal(state.projection.bestPercentByQuiz['quiz-1'], 100);
  assert.equal(state.projection.chapterAverages['chapter-1'], 100);
  assert.equal(state.projection.starsTotal, 5);
  assert.equal(state.history.length, 5);
  assert.equal(state.rewardEvents.length, 3);
});

test('restauration est read-only, valide et ne divulgue pas les réponses correctes', async () => {
  const h = createHarness();
  await h.service.apply(serverInput());
  const before = await h.store.inspect(scope);
  const snapshot = await h.service.restore({ sessionToken: 'session-alice', profileId: PROFILE });
  await validateSnapshot(snapshot, scope, h.hash);
  const after = await h.store.inspect(scope);
  assert.deepEqual(after, before);
  assert.equal(snapshot.source, 'server');
  assert.equal(JSON.stringify(snapshot).includes('correctChoiceId'), false);
});

test('session révoquée est refusée pour restauration et opération', async () => {
  const h = createHarness();
  await assert.rejects(h.service.restore({ sessionToken: 'session-revoked', profileId: PROFILE }), hasCode('SESSION_INVALID'));
  await assert.rejects(h.service.apply(serverInput({ sessionToken: 'session-revoked' })), hasCode('SESSION_INVALID'));
});

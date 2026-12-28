import { hashCanonical } from './canonical.js';
import { clone, isRecord, M153Error, requireCondition } from './errors.js';
import {
  computeQuizOutcome,
  createSnapshot,
  identifier,
  normalizeCompletion,
  rebuildProjection
} from './model.js';

export class QuizCompletionServer {
  constructor({ authorization, catalog, store, hash, clock, ids }) {
    requireCondition(authorization && typeof authorization.authorize === 'function', 'INVALID_OPERATION', 'AuthorizationPort is required');
    requireCondition(catalog && typeof catalog.getQuiz === 'function', 'INVALID_OPERATION', 'QuizCatalogPort is required');
    requireCondition(store && typeof store.transaction === 'function' && typeof store.read === 'function', 'INVALID_OPERATION', 'ServerTransactionPort is required');
    requireCondition(hash && typeof hash.sha256 === 'function', 'INVALID_OPERATION', 'HashPort is required');
    requireCondition(clock && typeof clock.now === 'function', 'INVALID_OPERATION', 'ClockPort is required');
    requireCondition(ids && typeof ids.create === 'function', 'INVALID_OPERATION', 'IdPort is required');
    this.authorization = authorization;
    this.catalog = catalog;
    this.store = store;
    this.hash = hash;
    this.clock = clock;
    this.ids = ids;
  }

  async restore(input) {
    requireCondition(isRecord(input), 'INVALID_OPERATION', 'Restore input is required');
    const profileId = identifier(input.profileId, 'profileId');
    const principal = await this.authorization.authorize({
      sessionToken: input.sessionToken,
      profileId
    });
    return await this.store.read(principal, async (tx) => await createSnapshot(this.hash, tx.state, principal));
  }

  async apply(input) {
    requireCondition(isRecord(input), 'INVALID_OPERATION', 'Operation input is required');
    const profileId = identifier(input.profileId, 'profileId');
    const principal = await this.authorization.authorize({
      sessionToken: input.sessionToken,
      profileId
    });
    const normalized = normalizeCompletion(input, principal, { server: true });
    const { operationId, attemptId, business, baseRevision } = normalized;
    const payloadHash = await hashCanonical(this.hash, business);
    const operationFingerprint = await hashCanonical(this.hash, { operationId, business });

    return await this.store.transaction(principal, async (tx) => {
      const state = tx.state;
      const existing = state.operations[operationId];

      if (existing) {
        if (existing.operationFingerprint !== operationFingerprint) {
          return {
            ok: false,
            code: 'OPERATION_ID_CONFLICT',
            retryable: false,
            conflictId: existing.conflictId ?? null,
            snapshot: await createSnapshot(this.hash, state, principal)
          };
        }
        if (existing.status === 'applied') {
          return {
            ok: true,
            duplicate: true,
            receipt: clone(state.receipts[operationId]),
            snapshot: await createSnapshot(this.hash, state, principal)
          };
        }
        if (existing.status === 'conflict' && existing.conflictCode !== 'REVISION_CONFLICT') {
          return {
            ok: false,
            duplicate: true,
            code: existing.conflictCode,
            retryable: false,
            conflictId: existing.conflictId,
            snapshot: await createSnapshot(this.hash, state, principal)
          };
        }
        if (existing.status === 'conflict' && baseRevision !== state.revision) {
          return {
            ok: false,
            duplicate: true,
            code: 'REVISION_CONFLICT',
            retryable: true,
            conflictId: existing.conflictId,
            snapshot: await createSnapshot(this.hash, state, principal)
          };
        }
      }

      const existingAttempt = state.attempts[attemptId];
      if (existingAttempt) {
        if (existingAttempt.payloadHash !== payloadHash) {
          return await this._recordConflict(tx, principal, normalized, {
            payloadHash,
            operationFingerprint,
            code: 'ATTEMPT_ID_CONFLICT',
            retryable: false
          });
        }
        return {
          ok: true,
          duplicate: true,
          duplicateAttempt: true,
          receipt: clone(state.receipts[existingAttempt.operationId]),
          snapshot: await createSnapshot(this.hash, state, principal)
        };
      }

      if (baseRevision !== state.revision) {
        return await this._recordConflict(tx, principal, normalized, {
          payloadHash,
          operationFingerprint,
          code: 'REVISION_CONFLICT',
          retryable: true
        });
      }

      tx.failPoint?.('before-validation');
      const quiz = await this.catalog.getQuiz({
        familyId: principal.familyId,
        profileId: principal.profileId,
        quizId: normalized.quizId
      });
      if (!quiz) {
        return {
          ok: false,
          code: 'QUIZ_NOT_FOUND',
          retryable: false,
          snapshot: await createSnapshot(this.hash, state, principal)
        };
      }

      let outcome;
      try {
        outcome = computeQuizOutcome(quiz, business);
      } catch (error) {
        if (error instanceof M153Error) {
          return {
            ok: false,
            code: error.code,
            retryable: false,
            snapshot: await createSnapshot(this.hash, state, principal)
          };
        }
        throw error;
      }

      const nextRevision = state.revision + 1;
      const createdAt = this.clock.now();
      state.history.push({
        familyId: principal.familyId,
        profileId: principal.profileId,
        attemptId,
        operationId,
        quizId: normalized.quizId,
        quizVersion: normalized.quizVersion,
        chapterId: outcome.chapterId,
        status: 'completed',
        earnedPoints: outcome.earnedPoints,
        maxScore: outcome.maxScore,
        percent: outcome.percent,
        payloadHash,
        revision: nextRevision,
        createdAt
      });
      tx.failPoint?.('after-history');

      if (outcome.stars > 0) {
        state.rewardEvents.push({
          familyId: principal.familyId,
          profileId: principal.profileId,
          eventKey: `quiz-completion:${attemptId}`,
          attemptId,
          operationId,
          quizId: normalized.quizId,
          stars: outcome.stars,
          revision: nextRevision,
          createdAt
        });
      }
      tx.failPoint?.('after-rewards');

      rebuildProjection(state);
      tx.failPoint?.('after-projection');

      state.revision = nextRevision;
      tx.failPoint?.('after-revision');

      const receipt = {
        familyId: principal.familyId,
        profileId: principal.profileId,
        operationId,
        attemptId,
        payloadHash,
        operationFingerprint,
        revision: nextRevision,
        status: 'applied'
      };
      state.operations[operationId] = {
        operationId,
        attemptId,
        payloadHash,
        operationFingerprint,
        baseRevision,
        status: 'applied',
        revision: nextRevision
      };
      state.attempts[attemptId] = {
        attemptId,
        payloadHash,
        operationId
      };
      state.receipts[operationId] = clone(receipt);
      tx.failPoint?.('after-receipt');

      const snapshot = await createSnapshot(this.hash, state, principal);
      tx.failPoint?.('after-snapshot');
      return { ok: true, duplicate: false, receipt, snapshot };
    });
  }

  async _recordConflict(tx, principal, normalized, { payloadHash, operationFingerprint, code, retryable }) {
    const state = tx.state;
    const existing = state.operations[normalized.operationId];
    if (existing && existing.status === 'conflict' && existing.conflictCode === code) {
      return {
        ok: false,
        duplicate: true,
        code,
        retryable,
        conflictId: existing.conflictId,
        snapshot: await createSnapshot(this.hash, state, principal)
      };
    }
    const nextRevision = state.revision + 1;
    const conflictId = this.ids.create('conflict');
    const createdAt = this.clock.now();
    state.operations[normalized.operationId] = {
      operationId: normalized.operationId,
      attemptId: normalized.attemptId,
      payloadHash,
      operationFingerprint,
      baseRevision: normalized.baseRevision,
      status: 'conflict',
      conflictCode: code,
      conflictId,
      revision: nextRevision
    };
    state.conflicts.push({
      familyId: principal.familyId,
      profileId: principal.profileId,
      conflictId,
      operationId: normalized.operationId,
      attemptId: normalized.attemptId,
      code,
      payloadHash,
      operationFingerprint,
      revision: nextRevision,
      createdAt
    });
    state.revision = nextRevision;
    tx.failPoint?.('after-conflict');
    return {
      ok: false,
      code,
      retryable,
      conflictId,
      snapshot: await createSnapshot(this.hash, state, principal)
    };
  }
}

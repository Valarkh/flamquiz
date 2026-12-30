import { hashCanonical } from './canonical.js';
import { clone, fail, isRecord, M153Error, requireCondition } from './errors.js';
import {
  applySnapshotToLocal,
  identifier,
  normalizeCompletion,
  validateReceipt,
  validateSnapshot
} from './model.js';

export class OfflineQuizCompletionCore {
  constructor({ store, server, hash, scope }) {
    requireCondition(store?.atomic === true && typeof store.transaction === 'function' && typeof store.read === 'function', 'LOCAL_TRANSACTION_REQUIRED', 'An atomic LocalTransactionPort is required');
    requireCondition(server && typeof server.restore === 'function' && typeof server.send === 'function', 'INVALID_OPERATION', 'ServerGateway is required');
    requireCondition(hash && typeof hash.sha256 === 'function', 'INVALID_OPERATION', 'HashPort is required');
    requireCondition(isRecord(scope), 'INVALID_OPERATION', 'Local scope is required');
    this.store = store;
    this.server = server;
    this.hash = hash;
    this.scope = {
      installationId: identifier(scope.installationId, 'installationId'),
      familyId: identifier(scope.familyId, 'familyId'),
      profileId: identifier(scope.profileId, 'profileId')
    };
  }

  async completeOffline(input) {
    const normalized = normalizeCompletion(input, this.scope);
    const { operationId, attemptId, business } = normalized;
    const payloadHash = await hashCanonical(this.hash, business);
    const operationFingerprint = await hashCanonical(this.hash, { operationId, business });

    return await this.store.transaction(this.scope, (tx) => {
      const state = tx.state;
      const existingOperation = state.outbox.find((entry) => entry.operationId === operationId) ?? state.receipts[operationId];
      if (existingOperation) {
        const fingerprint = existingOperation.localOperationFingerprint ?? existingOperation.operationFingerprint;
        requireCondition(fingerprint === operationFingerprint, 'OPERATION_ID_CONFLICT', 'Operation ID already has different content');
        return {
          localDurable: true,
          duplicate: true,
          remoteStatus: existingOperation.status === 'applied' ? 'confirmed' : existingOperation.status,
          operationId,
          attemptId: existingOperation.attemptId
        };
      }

      const existingAttempt = state.outbox.find((entry) => entry.attemptId === attemptId)
        ?? Object.values(state.receipts).find((entry) => entry.attemptId === attemptId);
      if (existingAttempt) {
        requireCondition(existingAttempt.payloadHash === payloadHash, 'ATTEMPT_ID_CONFLICT', 'Attempt ID already has different content');
        return {
          localDurable: true,
          duplicate: true,
          duplicateAttempt: true,
          remoteStatus: existingAttempt.status === 'applied' ? 'confirmed' : existingAttempt.status,
          operationId: existingAttempt.localOperationId ?? existingAttempt.operationId,
          attemptId
        };
      }

      const baseRevision = state.cache?.revision ?? 0;
      const sequence = state.nextSequence;
      state.nextSequence += 1;
      state.outbox.push({
        operationId,
        attemptId,
        business: clone(business),
        payloadHash,
        operationFingerprint,
        baseRevision,
        originalBaseRevision: baseRevision,
        sequence,
        status: 'pending',
        conflicts: []
      });
      tx.failPoint?.('after-enqueue');
      return {
        localDurable: true,
        duplicate: false,
        remoteStatus: 'pending',
        operationId,
        attemptId,
        sequence
      };
    });
  }

  async synchronize({ sessionToken, isCurrent = () => true } = {}) {
    requireCondition(typeof sessionToken === 'string' && sessionToken.length > 0, 'SESSION_INVALID', 'sessionToken is required');
    requireCondition(typeof isCurrent === 'function', 'INVALID_OPERATION', 'isCurrent must be a function');
    const acknowledged = [];
    const conflicts = [];
    const cancelled = () => ({ cancelled: true, acknowledged: [...acknowledged], conflicts: [...conflicts] });
    if (!isCurrent()) return cancelled();
    const restored = await this.server.restore({
      sessionToken,
      profileId: this.scope.profileId
    });
    if (!isCurrent()) return cancelled();
    const snapshot = await validateSnapshot(restored, this.scope, this.hash);
    if (!isCurrent()) return cancelled();
    const restoration = await this.store.transaction(this.scope, (tx) => {
      const state = tx.state;
      const snapshotStatus = applySnapshotToLocal(state, snapshot);
      if (snapshotStatus === 'stale') return { status: 'stale' };
      if (snapshotStatus === 'conflict') return { status: 'conflict' };
      for (const operation of state.outbox) {
        if (operation.status !== 'pending' && operation.status !== 'revision-conflict') continue;
        if (operation.status === 'revision-conflict') {
          operation.conflicts.push({
            code: operation.conflictCode,
            conflictId: operation.conflictId,
            revision: operation.baseRevision
          });
          operation.status = 'pending';
          delete operation.conflictCode;
          delete operation.conflictId;
        }
        operation.baseRevision = snapshot.revision;
      }
      tx.failPoint?.('after-restore');
      return { status: 'restored', snapshotStatus };
    });

    if (!isCurrent()) return cancelled();
    if (restoration.status === 'stale') {
      fail('SERVER_REVISION_REGRESSION', 'Server snapshot is older than the local cache', { retryable: true });
    }
    if (restoration.status === 'conflict') {
      fail('SNAPSHOT_CONFLICT', 'Server and local snapshots differ at the same revision');
    }

    while (true) {
      if (!isCurrent()) return cancelled();
      const operation = await this.store.read(this.scope, (tx) => {
        const next = tx.state.outbox
          .filter((entry) => entry.status === 'pending')
          .sort((left, right) => left.sequence - right.sequence)[0];
        return clone(next ?? null);
      });
      if (!isCurrent()) return cancelled();
      if (!operation) break;

      const current = await this.store.transaction(this.scope, (tx) => {
        const target = tx.state.outbox.find((entry) => entry.sequence === operation.sequence);
        requireCondition(target && target.operationFingerprint === operation.operationFingerprint, 'RECEIPT_MISMATCH', 'Local operation changed before send');
        target.baseRevision = tx.state.cache?.revision ?? target.baseRevision;
        return clone(target);
      });

      if (!isCurrent()) return cancelled();
      let response;
      try {
        response = await this.server.send({
          sessionToken,
          familyId: this.scope.familyId,
          profileId: this.scope.profileId,
          operationId: current.operationId,
          attemptId: current.attemptId,
          quizId: current.business.quizId,
          quizVersion: current.business.quizVersion,
          answers: clone(current.business.answers),
          baseRevision: current.baseRevision
        });
      } catch (error) {
        if (error instanceof M153Error) throw error;
        throw new M153Error('NETWORK_UNAVAILABLE', 'Server request failed', { retryable: true });
      }

      requireCondition(isRecord(response) && isRecord(response.snapshot), 'SERVER_RESPONSE_INVALID', 'Server response or snapshot is invalid');
      response.snapshot = await validateSnapshot(response.snapshot, this.scope, this.hash);
      const outcome = await this._handleResponse(current, response);
      if (outcome.status === 'acked' || outcome.status === 'already-acked') {
        acknowledged.push(outcome.operationId);
        continue;
      }
      conflicts.push(outcome);
      break;
    }

    const final = await this.store.read(this.scope, (tx) => clone(tx.state));
    return {
      cancelled: !isCurrent(),
      restoredRevision: snapshot.revision,
      cacheRevision: final.cache?.revision ?? 0,
      acknowledged,
      conflicts,
      pending: final.outbox.filter((entry) => entry.status === 'pending' || entry.status === 'revision-conflict').length,
      preserved: final.outbox.filter((entry) => entry.status === 'conflict' || entry.status === 'rejected').map((entry) => ({
        operationId: entry.operationId,
        status: entry.status,
        code: entry.conflictCode
      }))
    };
  }

  async applyReceipt(receipt, { duplicateAttempt = false, snapshot } = {}) {
    requireCondition(isRecord(receipt), 'RECEIPT_MISMATCH', 'Receipt is required');
    const validated = await validateSnapshot(snapshot, this.scope, this.hash);
    const operation = await this.store.read(this.scope, (tx) => {
      const found = tx.state.outbox.find((entry) => duplicateAttempt
        ? entry.attemptId === receipt.attemptId
        : entry.operationId === receipt.operationId);
      return clone(found ?? null);
    });
    requireCondition(operation, 'RECEIPT_MISMATCH', 'No matching local operation');
    return await this._handleResponse(operation, {
      ok: true,
      duplicate: duplicateAttempt,
      duplicateAttempt,
      receipt,
      snapshot: validated
    });
  }

  async _handleResponse(operation, response) {
    return await this.store.transaction(this.scope, (tx) => {
      const state = tx.state;
      const current = state.outbox.find((entry) => entry.sequence === operation.sequence);
      if (!current) {
        if (state.receipts[operation.operationId]) {
          return { status: 'already-acked', operationId: operation.operationId };
        }
        fail('RECEIPT_MISMATCH', 'Local operation is missing');
      }
      requireCondition(current.operationFingerprint === operation.operationFingerprint, 'RECEIPT_MISMATCH', 'Local operation content changed');

      const snapshotStatus = applySnapshotToLocal(state, response.snapshot);
      if (snapshotStatus === 'conflict') {
        current.status = 'conflict';
        current.conflictCode = 'SNAPSHOT_CONFLICT';
        current.conflicts.push({ code: 'SNAPSHOT_CONFLICT', revision: response.snapshot.revision });
        return {
          status: 'conflict',
          operationId: current.operationId,
          code: 'SNAPSHOT_CONFLICT'
        };
      }

      if (response.ok) {
        requireCondition(current.status === 'pending', 'RECEIPT_MISMATCH', 'Only a pending operation can be acknowledged');
        requireCondition(snapshotStatus !== 'stale' || response.duplicate === true, 'SERVER_RESPONSE_INVALID', 'Accepted response has a stale snapshot');
        const effectiveSnapshot = snapshotStatus === 'stale' ? state.cache : response.snapshot;
        validateReceipt(response.receipt, current, this.scope, {
          duplicateAttempt: response.duplicateAttempt === true,
          snapshot: effectiveSnapshot
        });
        state.outbox = state.outbox.filter((entry) => entry.sequence !== current.sequence);
        state.receipts[current.operationId] = {
          ...clone(response.receipt),
          localOperationId: current.operationId,
          localOperationFingerprint: current.operationFingerprint,
          duplicateAttempt: response.duplicateAttempt === true
        };
        tx.failPoint?.('after-ack');
        return { status: 'acked', operationId: current.operationId };
      }

      requireCondition(snapshotStatus !== 'stale' || response.duplicate === true, 'SERVER_RESPONSE_INVALID', 'Error response has a stale snapshot');
      requireCondition(typeof response.code === 'string' && response.code.length > 0, 'SERVER_RESPONSE_INVALID', 'Server error code is required');
      current.conflicts.push({
        code: response.code,
        conflictId: response.conflictId ?? null,
        revision: response.snapshot.revision
      });
      state.conflicts.push({
        operationId: current.operationId,
        attemptId: current.attemptId,
        code: response.code,
        conflictId: response.conflictId ?? null,
        revision: response.snapshot.revision
      });
      current.conflictCode = response.code;
      current.conflictId = response.conflictId ?? null;
      if (response.code === 'REVISION_CONFLICT') current.status = 'revision-conflict';
      else if (['OPERATION_ID_CONFLICT', 'ATTEMPT_ID_CONFLICT'].includes(response.code)) current.status = 'conflict';
      else current.status = 'rejected';
      tx.failPoint?.('after-conflict');
      return {
        status: current.status,
        operationId: current.operationId,
        code: response.code,
        conflictId: response.conflictId ?? null
      };
    });
  }
}

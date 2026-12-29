import { canonicalizeDecisionJson } from './p9-decision-engine.js';

export const POSTGRES_TRANSACTION_CONTRACT = Object.freeze({
  isolation: 'serializable',
  operationLock: 'pg_advisory_xact_lock(hashtextextended(operationId, 1936943411))',
  ruleAndProofLocks: 'for share',
  operationUniqueness: 'primary key plus immutable intent',
  retryableSqlStates: Object.freeze(['40001', '40P01', '23505']),
  retryLimit: 3,
  exhaustedOrAmbiguousOutcome: 'unknown',
  beforeCommit: 'inside-transaction'
});

const ID_PATTERN = /^[A-Za-z0-9._:-]{1,128}$/;
const OPERATION_LOCK_SEED = 1936943411;
const RETRYABLE_SQL_STATES = new Set(POSTGRES_TRANSACTION_CONTRACT.retryableSqlStates);

function assert(condition, message) {
  if (!condition) throw new TypeError(message);
}

function safeInteger(value, label, { nullable = false } = {}) {
  if (value === null && nullable) return null;
  let parsed = value;
  if (typeof value === 'bigint') {
    assert(value <= BigInt(Number.MAX_SAFE_INTEGER), `${label} is outside the safe range`);
    parsed = Number(value);
  } else if (typeof value === 'string' && /^[0-9]+$/.test(value)) {
    parsed = Number(value);
  }
  assert(Number.isSafeInteger(parsed) && parsed > 0, `${label} is invalid`);
  return parsed;
}

function mapRule(row) {
  return {
    ruleId: row.ruleId,
    operationType: row.operationType,
    version: safeInteger(row.version, 'rule version'),
    required: row.required,
    status: row.status
  };
}

function mapProof(row) {
  return {
    proofId: row.proofId,
    operationType: row.operationType,
    subject: JSON.parse(row.subjectCanonical),
    ruleId: row.ruleId,
    ruleVersion: safeInteger(row.ruleVersion, 'proof rule version'),
    valid: row.valid,
    state: row.state
  };
}

function mapOperation(row) {
  if (!row) return null;
  return {
    operationId: row.operationId,
    operationType: row.operationType,
    subject: JSON.parse(row.subjectCanonical),
    ruleId: row.ruleId,
    ruleVersion: safeInteger(row.ruleVersion, 'operation rule version'),
    requiredRuleVersion: safeInteger(row.requiredRuleVersion, 'required rule version', { nullable: true }),
    contentHash: row.contentHash,
    initialDecision: row.initialDecision
  };
}

function createStore(query, locking) {
  return {
    async listRules({ ruleId, operationType }) {
      const rows = locking
        ? await query`
            select rule_id as "ruleId", operation_type as "operationType", version, required, status
            from flamquiz.p9_decision_rules
            where rule_id = ${ruleId} and operation_type = ${operationType}
            order by version
            for share
          `
        : await query`
            select rule_id as "ruleId", operation_type as "operationType", version, required, status
            from flamquiz.p9_decision_rules
            where rule_id = ${ruleId} and operation_type = ${operationType}
            order by version
          `;
      return rows.map(mapRule);
    },
    async findProofs({ operationType, ruleId, subjectCanonical }) {
      const rows = locking
        ? await query`
            select proof_id as "proofId", operation_type as "operationType",
              subject_canonical as "subjectCanonical", rule_id as "ruleId",
              rule_version as "ruleVersion", valid, state
            from flamquiz.p9_decision_proofs
            where operation_type = ${operationType} and rule_id = ${ruleId}
              and subject_canonical = ${subjectCanonical}
            order by proof_id
            for share
          `
        : await query`
            select proof_id as "proofId", operation_type as "operationType",
              subject_canonical as "subjectCanonical", rule_id as "ruleId",
              rule_version as "ruleVersion", valid, state
            from flamquiz.p9_decision_proofs
            where operation_type = ${operationType} and rule_id = ${ruleId}
              and subject_canonical = ${subjectCanonical}
            order by proof_id
          `;
      return rows.map(mapProof);
    },
    async getOperation(operationId) {
      const rows = locking
        ? await query`
            select operation_id as "operationId", operation_type as "operationType",
              subject_canonical as "subjectCanonical", rule_id as "ruleId",
              rule_version as "ruleVersion", required_rule_version as "requiredRuleVersion",
              content_hash as "contentHash", initial_decision as "initialDecision"
            from flamquiz.p9_decision_operations
            where operation_id = ${operationId}
            for share
          `
        : await query`
            select operation_id as "operationId", operation_type as "operationType",
              subject_canonical as "subjectCanonical", rule_id as "ruleId",
              rule_version as "ruleVersion", required_rule_version as "requiredRuleVersion",
              content_hash as "contentHash", initial_decision as "initialDecision"
            from flamquiz.p9_decision_operations
            where operation_id = ${operationId}
          `;
      assert(rows.length <= 1, 'operation result is ambiguous');
      return mapOperation(rows[0]);
    },
    async saveOperation(operationId, operation) {
      assert(operation && operation.operationId === operationId, 'operation identity mismatch');
      const subjectCanonical = canonicalizeDecisionJson(operation.subject);
      const initialDecision = JSON.parse(canonicalizeDecisionJson(operation.initialDecision));
      assert(initialDecision.operationId === operationId, 'decision operation identity mismatch');
      assert(initialDecision.operationType === operation.operationType, 'decision operation type mismatch');
      assert(canonicalizeDecisionJson(initialDecision.subject) === subjectCanonical, 'decision scope mismatch');
      assert(initialDecision.ruleId === operation.ruleId, 'decision rule mismatch');
      assert(initialDecision.ruleVersion === operation.ruleVersion, 'decision rule version mismatch');
      assert(initialDecision.contentHash === operation.contentHash, 'decision content hash mismatch');
      const ruleVersion = safeInteger(operation.ruleVersion, 'operation rule version');
      const requiredRuleVersion = safeInteger(operation.requiredRuleVersion, 'required rule version', { nullable: true });
      await query`
        insert into flamquiz.p9_decision_operations(
          operation_id, operation_type, subject_canonical, rule_id, rule_version,
          required_rule_version, content_hash, initial_decision
        ) values (
          ${operationId}, ${operation.operationType}, ${subjectCanonical}, ${operation.ruleId},
          ${ruleVersion}, ${requiredRuleVersion}, ${operation.contentHash},
          ${query.json(initialDecision)}::jsonb
        )
      `;
    },
    async countOperations() {
      const rows = await query`select count(*) as count from flamquiz.p9_decision_operations`;
      assert(rows.length === 1, 'operation count is ambiguous');
      const count = Number(rows[0].count);
      assert(Number.isSafeInteger(count) && count >= 0, 'operation count is invalid');
      return count;
    }
  };
}

export function createPostgresDecisionRepository({
  sql,
  retryLimit = POSTGRES_TRANSACTION_CONTRACT.retryLimit,
  beforeCommit = async () => {}
}) {
  assert(sql && typeof sql.begin === 'function', 'sql transaction port is required');
  assert(typeof sql.json === 'function', 'sql json helper is required');
  assert(Number.isSafeInteger(retryLimit) && retryLimit >= 0, 'retryLimit is invalid');
  assert(typeof beforeCommit === 'function', 'beforeCommit must be a function');
  const repository = createStore(sql, false);

  Object.defineProperty(repository, 'transaction', {
    enumerable: false,
    value: async (callback, { operationId } = {}) => {
      assert(typeof callback === 'function', 'transaction callback is required');
      assert(typeof operationId === 'string' && ID_PATTERN.test(operationId), 'operationId is invalid');
      let attempt = 0;
      for (;;) {
        try {
          return await sql.begin(async tx => {
            await tx`set transaction isolation level serializable`;
            await tx`select pg_advisory_xact_lock(hashtextextended(${operationId}, ${OPERATION_LOCK_SEED}))`;
            const result = await callback(createStore(tx, true), { operationId, attempt, tx });
            await beforeCommit({ operationId, attempt });
            return result;
          });
        } catch (error) {
          if (!RETRYABLE_SQL_STATES.has(error?.code) || attempt >= retryLimit) throw error;
          attempt += 1;
        }
      }
    }
  });
  return repository;
}

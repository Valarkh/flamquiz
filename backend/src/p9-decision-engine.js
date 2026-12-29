import { createHash } from 'node:crypto';

export const DECISION_STATES = Object.freeze([
  'not_configured',
  'not_required',
  'required',
  'granted',
  'denied',
  'withdrawn',
  'stale',
  'unknown'
]);

export const DECISION_TRANSACTION_CONTRACT = Object.freeze({
  scope: 'operation+rules+proofs+decision',
  operationLock: 'required-before-first-read',
  consistentSnapshot: 'required',
  intentAndDecisionCommit: 'atomic',
  ambiguousOutcome: 'unknown'
});

const ID_PATTERN = /^[A-Za-z0-9._:-]{1,128}$/;
const HASH_PATTERN = /^[a-f0-9]{64}$/;
const SUBJECT_KEYS = new Set([
  'preIdentityIntentId',
  'accountId',
  'sessionId',
  'deviceId',
  'familyId',
  'profileId'
]);
const RULE_STATUSES = new Set(['current', 'retired']);
const PROOF_STATES = new Set(['granted', 'denied', 'withdrawn']);

function assert(condition, message) {
  if (!condition) throw new TypeError(message);
}

function isPlainObject(value) {
  if (value === null || typeof value !== 'object') return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function canonicalJson(value, ancestors = new Set()) {
  if (value === null) return 'null';
  if (typeof value === 'string' || typeof value === 'boolean') return JSON.stringify(value);
  if (typeof value === 'number') {
    assert(Number.isFinite(value), 'content numbers must be finite');
    return JSON.stringify(value);
  }
  assert(value !== null && typeof value === 'object', 'content must be JSON-compatible');
  assert(!ancestors.has(value), 'content must not contain cycles');
  assert(Object.getOwnPropertySymbols(value).length === 0, 'content must not contain symbol keys');
  ancestors.add(value);
  try {
    if (Array.isArray(value)) {
      const names = Object.getOwnPropertyNames(value);
      assert(names.length === value.length + 1, 'array contains unsupported properties');
      const items = [];
      for (let index = 0; index < value.length; index += 1) {
        const key = String(index);
        assert(Object.hasOwn(value, key), 'sparse arrays are not supported');
        const descriptor = Object.getOwnPropertyDescriptor(value, key);
        assert(descriptor.enumerable && Object.hasOwn(descriptor, 'value'), 'array entries must be data properties');
        items.push(canonicalJson(value[index], ancestors));
      }
      return `[${items.join(',')}]`;
    }
    assert(isPlainObject(value), 'content objects must be plain objects');
    const keys = Object.getOwnPropertyNames(value).sort();
    const entries = keys.map(key => {
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      assert(descriptor.enumerable && Object.hasOwn(descriptor, 'value'), 'object entries must be enumerable data properties');
      return `${JSON.stringify(key)}:${canonicalJson(value[key], ancestors)}`;
    });
    return `{${entries.join(',')}}`;
  } finally {
    ancestors.delete(value);
  }
}

export { canonicalJson as canonicalizeDecisionJson };

function clone(value) {
  return value === undefined ? undefined : structuredClone(value);
}

function deepFreeze(value) {
  if (value === null || typeof value !== 'object' || Object.isFrozen(value)) return value;
  Object.freeze(value);
  for (const child of Object.values(value)) deepFreeze(child);
  return value;
}

function assertId(value, label) {
  assert(typeof value === 'string' && ID_PATTERN.test(value), `${label} is invalid`);
}

function normalizeSubject(subject) {
  const subjectCanonical = canonicalJson(subject);
  assert(isPlainObject(subject), 'subject must be a plain object');
  const keys = Object.keys(subject);
  assert(keys.length > 0, 'subject must not be empty');
  for (const key of keys) {
    assert(SUBJECT_KEYS.has(key), `subject key ${key} is not allowed`);
    assertId(subject[key], `subject.${key}`);
  }
  return {
    subject: deepFreeze(clone(subject)),
    subjectCanonical
  };
}

function normalizeOperation(operation, hashImpl) {
  assert(isPlainObject(operation), 'server operation must be a plain object');
  assertId(operation.operationId, 'operationId');
  assertId(operation.operationType, 'operationType');
  assertId(operation.ruleId, 'ruleId');
  assert(Number.isSafeInteger(operation.ruleVersion) && operation.ruleVersion > 0, 'ruleVersion is invalid');
  assert(Object.hasOwn(operation, 'content'), 'content is required');
  const normalizedSubject = normalizeSubject(operation.subject);
  const canonicalContent = canonicalJson(operation.content);
  const contentHash = hashImpl(canonicalContent);
  assert(typeof contentHash === 'string' && HASH_PATTERN.test(contentHash), 'content hash is invalid');
  if (operation.contentHash !== undefined) {
    assert(operation.contentHash === contentHash, 'contentHash does not match the server-computed fingerprint');
  }
  return {
    operationId: operation.operationId,
    operationType: operation.operationType,
    ruleId: operation.ruleId,
    ruleVersion: operation.ruleVersion,
    contentHash,
    ...normalizedSubject
  };
}

function decisionFor(operation, state, reasonCode, requiredRuleVersion = null) {
  return deepFreeze({
    authority: 'server',
    operationId: operation.operationId,
    operationType: operation.operationType,
    subject: operation.subject,
    ruleId: operation.ruleId,
    ruleVersion: operation.ruleVersion,
    requiredRuleVersion,
    contentHash: operation.contentHash,
    state,
    allowed: state === 'granted' || state === 'not_required',
    reasonCode
  });
}

function unknownFor(operation, reasonCode = 'P9_AUTHORIZATION_UNKNOWN', requiredRuleVersion = null) {
  return decisionFor(operation, 'unknown', reasonCode, requiredRuleVersion);
}

function publicIntent(operation, decision) {
  return deepFreeze({
    operationId: operation.operationId,
    operationType: operation.operationType,
    subject: operation.subject,
    ruleId: operation.ruleId,
    ruleVersion: operation.ruleVersion,
    requiredRuleVersion: decision.requiredRuleVersion,
    contentHash: operation.contentHash,
    initialDecision: decision
  });
}

function proofSubjectCanonical(proof) {
  try {
    return canonicalJson(proof?.subject);
  } catch {
    return null;
  }
}

function createMemoryStore(ruleRecords, proofRecords, operations) {
  return {
    async listRules({ ruleId, operationType }) {
      return clone(ruleRecords.filter(rule => rule?.ruleId === ruleId && rule?.operationType === operationType));
    },
    async findProofs({ operationType, ruleId, subjectCanonical }) {
      return clone(proofRecords.filter(proof => (
        proof?.operationType === operationType
        && proof?.ruleId === ruleId
        && proofSubjectCanonical(proof) === subjectCanonical
      )));
    },
    async getOperation(operationId) {
      return clone(operations.get(operationId) || null);
    },
    async saveOperation(operationId, operation) {
      assert(!operations.has(operationId), 'operation already exists');
      operations.set(operationId, clone(operation));
    },
    async countOperations() {
      return operations.size;
    }
  };
}

export function createMemoryRepository({ rules = [], proofs = [], beforeCommit = async () => {} } = {}) {
  assert(Array.isArray(rules), 'rules must be an array');
  assert(Array.isArray(proofs), 'proofs must be an array');
  assert(typeof beforeCommit === 'function', 'beforeCommit must be a function');
  const ruleRecords = clone(rules);
  const proofRecords = clone(proofs);
  const operations = new Map();
  const repository = createMemoryStore(ruleRecords, proofRecords, operations);
  let queue = Promise.resolve();

  Object.defineProperty(repository, 'transaction', {
    enumerable: false,
    value: async (callback, { operationId } = {}) => {
      assert(typeof callback === 'function', 'transaction callback is required');
      const previous = queue;
      let release;
      queue = new Promise(resolve => { release = resolve; });
      await previous;
      const staged = new Map(operations);
      const view = createMemoryStore(clone(ruleRecords), clone(proofRecords), staged);
      try {
        const result = await callback(view, { operationId, tx: null });
        await beforeCommit({ operationId });
        operations.clear();
        for (const [id, operation] of staged) operations.set(id, operation);
        return result;
      } finally {
        release();
      }
    }
  });
  return repository;
}

function validateRule(rule, operation) {
  if (!isPlainObject(rule)) return false;
  if (rule.ruleId !== operation.ruleId || rule.operationType !== operation.operationType) return false;
  if (!Number.isSafeInteger(rule.version) || rule.version <= 0) return false;
  if (typeof rule.required !== 'boolean' || !RULE_STATUSES.has(rule.status)) return false;
  return true;
}

function proofCommonError(proof, operation) {
  if (!isPlainObject(proof)) return 'P9_PROOF_INVALID';
  try {
    assertId(proof.proofId, 'proofId');
  } catch {
    return 'P9_PROOF_INVALID';
  }
  if (proof.operationType !== operation.operationType || proof.ruleId !== operation.ruleId) return 'P9_PROOF_INVALID';
  if (proofSubjectCanonical(proof) !== operation.subjectCanonical) return 'P9_PROOF_INVALID';
  if (!Number.isSafeInteger(proof.ruleVersion) || proof.ruleVersion <= 0) return 'P9_PROOF_INVALID';
  if (proof.valid !== true || !PROOF_STATES.has(proof.state)) return 'P9_PROOF_INVALID';
  return null;
}

export function createDecisionEngine({ repository = createMemoryRepository(), hashImpl } = {}) {
  for (const method of ['listRules', 'findProofs', 'getOperation', 'saveOperation']) {
    assert(repository && typeof repository[method] === 'function', `repository.${method} is required`);
  }
  const fingerprint = hashImpl || (value => createHash('sha256').update(value, 'utf8').digest('hex'));
  assert(typeof fingerprint === 'function', 'hashImpl must be a function');
  const locks = new Map();
  const transactional = typeof repository.transaction === 'function';

  async function evaluateCurrentRule(operation, store, inTransaction) {
    let rules;
    try {
      rules = await store.listRules({
        ruleId: operation.ruleId,
        operationType: operation.operationType
      });
    } catch (error) {
      if (inTransaction) throw error;
      return unknownFor(operation);
    }
    if (!Array.isArray(rules)) return unknownFor(operation, 'P9_RULE_CONFIGURATION_UNKNOWN');
    if (rules.length === 0) return decisionFor(operation, 'not_configured', 'P9_RULE_NOT_CONFIGURED');
    if (rules.some(rule => !validateRule(rule, operation))) {
      return unknownFor(operation, 'P9_RULE_CONFIGURATION_UNKNOWN');
    }

    const currentRules = rules.filter(rule => rule.status === 'current');
    if (currentRules.length > 1) return unknownFor(operation, 'P9_RULE_CONFIGURATION_UNKNOWN');
    const requestedRule = rules.find(rule => rule.version === operation.ruleVersion) || null;
    const currentRule = currentRules[0] || null;
    if (!currentRule) {
      if (requestedRule) return decisionFor(operation, 'stale', 'P9_RULE_VERSION_CHANGED');
      return decisionFor(operation, 'not_configured', 'P9_RULE_NOT_CONFIGURED');
    }
    if (!requestedRule || requestedRule.version !== currentRule.version || requestedRule.status !== 'current') {
      return decisionFor(operation, 'stale', 'P9_RULE_VERSION_CHANGED', currentRule.version);
    }
    let proofs;
    try {
      proofs = await store.findProofs({
        operationType: operation.operationType,
        ruleId: operation.ruleId,
        subject: operation.subject,
        subjectCanonical: operation.subjectCanonical
      });
    } catch (error) {
      if (inTransaction) throw error;
      return unknownFor(operation, 'P9_AUTHORIZATION_UNKNOWN', currentRule.version);
    }
    if (!Array.isArray(proofs)) return unknownFor(operation, 'P9_AUTHORIZATION_UNKNOWN', currentRule.version);
    if (proofs.some(proof => proofCommonError(proof, operation) !== null)) {
      return decisionFor(operation, 'required', 'P9_PROOF_INVALID', currentRule.version);
    }
    const currentProofs = proofs.filter(proof => proof.ruleVersion === currentRule.version);
    if (currentProofs.length > 1) {
      return unknownFor(operation, 'P9_PROOF_CONFLICT', currentRule.version);
    }
    if (currentProofs.length === 0) {
      if (proofs.length > 0) {
        return decisionFor(operation, 'stale', 'P9_PROOF_VERSION_CHANGED', currentRule.version);
      }
      if (currentRule.required === false) {
        return decisionFor(operation, 'not_required', 'P9_NOT_REQUIRED_BY_VERSIONED_RULE', currentRule.version);
      }
      return decisionFor(operation, 'required', 'P9_AUTHORIZATION_REQUIRED', currentRule.version);
    }

    const proof = currentProofs[0];
    if (proof.state === 'denied') {
      return decisionFor(operation, 'denied', 'P9_AUTHORIZATION_DENIED', currentRule.version);
    }
    if (proof.state === 'withdrawn') {
      return decisionFor(operation, 'withdrawn', 'P9_AUTHORIZATION_WITHDRAWN', currentRule.version);
    }
    if (currentRule.required === false) {
      return decisionFor(operation, 'not_required', 'P9_NOT_REQUIRED_BY_VERSIONED_RULE', currentRule.version);
    }
    return decisionFor(operation, 'granted', 'P9_AUTHORIZATION_GRANTED', currentRule.version);
  }

  function conflictFor(existing, operation) {
    if (!isPlainObject(existing) || existing.operationId !== operation.operationId) {
      return unknownFor(operation, 'P9_OPERATION_RECORD_INVALID');
    }
    let existingSubjectCanonical;
    try {
      existingSubjectCanonical = canonicalJson(existing.subject);
    } catch {
      return unknownFor(operation, 'P9_OPERATION_RECORD_INVALID');
    }
    const requiredRuleVersion = Number.isSafeInteger(existing.requiredRuleVersion)
      ? existing.requiredRuleVersion
      : null;
    if (existing.operationType !== operation.operationType) {
      return decisionFor(operation, 'denied', 'P9_OPERATION_CONFLICT_TYPE', requiredRuleVersion);
    }
    if (existingSubjectCanonical !== operation.subjectCanonical) {
      return decisionFor(operation, 'denied', 'P9_OPERATION_CONFLICT_SCOPE', requiredRuleVersion);
    }
    if (existing.ruleId !== operation.ruleId) {
      return decisionFor(operation, 'denied', 'P9_OPERATION_CONFLICT_RULE', requiredRuleVersion);
    }
    if (existing.ruleVersion !== operation.ruleVersion) {
      return decisionFor(operation, 'denied', 'P9_OPERATION_CONFLICT_VERSION', requiredRuleVersion);
    }
    if (existing.contentHash !== operation.contentHash) {
      return decisionFor(operation, 'denied', 'P9_OPERATION_CONFLICT_CONTENT', requiredRuleVersion);
    }
    return null;
  }

  async function resolveExisting(existing, operation, store, inTransaction) {
    const conflict = conflictFor(existing, operation);
    if (conflict) return conflict;
    return evaluateCurrentRule(operation, store, inTransaction);
  }

  async function evaluate(operation, store, inTransaction) {
    let existing;
    try {
      existing = await store.getOperation(operation.operationId);
    } catch (error) {
      if (inTransaction) throw error;
      return unknownFor(operation);
    }
    if (existing) return resolveExisting(existing, operation, store, inTransaction);

    const decision = await evaluateCurrentRule(operation, store, inTransaction);
    try {
      await store.saveOperation(operation.operationId, publicIntent(operation, decision));
    } catch (error) {
      if (inTransaction) throw error;
      let concurrent = null;
      try {
        concurrent = await store.getOperation(operation.operationId);
      } catch {
        return unknownFor(operation, 'P9_OPERATION_STORE_UNAVAILABLE', decision.requiredRuleVersion);
      }
      if (concurrent) return resolveExisting(concurrent, operation, store, inTransaction);
      return unknownFor(operation, 'P9_OPERATION_STORE_UNAVAILABLE', decision.requiredRuleVersion);
    }
    return decision;
  }

  async function authorize(serverOperation, _clientView = undefined) {
    const operation = normalizeOperation(serverOperation, fingerprint);
    const previous = locks.get(operation.operationId) || Promise.resolve();
    const run = previous.then(async () => {
      try {
        if (transactional) {
          return await repository.transaction(
            store => evaluate(operation, store, true),
            { operationId: operation.operationId }
          );
        }
        return await evaluate(operation, repository, false);
      } catch {
        return unknownFor(operation);
      }
    });
    const settled = run.then(() => undefined, () => undefined);
    locks.set(operation.operationId, settled);
    try {
      return await run;
    } finally {
      if (locks.get(operation.operationId) === settled) locks.delete(operation.operationId);
    }
  }

  async function authorizeInTransaction(serverOperation, store) {
    for (const method of ['listRules', 'findProofs', 'getOperation', 'saveOperation']) {
      assert(store && typeof store[method] === 'function', `store.${method} is required`);
    }
    const operation = normalizeOperation(serverOperation, fingerprint);
    return evaluate(operation, store, true);
  }

  async function getOperationIntent(operationId) {
    assertId(operationId, 'operationId');
    const operation = await repository.getOperation(operationId);
    return operation ? deepFreeze(clone(operation)) : null;
  }

  return { authorize, authorizeInTransaction, getOperationIntent };
}

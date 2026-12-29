import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import {
  DECISION_STATES,
  createDecisionEngine,
  createMemoryRepository
} from '../src/p9-decision-engine.js';

const accountId = '11111111-1111-4111-8111-111111111111';
const otherAccountId = '44444444-4444-4444-8444-444444444444';
const profileId = '33333333-3333-4333-8333-333333333333';
const subject = { accountId, profileId };
const operationType = 'synthetic.operation';
const ruleId = 'synthetic-rule';

function makeRule({
  version = 1,
  required = true,
  status = 'current',
  id = ruleId,
  type = operationType
} = {}) {
  return { ruleId: id, operationType: type, version, required, status };
}

function makeProof({
  state = 'granted',
  version = 1,
  id = `synthetic-proof-${state}-${version}`,
  scope = subject,
  type = operationType,
  rule = ruleId,
  valid = true
} = {}) {
  return {
    proofId: id,
    operationType: type,
    subject: scope,
    ruleId: rule,
    ruleVersion: version,
    valid,
    state
  };
}

function makeOperation(overrides = {}) {
  return {
    operationId: 'synthetic-operation-1',
    operationType,
    subject,
    ruleId,
    ruleVersion: 1,
    content: { lesson: 'synthetic-lesson', position: 1 },
    ...overrides
  };
}

function assertLinked(decision, operation = makeOperation()) {
  assert.equal(decision.authority, 'server');
  assert.equal(decision.operationId, operation.operationId);
  assert.equal(decision.operationType, operation.operationType);
  assert.deepEqual(decision.subject, operation.subject);
  assert.equal(decision.ruleId, operation.ruleId);
  assert.equal(decision.ruleVersion, operation.ruleVersion);
  assert.match(decision.contentHash, /^[a-f0-9]{64}$/);
}

function assertRefused(decision, state, reasonCode) {
  assert.equal(decision.state, state);
  assert.equal(decision.allowed, false);
  assert.equal(decision.reasonCode, reasonCode);
}

function createMutableRepository({ rules = [], proofs = [] } = {}) {
  const memory = createMemoryRepository({ rules, proofs });
  let currentRules = structuredClone(rules);
  let currentProofs = structuredClone(proofs);
  return {
    async listRules({ ruleId: requestedRule, operationType: requestedType }) {
      return structuredClone(currentRules.filter(rule => (
        rule?.ruleId === requestedRule && rule?.operationType === requestedType
      )));
    },
    async findProofs(criteria) {
      return createMemoryRepository({ proofs: currentProofs }).findProofs(criteria);
    },
    getOperation: operationId => memory.getOperation(operationId),
    saveOperation: (operationId, operation) => memory.saveOperation(operationId, operation),
    countOperations: () => memory.countOperations(),
    setRules(next) {
      currentRules = structuredClone(next);
    },
    setProofs(next) {
      currentProofs = structuredClone(next);
    }
  };
}

function createDelayedRepository(repository) {
  const wait = () => new Promise(resolve => setTimeout(resolve, 2));
  return {
    async listRules(criteria) {
      await wait();
      return repository.listRules(criteria);
    },
    async findProofs(criteria) {
      await wait();
      return repository.findProofs(criteria);
    },
    async getOperation(operationId) {
      await wait();
      return repository.getOperation(operationId);
    },
    async saveOperation(operationId, operation) {
      await wait();
      return repository.saveOperation(operationId, operation);
    },
    countOperations: () => repository.countOperations()
  };
}

test('P9-R6-B expose exactement les huit états et reste not_configuré par défaut', async () => {
  assert.deepEqual([...DECISION_STATES].sort(), [
    'denied',
    'granted',
    'not_configured',
    'not_required',
    'required',
    'stale',
    'unknown',
    'withdrawn'
  ]);
  const repository = createMemoryRepository({ proofs: [makeProof()] });
  const engine = createDecisionEngine({ repository });
  const operation = makeOperation();
  const decision = await engine.authorize(operation, {
    state: 'granted',
    allowed: true,
    ruleVersion: 999,
    proof: makeProof()
  });
  assertRefused(decision, 'not_configured', 'P9_RULE_NOT_CONFIGURED');
  assert.notEqual(decision.state, 'not_required');
  assertLinked(decision, operation);
  assert.equal(decision.requiredRuleVersion, null);
  assert.equal(await repository.countOperations(), 1);
  const intent = await engine.getOperationIntent(operation.operationId);
  assert.deepEqual(intent.initialDecision, decision);
});

test('P9-R6-B not_required exige une règle courante explicite required false', async () => {
  const memory = createMemoryRepository({ rules: [makeRule({ required: false })] });
  let proofReads = 0;
  const repository = {
    ...memory,
    async findProofs(criteria) {
      proofReads += 1;
      return memory.findProofs(criteria);
    }
  };
  const engine = createDecisionEngine({ repository });
  const decision = await engine.authorize(makeOperation());
  assert.equal(decision.state, 'not_required');
  assert.equal(decision.allowed, true);
  assert.equal(decision.reasonCode, 'P9_NOT_REQUIRED_BY_VERSIONED_RULE');
  assert.equal(decision.requiredRuleVersion, 1);
  assert.equal(proofReads, 1);
});

test('P9-R6-B une règle required sans preuve donne required', async () => {
  const engine = createDecisionEngine({
    repository: createMemoryRepository({ rules: [makeRule()] })
  });
  const decision = await engine.authorize(makeOperation());
  assertRefused(decision, 'required', 'P9_AUTHORIZATION_REQUIRED');
  assert.equal(decision.requiredRuleVersion, 1);
});

test('P9-R6-B une preuve serveur exacte et valide donne granted', async () => {
  const engine = createDecisionEngine({
    repository: createMemoryRepository({ rules: [makeRule()], proofs: [makeProof()] })
  });
  const operation = makeOperation();
  const decision = await engine.authorize(operation);
  assert.equal(decision.state, 'granted');
  assert.equal(decision.allowed, true);
  assert.equal(decision.reasonCode, 'P9_AUTHORIZATION_GRANTED');
  assert.equal(decision.requiredRuleVersion, 1);
  assertLinked(decision, operation);
  assert.equal(Object.hasOwn(decision, 'proof'), false);
  assert.equal(Object.hasOwn(decision, 'evidence'), false);
});

test('P9-R6-B denied et withdrawn refusent toujours', async () => {
  for (const state of ['denied', 'withdrawn']) {
    const engine = createDecisionEngine({
      repository: createMemoryRepository({
        rules: [makeRule()],
        proofs: [makeProof({ state })]
      })
    });
    const decision = await engine.authorize(makeOperation());
    assertRefused(
      decision,
      state,
      state === 'denied' ? 'P9_AUTHORIZATION_DENIED' : 'P9_AUTHORIZATION_WITHDRAWN'
    );
  }
});

test('P9-R6-B not_required ne neutralise ni refus, ni retrait, ni preuve obsolète ou invalide', async () => {
  const cases = [
    {
      proof: makeProof({ state: 'denied', version: 2 }),
      state: 'denied',
      reason: 'P9_AUTHORIZATION_DENIED'
    },
    {
      proof: makeProof({ state: 'withdrawn', version: 2 }),
      state: 'withdrawn',
      reason: 'P9_AUTHORIZATION_WITHDRAWN'
    },
    {
      proof: makeProof({ version: 0 }),
      state: 'required',
      reason: 'P9_PROOF_INVALID'
    },
    {
      proof: makeProof({ valid: false, version: 2 }),
      state: 'required',
      reason: 'P9_PROOF_INVALID'
    }
  ];
  for (let index = 0; index < cases.length; index += 1) {
    const item = cases[index];
    const engine = createDecisionEngine({
      repository: createMemoryRepository({
        rules: [makeRule({ required: false, version: 2 })],
        proofs: [item.proof]
      })
    });
    const decision = await engine.authorize(makeOperation({
      operationId: `synthetic-operation-not-required-closed-${index}`,
      ruleVersion: 2
    }));
    assertRefused(decision, item.state, item.reason);
  }

  const staleEngine = createDecisionEngine({
    repository: createMemoryRepository({
      rules: [makeRule({ required: false, version: 2 })],
      proofs: [makeProof({ version: 1 })]
    })
  });
  const stale = await staleEngine.authorize(makeOperation({
    operationId: 'synthetic-operation-not-required-stale',
    ruleVersion: 2
  }));
  assertRefused(stale, 'stale', 'P9_PROOF_VERSION_CHANGED');
});

test('P9-R6-B une ancienne version de règle est stale, y compris si elle était not_required', async () => {
  const repository = createMemoryRepository({
    rules: [
      makeRule({ version: 1, required: false, status: 'retired' }),
      makeRule({ version: 2, required: true })
    ],
    proofs: [makeProof({ version: 1 })]
  });
  const engine = createDecisionEngine({ repository });
  const decision = await engine.authorize(makeOperation({ ruleVersion: 1 }));
  assertRefused(decision, 'stale', 'P9_RULE_VERSION_CHANGED');
  assert.equal(decision.requiredRuleVersion, 2);
  assert.notEqual(decision.state, 'not_required');

  const missing = await engine.authorize(makeOperation({
    operationId: 'synthetic-operation-missing-version',
    ruleVersion: 99
  }));
  assertRefused(missing, 'stale', 'P9_RULE_VERSION_CHANGED');
  assert.equal(missing.requiredRuleVersion, 2);
});

test('P9-R6-B une preuve d’une ancienne version est stale', async () => {
  const engine = createDecisionEngine({
    repository: createMemoryRepository({
      rules: [makeRule({ version: 2 })],
      proofs: [makeProof({ version: 1 })]
    })
  });
  const decision = await engine.authorize(makeOperation({ ruleVersion: 2 }));
  assertRefused(decision, 'stale', 'P9_PROOF_VERSION_CHANGED');
  assert.equal(decision.requiredRuleVersion, 2);
});

test('P9-R6-B les pannes de repository produisent unknown sans fuiter le détail', async () => {
  const secret = 'synthetic-secret-detail';
  const base = createMemoryRepository({ rules: [makeRule()], proofs: [makeProof()] });
  const cases = [
    {
      operation: makeOperation({ operationId: 'synthetic-operation-rules-down' }),
      repository: { ...base, listRules: async () => { throw new Error(secret); } }
    },
    {
      operation: makeOperation({ operationId: 'synthetic-operation-proofs-down' }),
      repository: { ...base, findProofs: async () => { throw new Error(secret); } }
    },
    {
      operation: makeOperation({ operationId: 'synthetic-operation-store-down' }),
      repository: { ...base, getOperation: async () => { throw new Error(secret); } }
    }
  ];
  for (const item of cases) {
    const engine = createDecisionEngine({ repository: item.repository });
    const decision = await engine.authorize(item.operation);
    assertRefused(decision, 'unknown', 'P9_AUTHORIZATION_UNKNOWN');
    assert.equal(JSON.stringify(decision).includes(secret), false);
  }
});

test('P9-R6-B un grant non persisté devient unknown si le save échoue', async () => {
  const memory = createMemoryRepository({ rules: [makeRule()], proofs: [makeProof()] });
  const repository = {
    ...memory,
    saveOperation: async () => { throw new Error('synthetic save failure'); }
  };
  const engine = createDecisionEngine({ repository });
  const decision = await engine.authorize(makeOperation());
  assertRefused(decision, 'unknown', 'P9_OPERATION_STORE_UNAVAILABLE');
  assert.equal(decision.requiredRuleVersion, 1);
  assert.equal(await memory.countOperations(), 0);
});

test('P9-R6-B les configurations ambiguës ou malformées sont unknown', async () => {
  const cases = [
    [makeRule({ version: 1 }), makeRule({ version: 2 })],
    [{ ...makeRule(), required: 'yes' }],
    [{ ...makeRule(), status: 'active' }]
  ];
  for (let index = 0; index < cases.length; index += 1) {
    const engine = createDecisionEngine({
      repository: createMemoryRepository({ rules: cases[index], proofs: [makeProof()] })
    });
    const decision = await engine.authorize(makeOperation({
      operationId: `synthetic-operation-invalid-rule-${index}`
    }));
    assertRefused(decision, 'unknown', 'P9_RULE_CONFIGURATION_UNKNOWN');
  }
  const memory = createMemoryRepository({ rules: [makeRule()] });
  const engine = createDecisionEngine({
    repository: { ...memory, listRules: async () => ({ invalid: true }) }
  });
  const decision = await engine.authorize(makeOperation({ operationId: 'synthetic-operation-invalid-list' }));
  assertRefused(decision, 'unknown', 'P9_RULE_CONFIGURATION_UNKNOWN');
});

test('P9-R6-B les preuves absentes, invalides ou de mauvais scope ne donnent jamais granted', async () => {
  const invalidProofs = [
    makeProof({ valid: false }),
    { ...makeProof(), proofId: '' },
    { ...makeProof(), state: 'unknown' },
    makeProof({ scope: { accountId: otherAccountId, profileId } }),
    makeProof({ type: 'synthetic.other-operation' }),
    makeProof({ rule: 'synthetic-other-rule' })
  ];
  for (let index = 0; index < invalidProofs.length; index += 1) {
    const engine = createDecisionEngine({
      repository: createMemoryRepository({
        rules: [makeRule()],
        proofs: [invalidProofs[index]]
      })
    });
    const decision = await engine.authorize(makeOperation({
      operationId: `synthetic-operation-invalid-proof-${index}`
    }));
    assert.equal(decision.state, 'required');
    assert.equal(decision.allowed, false);
    assert.notEqual(decision.state, 'granted');
  }

  const memory = createMemoryRepository({ rules: [makeRule()] });
  const wrongScopeEngine = createDecisionEngine({
    repository: {
      ...memory,
      findProofs: async () => [makeProof({ scope: { accountId: otherAccountId, profileId } })]
    }
  });
  const wrongScope = await wrongScopeEngine.authorize(makeOperation({
    operationId: 'synthetic-operation-wrong-scope-proof'
  }));
  assertRefused(wrongScope, 'required', 'P9_PROOF_INVALID');
});

test('P9-R6-B plusieurs preuves courantes concurrentes sont unknown', async () => {
  const engine = createDecisionEngine({
    repository: createMemoryRepository({
      rules: [makeRule()],
      proofs: [
        makeProof({ id: 'synthetic-proof-a' }),
        makeProof({ id: 'synthetic-proof-b' })
      ]
    })
  });
  const decision = await engine.authorize(makeOperation());
  assertRefused(decision, 'unknown', 'P9_PROOF_CONFLICT');
});

test('P9-R6-B la vue client ne peut ni fabriquer ni révoquer une décision serveur', async () => {
  const requiredEngine = createDecisionEngine({
    repository: createMemoryRepository({ rules: [makeRule()] })
  });
  const operation = makeOperation();
  const required = await requiredEngine.authorize(operation, {
    state: 'granted',
    allowed: true,
    subject: { accountId: otherAccountId },
    ruleId: 'client-rule',
    ruleVersion: 999,
    contentHash: '0'.repeat(64),
    content: { forged: true },
    proof: makeProof()
  });
  assertRefused(required, 'required', 'P9_AUTHORIZATION_REQUIRED');
  assertLinked(required, operation);
  assert.notEqual(required.contentHash, '0'.repeat(64));

  const grantedEngine = createDecisionEngine({
    repository: createMemoryRepository({ rules: [makeRule()], proofs: [makeProof()] })
  });
  const granted = await grantedEngine.authorize(makeOperation(), {
    state: 'withdrawn',
    allowed: false,
    subject: { accountId: otherAccountId },
    ruleVersion: 999,
    contentHash: 'f'.repeat(64),
    proof: makeProof({ state: 'denied' })
  });
  assert.equal(granted.state, 'granted');
  assert.equal(granted.allowed, true);
  assert.equal(granted.ruleVersion, 1);
  assert.deepEqual(granted.subject, subject);
});

test('P9-R6-B le hash est canonique, calculé serveur et vérifiable', async () => {
  const engine = createDecisionEngine({
    repository: createMemoryRepository({ rules: [makeRule({ required: false })] })
  });
  const first = await engine.authorize(makeOperation({
    operationId: 'synthetic-operation-hash-a',
    content: { b: [2, 3], a: 1 }
  }));
  const second = await engine.authorize(makeOperation({
    operationId: 'synthetic-operation-hash-b',
    content: { a: 1, b: [2, 3] }
  }));
  const changed = await engine.authorize(makeOperation({
    operationId: 'synthetic-operation-hash-c',
    content: { a: 1, b: [2, 4] }
  }));
  const expected = createHash('sha256').update('{"a":1,"b":[2,3]}', 'utf8').digest('hex');
  assert.equal(first.contentHash, expected);
  assert.equal(second.contentHash, expected);
  assert.notEqual(changed.contentHash, expected);

  const verified = await engine.authorize(makeOperation({
    operationId: 'synthetic-operation-hash-verified',
    content: { b: [2, 3], a: 1 },
    contentHash: expected
  }));
  assert.equal(verified.contentHash, expected);
  await assert.rejects(engine.authorize(makeOperation({
    operationId: 'synthetic-operation-hash-mismatch',
    contentHash: '0'.repeat(64)
  })), TypeError);
});

test('P9-R6-B les entrées invalides sont rejetées avant toute persistance', async () => {
  const repository = createMemoryRepository({ rules: [makeRule()], proofs: [makeProof()] });
  const engine = createDecisionEngine({ repository });
  const cyclic = { value: 1 };
  cyclic.self = cyclic;
  const sparse = Array(1);
  const withGetter = { get value() { return 1; } };
  const missingContent = makeOperation();
  delete missingContent.content;
  const cases = [
    makeOperation({ operationId: 'bad id' }),
    makeOperation({ operationType: '' }),
    makeOperation({ ruleId: null }),
    makeOperation({ ruleVersion: 0 }),
    makeOperation({ ruleVersion: 1.5 }),
    makeOperation({ subject: {} }),
    makeOperation({ subject: { accountId, role: 'child' } }),
    makeOperation({ subject: { accountId: '' } }),
    makeOperation({ content: undefined }),
    makeOperation({ content: Number.NaN }),
    makeOperation({ content: 1n }),
    makeOperation({ content: new Date(0) }),
    makeOperation({ content: withGetter }),
    makeOperation({ content: sparse }),
    makeOperation({ content: cyclic }),
    missingContent
  ];
  for (const operation of cases) {
    await assert.rejects(engine.authorize(operation), TypeError);
  }
  assert.equal(await repository.countOperations(), 0);
});

test('P9-R6-B les rejeux identiques sont idempotents et canoniques', async () => {
  const repository = createMemoryRepository({ rules: [makeRule()], proofs: [makeProof()] });
  const engine = createDecisionEngine({ repository });
  const first = await engine.authorize(makeOperation({ content: { a: 1, b: 2 } }));
  const second = await engine.authorize(makeOperation({ content: { b: 2, a: 1 } }));
  const third = await engine.authorize(makeOperation({ content: { a: 1, b: 2 } }));
  assert.deepEqual(second, first);
  assert.deepEqual(third, first);
  assert.equal(await repository.countOperations(), 1);
});

test('P9-R6-B chaque conflit operationId est refusé sans écraser l’original', async () => {
  const cases = [
    {
      reason: 'P9_OPERATION_CONFLICT_CONTENT',
      operation: makeOperation({ content: { lesson: 'changed', position: 1 } })
    },
    {
      reason: 'P9_OPERATION_CONFLICT_SCOPE',
      operation: makeOperation({ subject: { accountId: otherAccountId, profileId } })
    },
    {
      reason: 'P9_OPERATION_CONFLICT_TYPE',
      operation: makeOperation({ operationType: 'synthetic.other-operation' })
    },
    {
      reason: 'P9_OPERATION_CONFLICT_RULE',
      operation: makeOperation({ ruleId: 'synthetic-other-rule' })
    },
    {
      reason: 'P9_OPERATION_CONFLICT_VERSION',
      operation: makeOperation({ ruleVersion: 2 })
    }
  ];
  for (const item of cases) {
    const repository = createMemoryRepository({ rules: [makeRule()], proofs: [makeProof()] });
    const engine = createDecisionEngine({ repository });
    const original = await engine.authorize(makeOperation());
    assert.equal(original.state, 'granted');
    const before = await engine.getOperationIntent(makeOperation().operationId);
    const conflict = await engine.authorize(item.operation);
    assertRefused(conflict, 'denied', item.reason);
    const after = await engine.getOperationIntent(makeOperation().operationId);
    assert.deepEqual(after, before);
    assert.deepEqual(after.initialDecision, original);
    assert.equal(await repository.countOperations(), 1);
  }
});

test('P9-R6-B les appels concurrents identiques ne créent qu’une intention', async () => {
  const memory = createMemoryRepository({ rules: [makeRule()], proofs: [makeProof()] });
  const repository = createDelayedRepository(memory);
  const engine = createDecisionEngine({ repository });
  const decisions = await Promise.all(Array.from({ length: 8 }, () => engine.authorize(makeOperation())));
  for (const decision of decisions) {
    assert.deepEqual(decision, decisions[0]);
    assert.equal(decision.state, 'granted');
  }
  assert.equal(await memory.countOperations(), 1);
});

test('P9-R6-B un conflit concurrent ne remplace pas le premier contenu', async () => {
  const memory = createMemoryRepository({ rules: [makeRule()], proofs: [makeProof()] });
  const engine = createDecisionEngine({ repository: createDelayedRepository(memory) });
  const firstPromise = engine.authorize(makeOperation({ content: { version: 'first' } }));
  const secondPromise = engine.authorize(makeOperation({ content: { version: 'second' } }));
  const [first, second] = await Promise.all([firstPromise, secondPromise]);
  assert.equal(first.state, 'granted');
  assertRefused(second, 'denied', 'P9_OPERATION_CONFLICT_CONTENT');
  assert.equal(await memory.countOperations(), 1);
  const intent = await engine.getOperationIntent(makeOperation().operationId);
  assert.equal(intent.contentHash, first.contentHash);
  assert.notEqual(intent.contentHash, second.contentHash);
});

test('P9-R6-B un grant initial est réévalué et devient stale ou not_configuré', async () => {
  const repository = createMutableRepository({ rules: [makeRule()], proofs: [makeProof()] });
  const engine = createDecisionEngine({ repository });
  const operation = makeOperation();
  const initial = await engine.authorize(operation);
  assert.equal(initial.state, 'granted');

  repository.setRules([]);
  const removed = await engine.authorize(operation);
  assertRefused(removed, 'not_configured', 'P9_RULE_NOT_CONFIGURED');

  repository.setRules([
    makeRule({ version: 1, status: 'retired' }),
    makeRule({ version: 2 })
  ]);
  const stale = await engine.authorize(operation);
  assertRefused(stale, 'stale', 'P9_RULE_VERSION_CHANGED');
  assert.equal(stale.requiredRuleVersion, 2);

  const intent = await engine.getOperationIntent(operation.operationId);
  assert.deepEqual(intent.initialDecision, initial);
  assert.equal(intent.requiredRuleVersion, 1);
  assert.equal(await repository.countOperations(), 1);
});

test('P9-R6-B un retrait ultérieur bloque le rejeu sans réécrire l’historique initial', async () => {
  const repository = createMutableRepository({ rules: [makeRule()], proofs: [makeProof()] });
  const engine = createDecisionEngine({ repository });
  const operation = makeOperation();
  const initial = await engine.authorize(operation);
  assert.equal(initial.state, 'granted');
  repository.setProofs([makeProof({ state: 'withdrawn' })]);
  const withdrawn = await engine.authorize(operation);
  assertRefused(withdrawn, 'withdrawn', 'P9_AUTHORIZATION_WITHDRAWN');
  const intent = await engine.getOperationIntent(operation.operationId);
  assert.deepEqual(intent.initialDecision, initial);
});

test('P9-R6-B une preuve arrivée après required est réévaluée sans dupliquer l’opération', async () => {
  const repository = createMutableRepository({ rules: [makeRule()] });
  const engine = createDecisionEngine({ repository });
  const operation = makeOperation();
  const initial = await engine.authorize(operation);
  assertRefused(initial, 'required', 'P9_AUTHORIZATION_REQUIRED');
  repository.setProofs([makeProof()]);
  const current = await engine.authorize(operation);
  assert.equal(current.state, 'granted');
  assert.equal(current.allowed, true);
  assert.equal(await repository.countOperations(), 1);
  const intent = await engine.getOperationIntent(operation.operationId);
  assert.deepEqual(intent.initialDecision, initial);
});

test('P9-R6-B les intentions retournées sont gelées et protégées contre mutation', async () => {
  const repository = createMemoryRepository({ rules: [makeRule()], proofs: [makeProof()] });
  const engine = createDecisionEngine({ repository });
  await engine.authorize(makeOperation());
  const intent = await engine.getOperationIntent(makeOperation().operationId);
  assert.equal(Object.isFrozen(intent), true);
  assert.equal(Object.isFrozen(intent.subject), true);
  assert.equal(Object.isFrozen(intent.initialDecision), true);
  assert.throws(() => { intent.subject.accountId = otherAccountId; }, TypeError);
  const fresh = await engine.getOperationIntent(makeOperation().operationId);
  assert.deepEqual(fresh.subject, subject);
  assert.equal(fresh.subject.accountId, accountId);
});

test('P9-R6-B1 la transaction mémoire est atomique et un rollback ne laisse aucune intention', async () => {
  let shouldFail = true;
  let beforeCommitCalls = 0;
  const repository = createMemoryRepository({
    rules: [makeRule()],
    proofs: [makeProof()],
    beforeCommit: async () => {
      beforeCommitCalls += 1;
      if (shouldFail) throw new Error('synthetic rollback');
    }
  });
  const engine = createDecisionEngine({ repository });
  const operation = makeOperation({ operationId: 'synthetic-operation-memory-rollback' });
  const refused = await engine.authorize(operation);
  assertRefused(refused, 'unknown', 'P9_AUTHORIZATION_UNKNOWN');
  assert.equal(await repository.countOperations(), 0);
  assert.equal(beforeCommitCalls, 1);
  shouldFail = false;
  const granted = await engine.authorize(operation);
  assert.equal(granted.state, 'granted');
  assert.equal(await repository.countOperations(), 1);
  assert.equal(beforeCommitCalls, 2);
});

test('P9-R6-B1 deux moteurs partageant le repository mémoire ne dupliquent pas une intention', async () => {
  const repository = createMemoryRepository({ rules: [makeRule()], proofs: [makeProof()] });
  const firstEngine = createDecisionEngine({ repository });
  const secondEngine = createDecisionEngine({ repository });
  const operation = makeOperation({ operationId: 'synthetic-operation-memory-shared' });
  const [first, second] = await Promise.all([
    firstEngine.authorize(operation),
    secondEngine.authorize(operation)
  ]);
  assert.equal(first.state, 'granted');
  assert.deepEqual(second, first);
  assert.equal(await repository.countOperations(), 1);
});

test('P9-R6-B1 la transaction mémoire préserve le premier hash lors d’un conflit inter-moteurs', async () => {
  const repository = createMemoryRepository({ rules: [makeRule()], proofs: [makeProof()] });
  const firstEngine = createDecisionEngine({ repository });
  const secondEngine = createDecisionEngine({ repository });
  const operationId = 'synthetic-operation-memory-conflict';
  const [first, second] = await Promise.all([
    firstEngine.authorize(makeOperation({ operationId, content: { winner: 'first' } })),
    secondEngine.authorize(makeOperation({ operationId, content: { winner: 'second' } }))
  ]);
  assert.equal(first.state, 'granted');
  assertRefused(second, 'denied', 'P9_OPERATION_CONFLICT_CONTENT');
  assert.equal(await repository.countOperations(), 1);
  const intent = await firstEngine.getOperationIntent(operationId);
  assert.equal(intent.contentHash, first.contentHash);
  assert.notEqual(intent.contentHash, second.contentHash);
});

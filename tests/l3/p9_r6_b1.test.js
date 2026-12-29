import test, { after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createDatabase } from '../../backend/src/db.js';
import {
  canonicalizeDecisionJson,
  createDecisionEngine
} from '../../backend/src/p9-decision-engine.js';
import { createPostgresDecisionRepository } from '../../backend/src/p9-postgres-repository.js';

const DATABASE_URL = process.env.DATABASE_URL || '';
assert.ok(DATABASE_URL, 'DATABASE_URL is required');
const databaseUrl = new URL(DATABASE_URL);
assert.ok(['postgres:', 'postgresql:'].includes(databaseUrl.protocol), 'DATABASE_URL must use PostgreSQL');
assert.ok(['127.0.0.1', 'localhost', '::1'].includes(databaseUrl.hostname), 'DATABASE_URL must be loopback');

const admin = createDatabase(DATABASE_URL);
const operationType = 'synthetic.operation';
const ruleId = 'synthetic-rule';
const subjectA = {
  accountId: '11111111-1111-4111-8111-111111111111',
  profileId: '33333333-3333-4333-8333-333333333333'
};
const subjectB = {
  accountId: '44444444-4444-4444-8444-444444444444',
  profileId: '55555555-5555-4555-8555-555555555555'
};
const childPath = fileURLToPath(new URL('./p9-r6-b1-child.mjs', import.meta.url));

after(async () => {
  await admin.end();
});

beforeEach(async () => {
  await admin`truncate table flamquiz.p9_decision_operations, flamquiz.p9_decision_proofs, flamquiz.p9_decision_rules`;
});

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

function makeOperation(overrides = {}) {
  return {
    operationId: `synthetic-operation-${randomUUID()}`,
    operationType,
    subject: subjectA,
    ruleId,
    ruleVersion: 1,
    content: { lesson: 'synthetic-lesson', position: 1 },
    ...overrides
  };
}

async function seedRule({ version = 1, status = 'current', required = true } = {}, query = admin) {
  await query`
    insert into flamquiz.p9_decision_rules(rule_id, operation_type, version, required, status)
    values (${ruleId}, ${operationType}, ${version}, ${required}, ${status})
  `;
}

async function seedProof({
  id = `synthetic-proof-${randomUUID()}`,
  state = 'granted',
  version = 1,
  scope = subjectA
} = {}, query = admin) {
  const subjectCanonical = canonicalizeDecisionJson(scope);
  await query`
    insert into flamquiz.p9_decision_proofs(
      proof_id, operation_type, subject_canonical, rule_id, rule_version, valid, state
    ) values (
      ${id}, ${operationType}, ${subjectCanonical}, ${ruleId}, ${version}, true, ${state}
    )
  `;
}

async function operationCount(query = admin) {
  const rows = await query`select count(*) as count from flamquiz.p9_decision_operations`;
  return Number(rows[0].count);
}

async function proofCount(query = admin) {
  const rows = await query`select count(*) as count from flamquiz.p9_decision_proofs`;
  return Number(rows[0].count);
}

function createHarness(t, options = {}) {
  const sql = createDatabase(DATABASE_URL);
  const repository = createPostgresDecisionRepository({ sql, ...options });
  const engine = createDecisionEngine({ repository });
  let closed = false;
  const harness = {
    sql,
    repository,
    engine,
    async close() {
      if (closed) return;
      closed = true;
      await sql.end();
    }
  };
  t.after(() => harness.close());
  return harness;
}

function createExtraSql(t) {
  const sql = createDatabase(DATABASE_URL);
  t.after(() => sql.end());
  return sql;
}

function startChild(t, operation) {
  const child = spawn(process.execPath, [childPath, JSON.stringify(operation)], {
    env: {
      PATH: process.env.PATH || '',
      HOME: process.env.HOME || '',
      DATABASE_URL
    },
    stdio: ['ignore', 'ignore', 'ignore', 'ipc']
  });
  const ready = deferred();
  const result = deferred();
  let resultSettled = false;
  const fail = () => {
    const error = new Error('synthetic child process failure');
    ready.reject(error);
    if (!resultSettled) {
      resultSettled = true;
      result.reject(error);
    }
  };
  child.on('message', message => {
    if (message?.type === 'ready') ready.resolve();
    if (message?.type === 'result') {
      resultSettled = true;
      result.resolve(message.decision);
    }
    if (message?.type === 'error') {
      resultSettled = true;
      result.reject(new Error('synthetic child decision failure'));
    }
  });
  child.on('error', fail);
  child.on('exit', () => {
    if (!resultSettled) fail();
  });
  t.after(() => {
    if (child.exitCode === null && child.signalCode === null) child.kill();
  });
  return {
    ready: ready.promise,
    result: result.promise,
    start() {
      try {
        child.send({ type: 'start' });
      } catch {
        fail();
      }
    }
  };
}

async function runPair(t, firstOperation, secondOperation) {
  const first = startChild(t, firstOperation);
  const second = startChild(t, secondOperation);
  await Promise.all([first.ready, second.ready]);
  first.start();
  second.start();
  return Promise.all([first.result, second.result]);
}

async function runChild(t, operation) {
  const child = startChild(t, operation);
  await child.ready;
  child.start();
  return child.result;
}

test('P9-R6-B1 L3 default not_configured and technical tables are closed by RLS/privileges', async t => {
  const harness = createHarness(t);
  const decision = await harness.engine.authorize(makeOperation());
  assert.equal(decision.state, 'not_configured');
  assert.equal(decision.allowed, false);
  assert.equal(await operationCount(), 1);
  const rows = await admin`
    select c.relname, c.relrowsecurity,
      has_table_privilege('anon', c.oid, 'SELECT') as anon_select,
      has_table_privilege('authenticated', c.oid, 'SELECT') as authenticated_select,
      has_table_privilege('public', c.oid, 'SELECT') as public_select
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'flamquiz'
      and c.relname in (
        'p9_decision_rules', 'p9_decision_proofs', 'p9_decision_operations'
      )
    order by c.relname
  `;
  assert.equal(rows.length, 3);
  for (const row of rows) {
    assert.equal(row.relrowsecurity, true, row.relname);
    assert.equal(row.anon_select, false, row.relname);
    assert.equal(row.authenticated_select, false, row.relname);
    assert.equal(row.public_select, false, row.relname);
  }
});

test('P9-R6-B1 L3 process restart preserves intent and replay reevaluates the current rule', { timeout: 20000 }, async t => {
  await seedRule({ version: 1, status: 'current' });
  await seedRule({ version: 2, status: 'retired' });
  await seedProof({ version: 1 });
  const operation = makeOperation();
  const initial = await runChild(t, operation);
  assert.equal(initial.state, 'granted');

  const reader = createHarness(t);
  const persisted = await reader.engine.getOperationIntent(operation.operationId);
  assert.equal(persisted.contentHash, initial.contentHash);
  assert.equal(persisted.initialDecision.state, 'granted');
  await admin.begin(async tx => {
    await tx`update flamquiz.p9_decision_rules set status = 'retired' where version = 1`;
    await tx`update flamquiz.p9_decision_rules set status = 'current' where version = 2`;
  });
  const replay = await runChild(t, operation);
  assert.equal(replay.state, 'stale');
  assert.equal(replay.allowed, false);
  assert.equal(replay.requiredRuleVersion, 2);
  assert.equal(await operationCount(), 1);
  const afterReplay = await reader.engine.getOperationIntent(operation.operationId);
  assert.equal(afterReplay.initialDecision.state, 'granted');
});

test('P9-R6-B1 L3 two processes with the same operationId/hash durably store one intent', { timeout: 20000 }, async t => {
  await seedRule();
  await seedProof();
  const operation = makeOperation();
  const [first, second] = await runPair(t, operation, operation);
  assert.equal(first.state, 'granted');
  assert.deepEqual(second, first);
  assert.equal(await operationCount(), 1);
  const rows = await admin`
    select content_hash as "contentHash" from flamquiz.p9_decision_operations
    where operation_id = ${operation.operationId}
  `;
  assert.equal(rows.length, 1);
  assert.equal(rows[0].contentHash, first.contentHash);
});

test('P9-R6-B1 L3 two processes with different hashes conflict without overwrite or loss', { timeout: 20000 }, async t => {
  await seedRule();
  await seedProof();
  const operationId = `synthetic-operation-${randomUUID()}`;
  const firstOperation = makeOperation({ operationId, content: { winner: 'first' } });
  const secondOperation = makeOperation({ operationId, content: { winner: 'second' } });
  const decisions = await runPair(t, firstOperation, secondOperation);
  const granted = decisions.find(decision => decision.state === 'granted');
  const conflict = decisions.find(decision => decision.state === 'denied');
  assert.ok(granted, 'one concurrent decision must win');
  assert.ok(conflict, 'the other concurrent decision must conflict');
  assert.equal(conflict.allowed, false);
  assert.equal(conflict.reasonCode, 'P9_OPERATION_CONFLICT_CONTENT');
  assert.equal(await operationCount(), 1);
  const rows = await admin`
    select content_hash as "contentHash" from flamquiz.p9_decision_operations
    where operation_id = ${operationId}
  `;
  assert.equal(rows.length, 1);
  assert.equal(rows[0].contentHash, granted.contentHash);
  assert.notEqual(rows[0].contentHash, conflict.contentHash);
  await assert.rejects(admin`
    update flamquiz.p9_decision_operations
    set content_hash = ${conflict.contentHash}
    where operation_id = ${operationId}
  `, error => error.code === '55000');
  const afterRejectedUpdate = await admin`
    select content_hash as "contentHash" from flamquiz.p9_decision_operations
    where operation_id = ${operationId}
  `;
  assert.equal(afterRejectedUpdate[0].contentHash, granted.contentHash);
});

test('P9-R6-B1 L3 two decisions concurrent with a rule change cannot use the retired version', { timeout: 20000 }, async t => {
  await seedRule({ version: 1, status: 'current' });
  await seedRule({ version: 2, status: 'retired' });
  await seedProof({ version: 1 });
  const ruleSql = createExtraSql(t);
  const updated = deferred();
  const release = deferred();
  const change = ruleSql.begin(async tx => {
    await tx`set transaction isolation level serializable`;
    await tx`update flamquiz.p9_decision_rules set status = 'retired' where version = 1`;
    await tx`update flamquiz.p9_decision_rules set status = 'current' where version = 2`;
    updated.resolve();
    await release.promise;
  });
  await updated.promise;
  const firstHarness = createHarness(t);
  const secondHarness = createHarness(t);
  const firstPending = firstHarness.engine.authorize(makeOperation({ ruleVersion: 1 }));
  const secondPending = secondHarness.engine.authorize(makeOperation({ ruleVersion: 1 }));
  await new Promise(resolve => setTimeout(resolve, 100));
  release.resolve();
  await change;
  const decisions = await Promise.all([firstPending, secondPending]);
  for (const decision of decisions) {
    assert.equal(decision.state, 'stale');
    assert.equal(decision.allowed, false);
    assert.equal(decision.requiredRuleVersion, 2);
  }
  assert.equal(await operationCount(), 2);
});

test('P9-R6-B1 L3 concurrent contradictory proofs are rejected by uniqueness and never ambiguous', { timeout: 20000 }, async t => {
  await seedRule();
  const otherSql = createExtraSql(t);
  const results = await Promise.allSettled([
    seedProof({ id: 'synthetic-proof-granted-race', state: 'granted' }, admin),
    seedProof({ id: 'synthetic-proof-denied-race', state: 'denied' }, otherSql)
  ]);
  assert.equal(results.filter(result => result.status === 'fulfilled').length, 1);
  const rejected = results.find(result => result.status === 'rejected');
  assert.ok(rejected);
  assert.equal(rejected.reason.code, '23505');
  assert.equal(await proofCount(), 1);
  const rows = await admin`select state from flamquiz.p9_decision_proofs`;
  assert.equal(rows.length, 1);
  const harness = createHarness(t);
  const decision = await harness.engine.authorize(makeOperation());
  if (rows[0].state === 'granted') {
    assert.equal(decision.state, 'granted');
    assert.equal(decision.allowed, true);
  } else {
    assert.equal(rows[0].state, 'denied');
    assert.equal(decision.state, 'denied');
    assert.equal(decision.allowed, false);
  }
  assert.notEqual(decision.state, 'unknown');
  assert.equal(await operationCount(), 1);
});

test('P9-R6-B1 L3 injected failure after intent insert rolls back completely', async t => {
  await seedRule();
  await seedProof();
  let shouldFail = true;
  let visibleDuringHook = -1;
  const harness = createHarness(t, {
    beforeCommit: async () => {
      visibleDuringHook = await operationCount(admin);
      if (shouldFail) throw new Error('synthetic-secret-detail');
    }
  });
  const operation = makeOperation();
  const refused = await harness.engine.authorize(operation);
  assert.equal(refused.state, 'unknown');
  assert.equal(refused.allowed, false);
  assert.equal(JSON.stringify(refused).includes('synthetic-secret-detail'), false);
  assert.equal(visibleDuringHook, 0);
  assert.equal(await operationCount(), 0);
  shouldFail = false;
  const granted = await harness.engine.authorize(operation);
  assert.equal(granted.state, 'granted');
  assert.equal(await operationCount(), 1);
});

test('P9-R6-B1 L3 real PostgreSQL connection refusal is fail-closed and sanitized', async t => {
  const sql = createDatabase('postgresql://postgres@127.0.0.1:1/postgres?connect_timeout=1');
  t.after(() => sql.end().catch(() => {}));
  const repository = createPostgresDecisionRepository({ sql, retryLimit: 0 });
  const engine = createDecisionEngine({ repository });
  const decision = await engine.authorize(makeOperation());
  assert.equal(decision.state, 'unknown');
  assert.equal(decision.allowed, false);
  assert.equal(decision.reasonCode, 'P9_AUTHORIZATION_UNKNOWN');
  assert.equal(JSON.stringify(decision).includes('ECONNREFUSED'), false);
  assert.equal(await operationCount(), 0);
});

test('P9-R6-B1 L3 proofs and intents remain isolated between subjects and scopes', async t => {
  await seedRule();
  await seedProof({ scope: subjectA });
  const harness = createHarness(t);
  const firstOperation = makeOperation({ subject: subjectA });
  const secondOperation = makeOperation({ subject: subjectB });
  const first = await harness.engine.authorize(firstOperation);
  const second = await harness.engine.authorize(secondOperation);
  assert.equal(first.state, 'granted');
  assert.equal(second.state, 'required');
  assert.equal(second.allowed, false);
  assert.equal(await operationCount(), 2);
  const conflict = await harness.engine.authorize(makeOperation({
    operationId: firstOperation.operationId,
    subject: subjectB
  }));
  assert.equal(conflict.state, 'denied');
  assert.equal(conflict.reasonCode, 'P9_OPERATION_CONFLICT_SCOPE');
  assert.equal(await operationCount(), 2);
  const intent = await harness.engine.getOperationIntent(firstOperation.operationId);
  assert.deepEqual(intent.subject, subjectA);
});

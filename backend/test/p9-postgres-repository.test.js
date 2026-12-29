import test from 'node:test';
import assert from 'node:assert/strict';
import { createDecisionEngine } from '../src/p9-decision-engine.js';
import { createPostgresDecisionRepository } from '../src/p9-postgres-repository.js';

const operationId = 'synthetic-operation';
const operationType = 'synthetic.operation';
const ruleId = 'synthetic-rule';
const subject = { accountId: '11111111-1111-4111-8111-111111111111' };
const contentHash = 'a'.repeat(64);

function fakeSql(handler = () => [], events = []) {
  function makeQuery(context) {
    const query = (strings, ...values) => {
      const event = {
        type: 'query',
        context,
        text: strings.join(' ').replace(/\s+/g, ' ').trim(),
        values
      };
      events.push(event);
      return handler(event);
    };
    query.json = value => ({ json: value });
    return query;
  }
  const sql = makeQuery('direct');
  sql.begin = async callback => {
    events.push({ type: 'begin' });
    const tx = makeQuery('tx');
    try {
      const result = await callback(tx);
      events.push({ type: 'commit' });
      return result;
    } catch (error) {
      events.push({ type: 'rollback' });
      throw error;
    }
  };
  return sql;
}

function makeIntent() {
  const initialDecision = {
    authority: 'server',
    operationId,
    operationType,
    subject,
    ruleId,
    ruleVersion: 1,
    requiredRuleVersion: 1,
    contentHash,
    state: 'granted',
    allowed: true,
    reasonCode: 'P9_AUTHORIZATION_GRANTED'
  };
  return {
    operationId,
    operationType,
    subject,
    ruleId,
    ruleVersion: 1,
    requiredRuleVersion: 1,
    contentHash,
    initialDecision
  };
}

function makeOperation() {
  return {
    operationId,
    operationType,
    subject,
    ruleId,
    ruleVersion: 1,
    content: { synthetic: true }
  };
}

test('P9-R6-B1 L1 une décision utilise une transaction serializable et le même tx jusqu’au commit', async () => {
  const events = [];
  const sql = fakeSql(() => [], events);
  const repository = createPostgresDecisionRepository({
    sql,
    beforeCommit: async () => { events.push({ type: 'beforeCommit' }); }
  });
  const result = await repository.transaction(async store => {
    events.push({ type: 'callback' });
    await store.listRules({ ruleId, operationType });
    await store.findProofs({
      operationType,
      ruleId,
      subjectCanonical: JSON.stringify(subject)
    });
    await store.getOperation(operationId);
    await store.saveOperation(operationId, makeIntent());
    return 'ok';
  }, { operationId });
  assert.equal(result, 'ok');
  assert.equal(events.filter(event => event.type === 'begin').length, 1);
  assert.equal(events.filter(event => event.type === 'commit').length, 1);
  assert.equal(events.filter(event => event.type === 'rollback').length, 0);
  const queries = events.filter(event => event.type === 'query');
  assert.match(queries[0].text, /^set transaction isolation level serializable$/);
  assert.match(queries[1].text, /pg_advisory_xact_lock/);
  assert.equal(queries[1].values[0], operationId);
  assert.equal(queries.some(query => query.context === 'direct'), false);
  assert.equal(queries.some(query => query.text.includes('for share')), true);
  assert.equal(queries.some(query => query.text.startsWith('insert into flamquiz.p9_decision_operations')), true);
  const callbackIndex = events.findIndex(event => event.type === 'callback');
  const beforeCommitIndex = events.findIndex(event => event.type === 'beforeCommit');
  const commitIndex = events.findIndex(event => event.type === 'commit');
  assert.ok(callbackIndex < beforeCommitIndex && beforeCommitIndex < commitIndex);
});

test('P9-R6-B1 L1 les conflits serializable, deadlock et unicité sont réessayés avec borne', async () => {
  const events = [];
  const sql = fakeSql(() => [], events);
  let begins = 0;
  let callbacks = 0;
  sql.begin = async callback => {
    begins += 1;
    if (begins <= 3) {
      const error = new Error('synthetic retry');
      error.code = ['40001', '40P01', '23505'][begins - 1];
      throw error;
    }
    return callback(sql);
  };
  const repository = createPostgresDecisionRepository({ sql, retryLimit: 3 });
  const result = await repository.transaction(async () => {
    callbacks += 1;
    return 'ok';
  }, { operationId });
  assert.equal(result, 'ok');
  assert.equal(begins, 4);
  assert.equal(callbacks, 1);
});

test('P9-R6-B1 L1 une erreur avant commit provoque le rollback sans retry implicite', async () => {
  const events = [];
  const sql = fakeSql(() => [], events);
  const repository = createPostgresDecisionRepository({
    sql,
    beforeCommit: async () => { throw new Error('synthetic rollback'); }
  });
  await assert.rejects(repository.transaction(async () => 'ok', { operationId }), /synthetic rollback/);
  assert.equal(events.filter(event => event.type === 'begin').length, 1);
  assert.equal(events.filter(event => event.type === 'rollback').length, 1);
  assert.equal(events.filter(event => event.type === 'commit').length, 0);
});

test('P9-R6-B1 L1 une erreur SQL non retryable est propagée sans nouvelle transaction', async () => {
  const events = [];
  const sql = fakeSql(event => {
    if (event.text.startsWith('set transaction')) {
      const error = new Error('synthetic SQL failure');
      error.code = 'XX000';
      throw error;
    }
    return [];
  }, events);
  let begins = 0;
  const begin = sql.begin;
  sql.begin = async callback => {
    begins += 1;
    return begin(callback);
  };
  const repository = createPostgresDecisionRepository({ sql, retryLimit: 3 });
  await assert.rejects(repository.transaction(async () => 'ok', { operationId }), error => error.code === 'XX000');
  assert.equal(begins, 1);
});

test('P9-R6-B1 L1 PostgreSQL indisponible donne unknown sans détail interne', async () => {
  const sql = fakeSql();
  sql.begin = async () => { throw new Error('synthetic-secret-detail'); };
  const repository = createPostgresDecisionRepository({ sql, retryLimit: 0 });
  const engine = createDecisionEngine({ repository });
  const decision = await engine.authorize(makeOperation());
  assert.equal(decision.state, 'unknown');
  assert.equal(decision.allowed, false);
  assert.equal(decision.reasonCode, 'P9_AUTHORIZATION_UNKNOWN');
  assert.equal(JSON.stringify(decision).includes('synthetic-secret-detail'), false);
});

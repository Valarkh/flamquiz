import assert from 'node:assert/strict';
import test from 'node:test';
import { createHash, randomUUID } from 'node:crypto';
import {
  createAiGenerationService,
  generationDecisionContent,
  generationReadDecisionContent,
  prepareGenerationRequest
} from '../src/ai-generations.js';
import { P9_OPERATION_RULE_IDS, createP9AuthorizationService } from '../src/p9-authorization.js';
import { createDecisionEngine, createMemoryRepository } from '../src/p9-decision-engine.js';

const ACCOUNT = '11111111-1111-4111-8111-111111111111';
const SESSION = '22222222-2222-4222-8222-222222222222';
const DEVICE = '33333333-3333-4333-8333-333333333333';
const FAMILY = '44444444-4444-4444-8444-444444444444';
const PROFILE = '55555555-5555-4555-8555-555555555555';
const OTHER_PROFILE = '66666666-6666-4666-8666-666666666666';

const subject = { accountId: ACCOUNT, sessionId: SESSION, deviceId: DEVICE, familyId: FAMILY, profileId: PROFILE };

function rule(version = 1, status = 'current') {
  return {
    ruleId: P9_OPERATION_RULE_IDS['ai.generation.start'],
    operationType: 'ai.generation.start',
    version,
    required: true,
    status
  };
}

function proof(overrides = {}) {
  return {
    proofId: `proof-${randomUUID()}`,
    operationType: 'ai.generation.start',
    ruleId: P9_OPERATION_RULE_IDS['ai.generation.start'],
    subject,
    ruleVersion: 1,
    valid: true,
    state: 'granted',
    ...overrides
  };
}

function scopeSql(revoked = false) {
  return async strings => {
    const query = strings.join(' ');
    if (query.includes('flamquiz.session_devices')) {
      return revoked ? [] : [{ device_id: DEVICE }];
    }
    if (query.includes('from flamquiz.profiles')) return [{ profile_id: PROFILE }];
    return [];
  };
}

function harness({ rules = [rule()], proofs = [proof()], revoked = false } = {}) {
  const repository = createMemoryRepository({ rules, proofs });
  const engine = createDecisionEngine({ repository });
  const service = createP9AuthorizationService({ engine, sql: scopeSql(revoked), repository });
  return { engine, service };
}

function operation() {
  return {
    operationId: `operation-${randomUUID()}`,
    operationType: 'ai.generation.start',
    ruleVersion: 1,
    content: { generationId: 'gen-p9-l1', prompt: 'Leçon' }
  };
}

async function run(service, input = operation(), options = {}) {
  let businessCalls = 0;
  const outcome = await service.runAuthenticatedTransaction(subject, input, {
    deviceId: DEVICE,
    profileId: PROFILE,
    ...options
  }, async () => {
    businessCalls += 1;
    return { accepted: true };
  });
  return { outcome, businessCalls };
}

test('P9-R6-D-B L1 AI rule mappings and canonical content exclude image data URLs', () => {
  assert.equal(P9_OPERATION_RULE_IDS['ai.generation.start'], 'p9-ai-generation-start');
  assert.equal(P9_OPERATION_RULE_IDS['ai.generation.read'], 'p9-ai-generation-read');
  assert.equal(P9_OPERATION_RULE_IDS['ai.quota.read'], 'p9-ai-quota-read');
  const bytes = Buffer.from([0xff, 0xd8, 0xff, 0xd9]);
  const dataUrl = `data:image/jpeg;base64,${bytes.toString('base64')}`;
  const preparation = prepareGenerationRequest({
    prompt: 'Une leçon', images: [dataUrl], generationId: 'gen-content', level: '6e', chapterId: 'fractions'
  }, { provider: 'openai', apiKey: 'synthetic-key-123456', model: 'synthetic-model' });
  const content = generationDecisionContent({
    prompt: 'Une leçon', images: [dataUrl], generationId: 'gen-content', level: '6e', chapterId: 'fractions'
  }, preparation.images);
  assert.deepEqual(content, {
    generationId: 'gen-content',
    prompt: 'Une leçon',
    images: [{
      mediaType: 'image/jpeg',
      bytes: bytes.length,
      sha256: createHash('sha256').update(bytes).digest('hex')
    }],
    level: '6e',
    chapterId: 'fractions'
  });
  assert.equal(JSON.stringify(content).includes('data:image'), false);
  assert.equal(Object.hasOwn(content.images[0], 'data'), false);
  assert.deepEqual(generationReadDecisionContent('gen-content'), { method: 'GET', generationId: 'gen-content' });
  assert.throws(() => generationDecisionContent({ prompt: 'Une leçon' }, preparation.images), error => error.code === 'AI_GENERATION_ID_INVALID');
  assert.throws(() => prepareGenerationRequest({ prompt: 'Une leçon', images: ['data:image/jpeg;base64,AA=='] }, {
    provider: 'openai', apiKey: 'synthetic-key-123456', model: 'synthetic-model'
  }), error => error.code === 'AI_IMAGE_INVALID');
});

test('P9-R6-D-B L1 granted AI operation is scoped, replayable and conflict explicit', async () => {
  const { service, engine } = harness();
  const input = operation();
  const first = await run(service, input);
  assert.equal(first.outcome.decision.state, 'granted');
  assert.equal(first.outcome.decision.ruleId, 'p9-ai-generation-start');
  assert.deepEqual(first.outcome.decision.subject, subject);
  assert.equal(first.businessCalls, 1);
  const replay = await service.authorizeAuthenticated(subject, { ...input, ruleId: 'client-arbitrary-rule' });
  assert.equal(replay.state, 'granted');
  assert.equal(replay.ruleId, 'p9-ai-generation-start');
  assert.deepEqual(await engine.getOperationIntent(input.operationId).then(intent => intent.initialDecision), replay);
  const contentConflict = await service.authorizeAuthenticated(subject, {
    ...input,
    content: { generationId: 'gen-p9-l1', prompt: 'Autre contenu' }
  });
  assert.equal(contentConflict.state, 'denied');
  assert.equal(contentConflict.reasonCode, 'P9_OPERATION_CONFLICT_CONTENT');
  const scopeConflict = await service.authorizeAuthenticated({ ...subject, profileId: OTHER_PROFILE }, input);
  assert.equal(scopeConflict.state, 'denied');
  assert.equal(scopeConflict.reasonCode, 'P9_OPERATION_CONFLICT_SCOPE');
});

test('P9-R6-D-B L1 absent, refused, stale, malformed and mismatched AI decisions never invoke business', async () => {
  const scenarios = [
    { harness: harness({ rules: [], proofs: [] }), state: 'not_configured' },
    { harness: harness({ proofs: [proof({ state: 'denied' })] }), state: 'denied' },
    { harness: harness({ rules: [rule(1, 'retired'), rule(2)], proofs: [proof()] }), state: 'stale' },
    { harness: harness({ proofs: [proof({ valid: 'yes' })] }), state: 'required' },
    { harness: harness({ proofs: [proof({ subject: { ...subject, profileId: OTHER_PROFILE } })] }), state: 'required' },
    { harness: harness({ proofs: [proof({ subject: { ...subject, familyId: OTHER_PROFILE } })] }), state: 'required' },
    { harness: harness({ proofs: [proof({ subject: { ...subject, accountId: OTHER_PROFILE } })] }), state: 'required' }
  ];
  for (const scenario of scenarios) {
    const { outcome, businessCalls } = await run(scenario.harness.service);
    assert.equal(outcome.decision.state, scenario.state);
    assert.equal(outcome.decision.allowed, false);
    assert.equal(businessCalls, 0);
  }
  const mismatch = await run(harness().service, operation(), { expectedContentHash: '0'.repeat(64) });
  assert.equal(mismatch.outcome.contentHashMatches, false);
  assert.equal(mismatch.businessCalls, 0);
  await assert.rejects(run(harness({ revoked: true }).service), error => error.code === 'DEVICE_REVOKED');
});

test('P9-R6-D-B L1 authoritative profile level mismatch stops before reservation or provider', async () => {
  let providerCalls = 0;
  let reservationCalls = 0;
  const service = createAiGenerationService({
    sql: async () => [],
    generateQuiz: async () => { providerCalls += 1; },
    providerConfig: { provider: 'openai', apiKey: 'synthetic-key-123456', model: 'synthetic-model' }
  });
  const tx = async strings => {
    const query = strings.join(' ');
    if (query.includes('pg_advisory_xact_lock')) return [];
    if (query.includes('flamquiz.session_devices')) {
      return [{ session_status: 'active', device_status: 'active' }];
    }
    if (query.includes('flamquiz.profile_aggregates')) return [{ profile_id: PROFILE }];
    if (query.includes('select level from flamquiz.profiles')) return [{ level: '6e' }];
    if (query.includes('flamquiz.profile_ai_usage')) {
      reservationCalls += 1;
      return [];
    }
    throw new Error(`unexpected synthetic query: ${query}`);
  };
  await assert.rejects(service.beginGeneration(subject, {
    generationId: 'gen-level', prompt: 'Leçon', images: [], levelHint: 'Seconde'
  }, { runTransaction: business => business(tx) }), error => error.code === 'AI_LEVEL_CONFLICT');
  assert.equal(reservationCalls, 0);
  assert.equal(providerCalls, 0);
});

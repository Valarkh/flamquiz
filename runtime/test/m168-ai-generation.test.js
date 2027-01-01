import test from 'node:test';
import assert from 'node:assert/strict';
import { createClaudeCompatibility } from '../src/claude-compat.js';
import { createHashPort } from '../../prototype-local/m153-quiz-completion/src/simulated-adapters.js';

function memoryStorage() {
  const map = new Map();
  return {
    map,
    getItem: key => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: key => map.delete(key)
  };
}

function makeRuntime(overrides = {}) {
  const calls = { generate: [], get: [] };
  return {
    calls,
    async generateQuiz(args) {
      calls.generate.push(args);
      return {
        quiz: { id: 'quiz-test', quizId: 'quiz-test', quizVersion: 'v1', generationId: args.generationId, title: 'Généré', questions: Array.from({ length: 8 }, (_, index) => ({
          q: `Question ${index + 1} ?`, choices: ['Réponse A', 'Réponse B', 'Réponse C'],
          answer: 1, why: 'Explication courte', tip: 'Indice utile'
        })) },
        generation: { generationId: args.generationId, status: 'completed', quizId: 'quiz-test', quizVersion: 'v1', documentRevision: 1 },
        documentRevision: 1,
        duplicate: false
      };
    },
    async getAiGeneration(profileId, generationId) {
      calls.get.push([profileId, generationId]);
      return { generation: { generationId, status: 'completed', quizId: 'quiz-test', quizVersion: 'v1', documentRevision: 1 }, quiz: { id: 'quiz-test', quizId: 'quiz-test', quizVersion: 'v1', generationId, title: 'Récupéré', questions: Array.from({ length: 8 }, (_, index) => ({
          q: `Question ${index + 1} ?`, choices: ['Réponse A', 'Réponse B', 'Réponse C'],
          answer: 1, why: 'Explication courte', tip: 'Indice utile'
        })) } };
    },
    ...overrides
  };
}

function withStorage(storage, fn) {
  const previous = globalThis.localStorage;
  globalThis.localStorage = storage;
  return Promise.resolve()
    .then(fn)
    .finally(() => { globalThis.localStorage = previous; });
}

function makeCompat(runtime) {
  return createClaudeCompatibility({
    runtime, familyId: 'family-1', profileId: 'profile-1', hashPort: createHashPort()
  });
}

test('M168 sample.json: same intent keeps one generationId and clears the pending entry on success', async () => {
  const storage = memoryStorage();
  await withStorage(storage, async () => {
    const runtime = makeRuntime();
    const compat = makeCompat(runtime);
    const sample = compat.use('sample');
    const first = await sample.json('Une leçon', { images: [], level: '6e' });
    assert.equal(first.title, 'Généré');
    assert.equal(first.documentRevision, 1);
    assert.equal(first.generationStatus, 'completed');
    assert.match(first.generationId, /^gen-/);
    assert.equal(runtime.calls.generate[0].generationId, first.generationId);
    assert.equal(storage.getItem('flamquiz.ai-pending.profile-1'), null, 'pending cleared after success');
    compat.dispose();
  });
});

test('M168 sample.json: a retryable error keeps the pending intent for recovery', async () => {
  const storage = memoryStorage();
  await withStorage(storage, async () => {
    let fail = true;
    const runtime = makeRuntime({
      async getAiGeneration(_profileId, generationId) {
        this.calls.get.push([_profileId, generationId]);
        return { generation: { generationId, status: 'failed_final' }, quiz: null };
      },
      async generateQuiz(args) {
        this.calls.generate.push(args);
        if (fail) {
          const error = new Error('timeout');
          error.code = 'AI_PROVIDER_TIMEOUT';
          error.retryable = true;
          throw error;
        }
        return { quiz: { id: 'quiz-test', quizId: 'quiz-test', quizVersion: 'v1', generationId: args.generationId, title: 'Généré', questions: Array.from({ length: 8 }, (_, index) => ({
          q: `Question ${index + 1} ?`, choices: ['Réponse A', 'Réponse B', 'Réponse C'],
          answer: 1, why: 'Explication courte', tip: 'Indice utile'
        })) }, generation: { generationId: args.generationId, status: 'completed', quizId: 'quiz-test', quizVersion: 'v1', documentRevision: 1 }, documentRevision: 1 };
      }
    });
    const compat = makeCompat(runtime);
    const sample = compat.use('sample');
    await assert.rejects(sample.json('Une leçon', { images: [] }), error => error.code === 'AI_PROVIDER_TIMEOUT');
    const pending = JSON.parse(storage.getItem('flamquiz.ai-pending.profile-1'));
    assert.match(pending.generationId, /^gen-/);
    fail = false;
    const retried = await sample.json('Une leçon', { images: [] });
    assert.equal(runtime.calls.generate[1].generationId, pending.generationId, 'same intent reuses the same generationId');
    assert.equal(retried.generationId, pending.generationId);
    assert.equal(storage.getItem('flamquiz.ai-pending.profile-1'), null);
    compat.dispose();
  });
});

test('M168 sample.json: a different content is a new intent (new generationId)', async () => {
  const storage = memoryStorage();
  await withStorage(storage, async () => {
    let fail = true;
    const runtime = makeRuntime({
      async generateQuiz(args) {
        this.calls.generate.push(args);
        if (fail) {
          const error = new Error('network');
          error.code = 'NETWORK_UNAVAILABLE';
          error.retryable = true;
          throw error;
        }
        return { quiz: { id: 'quiz-test', quizId: 'quiz-test', quizVersion: 'v1', generationId: args.generationId, title: 'Généré', questions: Array.from({ length: 8 }, (_, index) => ({
          q: `Question ${index + 1} ?`, choices: ['Réponse A', 'Réponse B', 'Réponse C'],
          answer: 1, why: 'Explication courte', tip: 'Indice utile'
        })) }, generation: { generationId: args.generationId, status: 'completed', quizId: 'quiz-test', quizVersion: 'v1', documentRevision: 1 }, documentRevision: 1 };
      }
    });
    const compat = makeCompat(runtime);
    const sample = compat.use('sample');
    await assert.rejects(sample.json('Première leçon', { images: [] }));
    fail = false;
    await sample.json('Deuxième leçon différente', { images: [] });
    assert.notEqual(runtime.calls.generate[0].generationId, runtime.calls.generate[1].generationId);
    compat.dispose();
  });
});

test('M168 sample.json: a definitive error closes the intent', async () => {
  const storage = memoryStorage();
  await withStorage(storage, async () => {
    const runtime = makeRuntime({
      async generateQuiz() {
        const error = new Error('quota');
        error.code = 'AI_QUOTA_EXCEEDED';
        error.retryable = false;
        throw error;
      }
    });
    const compat = makeCompat(runtime);
    await assert.rejects(compat.use('sample').json('Une leçon', { images: [] }), error => error.code === 'AI_QUOTA_EXCEEDED');
    assert.equal(storage.getItem('flamquiz.ai-pending.profile-1'), null, 'definitive failure clears the pending entry');
    compat.dispose();
  });
});

test('M168 sample.json: historical bare quizzes from 1, 2, 5, 7 and 8 questions keep working', async () => {
  for (const count of [1, 2, 5, 7, 8]) {
    const storage = memoryStorage();
    await withStorage(storage, async () => {
      const runtime = makeRuntime({
        async generateQuiz() { return { id: 'quiz-old', title: 'Ancien format', questions: Array.from({ length: count }, (_, index) => ({
            q: `Question ${index + 1} ?`, choices: ['Réponse A', 'Réponse B', 'Réponse C'],
            answer: 1, why: 'Explication courte', tip: 'Indice utile'
          })) }; }
      });
      const compat = makeCompat(runtime);
      const quiz = await compat.use('sample').json('Une leçon', { images: [] });
      assert.equal(quiz.title, 'Ancien format');
      assert.equal(quiz.questions.length, count);
      assert.equal(quiz.documentRevision, undefined);
      compat.dispose();
    });
  }
});

test('M187 sample.json: exact-8 is additive, validated and included in the intent fingerprint', async () => {
  const storage = memoryStorage();
  await withStorage(storage, async () => {
    const runtime = makeRuntime();
    const fingerprints = [];
    const compat = createClaudeCompatibility({
      runtime,
      familyId: 'family-1',
      profileId: 'profile-1',
      hashPort: { async sha256(value) { fingerprints.push(value); return 'a'.repeat(64); } }
    });
    const sample = compat.use('sample');
    const exact = await sample.json('Une leçon', { images: [], expectedQuestionCount: 8 });
    assert.equal(exact.questions.length, 8);
    assert.equal(runtime.calls.generate[0].expectedQuestionCount, 8);
    await sample.json('Une leçon', { images: [] });
    assert.equal(Object.hasOwn(runtime.calls.generate[1], 'expectedQuestionCount'), false);
    assert.match(fingerprints[0], /\nquestionCount:8$/);
    assert.doesNotMatch(fingerprints[1], /questionCount/);
    compat.dispose();
  });
});

test('M187 sample.json: a response with the wrong question count is rejected and remains recoverable', async () => {
  const storage = memoryStorage();
  await withStorage(storage, async () => {
    const runtime = makeRuntime({
      async generateQuiz(args) {
        this.calls.generate.push(args);
        return { id: 'quiz-short', quizId: 'quiz-short', quizVersion: 'v1', generationId: args.generationId, title: 'Trop court', questions: Array.from({ length: 2 }, (_, index) => ({
          q: `Question ${index + 1} ?`, choices: ['Réponse A', 'Réponse B', 'Réponse C'], answer: 1, why: 'Explication courte', tip: 'Indice utile'
        })) };
      }
    });
    const compat = makeCompat(runtime);
    await assert.rejects(
      compat.use('sample').json('Une leçon', { images: [], expectedQuestionCount: 8 }),
      error => error.code === 'SERVER_RESPONSE_INVALID'
    );
    assert.ok(storage.getItem('flamquiz.ai-pending.profile-1'));
    compat.dispose();
  });
});

test('M168 sample.getGeneration delegates scoped recovery to the runtime', async () => {
  const storage = memoryStorage();
  await withStorage(storage, async () => {
    const runtime = makeRuntime();
    const compat = makeCompat(runtime);
    const result = await compat.use('sample').getGeneration('gen-123');
    assert.deepEqual(runtime.calls.get[0], ['profile-1', 'gen-123']);
    assert.equal(result.quiz.title, 'Récupéré');
    compat.dispose();
  });
});

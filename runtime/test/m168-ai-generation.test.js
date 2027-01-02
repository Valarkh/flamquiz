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

function quizWithCount(count, generationId = 'gen-test') {
  return {
    id: 'quiz-test', quizId: 'quiz-test', quizVersion: 'v1', generationId,
    title: 'Quiz adaptatif',
    questions: Array.from({ length: count }, (_, index) => ({
      q: `Question ${index + 1} ?`, choices: ['Réponse A', 'Réponse B', 'Réponse C'],
      answer: 1, why: 'Explication courte', tip: 'Indice utile'
    }))
  };
}

function envelopeWithCount(count, generationId) {
  return {
    quiz: quizWithCount(count, generationId),
    generation: { generationId, status: 'completed', quizId: 'quiz-test', quizVersion: 'v1', documentRevision: 1 },
    documentRevision: 1,
    duplicate: false
  };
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

test('M198 sample.json: adaptive intent is versioned and the legacy field is refused without network', async () => {
  const storage = memoryStorage();
  await withStorage(storage, async () => {
    const fingerprints = [];
    const runtime = makeRuntime({
      async generateQuiz(args) {
        this.calls.generate.push(args);
        const error = new Error('timeout');
        error.code = 'AI_PROVIDER_TIMEOUT';
        error.retryable = true;
        throw error;
      }
    });
    const compat = createClaudeCompatibility({
      runtime,
      familyId: 'family-1',
      profileId: 'profile-1',
      hashPort: { async sha256(value) { fingerprints.push(value); return 'a'.repeat(64); } }
    });
    const sample = compat.use('sample');
    await assert.rejects(sample.json('Une leçon', { images: [] }), error => error.code === 'AI_PROVIDER_TIMEOUT');
    const pending = JSON.parse(storage.getItem('flamquiz.ai-pending.profile-1'));
    assert.equal(pending.contractVersion, 2);
    assert.match(fingerprints[0], /\ncontractVersion:2\ncontract:adaptive-1-8-v1$/);
    assert.doesNotMatch(fingerprints[0], /questionCount/);
    assert.equal(Object.hasOwn(runtime.calls.generate[0], 'expectedQuestionCount'), false);
    await assert.rejects(
      sample.json('Une leçon', { images: [], expectedQuestionCount: 8 }),
      error => error.code === 'AI_QUESTION_COUNT_INVALID' && error.status === 400
    );
    assert.equal(runtime.calls.generate.length, 1);
    assert.ok(storage.getItem('flamquiz.ai-pending.profile-1'));
    compat.dispose();
  });
});

test('M198 sample.json: bare and published responses enforce the 0/1/2/4/8/9 matrix', async t => {
  for (const envelope of [false, true]) {
    for (const count of [0, 1, 2, 4, 8, 9]) {
      await t.test(`${envelope ? 'enveloppe' : 'bare'} — ${count} questions`, async () => {
        const storage = memoryStorage();
        await withStorage(storage, async () => {
          const runtime = makeRuntime({
            async generateQuiz(args) {
              this.calls.generate.push(args);
              return envelope ? envelopeWithCount(count, args.generationId) : quizWithCount(count, args.generationId);
            }
          });
          const compat = makeCompat(runtime);
          const sample = compat.use('sample');
          if (count >= 1 && count <= 8) {
            const quiz = await sample.json('Une leçon', { images: [] });
            assert.equal(quiz.questions.length, count);
            assert.equal(storage.getItem('flamquiz.ai-pending.profile-1'), null);
          } else {
            await assert.rejects(
              sample.json('Une leçon', { images: [] }),
              error => error.code === 'SERVER_RESPONSE_INVALID'
            );
            assert.ok(storage.getItem('flamquiz.ai-pending.profile-1'));
          }
          assert.equal(runtime.calls.generate.length, 1);
          assert.equal(Object.hasOwn(runtime.calls.generate[0], 'expectedQuestionCount'), false);
          compat.dispose();
        });
      });
    }
  }
});

test('M198 sample.json: a legacy completed intent is recovered by GET without a silent new POST', async () => {
  const storage = memoryStorage();
  await withStorage(storage, async () => {
    storage.setItem('flamquiz.ai-pending.profile-1', JSON.stringify({ generationId: 'gen-legacy', fingerprint: 'a'.repeat(64) }));
    const runtime = makeRuntime({
      async generateQuiz(args) {
        this.calls.generate.push(args);
        return envelopeWithCount(8, args.generationId);
      },
      async getAiGeneration(profileId, generationId) {
        this.calls.get.push([profileId, generationId]);
        return envelopeWithCount(2, generationId);
      }
    });
    const compat = makeCompat(runtime);
    const sample = compat.use('sample');
    await assert.rejects(
      sample.json('Nouvelle consigne', { images: [] }),
      error => error.code === 'AI_RECOVERY_PENDING'
    );
    assert.equal(runtime.calls.generate.length, 0);
    assert.equal(runtime.calls.get.length, 1);
    assert.ok(storage.getItem('flamquiz.ai-pending.profile-1'));
    const recovered = await sample.getGeneration('gen-legacy');
    assert.equal(recovered.quiz.questions.length, 2);
    assert.equal(recovered.quiz.generationId, 'gen-legacy');
    assert.equal(runtime.calls.generate.length, 0);
    compat.dispose();
  });
});

test('M198 sample.json: a legacy failure needs an explicit new intent', async () => {
  const storage = memoryStorage();
  await withStorage(storage, async () => {
    storage.setItem('flamquiz.ai-pending.profile-1', JSON.stringify({ generationId: 'gen-legacy-failed', fingerprint: 'a'.repeat(64) }));
    const runtime = makeRuntime({
      async generateQuiz(args) {
        this.calls.generate.push(args);
        return envelopeWithCount(4, args.generationId);
      },
      async getAiGeneration(profileId, generationId) {
        this.calls.get.push([profileId, generationId]);
        return { generation: { generationId, status: 'failed_retryable' }, quiz: null };
      }
    });
    const compat = makeCompat(runtime);
    const sample = compat.use('sample');
    await assert.rejects(
      sample.json('Nouvelle consigne', { images: [] }),
      error => error.code === 'AI_RECOVERY_PENDING'
    );
    assert.equal(runtime.calls.generate.length, 0);
    assert.ok(storage.getItem('flamquiz.ai-pending.profile-1'));
    storage.removeItem('flamquiz.ai-pending.profile-1');
    const created = await sample.json('Nouvelle consigne', { images: [], generationId: 'gen-new-explicit' });
    assert.equal(created.generationId, 'gen-new-explicit');
    assert.equal(runtime.calls.generate.length, 1);
    assert.equal(runtime.calls.generate[0].generationId, 'gen-new-explicit');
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

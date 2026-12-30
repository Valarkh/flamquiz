import test from 'node:test';
import assert from 'node:assert/strict';
import { parseRuntimeConfig } from '../src/config.js';
import { createFlamQuizRuntime } from '../src/runtime.js';
import { createClaudeCompatibility } from '../src/claude-compat.js';
import { createHashPort } from '../../prototype-local/m153-quiz-completion/src/simulated-adapters.js';

const config = parseRuntimeConfig({
  schemaVersion: 1,
  api: { baseUrl: 'https://api.example.test' },
  supabase: { url: 'https://project.supabase.co', anonKey: 'sb_publishable_test_key-123456789' },
  ai: { provider: 'server' }
});

const quota = {
  kind: 'guest_total', periodKey: 'total', grantedUnits: 3,
  debitedUnits: 0, reservedUnits: 0, availableUnits: 3,
  generationInProgress: false,
  transfer: { state: 'active', intentId: null, transferredAt: null }
};

function authClient() {
  const session = { access_token: 'anonymous-jwt', user: { id: 'guest-id', is_anonymous: true } };
  return { auth: {
    getSession: async () => ({ data: { session }, error: null }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } })
  } };
}

test('B2 L1 runtime reads server quota and never serializes client counters', async () => {
  const requests = [];
  const runtime = createFlamQuizRuntime({
    config,
    createSupabaseClient: () => authClient(),
    deviceStorage: { get: async () => 'device-1', set: async () => {} },
    fetchImpl: async (url, init) => {
      const path = new URL(url).pathname;
      const body = init.body ? JSON.parse(init.body) : null;
      requests.push({ path, body, headers: init.headers });
      if (path === '/profiles/profile-1/ai/quota') return Response.json({ ok: true, quota });
      if (path === '/profiles/profile-1/ai/quiz') {
        return Response.json({
          ok: true,
          quiz: { quizId: 'ai-1', questions: [] },
          generation: { generationId: 'gen-1', status: 'completed' },
          documentRevision: 1,
          quota: { ...quota, debitedUnits: 1, availableUnits: 2 }
        });
      }
      throw new Error('unexpected path ' + path);
    }
  });
  assert.equal((await runtime.getAiQuota('profile-1')).availableUnits, 3);
  const generated = await runtime.generateQuiz({
    profileId: 'profile-1', prompt: 'Leçon', images: [], generationId: 'gen-1',
    availableUnits: 999, debitedUnits: -50, reservedUnits: 0
  });
  assert.equal(generated.quota.availableUnits, 2);
  const generation = requests.find(request => request.path === '/profiles/profile-1/ai/quiz');
  assert.equal(generation.body.availableUnits, undefined);
  assert.equal(generation.body.debitedUnits, undefined);
  assert.equal(generation.body.reservedUnits, undefined);
  assert.equal(generation.headers.get('x-device-id'), 'device-1');
});

test('B2 L1 compatibility forwards server quota without letting a UI callback break publication', async () => {
  const previous = globalThis.localStorage;
  const values = new Map();
  globalThis.localStorage = {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: key => values.delete(key)
  };
  const received = [];
  try {
    const runtime = {
      async generateQuiz(args) {
        return {
          quiz: { id: 'quiz-quota', quizId: 'quiz-quota', quizVersion: 'v1', generationId: args.generationId, title: 'Quiz', questions: Array.from({ length: 8 }, (_, index) => ({
          q: `Question ${index + 1} ?`, choices: ['Réponse A', 'Réponse B', 'Réponse C'],
          answer: 1, why: 'Explication courte', tip: 'Indice utile'
        })) },
          generation: { generationId: args.generationId, status: 'completed', quizId: 'quiz-quota', quizVersion: 'v1', documentRevision: 1 },
          documentRevision: 1,
          quota: { ...quota, debitedUnits: 1, availableUnits: 2 }
        };
      }
    };
    const compat = createClaudeCompatibility({
      runtime,
      familyId: 'family-1',
      profileId: 'profile-1',
      hashPort: createHashPort(),
      onAiQuotaChange: value => { received.push(value); throw new Error('UI unavailable'); }
    });
    const quiz = await compat.use('sample').json('Leçon', { images: [] });
    assert.equal(quiz.title, 'Quiz');
    assert.equal(received.length, 1);
    assert.equal(received[0].availableUnits, 2);
    compat.dispose();
  } finally {
    globalThis.localStorage = previous;
  }
});

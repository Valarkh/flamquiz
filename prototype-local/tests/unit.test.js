import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createDbAdapter, createSampleAdapter } from '../src/adapters.js';
import { generate } from '../src/simulator.js';
import { parseHistoricalQuiz, validateImages, validateQuizPayload } from '../src/validation.js';

const images = ['fixture-1'];

async function generated(scenario) {
  const sample = createSampleAdapter();
  const raw = await sample.json({ scenario }, { images });
  return validateQuizPayload(raw);
}

test('génération valide : huit questions, réponses et explications', async () => {
  let streamed = '';
  const sample = createSampleAdapter();
  const raw = await sample.json(
    { scenario: 'valid' },
    { images, onText: (text) => { streamed += text; } }
  );
  const quiz = validateQuizPayload(raw);
  assert.equal(quiz.questions.length, 8);
  assert.equal(quiz.questions[0].answer, 0);
  assert.ok(quiz.questions.every((question) => question.why.length > 0));
  assert.ok(streamed.length > 0);
});

test('tous les scénarios fictifs sont refusés avec le code attendu', async (t) => {
  const cases = [
    ['invalid_json', 'invalid_json'],
    ['wrong_count', 'invalid_question_count'],
    ['missing_explanation', 'missing_explanation'],
    ['invalid_answer', 'invalid_answer'],
    ['duplicate_choices', 'duplicate_choices'],
    ['doubtful', 'doubtful_content'],
    ['timeout', 'timeout'],
    ['cancelled', 'cancelled'],
    ['unavailable', 'temporary_unavailable']
  ];
  for (const [scenario, code] of cases) {
    await t.test(scenario, async () => {
      await assert.rejects(generated(scenario), (error) => error.code === code);
    });
  }
});

test('annulation réelle du signal AbortController', async () => {
  const sample = createSampleAdapter();
  const controller = new AbortController();
  const pending = sample.json(
    { scenario: 'cancelled' },
    { images, signal: controller.signal }
  );
  setTimeout(() => controller.abort(), 5);
  await assert.rejects(pending, (error) => error.code === 'cancelled');
});

test('le simulateur ne fait aucun appel fetch', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = () => {
    throw new Error('network forbidden');
  };
  try {
    const quiz = await generate({ scenario: 'valid' });
    assert.equal(quiz.questions.length, 8);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('les quiz historiques ne sont pas réappliqués à preparer', async () => {
  const historical = JSON.parse(
    await readFile(new URL('../fixtures/historical-quiz.json', import.meta.url), 'utf8')
  );
  assert.equal(historical.questions.length, 2);
  assert.deepEqual(parseHistoricalQuiz(historical), historical);
  assert.throws(() => validateQuizPayload(historical), (error) => error.code === 'invalid_question_count');
});

test('le contrat local accepte seulement un à trois descripteurs fictifs', () => {
  assert.deepEqual(validateImages(['fixture-1', 'fixture-2', 'fixture-3']), ['fixture-1', 'fixture-2', 'fixture-3']);
  for (const value of [[], ['fixture-1', 'fixture-2', 'fixture-3', 'fixture-4'], ['https://example.invalid/photo.jpg']]) {
    assert.throws(() => validateImages(value), (error) => error.code === 'invalid_images');
  }
});

test('le façade db.collection refuse un autre chemin de profil', async () => {
  const documents = [];
  const repository = {
    async listDocuments() { return documents; },
    async getDocument(_profileId, id) { return documents.find((document) => document.id === id) ?? null; },
    async saveDocument(_profileId, document) { documents.push(document); return document; }
  };
  const adapter = createDbAdapter({ repository, profileId: 'profile-alice' });
  const collection = adapter.collection('data/users/profile-alice');
  await collection.doc('q-test').set({ id: 'q-test', questions: [] });
  assert.equal((await collection.doc('q-test').get()).id, 'q-test');
  assert.throws(() => adapter.collection('data/users/profile-bob'), (error) => error.code === 'forbidden');
});

test('production-sim ne déclare aucun point d’entrée deployable', async () => {
  const config = await readFile(new URL('../wrangler.production-sim.toml', import.meta.url), 'utf8');
  assert.doesNotMatch(config, /^main\s*=/m);
  assert.match(config, /FLAMQUIZ_ENV = "production-sim"/);
  assert.match(config, /FLAMQUIZ_LOCAL_ONLY = "true"/);
});

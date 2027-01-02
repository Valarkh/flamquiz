import test from 'node:test';
import assert from 'node:assert/strict';
import { hashGenerationRequest, shuffleDisplayQuestions, GENERATION_ID_PATTERN, aggregateTokenUsage } from '../src/ai-generations.js';

const images = [
  { mediaType: 'image/jpeg', bytes: 123, sha256: 'a'.repeat(64) },
  { mediaType: 'image/png', bytes: 456, sha256: 'b'.repeat(64) }
];

test('M168 hash: stable, versioned and sensitive to prompt, level and image bytes', () => {
  const base = hashGenerationRequest({ prompt: 'Consigne', images, level: '6e' });
  assert.match(base, /^[a-f0-9]{64}$/);
  assert.equal(hashGenerationRequest({ prompt: 'Consigne', images, level: '6e' }), base, 'same input gives the same hash');
  assert.notEqual(hashGenerationRequest({ prompt: 'Autre', images, level: '6e' }), base, 'prompt changes the hash');
  assert.notEqual(hashGenerationRequest({ prompt: 'Consigne', images, level: 'Seconde' }), base, 'server level changes the hash');
  assert.notEqual(hashGenerationRequest({ prompt: 'Consigne', images: [images[1], images[0]], level: '6e' }), base, 'image order changes the hash');
  assert.notEqual(hashGenerationRequest({ prompt: 'Consigne', images: [{ ...images[0], sha256: 'c'.repeat(64) }, images[1]], level: '6e' }), base, 'image bytes change the hash');
  assert.equal(hashGenerationRequest({ prompt: 'Consigne', images, level: '6e', expectedQuestionCount: null }), base);
  assert.notEqual(hashGenerationRequest({ prompt: 'Consigne', images, level: '6e', expectedQuestionCount: 8 }), base);
  // L'empreinte ne contient ni prompt ni octets d'image en clair.
  assert.ok(!base.includes('Consigne'));
});

test('M168 generation id pattern matches the registry constraint', () => {
  assert.ok(GENERATION_ID_PATTERN.test('gen-123'));
  assert.ok(GENERATION_ID_PATTERN.test('a'.repeat(128)));
  assert.ok(!GENERATION_ID_PATTERN.test('a'.repeat(129)));
  assert.ok(!GENERATION_ID_PATTERN.test('with space'));
  assert.ok(!GENERATION_ID_PATTERN.test(''));
});

const generated = Array.from({ length: 8 }, (_, index) => ({
  q: 'Question ' + (index + 1),
  choices: ['choix A', 'choix B', 'choix C'],
  answer: 1,
  why: 'Parce que',
  tip: 'Astuce'
}));

test('M168 shuffle: choiceIds stay consistent with the published correctChoiceId', () => {
  // random deterministe : inverse l'ordre à chaque question.
  const shuffled = shuffleDisplayQuestions(generated, () => 0.99);
  for (const [index, question] of shuffled.entries()) {
    const questionId = 'q' + (index + 1);
    assert.equal(question.choices.length, 3);
    assert.equal(new Set(question.choiceIds).size, 3);
    for (const choiceId of question.choiceIds) assert.match(choiceId, new RegExp('^' + questionId + '-c[123]$'));
    // La bonne réponse reste attachée au même choiceId qu'avant mélange (q<i>-c2).
    assert.equal(question.choiceIds[question.answer], questionId + '-c2');
    // Les textes suivent leurs choiceIds.
    assert.equal(question.choices[question.answer], 'choix B');
  }
});
test('M168 shuffle: position references (« réponse A », « ci-dessus ») disable shuffling', () => {
  const withReference = generated.map((q, index) => index === 0 ? { ...q, why: 'La réponse A est correcte' } : q);
  const shuffled = shuffleDisplayQuestions(withReference, () => 0.99);
  assert.deepEqual(shuffled[0].choices, ['choix A', 'choix B', 'choix C']);
  assert.equal(shuffled[0].answer, 1);
  const withCiDessus = generated.map((q, index) => index === 0 ? { ...q, tip: 'Voir ci-dessus' } : q);
  const shuffled2 = shuffleDisplayQuestions(withCiDessus, () => 0.99);
  assert.deepEqual(shuffled2[0].choices, ['choix A', 'choix B', 'choix C']);
});

test('M168 shuffle: identity random keeps the original order', () => {
  const shuffled = shuffleDisplayQuestions(generated, () => 0);
  for (const [index, question] of shuffled.entries()) {
    assert.equal(question.choiceIds[question.answer], 'q' + (index + 1) + '-c2');
  }
});


test('M198 token metrics: sums and averages are exposed when every completed generation has usage', () => {
  const metrics = aggregateTokenUsage([
    { input_tokens: 100, output_tokens: 20 },
    { input_tokens: 300, output_tokens: 80 }
  ], 2);
  assert.deepEqual(metrics, {
    measuredGenerationCount: 2,
    coverageRate: 1,
    observedInputTokens: 400,
    observedOutputTokens: 100,
    observedTotalTokens: 500,
    inputTokens: 400,
    outputTokens: 100,
    totalTokens: 500,
    averageTotalTokensPerGeneration: 250
  });
});

test('M198 token metrics: missing provider usage stays unknown and is never counted as zero', () => {
  const metrics = aggregateTokenUsage([
    { input_tokens: 100, output_tokens: 20 },
    { input_tokens: null, output_tokens: null }
  ], 2);
  assert.equal(metrics.measuredGenerationCount, 1);
  assert.equal(metrics.coverageRate, 0.5);
  assert.equal(metrics.observedInputTokens, 100);
  assert.equal(metrics.observedOutputTokens, 20);
  assert.equal(metrics.observedTotalTokens, 120);
  assert.equal(metrics.inputTokens, null);
  assert.equal(metrics.outputTokens, null);
  assert.equal(metrics.totalTokens, null);
  assert.equal(metrics.averageTotalTokensPerGeneration, 120);
});

test('M198 token metrics: empty history has null totals and zero coverage', () => {
  const metrics = aggregateTokenUsage([], 0);
  assert.equal(metrics.measuredGenerationCount, 0);
  assert.equal(metrics.coverageRate, 0);
  assert.equal(metrics.inputTokens, null);
  assert.equal(metrics.outputTokens, null);
  assert.equal(metrics.totalTokens, null);
  assert.equal(metrics.averageTotalTokensPerGeneration, null);
});

test('M198 token metrics: partial input/output counters are not paired into a false total', () => {
  const metrics = aggregateTokenUsage([
    { input_tokens: 50, output_tokens: null },
    { input_tokens: null, output_tokens: 15 }
  ], 2);
  assert.equal(metrics.measuredGenerationCount, 0);
  assert.equal(metrics.observedInputTokens, 50);
  assert.equal(metrics.observedOutputTokens, 15);
  assert.equal(metrics.observedTotalTokens, null);
  assert.equal(metrics.totalTokens, null);
});

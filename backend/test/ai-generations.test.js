import test from 'node:test';
import assert from 'node:assert/strict';
import { hashGenerationRequest, shuffleDisplayQuestions, GENERATION_ID_PATTERN } from '../src/ai-generations.js';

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
  const adaptiveV2 = hashGenerationRequest({ prompt: 'Consigne', images, level: '6e', hashVersion: 2 });
  assert.match(adaptiveV2, /^[a-f0-9]{64}$/);
  assert.notEqual(adaptiveV2, base);
  assert.equal(hashGenerationRequest({ prompt: 'Consigne', images, level: '6e', hashVersion: 2 }), adaptiveV2);
  assert.throws(
    () => hashGenerationRequest({ prompt: 'Consigne', images, level: '6e', expectedQuestionCount: 8, hashVersion: 2 }),
    error => error.code === 'AI_QUESTION_COUNT_INVALID'
  );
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

test('M198 shuffle: transfer metadata is preserved and indexed feedback keeps its positions', () => {
  const enriched = generated.map((question, index) => ({
    ...question,
    questionId: `question-${index + 1}`,
    questionVersion: '1',
    sourceRefs: ['https://example.test/lesson'],
    provenance: 'Fixture synthétique M198',
    feedbackByChoice: { 0: 'Explication ciblée' },
    hasTransferCheck: true,
    transferCheckId: `transfer-${index + 1}`
  }));
  const shuffled = shuffleDisplayQuestions(enriched, () => 0.99);
  assert.deepEqual(shuffled.map(question => question.choices), enriched.map(question => question.choices));
  assert.deepEqual(shuffled.map(question => question.answer), enriched.map(question => question.answer));
  assert.deepEqual(shuffled.map(question => question.transferCheckId), enriched.map(question => question.transferCheckId));
  assert.equal(shuffled.every(question => question.hasTransferCheck === true), true);
  assert.deepEqual(shuffled.map(question => question.feedbackByChoice), enriched.map(question => question.feedbackByChoice));
  assert.deepEqual(shuffled.map(question => question.sourceRefs), enriched.map(question => question.sourceRefs));
});

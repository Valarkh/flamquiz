import test from 'node:test';
import assert from 'node:assert/strict';
import { createQuizGenerator } from '../src/ai.js';

const image = 'data:image/jpeg;base64,/9j/2Q==';
function quiz(questions) {
  return { title: 'Normalisation', subject: 'Français', questions };
}
function question(q, choices = ['rouge', 'bleu', 'vert']) {
  return { q, choices, answer: 0, why: 'Justification issue de la leçon.', tip: 'Relis la règle.' };
}
function generator(payload) {
  return createQuizGenerator({
    provider: 'openai', apiKey: 'server-side-test-secret', model: 'test',
    fetchImpl: async () => ({
      ok: true, status: 200, headers: { get: () => null },
      json: async () => ({ choices: [{ message: { content: JSON.stringify(payload) } }] })
    })
  });
}
async function rejects(payload) {
  await assert.rejects(generator(payload)({ prompt: 'Analyse', images: [image] }),
    error => error.code === 'AI_QUIZ_INVALID');
}

test('M171 normalization: question duplicates differing only by case are rejected', async () => {
  await rejects(quiz([question('Quelle est la capitale ?'), question('QUELLE EST LA CAPITALE ?')]));
});

test('M171 normalization: repeated whitespace and surrounding whitespace do not bypass duplicate detection', async () => {
  await rejects(quiz([question('  Quelle   est la capitale ?  '), question('Quelle est la capitale ?')]));
});

test('M171 normalization: canonically equivalent Unicode accents are treated as duplicates', async () => {
  await rejects(quiz([question('Où est l’école ?'), question('Où est l’école ?')]));
});

test('M171 normalization: choices differing only by case or whitespace are rejected', async () => {
  await rejects(quiz([question('Choisis la couleur.', ['Bleu', ' bleu ', 'Vert'])]));
});

test('M171 normalization: one to eight question counts remain valid at the untested middle boundaries', async t => {
  for (const count of [3, 4, 6]) {
    await t.test(`${count} questions`, async () => {
      const result = await generator(quiz(Array.from({ length: count }, (_, i) =>
        question(`Question distincte ${i + 1} ?`, [`A${i}`, `B${i}`, `C${i}`]))))({
          prompt: 'Analyse', images: [image]
        });
      assert.equal(result.questions.length, count);
    });
  }
});

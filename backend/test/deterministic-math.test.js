import test from 'node:test';
import assert from 'node:assert/strict';
import {
  recognizeMultiplicationTablePrompt,
  generateDeterministicMultiplicationQuiz
} from '../src/deterministic-math.js';

test('deterministic maths: recognizes only an explicit supported multiplication table', () => {
  assert.deepEqual(recognizeMultiplicationTablePrompt('Fais un quiz sur la table de 7'), { table: 7 });
  assert.deepEqual(recognizeMultiplicationTablePrompt('Prépare la table de multiplication de 4'), { table: 4 });
  assert.deepEqual(recognizeMultiplicationTablePrompt('Entraînement : multiplication par 10'), { table: 10 });
  assert.equal(recognizeMultiplicationTablePrompt('Fais un quiz de fractions'), null);
  assert.equal(recognizeMultiplicationTablePrompt('Fais un quiz sur les tables'), null);
  assert.equal(recognizeMultiplicationTablePrompt('Fais un quiz sur la table de 1'), null);
  assert.equal(recognizeMultiplicationTablePrompt('x'.repeat(12001)), null);
});

test('deterministic maths: creates eight distinct, arithmetically correct questions with four distinct choices', () => {
  const quiz = generateDeterministicMultiplicationQuiz({ prompt: 'Fais un quiz sur la table de 7' });
  assert.equal(quiz.title, 'La table de multiplication de 7');
  assert.equal(quiz.subject, 'Maths');
  assert.equal(quiz.questions.length, 8);
  assert.equal(quiz.usage, null);
  assert.equal(quiz.generationSource, 'deterministic-local');
  assert.equal(new Set(quiz.questions.map(question => question.q)).size, 8);
  for (const [index, question] of quiz.questions.entries()) {
    const multiplier = index + 1;
    assert.equal(question.choices.length, 4);
    assert.equal(new Set(question.choices).size, 4);
    assert.equal(question.choices[question.answer], String(7 * multiplier));
    assert.match(question.why, new RegExp(`7 × ${multiplier} = ${7 * multiplier}\\.`));
    assert.ok(question.tip.length > 0);
  }
});

test('deterministic maths: supports bounded question counts and refuses invalid counts', () => {
  assert.equal(generateDeterministicMultiplicationQuiz({ prompt: 'table de 5', questionCount: 3 }).questions.length, 3);
  assert.equal(generateDeterministicMultiplicationQuiz({ prompt: 'table de 5', questionCount: 0 }), null);
  assert.equal(generateDeterministicMultiplicationQuiz({ prompt: 'table de 5', questionCount: 9 }), null);
  assert.equal(generateDeterministicMultiplicationQuiz({ prompt: 'table de 5', questionCount: 1.5 }), null);
});

test('deterministic maths: rejects vague or unsupported prompts rather than guessing', () => {
  assert.equal(generateDeterministicMultiplicationQuiz({ prompt: 'Fais des maths' }), null);
  assert.equal(generateDeterministicMultiplicationQuiz({ prompt: 'Explique les divisions par 7' }), null);
});


test('deterministic maths: exhaustive arithmetic and choice uniqueness across tables 2 to 10', () => {
  for (let table = 2; table <= 10; table++) {
    const quiz = generateDeterministicMultiplicationQuiz({ prompt: `table de ${table}` });
    assert.equal(quiz.questions.length, 8);
    for (const [index, question] of quiz.questions.entries()) {
      const expected = table * (index + 1);
      assert.equal(question.choices[question.answer], String(expected));
      assert.equal(new Set(question.choices).size, 4);
      assert.ok(question.choices.every(choice => /^\\d+$/.test(choice)));
      assert.ok(question.choices.every(choice => Number(choice) >= 0));
    }
  }
});

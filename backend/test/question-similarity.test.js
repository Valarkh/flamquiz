import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeQuestionForComparison,
  questionLexicalSimilarity,
  areQuestionsLexicallySimilar
} from '../src/question-similarity.js';

test('normalization ignores case, accents, punctuation and repeated whitespace', () => {
  assert.equal(
    normalizeQuestionForComparison('  Où   est ÉLÈVE ? '),
    'ou est eleve'
  );
});

test('exact and reordered lexical content score as identical', () => {
  assert.equal(questionLexicalSimilarity(
    'Combien font 12 + 8 ?',
    '12, 8 combien font'
  ), 1);
});

test('similarity is symmetric and bounded', () => {
  const left = 'Quelle est la capitale de la France ?';
  const right = 'Quelle capitale pour la France ?';
  const forward = questionLexicalSimilarity(left, right);
  const backward = questionLexicalSimilarity(right, left);
  assert.equal(forward, backward);
  assert.ok(forward >= 0 && forward <= 1);
  assert.equal(areQuestionsLexicallySimilar(left, right, 0.65), true);
});

test('different numbers remain different tokens', () => {
  assert.ok(questionLexicalSimilarity('Combien font 4 + 5 ?', 'Combien font 4 + 6 ?') < 1);
});

test('empty or non-text inputs never look similar', () => {
  assert.equal(questionLexicalSimilarity('', ''), 0);
  assert.equal(questionLexicalSimilarity(null, 'question'), 0);
  assert.equal(areQuestionsLexicallySimilar('', 'question'), false);
});

test('invalid thresholds are rejected explicitly', () => {
  assert.throws(() => areQuestionsLexicallySimilar('a', 'a', 1.1), RangeError);
  assert.throws(() => areQuestionsLexicallySimilar('a', 'a', Number.NaN), RangeError);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeQuestionForComparison,
  questionLexicalSimilarity,
  areQuestionsLexicallySimilar,
  findSimilarQuestionPairs
} from '../src/question-similarity.js';
import { readFileSync } from 'node:fs';

const corpus = JSON.parse(readFileSync(
  new URL('./fixtures/question-similarity-corpus.json', import.meta.url),
  'utf8'
));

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

test('zero threshold still requires non-empty lexical overlap', () => {
  assert.equal(areQuestionsLexicallySimilar('', '', 0), false);
  assert.equal(areQuestionsLexicallySimilar('chat', 'chien', 0), false);
  assert.deepEqual(findSimilarQuestionPairs(['chat', 'chien'], 0), []);
});

test('invalid thresholds are rejected explicitly', () => {
  assert.throws(() => areQuestionsLexicallySimilar('a', 'a', 1.1), RangeError);
  assert.throws(() => areQuestionsLexicallySimilar('a', 'a', Number.NaN), RangeError);
});


test('synthetic reference corpus produces expected candidate decisions', () => {
  for (const sample of corpus) {
    const pairs = findSimilarQuestionPairs([sample.left, sample.right], sample.threshold);
    assert.equal(
      pairs.length === 1,
      sample.expectedCandidate,
      sample.id + ': ' + sample.purpose
    );
  }
});

test('pair finder reports stable indexes and scores without modifying input', () => {
  const questions = [
    'Quelle est la capitale de la France ?',
    'Quelle est la capitale de France !',
    '',
    'Quel animal miaule ?'
  ];
  const before = [...questions];
  const pairs = findSimilarQuestionPairs(questions, 0.8);
  assert.deepEqual(questions, before);
  assert.equal(pairs.length, 1);
  assert.deepEqual(
    { leftIndex: pairs[0].leftIndex, rightIndex: pairs[0].rightIndex },
    { leftIndex: 0, rightIndex: 1 }
  );
  assert.ok(pairs[0].score >= 0.8 && pairs[0].score <= 1);
});

test('pair finder validates its input and threshold', () => {
  assert.throws(() => findSimilarQuestionPairs('not-an-array'), TypeError);
  assert.throws(() => findSimilarQuestionPairs(['a', 'a'], -0.1), RangeError);
});


test('near-duplicate candidates expose changed negation and numeric markers', () => {
  const negation = findSimilarQuestionPairs([
    'Quel animal est un mammifère ?',
    "Quel animal n'est pas un mammifère ?"
  ], 0.82);
  assert.equal(negation.length, 1);
  assert.deepEqual(negation[0].contrastDifferences, ['n', 'pas']);
  assert.deepEqual(negation[0].contrastBySide, { left: [], right: ['n', 'pas'] });

  const numeric = findSimilarQuestionPairs([
    'Combien font 4 plus 5 ?',
    'Combien font 4 plus 6 ?'
  ], 0.75);
  assert.equal(numeric.length, 1);
  assert.deepEqual(numeric[0].contrastDifferences, ['5', '6']);
  assert.deepEqual(numeric[0].contrastBySide, { left: ['4', '5'], right: ['4', '6'] });
});

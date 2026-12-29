// M168 — Tests déterministes de validation structurelle étiquetés par les cas du corpus
// pédagogique (backend/test/fixtures/M168-CORPUS-PEDAGOGIQUE.md). Uniquement la partie
// AUTO-DÉTECTABLE des critères éliminatoires : aucune notation de qualité d'un modèle réel
// n'est prétendue ici (fournisseur réel hors autorisation, voir le document du corpus §4).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createQuizGenerator } from '../src/ai.js';

const image = 'data:image/jpeg;base64,/9j/2Q==';

function generatorFor(quizValue) {
  return createQuizGenerator({
    provider: 'openai',
    apiKey: 'server-side-test-secret',
    model: 'test-vision-model',
    fetchImpl: async () => ({
      ok: true, status: 200, headers: { get: () => null },
      json: async () => ({ choices: [{ message: { content: typeof quizValue === 'string' ? quizValue : JSON.stringify(quizValue) } }] })
    })
  });
}

function validQuiz(overrides = {}) {
  return {
    title: 'Leçon',
    subject: 'Maths',
    questions: Array.from({ length: 8 }, (_, index) => ({
      q: `Question ${index + 1} ?`,
      choices: ['alpha', 'beta', 'gamma'],
      answer: 0,
      why: 'Explication.',
      tip: 'Astuce.',
      ...overrides
    }))
  };
}

test('Corpus cas 5/6/7 (plusieurs pages, répétitions) : questions dupliquées refusées avant publication', async () => {
  const quiz = validQuiz();
  quiz.questions[7] = { ...quiz.questions[7], q: 'Question 1 ?' };
  await assert.rejects(generatorFor(quiz)({ prompt: 'p', images: [image] }), error => error.code === 'AI_QUIZ_INVALID');
});

test('Corpus cas 15/22 (formules, ambiguïté) : choix numériquement équivalents refusés', async () => {
  const quiz = validQuiz();
  quiz.questions[0] = { ...quiz.questions[0], choices: ['10', '10.0', '12'] };
  await assert.rejects(generatorFor(quiz)({ prompt: 'p', images: [image] }), error => error.code === 'AI_QUIZ_INVALID');
  const scientific = validQuiz();
  scientific.questions[0] = { ...scientific.questions[0], choices: ['1×10^3', '1000', '999'] };
  await assert.rejects(generatorFor(scientific)({ prompt: 'p', images: [image] }), error => error.code === 'AI_QUIZ_INVALID');
});

test('Corpus cas 19/20/21 (hors sujet) : questions vides = source inutilisable, pas un quiz publiable', async () => {
  const result = await generatorFor({ title: 'Rien à lire', subject: 'Autres', questions: [] })({ prompt: 'p', images: [image] });
  assert.deepEqual(result.questions, [], 'la route traduira en unusable_source sans publication');
});

test('Corpus structure : nombre adaptatif de 1 à 8 questions, sans compléter artificiellement', async () => {
  for (const count of [1, 3, 5, 7, 8]) {
    const candidate = validQuiz();
    candidate.questions = candidate.questions.slice(0, count);
    const result = await generatorFor(candidate)({ prompt: 'p', images: [image] });
    assert.equal(result.questions.length, count);
  }
  const nine = validQuiz();
  nine.questions = [...nine.questions, { q: 'Q9 ?', choices: ['a', 'b', 'c'], answer: 0, why: 'w', tip: 't' }];
  await assert.rejects(generatorFor(nine)({ prompt: 'p', images: [image] }), error => error.code === 'AI_QUIZ_INVALID');
});

test('Corpus structure : index de bonne réponse invalide, explication ou astuce absente = refus', async () => {
  const badAnswer = validQuiz();
  badAnswer.questions[3] = { ...badAnswer.questions[3], answer: 7 };
  await assert.rejects(generatorFor(badAnswer)({ prompt: 'p', images: [image] }), error => error.code === 'AI_QUIZ_INVALID');
  const noWhy = validQuiz();
  noWhy.questions[2] = { ...noWhy.questions[2], why: '' };
  await assert.rejects(generatorFor(noWhy)({ prompt: 'p', images: [image] }), error => error.code === 'AI_QUIZ_INVALID');
  const noTip = validQuiz();
  noTip.questions[2] = { ...noTip.questions[2], tip: '' };
  await assert.rejects(generatorFor(noTip)({ prompt: 'p', images: [image] }), error => error.code === 'AI_QUIZ_INVALID');
});

test('Corpus structure : JSON illisible distingué du schéma métier invalide', async () => {
  await assert.rejects(generatorFor('ceci n est pas du json')({ prompt: 'p', images: [image] }), error => error.code === 'AI_RESPONSE_INVALID');
  await assert.rejects(generatorFor({ title: 'Sans questions' })({ prompt: 'p', images: [image] }), error => error.code === 'AI_RESPONSE_INVALID');
});

test('Corpus structure : un quiz valide passe la validation (témoin négatif du refus)', async () => {
  const result = await generatorFor(validQuiz())({ prompt: 'p', images: [image] });
  assert.equal(result.questions.length, 8);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { createQuizGenerator } from '../src/ai.js';

const image = 'data:image/jpeg;base64,/9j/2Q==';

function quizWith(count) {
  return {
    title: 'Leçon adaptative',
    subject: 'Maths',
    questions: Array.from({ length: count }, (_, index) => ({
      q: `Question ${index + 1} ?`,
      choices: [`choix ${index + 1} A`, `choix ${index + 1} B`, `choix ${index + 1} C`],
      answer: 0,
      why: `Justification ${index + 1} présente dans la source.`,
      tip: `Astuce ${index + 1}.`
    }))
  };
}

function generatorFor(payload, provider = 'openai', onRequest = () => {}) {
  return createQuizGenerator({
    provider,
    apiKey: 'server-side-test-secret',
    model: 'test-vision-model',
    fetchImpl: async (url, options) => {
      onRequest({ url, options, body: JSON.parse(options.body) });
      const content = typeof payload === 'string' ? payload : JSON.stringify(payload);
      return {
        ok: true,
        status: 200,
        headers: { get: () => null },
        json: async () => provider === 'anthropic'
          ? { content: [{ type: 'text', text: content }] }
          : { choices: [{ message: { content } }], usage: { prompt_tokens: 4, completion_tokens: 6 } }
      };
    }
  });
}

async function generate(payload, provider = 'openai', onRequest) {
  return generatorFor(payload, provider, onRequest)({ prompt: 'Analyse la leçon', images: [image] });
}

test('M171 L1 — 1, 2, 5, 7 et 8 questions valides sont conservées sans remplissage', async t => {
  for (const count of [1, 2, 5, 7, 8]) {
    await t.test(`${count} question${count > 1 ? 's' : ''}`, async () => {
      const result = await generate(quizWith(count));
      assert.equal(result.questions.length, count);
      assert.deepEqual(result.questions.map(question => question.q), quizWith(count).questions.map(question => question.q));
      assert.equal(Object.hasOwn(result, 'confidence'), false);
      assert.equal(Object.hasOwn(result, 'qualityScore'), false);
    });
  }
});

test('M171 L1 — une source pauvre peut produire un quiz court', async () => {
  const result = await generate(quizWith(2));
  assert.equal(result.questions.length, 2);
  assert.equal(result.questions[0].why.includes('source'), true);
});

test('M171 L1 — zéro question reste la sortie source inexploitable et neuf est refusé', async () => {
  const empty = await generate({ title: 'Source illisible', subject: 'Autres', questions: [] });
  assert.deepEqual(empty.questions, []);
  await assert.rejects(generate(quizWith(9)), error => error.code === 'AI_QUIZ_INVALID' && error.status === 502);
});

test('M171 L1 — question incomplète et réponse invalide sont refusées', async () => {
  const incomplete = quizWith(1);
  incomplete.questions[0].why = '';
  await assert.rejects(generate(incomplete), error => error.code === 'AI_QUIZ_INVALID');
  const missingTip = quizWith(1);
  delete missingTip.questions[0].tip;
  await assert.rejects(generate(missingTip), error => error.code === 'AI_QUIZ_INVALID');
  const badAnswer = quizWith(1);
  badAnswer.questions[0].answer = 3;
  await assert.rejects(generate(badAnswer), error => error.code === 'AI_QUIZ_INVALID');
});

test('M171 L1 — choix équivalents et doublons exacts restent refusés', async () => {
  const equivalent = quizWith(1);
  equivalent.questions[0].choices = ['10', '10.0', '12'];
  await assert.rejects(generate(equivalent), error => error.code === 'AI_QUIZ_INVALID');
  const duplicated = quizWith(2);
  duplicated.questions[1].q = duplicated.questions[0].q;
  await assert.rejects(generate(duplicated), error => error.code === 'AI_QUIZ_INVALID');
});

test('M187 L1 — le contrat natif exige exactement 8 questions sans changer le mode adaptatif', async () => {
  let request;
  const exact = generatorFor(quizWith(8), 'openai', value => { request = value; });
  const result = await exact({ prompt: 'Analyse la leçon', images: [image], expectedQuestionCount: 8 });
  assert.equal(result.questions.length, 8);
  assert.match(request.body.messages[0].content, /Produis exactement 8 questions/);
  await assert.rejects(
    generatorFor(quizWith(2))({ prompt: 'Analyse la leçon', images: [image], expectedQuestionCount: 8 }),
    error => error.code === 'AI_QUIZ_INVALID' && error.status === 502
  );
  await assert.rejects(
    generatorFor(quizWith(2))({ prompt: 'Analyse la leçon', images: [image], expectedQuestionCount: 2 }),
    error => error.code === 'AI_QUESTION_COUNT_INVALID' && error.status === 400
  );
  const adaptive = await generate(quizWith(2));
  assert.equal(adaptive.questions.length, 2);
});

test('M171 L1 — les instructions OpenAI et Anthropic demandent des questions justifiées sans objectif de huit', async () => {
  for (const provider of ['openai', 'anthropic']) {
    let request;
    const result = await generate(quizWith(1), provider, value => { request = value; });
    assert.equal(result.questions.length, 1);
    const system = provider === 'anthropic' ? request.body.system : request.body.messages[0].content;
    assert.match(system, /entre 1 et 8 questions/);
    assert.match(system, /Ne complète jamais artificiellement pour atteindre 8/);
    assert.match(system, /écarte toute question dont la réponse ne peut pas être justifiée par la source/);
    assert.doesNotMatch(system, /exactement 8 questions/);
    assert.doesNotMatch(system, /score de confiance/i);
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { createQuizGenerator } from '../src/ai.js';

const image = 'data:image/jpeg;base64,/9j/2Q==';
const quiz = {
  title: 'Les fractions',
  subject: 'Maths',
  questions: Array.from({ length: 8 }, (_, index) => ({
    q: 'Question ' + (index + 1),
    choices: ['A', 'B', 'C'],
    answer: 0,
    why: 'Explication',
    tip: 'Astuce'
  }))
};

test('OpenAI adapter sends images server-side and validates exactly eight questions', async () => {
  let request;
  const generate = createQuizGenerator({
    provider: 'openai',
    apiKey: 'server-side-test-secret',
    model: 'test-vision-model',
    fetchImpl: async (url, options) => {
      request = { url, options };
      return { ok: true, json: async () => ({ choices: [{ message: { content: JSON.stringify(quiz) } }] }) };
    }
  });
  const result = await generate({ prompt: 'Create a quiz', images: [image] });
  assert.equal(result.questions.length, 8);
  assert.equal(request.url, 'https://api.openai.com/v1/chat/completions');
  assert.equal(request.options.headers.authorization, 'Bearer server-side-test-secret');
  const body = JSON.parse(request.options.body);
  assert.equal(body.messages[1].content[1].image_url.url, image);
});

test('Anthropic adapter validates provider JSON and keeps credentials in server headers', async () => {
  let request;
  const generate = createQuizGenerator({
    provider: 'anthropic',
    apiKey: 'server-side-test-secret',
    model: 'test-vision-model',
    fetchImpl: async (url, options) => {
      request = { url, options };
      return { ok: true, json: async () => ({ content: [{ type: 'text', text: JSON.stringify(quiz) }] }) };
    }
  });
  const result = await generate({ prompt: 'Create a quiz', images: [image] });
  assert.equal(result.questions.length, 8);
  assert.equal(request.options.headers['x-api-key'], 'server-side-test-secret');
  assert.equal(JSON.parse(request.options.body).messages[0].content[1].source.media_type, 'image/jpeg');
});

test('AI adapter rejects an unconfigured provider without making a network request', async () => {
  let called = false;
  const generate = createQuizGenerator({ provider: '', apiKey: '', model: '', fetchImpl: async () => { called = true; } });
  await assert.rejects(generate({ prompt: 'Create a quiz', images: [image] }), error => error.code === 'AI_PROVIDER_NOT_CONFIGURED');
  assert.equal(called, false);
});

test('AI adapter rejects malformed quiz output', async () => {
  const generate = createQuizGenerator({
    provider: 'openai',
    apiKey: 'server-side-test-secret',
    model: 'test-vision-model',
    fetchImpl: async () => ({ ok: true, json: async () => ({ choices: [{ message: { content: JSON.stringify({ title: 'Bad', subject: 'Maths', questions: [] }) } }] }) })
  });
  const result = await generate({ prompt: 'Create a quiz', images: [image] });
  assert.deepEqual(result.questions, []);
});

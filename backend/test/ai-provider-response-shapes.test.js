import test from 'node:test';
import assert from 'node:assert/strict';
import { createQuizGenerator } from '../src/ai.js';

const image = 'data:image/jpeg;base64,/9j/2Q==';

function response(payload) {
  return { ok: true, status: 200, json: async () => payload };
}
function generate(provider, payload) {
  return createQuizGenerator({
    provider,
    apiKey: 'server-side-test-secret',
    model: 'test-model',
    fetchImpl: async () => response(payload)
  })({ prompt: 'Analyse cette leçon', images: [image] });
}

for (const payload of [null, [], 'not-an-object', { choices: null }]) {
  test(`OpenAI malformed envelope ${JSON.stringify(payload)} is classified as invalid response`, async () => {
    await assert.rejects(generate('openai', payload), error => error.code === 'AI_RESPONSE_INVALID' && error.retryable === false);
  });
}

for (const payload of [null, [], 'not-an-object', { content: 'not-an-array' }, { content: [{ type: 'text', text: 42 }] }]) {
  test(`Anthropic malformed envelope ${JSON.stringify(payload)} is classified as invalid response`, async () => {
    await assert.rejects(generate('anthropic', payload), error => error.code === 'AI_RESPONSE_INVALID' && error.retryable === false);
  });
}

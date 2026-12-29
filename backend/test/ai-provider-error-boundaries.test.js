import test from 'node:test';
import assert from 'node:assert/strict';
import { createQuizGenerator } from '../src/ai.js';

const image = 'data:image/jpeg;base64,/9j/2Q==';
const secret = 'provider-secret-detail-must-not-leak';
function response(status, retryAfter = null) {
  return {
    ok: false,
    status,
    headers: { get: name => name.toLowerCase() === 'retry-after' ? retryAfter : null },
    json: async () => ({ error: secret })
  };
}
function generator(provider, fetchImpl) {
  return createQuizGenerator({
    provider, apiKey: 'server-side-test-secret', model: 'test-model',
    fetchImpl, timeoutMs: 2000
  });
}
async function run(provider, fetchImpl) {
  return generator(provider, fetchImpl)({ prompt: 'Analyse cette leçon', images: [image] });
}

for (const status of [400, 401, 403, 404]) {
  test(`AI provider HTTP ${status}: permanent rejection is non-retryable and sanitized`, async () => {
    await assert.rejects(run('openai', async () => response(status)), error => {
      assert.equal(error.code, 'AI_PROVIDER_UNAVAILABLE');
      assert.equal(error.status, 502);
      assert.equal(error.retryable, false);
      assert.ok(!JSON.stringify(error).includes(secret));
      assert.ok(!JSON.stringify(error).includes('server-side-test-secret'));
      return true;
    });
  });
}

test('Anthropic HTTP 429: rate limit and numeric Retry-After are normalized identically', async () => {
  await assert.rejects(run('anthropic', async () => response(429, '17')), error =>
    error.code === 'AI_PROVIDER_RATE_LIMITED' && error.status === 429
    && error.retryable === true && error.details.retryAfterSeconds === 17);
});

test('Retry-After malformed, negative, zero and date values never become unsafe delays', async t => {
  for (const value of ['not-a-number', '-5', '0', 'Wed, 21 Oct 2015 07:28:00 GMT']) {
    await t.test(value, async () => {
      await assert.rejects(run('openai', async () => response(429, value)), error =>
        error.code === 'AI_PROVIDER_RATE_LIMITED' && error.details.retryAfterSeconds === null);
    });
  }
});

test('network exceptions are converted to a retryable sanitized provider error', async () => {
  await assert.rejects(run('openai', async () => { throw new Error(secret); }), error => {
    assert.equal(error.code, 'AI_PROVIDER_UNAVAILABLE');
    assert.equal(error.status, 502);
    assert.equal(error.retryable, true);
    assert.ok(!JSON.stringify(error).includes(secret));
    return true;
  });
});

test('Anthropic permanent HTTP rejection does not expose provider response bodies', async () => {
  await assert.rejects(run('anthropic', async () => response(401)), error => {
    assert.equal(error.code, 'AI_PROVIDER_UNAVAILABLE');
    assert.equal(error.retryable, false);
    assert.ok(!JSON.stringify(error).includes(secret));
    return true;
  });
});

for (const status of [500, 502, 503, 599]) {
  test(`AI provider HTTP ${status}: server failures are retryable and sanitized`, async () => {
    await assert.rejects(run('openai', async () => response(status)), error => {
      assert.equal(error.code, 'AI_PROVIDER_UNAVAILABLE');
      assert.equal(error.status, 502);
      assert.equal(error.retryable, true);
      assert.ok(!JSON.stringify(error).includes(secret));
      return true;
    });
  });
}

test('Retry-After decimal values are floored and large delays are capped at five minutes', async t => {
  for (const [value, expected] of [['17.9', 17], ['301', 300], ['86400', 300]]) {
    await t.test(value, async () => {
      await assert.rejects(run('openai', async () => response(429, value)), error =>
        error.code === 'AI_PROVIDER_RATE_LIMITED' && error.details.retryAfterSeconds === expected);
    });
  }
});

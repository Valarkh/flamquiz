import test from 'node:test';
import assert from 'node:assert/strict';
import { createQuizGenerator } from '../src/ai.js';
import { errorResponse } from '../src/http.js';

const image = 'data:image/jpeg;base64,/9j/2Q==';
const secret = 'provider-secret-detail-must-not-leak';
const apiKey = 'server-side-test-secret';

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
    provider, apiKey, model: 'test-model',
    fetchImpl, timeoutMs: 2000
  });
}
async function run(provider, fetchImpl) {
  return generator(provider, fetchImpl)({ prompt: 'Analyse cette leçon', images: [image] });
}
function assertSanitized(error) {
  const ownValues = Object.getOwnPropertyNames(error).map(name => {
    const value = error[name];
    return typeof value === 'string' ? value : JSON.stringify(value);
  }).join('\n');
  const exposed = ownValues + '\n' + JSON.stringify(errorResponse(error));
  assert.ok(!exposed.includes(secret));
  assert.ok(!exposed.includes(apiKey));
}

for (const status of [400, 401, 403, 404]) {
  test(`AI provider HTTP ${status}: permanent rejection is non-retryable and sanitized`, async () => {
    await assert.rejects(run('openai', async () => response(status)), error => {
      assert.equal(error.code, 'AI_PROVIDER_UNAVAILABLE');
      assert.equal(error.status, 502);
      assert.equal(error.retryable, false);
      assertSanitized(error);
      return true;
    });
  });
}

test('Anthropic HTTP 429: rate limit and numeric Retry-After are normalized identically', async () => {
  await assert.rejects(run('anthropic', async () => response(429, '17')), error => {
    assert.equal(error.code, 'AI_PROVIDER_RATE_LIMITED');
    assert.equal(error.status, 429);
    assert.equal(error.retryable, true);
    assert.equal(error.details.retryAfterSeconds, 17);
    assertSanitized(error);
    return true;
  });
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
    assertSanitized(error);
    return true;
  });
});

test('Anthropic permanent HTTP rejection does not expose provider response bodies', async () => {
  await assert.rejects(run('anthropic', async () => response(401)), error => {
    assert.equal(error.code, 'AI_PROVIDER_UNAVAILABLE');
    assert.equal(error.retryable, false);
    assertSanitized(error);
    return true;
  });
});

for (const status of [500, 502, 503, 599]) {
  test(`AI provider HTTP ${status}: server failures are retryable and sanitized`, async () => {
    await assert.rejects(run('openai', async () => response(status)), error => {
      assert.equal(error.code, 'AI_PROVIDER_UNAVAILABLE');
      assert.equal(error.status, 502);
      assert.equal(error.retryable, true);
      assertSanitized(error);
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

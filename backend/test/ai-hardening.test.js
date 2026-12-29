import test from 'node:test';
import assert from 'node:assert/strict';
import { createQuizGenerator, parseImages } from '../src/ai.js';

function jpegBytes(width = 32, height = 16) {
  const bytes = Buffer.alloc(24);
  bytes[0] = 0xff; bytes[1] = 0xd8; bytes[2] = 0xff; bytes[3] = 0xc0;
  bytes.writeUInt16BE(17, 4);
  bytes[6] = 8;
  bytes.writeUInt16BE(height, 7);
  bytes.writeUInt16BE(width, 9);
  bytes[11] = 3;
  return bytes;
}

function pngBytes(width = 32, height = 16) {
  const bytes = Buffer.alloc(24);
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
  bytes.writeUInt32BE(13, 8);
  bytes.set([0x49, 0x48, 0x44, 0x52], 12);
  bytes.writeUInt32BE(width, 16);
  bytes.writeUInt32BE(height, 20);
  return bytes;
}

const tinyJpeg = 'data:image/jpeg;base64,/9j/2Q==';
const quiz = {
  title: 'Les fractions',
  subject: 'Maths',
  questions: Array.from({ length: 3 }, (_, index) => ({
    q: 'Question ' + (index + 1),
    choices: ['A', 'B', 'C'],
    answer: 0,
    why: 'Explication',
    tip: 'Astuce'
  }))
};

function openAiOk(payload, extra = {}) {
  return { ok: true, status: 200, headers: { get: () => null }, json: async () => payload, ...extra };
}

function openAiQuiz(value = quiz, choice = {}) {
  return openAiOk({ choices: [{ ...choice, message: { content: JSON.stringify(value) } }] });
}

function generateWithResponse(provider, response) {
  return createQuizGenerator({
    provider,
    apiKey: 'server-side-test-secret',
    model: 'test-model',
    fetchImpl: async () => response
  })({ prompt: 'Analyse cette leçon', images: [tinyJpeg] });
}

function streamedProviderResponse(value, { contentLength = null, chunkSize = 16384, onCancel = () => {} } = {}) {
  const bytes = Buffer.isBuffer(value) ? value : Buffer.from(typeof value === 'string' ? value : JSON.stringify(value));
  let offset = 0;
  const body = new ReadableStream({
    pull(controller) {
      if (offset >= bytes.length) {
        controller.close();
        return;
      }
      const end = Math.min(offset + chunkSize, bytes.length);
      controller.enqueue(bytes.subarray(offset, end));
      offset = end;
    },
    cancel(reason) { onCancel(reason); }
  }, { highWaterMark: 0 });
  return {
    ok: true,
    status: 200,
    body,
    headers: { get: name => name.toLowerCase() === 'content-length' ? contentLength : null }
  };
}

function exposedError(error) {
  return Object.getOwnPropertyNames(error).map(name => {
    const value = error[name];
    return typeof value === 'string' ? value : JSON.stringify(value);
  }).join('\n');
}

test('AI images: non-canonical base64 padding and trailing bits are rejected', () => {
  const malformedPadding = 'data:image/jpeg;base64,' + jpegBytes().toString('base64') + '=';
  assert.throws(() => parseImages([malformedPadding]), error => error.code === 'AI_IMAGE_INVALID');

  const paddedBytes = Buffer.concat([jpegBytes(), Buffer.from([0x42])]);
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const canonical = paddedBytes.toString('base64');
  const last = alphabet.indexOf(canonical.at(-3));
  const nonCanonicalIndex = (Math.floor(last / 16) * 16) + ((last % 16 + 1) % 16);
  const nonCanonical = canonical.slice(0, -3) + alphabet[nonCanonicalIndex] + '==';
  assert.equal(Buffer.from(nonCanonical, 'base64').toString('hex'), paddedBytes.toString('hex'));
  assert.notEqual(nonCanonical, canonical);
  assert.throws(() => parseImages(['data:image/jpeg;base64,' + nonCanonical]), error => error.code === 'AI_IMAGE_INVALID');
});

test('AI images: oversized encoded input is rejected before base64 decoding', () => {
  const oversized = 'data:image/jpeg;base64,' + 'A'.repeat(4 * Math.ceil((4 * 1024 * 1024) / 3) + 1);
  assert.throws(() => parseImages([oversized]), error => error.code === 'AI_IMAGE_TOO_LARGE' && error.status === 413);
});

test('AI images: a canonical image at the exact binary limit remains accepted', () => {
  const bytes = Buffer.alloc(4 * 1024 * 1024);
  bytes.set(pngBytes(1, 1));
  const value = 'data:image/png;base64,' + bytes.toString('base64');
  const [parsed] = parseImages([value]);
  assert.equal(parsed.bytes, bytes.length);
  assert.equal(parsed.width, 1);
  assert.equal(parsed.height, 1);
});

test('AI quiz validation rejects overlong fields instead of silently truncating meaning', async t => {
  const cases = [
    ['title', value => { value.title = 'T'.repeat(121); }],
    ['question', value => { value.questions[0].q = 'Q'.repeat(601); }],
    ['choice', value => { value.questions[0].choices[0] = 'C'.repeat(241); }],
    ['explanation', value => { value.questions[0].why = 'W'.repeat(601); }],
    ['tip', value => { value.questions[0].tip = 'A'.repeat(401); }]
  ];
  for (const [field, mutate] of cases) {
    await t.test(field, async () => {
      const value = structuredClone(quiz);
      mutate(value);
      await assert.rejects(generateWithResponse('openai', openAiQuiz(value)), error =>
        error.code === 'AI_QUIZ_INVALID' && error.status === 502 && error.retryable === false);
    });
  }
});

test('AI quiz validation preserves values exactly at every documented text limit', async () => {
  const value = {
    title: 'T'.repeat(120),
    subject: 'Maths',
    questions: [{
      q: 'Q'.repeat(600),
      choices: ['A'.repeat(240), 'B'.repeat(240), 'C'.repeat(240)],
      answer: 0,
      why: 'W'.repeat(600),
      tip: 'P'.repeat(400)
    }]
  };
  const result = await generateWithResponse('openai', openAiQuiz(value));
  assert.equal(result.title.length, 120);
  assert.equal(result.questions[0].q.length, 600);
  assert.deepEqual(result.questions[0].choices.map(choice => choice.length), [240, 240, 240]);
  assert.equal(result.questions[0].why.length, 600);
  assert.equal(result.questions[0].tip.length, 400);
});

test('AI provider termination metadata rejects truncated and filtered output even when JSON parses', async t => {
  const cases = [
    ['OpenAI length', 'openai', { choices: [{ finish_reason: 'length', message: { content: JSON.stringify(quiz) } }] }],
    ['OpenAI content filter', 'openai', { choices: [{ finish_reason: 'content_filter', message: { content: JSON.stringify(quiz) } }] }],
    ['Anthropic max tokens', 'anthropic', { stop_reason: 'max_tokens', content: [{ type: 'text', text: JSON.stringify(quiz) }] }],
    ['Anthropic refusal', 'anthropic', { stop_reason: 'refusal', content: [{ type: 'text', text: JSON.stringify(quiz) }] }]
  ];
  for (const [label, provider, payload] of cases) {
    await t.test(label, async () => {
      await assert.rejects(generateWithResponse(provider, openAiOk(payload)), error =>
        error.code === 'AI_RESPONSE_INVALID' && error.status === 502 && error.retryable === false);
    });
  }
});

test('AI hardening combines fragmented UTF-8, termination metadata and an adaptive three-question quiz', async () => {
  const raw = {
    choices: [{
      finish_reason: 'stop',
      message: { content: JSON.stringify({ ...quiz, title: 'Leçon française – été' }) }
    }]
  };
  const result = await generateWithResponse('openai', streamedProviderResponse(raw, { chunkSize: 1 }));
  assert.equal(result.title, 'Leçon française – été');
  assert.equal(result.questions.length, 3);
});

test('AI provider response rejects an oversized declared Content-Length before reading', async () => {
  let pulls = 0;
  const response = {
    ok: true, status: 200,
    headers: { get: name => name.toLowerCase() === 'content-length' ? String(1024 * 1024 + 1) : null },
    body: new ReadableStream({ pull() { pulls += 1; } }, { highWaterMark: 0 })
  };
  await assert.rejects(generateWithResponse('openai', response), error =>
    error.code === 'AI_RESPONSE_INVALID' && error.status === 502);
  assert.equal(pulls, 0);
});

test('AI provider response cancels a stream that exceeds the byte limit without a length header', async () => {
  let cancelled = false;
  const oversized = {
    choices: [{ message: { content: JSON.stringify(quiz) } }],
    extra: 'x'.repeat(1024 * 1024)
  };
  const response = streamedProviderResponse(oversized, {
    chunkSize: 32768,
    onCancel: () => { cancelled = true; }
  });
  await assert.rejects(generateWithResponse('openai', response), error =>
    error.code === 'AI_RESPONSE_INVALID' && error.status === 502 && error.retryable === false);
  assert.equal(cancelled, true);
});

test('AI provider response keeps a sanitized size refusal when stream cancellation fails', async () => {
  const secret = 'cancel-error-must-not-leak';
  let cancelCalls = 0;
  const oversized = {
    choices: [{ message: { content: JSON.stringify(quiz) } }],
    extra: 'x'.repeat(1024 * 1024)
  };
  const response = streamedProviderResponse(oversized, {
    chunkSize: 32768,
    onCancel: () => { cancelCalls += 1; throw new Error(secret); }
  });
  await assert.rejects(generateWithResponse('openai', response), error => {
    assert.equal(error.code, 'AI_RESPONSE_INVALID');
    assert.equal(error.retryable, false);
    assert.ok(!exposedError(error).includes(secret));
    return true;
  });
  assert.equal(cancelCalls, 1);
});

test('AI provider response rejects malformed UTF-8 instead of silently replacing bytes', async () => {
  const malformed = Buffer.from('{"choices":[{"message":{"content":"Quiz ', 'utf8');
  const invalidTail = Buffer.concat([malformed, Buffer.from([0xc3, 0x28]), Buffer.from('"}}]}', 'utf8')]);
  await assert.rejects(generateWithResponse('openai', streamedProviderResponse(invalidTail, { chunkSize: 1 })), error =>
    error.code === 'AI_RESPONSE_INVALID' && error.status === 502);
});

test('AI hardening rejects a streamed truncated envelope before quiz validation', async () => {
  const raw = { choices: [{ finish_reason: 'length', message: { content: JSON.stringify(quiz) } }] };
  await assert.rejects(generateWithResponse('openai', streamedProviderResponse(raw, { chunkSize: 7 })), error =>
    error.code === 'AI_RESPONSE_INVALID' && error.retryable === false);
});

test('AI hardening classifies a streamed null envelope as invalid rather than retryable', async () => {
  await assert.rejects(generateWithResponse('openai', streamedProviderResponse(null, { chunkSize: 1 })), error =>
    error.code === 'AI_RESPONSE_INVALID' && error.retryable === false);
});

test('AI hardening never exposes provider bodies in JSON or quiz validation errors', async t => {
  const secret = 'provider-response-body-must-not-leak';
  const cases = [
    ['envelope JSON', streamedProviderResponse('{"choices":[{"message":{"content":"' + secret + '"}}]', { chunkSize: 3 })],
    ['quiz JSON', streamedProviderResponse({ choices: [{ message: { content: '{"title":"' + secret + '"' } }] }, { chunkSize: 5 })],
    ['quiz field', openAiQuiz({ ...quiz, title: secret.repeat(10) })]
  ];
  for (const [label, response] of cases) {
    await t.test(label, async () => {
      await assert.rejects(generateWithResponse('openai', response), error => {
        assert.equal(error.retryable, false);
        assert.ok(!exposedError(error).includes(secret));
        assert.ok(!exposedError(error).includes('server-side-test-secret'));
        return true;
      });
    });
  }
});

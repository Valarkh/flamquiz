import test from 'node:test';
import assert from 'node:assert/strict';
import { createQuizGenerator, parseImages } from '../src/ai.js';

// En-têtes réels minimaux (magic bytes + dimensions) pour tester la validation par le contenu.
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
const jpeg = 'data:image/jpeg;base64,' + jpegBytes().toString('base64');
const png = 'data:image/png;base64,' + pngBytes().toString('base64');
const tinyJpeg = 'data:image/jpeg;base64,/9j/2Q==';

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

function openAiOk(payload, extra = {}) {
  return { ok: true, status: 200, headers: { get: () => null }, json: async () => payload, ...extra };
}
function openAiQuiz(value = quiz) {
  return openAiOk({ choices: [{ message: { content: JSON.stringify(value) } }], usage: { prompt_tokens: 12, completion_tokens: 34 } });
}

test('OpenAI adapter sends images server-side and accepts eight questions as the upper bound', async () => {
  let request;
  const generate = createQuizGenerator({
    provider: 'openai',
    apiKey: 'server-side-test-secret',
    model: 'test-vision-model',
    fetchImpl: async (url, options) => {
      request = { url, options };
      return openAiQuiz();
    }
  });
  const result = await generate({ prompt: 'Create a quiz', images: [tinyJpeg] });
  assert.equal(result.questions.length, 8);
  assert.equal(request.url, 'https://api.openai.com/v1/chat/completions');
  assert.equal(request.options.headers.authorization, 'Bearer server-side-test-secret');
  const body = JSON.parse(request.options.body);
  assert.deepEqual(body.messages[1].content[1].image_url, { url: tinyJpeg });
  assert.deepEqual(result.usage, { inputTokens: 12, outputTokens: 34 });
});

test('GPT-6 Luna uses explicit no-reasoning mode compatible with deterministic temperature', async () => {
  let request;
  const generate = createQuizGenerator({
    provider: 'openai',
    apiKey: 'server-side-test-secret',
    model: 'gpt-6-luna',
    fetchImpl: async (url, options) => {
      request = { url, options };
      return openAiQuiz();
    }
  });
  const result = await generate({ prompt: 'Create a quiz', images: [tinyJpeg] });
  const body = JSON.parse(request.options.body);
  assert.equal(result.questions.length, 8);
  assert.equal(body.model, 'gpt-6-luna');
  assert.equal(body.reasoning_effort, 'none');
  assert.equal(body.temperature, 0.2);
  assert.deepEqual(body.response_format, { type: 'json_object' });
});

test('Anthropic adapter validates provider JSON and keeps credentials in server headers', async () => {
  let request;
  const generate = createQuizGenerator({
    provider: 'anthropic',
    apiKey: 'server-side-test-secret',
    model: 'test-vision-model',
    fetchImpl: async (url, options) => {
      request = { url, options };
      return openAiOk({ content: [{ type: 'text', text: JSON.stringify(quiz) }] });
    }
  });
  const result = await generate({ prompt: 'Create a quiz', images: [tinyJpeg] });
  assert.equal(result.questions.length, 8);
  assert.equal(request.options.headers['x-api-key'], 'server-side-test-secret');
  assert.equal(JSON.parse(request.options.body).messages[0].content[1].source.media_type, 'image/jpeg');
});

test('AI adapter rejects an unconfigured provider without making a network request', async () => {
  let called = false;
  const generate = createQuizGenerator({ provider: '', apiKey: '', model: '', fetchImpl: async () => { called = true; } });
  await assert.rejects(generate({ prompt: 'Create a quiz', images: [tinyJpeg] }), error => error.code === 'AI_PROVIDER_NOT_CONFIGURED');
  assert.equal(called, false);
});

test('AI adapter keeps the agreed empty-questions output for an unusable source', async () => {
  const generate = createQuizGenerator({
    provider: 'openai',
    apiKey: 'server-side-test-secret',
    model: 'test-vision-model',
    fetchImpl: async () => openAiQuiz({ title: 'Illisible', subject: 'Maths', questions: [] })
  });
  const result = await generate({ prompt: 'Create a quiz', images: [tinyJpeg] });
  assert.deepEqual(result.questions, []);
});

test('M168 images: magic bytes are checked against the declared MIME type', async () => {
  // Un PNG déclaré en JPEG est refusé même si le base64 est valide.
  const disguised = 'data:image/jpeg;base64,' + pngBytes().toString('base64');
  assert.throws(() => parseImages([disguised]), error => error.code === 'AI_IMAGE_INVALID');
  const parsed = parseImages([jpeg, png]);
  assert.equal(parsed[0].width, 32);
  assert.equal(parsed[0].height, 16);
  assert.equal(parsed[1].width, 32);
  assert.match(parsed[0].sha256, /^[a-f0-9]{64}$/);
});

test('M168 images: oversized pixel count and dimensions are refused', () => {
  const huge = 'data:image/png;base64,' + pngBytes(12000, 12000).toString('base64');
  assert.throws(() => parseImages([huge]), error => error.code === 'AI_IMAGE_TOO_LARGE' && error.status === 413);
  const tooWide = 'data:image/png;base64,' + pngBytes(12001, 10).toString('base64');
  assert.throws(() => parseImages([tooWide]), error => error.code === 'AI_IMAGE_INVALID');
  assert.throws(() => parseImages([]), error => error.code === 'AI_IMAGES_INVALID');
  assert.throws(() => parseImages([jpeg, jpeg, jpeg, jpeg]), error => error.code === 'AI_IMAGES_INVALID');
});

test('M168 provider errors: 429 is rate limited with a bounded Retry-After', async () => {
  const generate = createQuizGenerator({
    provider: 'openai', apiKey: 'server-side-test-secret', model: 'm',
    fetchImpl: async () => ({ ok: false, status: 429, headers: { get: name => name === 'retry-after' ? '9999' : null } })
  });
  await assert.rejects(generate({ prompt: 'p', images: [tinyJpeg] }), error =>
    error.code === 'AI_PROVIDER_RATE_LIMITED' && error.status === 429 && error.retryable === true
    && error.details.retryAfterSeconds === 300);
});

test('M168 provider errors: 5xx is retryable and never leaks the provider body', async () => {
  const generate = createQuizGenerator({
    provider: 'openai', apiKey: 'server-side-test-secret', model: 'm',
    fetchImpl: async () => ({ ok: false, status: 500, headers: { get: () => null }, json: async () => ({ secret: 'provider-internal-detail' }) })
  });
  await assert.rejects(generate({ prompt: 'p', images: [tinyJpeg] }), error => {
    assert.equal(error.code, 'AI_PROVIDER_UNAVAILABLE');
    assert.equal(error.retryable, true);
    assert.ok(!JSON.stringify(error).includes('provider-internal-detail'));
    return true;
  });
});

test('M168 provider errors: unreadable JSON is AI_RESPONSE_INVALID, invalid quiz is AI_QUIZ_INVALID', async () => {
  const badJson = createQuizGenerator({
    provider: 'openai', apiKey: 'server-side-test-secret', model: 'm',
    fetchImpl: async () => openAiOk({ choices: [{ message: { content: 'not json at all' } }] })
  });
  await assert.rejects(badJson({ prompt: 'p', images: [tinyJpeg] }), error => error.code === 'AI_RESPONSE_INVALID');
  const badQuiz = createQuizGenerator({
    provider: 'openai', apiKey: 'server-side-test-secret', model: 'm',
    fetchImpl: async () => openAiQuiz({ title: 'T', subject: 'Maths', questions: [...quiz.questions, { ...quiz.questions[0], q: 'Question 9' }] })
  });
  await assert.rejects(badQuiz({ prompt: 'p', images: [tinyJpeg] }), error => error.code === 'AI_QUIZ_INVALID');
});

test('M168 quiz validation: numerically equivalent choices and duplicated questions are refused', async () => {
  const equivalent = {
    title: 'T', subject: 'Maths',
    questions: quiz.questions.map((q, index) => index === 0 ? { ...q, choices: ['10', '10.0', '12'] } : q)
  };
  const generate = createQuizGenerator({
    provider: 'openai', apiKey: 'server-side-test-secret', model: 'm',
    fetchImpl: async () => openAiQuiz(equivalent)
  });
  await assert.rejects(generate({ prompt: 'p', images: [tinyJpeg] }), error => error.code === 'AI_QUIZ_INVALID');
  const duplicated = {
    title: 'T', subject: 'Maths',
    questions: quiz.questions.map((q, index) => index === 1 ? { ...q, q: 'Question 1' } : q)
  };
  const generate2 = createQuizGenerator({
    provider: 'openai', apiKey: 'server-side-test-secret', model: 'm',
    fetchImpl: async () => openAiQuiz(duplicated)
  });
  await assert.rejects(generate2({ prompt: 'p', images: [tinyJpeg] }), error => error.code === 'AI_QUIZ_INVALID');
});

test('M168 timeout: a silent provider ends in AI_PROVIDER_TIMEOUT (504, retryable)', async () => {
  const generate = createQuizGenerator({
    provider: 'openai', apiKey: 'server-side-test-secret', model: 'm', timeoutMs: 1000,
    fetchImpl: (url, options) => new Promise((resolve, reject) => {
      options.signal.addEventListener('abort', () => reject(new Error('aborted')), { once: true });
    })
  });
  const started = Date.now();
  await assert.rejects(generate({ prompt: 'p', images: [tinyJpeg] }), error =>
    error.code === 'AI_PROVIDER_TIMEOUT' && error.status === 504 && error.retryable === true);
  assert.ok(Date.now() - started < 5000, 'timeout must be bounded');
});

test('M168 cancellation: a client abort is distinguished from a provider timeout', async () => {
  const controller = new AbortController();
  controller.abort();
  const generate = createQuizGenerator({
    provider: 'openai', apiKey: 'server-side-test-secret', model: 'm', timeoutMs: 60000,
    fetchImpl: (url, options) => new Promise((resolve, reject) => {
      if (options.signal.aborted) reject(new Error('aborted'));
      else options.signal.addEventListener('abort', () => reject(new Error('aborted')), { once: true });
    })
  });
  await assert.rejects(generate({ prompt: 'p', images: [tinyJpeg], signal: controller.signal }), error =>
    error.code === 'AI_REQUEST_ABORTED' && error.status === 499 && error.retryable === false);
});

test('M168 zero retry: exactly one provider call per generation, even on retryable errors', async () => {
  let calls = 0;
  const generate = createQuizGenerator({
    provider: 'openai', apiKey: 'server-side-test-secret', model: 'm',
    fetchImpl: async () => { calls += 1; return { ok: false, status: 503, headers: { get: () => null } }; }
  });
  await assert.rejects(generate({ prompt: 'p', images: [tinyJpeg] }), error => error.code === 'AI_PROVIDER_UNAVAILABLE');
  assert.equal(calls, 1);
});


test('AI system prompt requires question-grounded, semantically safe tips', async () => {
  let request;
  const generate = createQuizGenerator({
    provider: 'mistral',
    apiKey: 'server-side-test-secret',
    model: 'mistral-small-2603',
    fetchImpl: async (url, options) => {
      request = JSON.parse(options.body);
      return openAiQuiz();
    }
  });
  await generate({ prompt: 'Create a quiz', images: [tinyJpeg] });
  const system = request.messages.find(message => message.role === 'system')?.content ?? '';
  assert.match(system, /méthode courte, exacte et directement applicable à cette question précise/);
  assert.match(system, /vérifie-la à partir de l’énoncé et de la bonne réponse/);
  assert.match(system, /ne confonds jamais le sujet avec le verbe/);
  assert.match(system, /consigne neutre et sûre/);
  assert.match(system, /ne jamais contredire le contenu fourni/);
});

test('M199 grounded prompt is opt-in and guards table referents and diagram sequence', async () => {
  let request;
  const generate = createQuizGenerator({
    provider: 'mistral',
    apiKey: 'server-side-test-secret',
    model: 'mistral-small-2603',
    systemPromptVariant: 'grounded',
    fetchImpl: async (url, options) => {
      request = JSON.parse(options.body);
      return openAiQuiz();
    }
  });
  await generate({ prompt: 'Create a quiz', images: [tinyJpeg] });
  const system = request.messages.find(message => message.role === 'system')?.content ?? '';
  assert.match(system, /nomme explicitement la ligne, la ville, la catégorie ou l’objet comparé/);
  assert.match(system, /ne dis jamais « cette ville »/);
  assert.match(system, /respecte strictement l’ordre des flèches et les relations cause-effet/);
  assert.match(system, /distingue le phénomène de ce qu’il produit/);
  assert.match(system, /un enfant doit pouvoir identifier exactement l’objet demandé/);
});

test('Mistral adapter uses the EU endpoint, bearer auth, image data URLs, JSON mode and usage', async () => {
  let request;
  const generate = createQuizGenerator({
    provider: 'mistral',
    apiKey: 'server-side-test-secret',
    model: 'mistral-small-2603',
    fetchImpl: async (url, options) => {
      request = { url, options };
      return openAiOk({
        choices: [{ message: { content: JSON.stringify(quiz) }, finish_reason: 'stop' }],
        usage: { prompt_tokens: 4025, completion_tokens: 2000 }
      });
    }
  });
  const result = await generate({ prompt: 'Create a quiz', images: [tinyJpeg, png] });
  assert.equal(result.questions.length, 8);
  assert.equal(request.url, 'https://api.eu.mistral.ai/v1/chat/completions');
  assert.equal(request.options.headers.authorization, 'Bearer server-side-test-secret');
  const body = JSON.parse(request.options.body);
  assert.equal(body.model, 'mistral-small-2603');
  assert.equal(body.temperature, 0.2);
  assert.deepEqual(body.response_format, { type: 'json_object' });
  assert.equal(body.messages[1].content[1].image_url, tinyJpeg);
  assert.equal(body.messages[1].content[2].image_url, png);
  assert.deepEqual(result.usage, { inputTokens: 4025, outputTokens: 2000 });
});

test('Mistral adapter accepts an explicitly configured EU-compatible endpoint', async () => {
  let requestUrl;
  const generate = createQuizGenerator({
    provider: 'mistral',
    apiKey: 'server-side-test-secret',
    model: 'mistral-large-4-0',
    baseUrl: 'https://api.eu.mistral.ai/v1/chat/completions',
    fetchImpl: async (url) => { requestUrl = url; return openAiQuiz(); }
  });
  await generate({ prompt: 'Create a quiz', images: [tinyJpeg] });
  assert.equal(requestUrl, 'https://api.eu.mistral.ai/v1/chat/completions');
});

test('AI adapter rejects unknown providers without making a network request', async () => {
  let called = false;
  const generate = createQuizGenerator({ provider: 'unknown', apiKey: 'server-side-test-secret', model: 'm', fetchImpl: async () => { called = true; } });
  await assert.rejects(generate({ prompt: 'p', images: [tinyJpeg] }), error => error.code === 'AI_PROVIDER_NOT_CONFIGURED');
  assert.equal(called, false);
});


test('Mistral provider errors normalize rate limits without exposing provider payloads', async () => {
  const generate = createQuizGenerator({
    provider: 'mistral',
    apiKey: 'server-side-test-secret',
    model: 'mistral-small-2603',
    fetchImpl: async () => ({
      ok: false,
      status: 429,
      headers: { get: name => name === 'retry-after' ? '12' : null },
      json: async () => ({ detail: 'private provider diagnostic' })
    })
  });
  await assert.rejects(generate({ prompt: 'p', images: [tinyJpeg] }), error => {
    assert.equal(error.code, 'AI_PROVIDER_RATE_LIMITED');
    assert.equal(error.status, 429);
    assert.equal(error.retryable, true);
    assert.equal(error.details.retryAfterSeconds, 12);
    assert.ok(!JSON.stringify(error).includes('private provider diagnostic'));
    return true;
  });
});


test('OpenAI keeps its image_url object shape while Mistral uses a string', async () => {
  const requests = [];
  for (const provider of ['openai', 'mistral']) {
    const generate = createQuizGenerator({
      provider,
      apiKey: 'server-side-test-secret',
      model: provider === 'mistral' ? 'mistral-small-2603' : 'gpt-6-luna',
      fetchImpl: async (url, options) => {
        requests.push(JSON.parse(options.body));
        return openAiQuiz();
      }
    });
    await generate({ prompt: 'Create a quiz', images: [tinyJpeg] });
  }
  assert.equal(typeof requests[0].messages[1].content[1].image_url, 'object');
  assert.equal(typeof requests[1].messages[1].content[1].image_url, 'string');
});


test('M198.X fraction choices: equivalent fractions and mixed numbers are rejected', async () => {
  for (const choices of [
    ['6/4', '1 1/2', '3/2'],
    ['¾', '3/4', '1/2'],
    ['1 ½', '3/2', '2'],
    ['-0½', '-1/2', '1/2'],
    ['2/3', '4/6', '1/3']
  ]) {
    const equivalent = {
      title: 'T',
      subject: 'Maths',
      questions: quiz.questions.map((question, index) => index === 0
        ? { ...question, choices }
        : question)
    };
    const generate = createQuizGenerator({
      provider: 'mistral',
      apiKey: 'server-side-test-secret',
      model: 'mistral-small-2603',
      fetchImpl: async () => openAiQuiz(equivalent)
    });
    await assert.rejects(generate({ prompt: 'p', images: [tinyJpeg] }), error => error.code === 'AI_QUIZ_INVALID');
  }
});

test('M198.X distinct fraction choices remain accepted', async () => {
  const distinct = {
    title: 'T',
    subject: 'Maths',
    questions: quiz.questions.map((question, index) => index === 0
      ? { ...question, choices: ['1/2', '2/3', '3/4'] }
      : question)
  };
  const generate = createQuizGenerator({
    provider: 'mistral',
    apiKey: 'server-side-test-secret',
    model: 'mistral-small-2603',
    fetchImpl: async () => openAiQuiz(distinct)
  });
  const result = await generate({ prompt: 'p', images: [tinyJpeg] });
  assert.equal(result.questions.length, 8);
});


test('M199 compact system prompt is opt-in and preserves mandatory pedagogical constraints', async () => {
  const requests = [];
  const makeFetch = async (_url, init) => {
    requests.push(JSON.parse(init.body));
    return openAiQuiz();
  };
  const common = {
    provider: 'openai',
    apiKey: 'test-key-not-real',
    model: 'test-model',
    fetchImpl: makeFetch
  };
  await createQuizGenerator(common)({ prompt: 'Leçon de fractions', images: [jpeg] });
  await createQuizGenerator({ ...common, systemPromptVariant: 'compact' })({ prompt: 'Leçon de fractions', images: [jpeg] });

  const current = requests[0].messages.find(message => message.role === 'system').content;
  const compact = requests[1].messages.find(message => message.role === 'system').content;
  assert.ok(compact.length < current.length, 'compact prompt must be shorter');
  for (const required of [
    'title', 'subject', 'questions', 'Maths', 'Français', 'Histoire', 'Géographie',
    'Sciences', 'Anglais', 'Autres', 'exactement 4', 'answer', 'why', 'tip',
    'SIMPLE', 'VISUEL', 'INTERACTIF', 'M177', 'physical-manipulation',
    'transferCheck', 'sourceRefs', 'provenance', 'questions:[ ]'
  ]) {
    if (required === 'questions:[ ]') {
      assert.match(compact, /questions:\[\]/);
    } else {
      assert.ok(compact.includes(required), 'compact prompt missing: ' + required);
    }
  }
  assert.ok(current.includes('n’invente aucune animation'));
  assert.ok(compact.includes('aucune animation inventée'));
});

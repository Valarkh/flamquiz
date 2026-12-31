import test from 'node:test';
import assert from 'node:assert/strict';
import { createClaudeCompatibility } from '../src/claude-compat.js';
import { createLocalStore, createHashPort } from '../../prototype-local/m153-quiz-completion/src/simulated-adapters.js';
import { OfflineQuizCompletionCore } from '../../prototype-local/m153-quiz-completion/src/offline-core.js';
import { makeSnapshot, offlineInput, createHarness, makeQuiz } from '../../prototype-local/m153-quiz-completion/test/helpers.js';

const FAMILY = 'family-1';
const PROFILE = 'profile-1';
const defaultStorage = new Map();
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: key => defaultStorage.get(key) ?? null,
    setItem: (key, value) => defaultStorage.set(key, String(value)),
    removeItem: key => defaultStorage.delete(key)
  }
});
test.beforeEach(() => defaultStorage.clear());

function makeGeneratedQuiz(overrides = {}) {
  return {
    id: "quiz-1", quizId: "quiz-1", quizVersion: "v1", title: "Généré",
    questions: Array.from({ length: 8 }, (_value, index) => ({
      q: "Question " + (index + 1) + " ?", choices: ["Réponse A", "Réponse B", "Réponse C"],
      answer: 1, why: "Explication de la réponse.", tip: "Indice utile."
    })),
    ...overrides
  };
}
function makeGenerationEnvelope(generationId, quiz = makeGeneratedQuiz(), overrides = {}) {
  return {
    quiz: { ...quiz, generationId },
    generation: {
      generationId, status: "completed", quizId: "quiz-1", quizVersion: "v1",
      documentRevision: 1, ...overrides.generation
    },
    documentRevision: Object.hasOwn(overrides, "documentRevision") ? overrides.documentRevision : 1
  };
}

function makeRuntime(overrides = {}) {
  const calls = { publish: [], put: [], metadata: [], generate: [] };
  const documents = new Map();
  const offline = () => { const e = new Error('offline'); e.code = 'NETWORK_UNAVAILABLE'; throw e; };
  const runtime = {
    calls,
    documents,
    async getSession() { return { access_token: 'token' }; },
    async getDeviceId() { return 'device-1'; },
    async getProfileDocuments() { return { documents: [...documents.values()] }; },
    async putProfileDocument(profileId, documentId, data, baseRevision) {
      calls.put.push({ profileId, documentId, data, baseRevision });
      const revision = (documents.get(documentId)?.revision || 0) + 1;
      documents.set(documentId, { id: documentId, revision, payload: data });
      return { document: { id: documentId, revision } };
    },
    async getProfileSnapshot() { return offline(); },
    async completeQuiz() { return offline(); },
    async publishQuizVersion(profileId, quiz) {
      calls.publish.push({ profileId, quiz });
      return { quiz: { ...quiz, quizId: quiz.quizId || 'quiz-1', quizVersion: 'v1' } };
    },
    async updateQuizMetadata(profileId, quizId, metadata) {
      calls.metadata.push({ profileId, quizId, metadata });
      return { quiz: { quizId, quizVersion: metadata.quizVersion || 'v1' } };
    },
    async generateQuiz(args) { calls.generate.push(args); return makeGeneratedQuiz(); },
    ...overrides
  };
  return runtime;
}

function makeCompat(runtime) {
  return createClaudeCompatibility({
    runtime, familyId: FAMILY, profileId: PROFILE,
    createLocalStore: (options) => createLocalStore(options),
    hashPort: createHashPort()
  });
}

test('services user/db : identité familiale et refus de scope étranger', async () => {
  const compat = makeCompat(makeRuntime());
  const user = compat.use('user');
  assert.equal(await user.id(), FAMILY);
  assert.throws(() => compat.use('db').collection('data/users/autre'), /FAMILY_SCOPE_MISMATCH/);
  assert.throws(() => compat.use('inconnu'), /Unsupported legacy runtime resource/);
  compat.dispose();
});

test('documents : une mise à jour best de quiz IA terminé ne republie pas sa version', async () => {
  const generationId = 'gen-immutable-1';
  const quiz = { ...makeGeneratedQuiz(), generationId };
  const runtime = makeRuntime({
    async getAiGeneration(_profileId, requestedId) {
      assert.equal(requestedId, generationId);
      return {
        quiz,
        generation: {
          generationId, status: 'completed', quizId: quiz.quizId,
          quizVersion: quiz.quizVersion, documentRevision: 1
        },
        documentRevision: 1
      };
    }
  });
  const compat = makeCompat(runtime);
  const collection = compat.use('db').collection('data/users/' + FAMILY);
  await collection.doc(quiz.id).set({ ...quiz, best: 4 });
  assert.equal(runtime.calls.metadata.length, 0, 'aucune nouvelle version de quiz');
  assert.equal(runtime.calls.publish.length, 0, 'aucune republication');
  assert.equal(runtime.calls.put.length, 1, 'seul le document de progression est mis à jour');
  assert.equal(runtime.calls.put[0].data.quizVersion, 'v1');
  assert.equal(runtime.calls.put[0].data.generationId, generationId);
  compat.dispose();
});

test('documents : une sauvegarde IA ne peut modifier que best', async () => {
  const generationId = 'gen-immutable-guard';
  const original = { ...makeGeneratedQuiz(), generationId, quizType: 'photo', createdAt: '2026-12-30T00:00:00.000Z' };
  for (const mutate of [
    quiz => { quiz.questions = []; },
    quiz => { delete quiz.quizType; },
    quiz => { delete quiz.createdAt; },
    quiz => { quiz.questions[0].q = 'Question altérée'; }
  ]) {
    const runtime = makeRuntime({
      async getAiGeneration() {
        return { quiz: original, generation: {
          generationId, status: 'completed', quizId: original.quizId,
          quizVersion: original.quizVersion, documentRevision: 1
        }, documentRevision: 1 };
      }
    });
    const compat = makeCompat(runtime);
    const payload = { ...structuredClone(original), documentRevision: 1, generationStatus: 'completed' };
    mutate(payload);
    payload.best = 7;
    await assert.rejects(
      () => compat.use('db').collection('data/users/' + FAMILY).doc(original.id).set(payload),
      error => error.code === 'AI_GENERATION_RESULT_UNAVAILABLE'
    );
    assert.equal(runtime.calls.put.length, 0, 'aucune charge altérée ne doit atteindre putProfileDocument');
    compat.dispose();
  }
});

test('documents : set/get avec révision, conflit attaché au document distant', async () => {
  const runtime = makeRuntime();
  const compat = makeCompat(runtime);
  const col = compat.use('db').collection('data/users/' + FAMILY);
  await col.doc('note').set({ id: 'note', text: 'hello' });
  assert.equal((await col.doc('note').get()).text, 'hello');
  assert.equal(runtime.calls.put[0].baseRevision, 0);

  runtime.documents.set('note', { id: 'note', revision: 4, payload: { id: 'note', text: 'remote' } });
  runtime.putProfileDocument = async () => { const e = new Error('conflit'); e.code = 'DOCUMENT_REVISION_CONFLICT'; throw e; };
  await assert.rejects(
    () => col.doc('note').set({ id: 'note', text: 'local' }),
    error => error.code === 'DOCUMENT_REVISION_CONFLICT' && error.remoteDocument?.text === 'remote'
  );
  compat.dispose();
});

test('documents : refuse toute copie privée d’un contenu officiel du catalogue', async () => {
  const runtime = makeRuntime();
  const compat = makeCompat(runtime);
  const collection = compat.use('db').collection('data/users/' + FAMILY);
  const official = {
    ...makeGeneratedQuiz(),
    id: 'catalogue-unit',
    quizId: 'catalogue-unit',
    contentScope: 'official',
    quizType: 'training',
    train: true
  };
  await assert.rejects(() => collection.doc(official.id).set(official),
    error => error.code === 'CATALOGUE_IDENTITY_RESERVED');
  await assert.rejects(() => collection.doc('private-copy').set({
    ...official,
    id: 'private-copy',
    contentScope: undefined
  }), error => error.code === 'CATALOGUE_IDENTITY_RESERVED');
  assert.equal(runtime.calls.put.length, 0);
  assert.equal(runtime.calls.metadata.length, 0);
  assert.equal(runtime.calls.publish.length, 0);
  compat.dispose();
});

test('sample.json transmet profil, niveau et images au runtime', async () => {
  const runtime = makeRuntime();
  const compat = makeCompat(runtime);
  const quiz = await compat.use('sample').json('Une leçon', { images: [], level: '6e' });
  assert.equal(quiz.title, 'Généré');
  assert.equal(runtime.calls.generate[0].profileId, PROFILE);
  assert.equal(runtime.calls.generate[0].level, '6e');
  compat.dispose();
});

test('completeQuiz : publication avec identité des choix conservée après mélange', async () => {
  const runtime = makeRuntime();
  const compat = makeCompat(runtime);
  const quiz = {
    id: 'q1', title: 'Quiz', subject: 'Maths', level: '6e',
    questions: [{ q: 'Question ?', choices: ['a', 'b', 'c'], answer: 2, why: 'parce que', tip: 'astuce' }]
  };
  const result = await compat.completeQuiz(quiz, [2]);
  assert.equal(runtime.calls.publish.length, 1);
  const published = runtime.calls.publish[0].quiz;
  const question = published.questions[0];
  assert.equal(question.choices.length, 3);
  assert.equal(question.correctChoiceId, question.choices[2].id, 'le bon choix reste associé à la bonne réponse après mélange');
  assert.equal(new Set(question.choices.map(c => c.id)).size, 3);
  assert.equal(result.localDurable, true);
  assert.equal(result.remoteStatus, 'pending', 'hors ligne : opération durable en attente');
  assert.equal(typeof result.operationId, 'string');
  assert.equal(typeof result.attemptId, 'string');
  compat.dispose();
});

test('completeQuiz avec quizId/quizVersion : métadonnées sans republication', async () => {
  const runtime = makeRuntime();
  const compat = makeCompat(runtime);
  const quiz = {
    quizId: 'quiz-9', quizVersion: 'v3', id: 'quiz-9', title: 'Quiz', subject: 'Maths', level: '6e',
    questions: [{ q: 'Question ?', choices: ['a', 'b'], answer: 0, why: 'w', tip: 't' }]
  };
  await compat.completeQuiz(quiz, [0]);
  assert.equal(runtime.calls.publish.length, 0, 'pas de republication lors de la complétion');
  assert.equal(runtime.calls.metadata.length, 0, 'pas de métadonnée lors de la complétion seule');

  // La sauvegarde du document quiz (store(quiz) dans le jeu) passe par db.set → métadonnées.
  await compat.use('db').collection('data/users/' + FAMILY).doc('quiz-9').set(quiz);
  assert.equal(runtime.calls.publish.length, 0, 'toujours pas de republication');
  assert.equal(runtime.calls.metadata.length, 1);
  assert.equal(runtime.calls.metadata[0].metadata.quizVersion, 'v3');
  assert.equal(Object.hasOwn(runtime.calls.metadata[0].metadata, 'chapterId'), false,
    'un quiz historique sans chapitre explicite laisse le serveur préserver le chapitre canonique');
  compat.dispose();
});


test('sample.json : enveloppe completed malformée conserve la même intention de reprise', async () => {
  const values = new Map();
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: key => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, String(value)),
      removeItem: key => values.delete(key)
    }
  });
  try {
    const runtime = makeRuntime({
      async generateQuiz(args) {
        this.calls.generate.push(args);
        return {
          quiz: null,
          documentRevision: 1,
          generation: { generationId: args.generationId, status: 'completed' }
        };
      }
    });
    const compat = makeCompat(runtime);
    await assert.rejects(compat.use('sample').json('Une leçon', { images: [] }),
      error => error.code === 'SERVER_RESPONSE_INVALID');
    await assert.rejects(compat.use('sample').json('Une leçon', { images: [] }),
      error => error.code === 'SERVER_RESPONSE_INVALID');
    assert.equal(runtime.calls.generate.length, 2);
    assert.equal(runtime.calls.generate[0].generationId, runtime.calls.generate[1].generationId);
    compat.dispose();
  } finally {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else delete globalThis.localStorage;
  }
});

test('sample.json : outcome_unknown conserve la même clé d’idempotence', async () => {
  let attempt = 0;
  const runtime = makeRuntime({
    async generateQuiz(args) {
      this.calls.generate.push(args);
      if (++attempt === 1) {
        const error = new Error('outcome uncertain');
        error.code = 'AI_GENERATION_OUTCOME_UNKNOWN';
        error.retryable = false;
        error.status = 409;
        throw error;
      }
      return makeGenerationEnvelope(args.generationId);
    }
  });
  const compat = makeCompat(runtime);
  await assert.rejects(compat.use('sample').json('Même leçon', { images: [] }),
    error => error.code === 'AI_GENERATION_OUTCOME_UNKNOWN');
  assert.ok(globalThis.localStorage.getItem('flamquiz.ai-pending.' + PROFILE));
  await compat.use('sample').json('Même leçon', { images: [] });
  assert.equal(runtime.calls.generate.length, 2);
  assert.equal(runtime.calls.generate[0].generationId, runtime.calls.generate[1].generationId);
  compat.dispose();
});

test('sample.json : erreur de lecture et état JSON invalide bloquent toute nouvelle génération', async () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  let writes = 0;
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem() { throw new Error('storage read denied'); }, setItem() { writes += 1; }, removeItem() {} }
  });
  try {
    const runtime = makeRuntime();
    const compat = makeCompat(runtime);
    await assert.rejects(compat.use('sample').json('Leçon', { images: [] }),
      error => error.code === 'AI_RECOVERY_STORAGE_UNAVAILABLE');
    assert.equal(runtime.calls.generate.length, 0);
    assert.equal(writes, 0);
    compat.dispose();
  } finally {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else delete globalThis.localStorage;
  }
  for (const raw of ['{broken-json', JSON.stringify({ generationId: 'bad id', fingerprint: 'a'.repeat(64) })]) {
    const values = new Map([['flamquiz.ai-pending.' + PROFILE, raw]]);
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: key => values.get(key) ?? null,
        setItem: (key, value) => values.set(key, String(value)),
        removeItem: key => values.delete(key)
      }
    });
    const runtime = makeRuntime();
    const compat = makeCompat(runtime);
    await assert.rejects(compat.use('sample').json('Leçon', { images: [] }),
      error => error.code === 'AI_RECOVERY_STATE_INVALID');
    assert.equal(runtime.calls.generate.length, 0);
    assert.equal(values.get('flamquiz.ai-pending.' + PROFILE), raw);
    compat.dispose();
  }
  if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
  else delete globalThis.localStorage;
});

test('sample.json : quiz vide ou identifiants contradictoires conservent le pending', async () => {
  const invalidQuizzes = [
    makeGeneratedQuiz({ questions: Array.from({ length: 8 }, () => ({})) }),
    makeGeneratedQuiz({ quizId: 'other-quiz', quizVersion: 'other-version' })
  ];
  for (const quiz of invalidQuizzes) {
    const values = new Map();
    const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: key => values.get(key) ?? null,
        setItem: (key, value) => values.set(key, String(value)),
        removeItem: key => values.delete(key)
      }
    });
    try {
      const runtime = makeRuntime({
        async generateQuiz(args) {
          this.calls.generate.push(args);
          return makeGenerationEnvelope(args.generationId, quiz);
        }
      });
      const compat = makeCompat(runtime);
      await assert.rejects(compat.use('sample').json('Leçon invalide', { images: [] }),
        error => error.code === 'SERVER_RESPONSE_INVALID');
      assert.ok(values.has('flamquiz.ai-pending.' + PROFILE));
      compat.dispose();
    } finally {
      if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
      else delete globalThis.localStorage;
    }
  }
});

test('sample.json : enveloppes completed valides conservent les nombres de questions 1, 2, 5, 7 et 8', async () => {
  for (const count of [1, 2, 5, 7, 8]) {
    const runtime = makeRuntime({
      async generateQuiz(args) {
        this.calls.generate.push(args);
        const quiz = makeGeneratedQuiz({
          questions: Array.from({ length: count }, (_value, index) => ({
            q: "Question " + (index + 1) + " ?", choices: ["A", "B", "C"],
            answer: 1, why: "Explication.", tip: "Indice."
          }))
        });
        return makeGenerationEnvelope(args.generationId, quiz);
      }
    });
    const compat = makeCompat(runtime);
    const quiz = await compat.use('sample').json('Leçon adaptative', { images: [] });
    assert.equal(quiz.questions.length, count);
    assert.equal(defaultStorage.has('flamquiz.ai-pending.' + PROFILE), false);
    compat.dispose();
  }
});

test('sample.json : not_found d’un autre generationId ne résout pas le pending', async () => {
  const values = new Map();
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: key => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, String(value)),
      removeItem: key => values.delete(key)
    }
  });
  try {
    let generateCalls = 0;
    const runtime = makeRuntime({
      async generateQuiz(args) {
        this.calls.generate.push(args);
        generateCalls += 1;
        const error = new Error('unknown');
        error.code = 'AI_GENERATION_OUTCOME_UNKNOWN';
        throw error;
      },
      async getAiGeneration() {
        return { generation: { generationId: 'other-generation', status: 'not_found' }, quiz: null };
      }
    });
    const compat = makeCompat(runtime);
    await assert.rejects(compat.use('sample').json('Intention conservée', { images: [] }),
      error => error.code === 'AI_GENERATION_OUTCOME_UNKNOWN');
    const before = values.get('flamquiz.ai-pending.' + PROFILE);
    await assert.rejects(compat.use('sample').json('Contenu différent', { images: [] }),
      error => error.code === 'AI_RECOVERY_PENDING');
    assert.equal(generateCalls, 1);
    assert.equal(values.get('flamquiz.ai-pending.' + PROFILE), before);
    compat.dispose();
  } finally {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else delete globalThis.localStorage;
  }
});

test('sample.json : completed exige tous les identifiants obligatoires et cohérents', async () => {
  const invalidEnvelope = [
    envelope => { delete envelope.quiz.id; },
    envelope => { delete envelope.quiz.quizId; },
    envelope => { delete envelope.quiz.quizVersion; },
    envelope => { delete envelope.quiz.generationId; },
    envelope => { delete envelope.generation.quizId; },
    envelope => { delete envelope.generation.quizVersion; },
    envelope => { envelope.quiz.id = 'other-quiz'; },
    envelope => { envelope.quiz.quizId = ' '; },
    envelope => { envelope.generation.quizVersion = 'bad version'; }
  ];
  for (const corrupt of invalidEnvelope) {
    const values = new Map();
    const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: key => values.get(key) ?? null,
        setItem: (key, value) => values.set(key, String(value)),
        removeItem: key => values.delete(key)
      }
    });
    try {
      const runtime = makeRuntime({
        async generateQuiz(args) {
          this.calls.generate.push(args);
          const envelope = makeGenerationEnvelope(args.generationId);
          corrupt(envelope);
          return envelope;
        }
      });
      const compat = makeCompat(runtime);
      await assert.rejects(compat.use('sample').json('Leçon avec identité invalide', { images: [] }),
        error => error.code === 'SERVER_RESPONSE_INVALID');
      assert.equal(runtime.calls.generate.length, 1);
      assert.equal(runtime.calls.publish.length, 0);
      assert.ok(values.has('flamquiz.ai-pending.' + PROFILE), 'pending conservé après réponse completed malformée');
      compat.dispose();
    } finally {
      if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
      else delete globalThis.localStorage;
    }
  }
});

test('sample.json : completed malformé ne résout pas une intention incertaine', async () => {
  const values = new Map();
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: key => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, String(value)),
      removeItem: key => values.delete(key)
    }
  });
  try {
    let generateCalls = 0;
    let lookupCalls = 0;
    const runtime = makeRuntime({
      async generateQuiz(args) {
        this.calls.generate.push(args);
        generateCalls += 1;
        const error = new Error('outcome uncertain');
        error.code = 'AI_GENERATION_OUTCOME_UNKNOWN';
        throw error;
      },
      async getAiGeneration(_profileId, generationId) {
        lookupCalls += 1;
        const envelope = makeGenerationEnvelope(generationId);
        delete envelope.quiz.quizVersion;
        delete envelope.generation.quizVersion;
        return envelope;
      }
    });
    const compat = makeCompat(runtime);
    await assert.rejects(compat.use('sample').json('Intention initiale', { images: [] }),
      error => error.code === 'AI_GENERATION_OUTCOME_UNKNOWN');
    const before = values.get('flamquiz.ai-pending.' + PROFILE);
    await assert.rejects(compat.use('sample').json('Contenu différent', { images: [] }),
      error => error.code === 'AI_RECOVERY_PENDING');
    assert.equal(generateCalls, 1, 'aucune nouvelle génération après completed malformé');
    assert.equal(lookupCalls, 1);
    assert.equal(runtime.calls.publish.length, 0, 'aucune republication legacy');
    assert.equal(values.get('flamquiz.ai-pending.' + PROFILE), before, 'generationId initial conservé');
    compat.dispose();
  } finally {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else delete globalThis.localStorage;
  }
});

test('sample.json : duplicate après échec de nettoyage restitue le quiz avec le même generationId', async () => {
  const values = new Map();
  let removeFailures = 1;
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: key => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, String(value)),
      removeItem(key) {
        if (removeFailures-- > 0) throw new Error('storage cleanup denied');
        values.delete(key);
      }
    }
  });
  try {
    const runtime = makeRuntime({
      async generateQuiz(args) {
        this.calls.generate.push(args);
        return makeGenerationEnvelope(args.generationId, makeGeneratedQuiz(), { documentRevision: null });
      }
    });
    const compat = makeCompat(runtime);
    assert.equal((await compat.use('sample').json('Leçon duplicate', { images: [] })).title, 'Généré');
    assert.ok(values.has('flamquiz.ai-pending.' + PROFILE));
    assert.equal((await compat.use('sample').json('Leçon duplicate', { images: [] })).title, 'Généré');
    assert.equal(runtime.calls.generate.length, 2);
    assert.equal(runtime.calls.generate[0].generationId, runtime.calls.generate[1].generationId);
    assert.equal(values.has('flamquiz.ai-pending.' + PROFILE), false);
    compat.dispose();
  } finally {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else delete globalThis.localStorage;
  }
});

test('sample.json : une nouvelle demande ne remplace pas une intention outcome_unknown', async () => {
  const values = new Map();
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: key => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, String(value)),
      removeItem: key => values.delete(key)
    }
  });
  try {
    let calls = 0;
    let lookupId = null;
    const runtime = makeRuntime({
      async generateQuiz(args) {
        this.calls.generate.push(args);
        calls += 1;
        const error = new Error('unknown');
        error.code = 'AI_GENERATION_OUTCOME_UNKNOWN';
        throw error;
      },
      async getAiGeneration(_profileId, generationId) {
        lookupId = generationId;
        return { generation: { generationId, status: 'outcome_unknown' }, quiz: null };
      }
    });
    const compat = makeCompat(runtime);
    await assert.rejects(compat.use('sample').json('Première leçon', { images: [] }),
      error => error.code === 'AI_GENERATION_OUTCOME_UNKNOWN');
    const before = values.get('flamquiz.ai-pending.' + PROFILE);
    await assert.rejects(compat.use('sample').json('Autre leçon', { images: [] }),
      error => error.code === 'AI_RECOVERY_PENDING');
    assert.equal(calls, 1, 'aucune nouvelle génération ne démarre');
    assert.equal(lookupId, JSON.parse(before).generationId);
    assert.equal(values.get('flamquiz.ai-pending.' + PROFILE), before, 'l’intention incertaine reste intacte');
    compat.dispose();
  } finally {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else delete globalThis.localStorage;
  }
});

test('sample.json : stockage durable indisponible bloque la requête avant génération', async () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: () => null, setItem: () => { throw new Error('quota exceeded'); }, removeItem() {} }
  });
  try {
    const runtime = makeRuntime();
    const compat = makeCompat(runtime);
    await assert.rejects(compat.use('sample').json('Une leçon', { images: [] }),
      error => error.code === 'AI_RECOVERY_STORAGE_UNAVAILABLE');
    assert.equal(runtime.calls.generate.length, 0);
    compat.dispose();
  } finally {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else delete globalThis.localStorage;
  }
});


test('dispose pendant server.send : le store reste ouvert jusqu’à la réponse engagée', async () => {
  const scope = { installationId: 'device-1', familyId: FAMILY, profileId: PROFILE };
  const harness = createHarness({
    quizzes: [makeQuiz({ familyId: FAMILY, profileId: PROFILE })],
    sessions: [{
      sessionToken: 'session-alice', sessionId: 'session-1', accountId: 'account-a',
      familyId: FAMILY, profileIds: [PROFILE], deviceId: 'device-1', status: 'active'
    }]
  });
  const store = createLocalStore({ scope });
  const seed = new OfflineQuizCompletionCore({
    store,
    server: { async restore() { throw new Error('not used'); }, async send() { throw new Error('not used'); } },
    hash: harness.hash,
    scope
  });
  await seed.completeOffline(offlineInput({ familyId: FAMILY, profileId: PROFILE }));

  let releaseSend;
  let markSendStarted;
  const sendGate = new Promise(resolve => { releaseSend = resolve; });
  const sendStarted = new Promise(resolve => { markSendStarted = resolve; });
  let closeCalls = 0;
  store.close = () => { closeCalls += 1; };
  const runtime = makeRuntime({
    async getSession() { return { access_token: 'session-alice' }; },
    async getDeviceId() { return 'device-1'; },
    async getProfileSnapshot() {
      return { snapshot: await makeSnapshot(harness.hash, scope, 0) };
    },
    async completeQuiz(_profileId, input) {
      markSendStarted();
      await sendGate;
      return await harness.gateway.send(input);
    }
  });
  const compat = createClaudeCompatibility({
    runtime, familyId: FAMILY, profileId: PROFILE,
    createLocalStore: () => store,
    hashPort: harness.hash
  });

  const pending = compat.syncPendingCompletions();
  await sendStarted;
  compat.dispose();
  assert.equal(closeCalls, 0, 'dispose ne ferme pas un store utilisé par un envoi déjà engagé');

  releaseSend();
  const result = await pending;
  assert.equal(result.cancelled, true);
  assert.equal(result.acknowledged.length, 1, 'la réponse déjà engagée est persistée avant arrêt');
  assert.equal(closeCalls, 1, 'le store est fermé exactement après la fin de la synchronisation');
});

test('dispose invalide une synchronisation en attente avant tout envoi de complétion', async () => {
  const hash = createHashPort();
  const scope = { installationId: 'device-1', familyId: FAMILY, profileId: PROFILE };
  const store = createLocalStore({ scope });
  const seed = new OfflineQuizCompletionCore({
    store,
    server: { async restore() { throw new Error('not used'); }, async send() { throw new Error('not used'); } },
    hash,
    scope
  });
  await seed.completeOffline(offlineInput({ familyId: FAMILY, profileId: PROFILE }));

  let releaseRestore;
  let markRestoreStarted;
  const restoreGate = new Promise(resolve => { releaseRestore = resolve; });
  const restoreStarted = new Promise(resolve => { markRestoreStarted = resolve; });
  let sends = 0;
  const runtime = makeRuntime({
    async getSession() { return { access_token: 'session-token' }; },
    async getDeviceId() { return 'device-1'; },
    async getProfileSnapshot() {
      markRestoreStarted();
      await restoreGate;
      return { snapshot: await makeSnapshot(hash, scope, 0) };
    },
    async completeQuiz() {
      sends += 1;
      throw new Error('server send must not occur after dispose');
    }
  });
  const compat = createClaudeCompatibility({
    runtime, familyId: FAMILY, profileId: PROFILE,
    createLocalStore: () => store,
    hashPort: hash
  });
  const pending = compat.syncPendingCompletions();
  await restoreStarted;
  compat.dispose();
  releaseRestore();
  const result = await pending;
  assert.equal(result.cancelled, true);
  assert.equal(sends, 0);
});

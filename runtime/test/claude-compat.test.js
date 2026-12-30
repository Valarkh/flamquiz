import test from 'node:test';
import assert from 'node:assert/strict';
import { createClaudeCompatibility } from '../src/claude-compat.js';
import { createLocalStore, createHashPort } from '../../prototype-local/m153-quiz-completion/src/simulated-adapters.js';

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
    async generateQuiz(args) { calls.generate.push(args); return { title: 'Généré', questions: [] }; },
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

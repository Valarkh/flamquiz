import test from 'node:test';
import assert from 'node:assert/strict';
import {
  startV6,
  runtime,
  collection,
  memoryStorage
} from './v6-helper.mjs';

async function pair(server) {
  const storageA = memoryStorage();
  const storageB = memoryStorage();
  const a = runtime(server.baseUrl, { storage: storageA });
  const b = runtime(server.baseUrl, { storage: storageB });
  await a.login('Alice', 'alice-pin');
  await b.login('Alice', 'alice-pin');
  await a.registerDevice('device-a-0001');
  await b.registerDevice('device-b-0001');
  return { a, b, storageA, storageB, docsA: await collection(a), docsB: await collection(b) };
}

test('V6 — deux appareils indépendants synchronisent quiz, profil et sessions', { timeout: 300000 }, async () => {
  const server = await startV6();
  try {
    const { a, b, storageA, storageB, docsA, docsB } = await pair(server);
    assert.notEqual(storageA, storageB);
    assert.equal(await a.storageMode(), 'localstorage');
    assert.equal(await b.storageMode(), 'localstorage');
    await docsA.all();
    await docsB.all();
    const historical = await docsA.doc('q-historique-001').get();
    const quizA = { ...historical, id: 'q-v6-a-001', title: 'Quiz appareil A', best: null };
    const quizB = { ...historical, id: 'q-v6-b-001', title: 'Quiz appareil B', best: null };
    await docsA.doc(quizA.id).set(quizA);
    await docsB.doc(quizB.id).set(quizB);
    assert.deepEqual(await docsB.doc(quizA.id).get(), quizA);
    assert.deepEqual(await docsA.doc(quizB.id).get(), quizB);
    assert.equal((await docsA.all()).filter((document) => document.id === quizA.id).length, 1);

    await a.updateProfile({ avatar: '🦊', className: 'Seconde' });
    const starsB = await docsB.doc('etoiles').get();
    assert.equal(starsB.avatar, '🦊');
    assert.equal(starsB.level, 'Seconde');
    assert.equal((await b.session()).profile.avatar, '🦊');
    assert.equal((await b.session()).profile.className, 'Seconde');

    const generated = await a.sample.json('fixture fictive', {
      images: ['fixture-1'], scenario: 'valid', level: '6e', idempotencyKey: 'v6-generation-a'
    });
    assert.equal(generated.questions.length, 8);
    assert.ok((await docsB.all()).some((document) => document.id === generated.id));

    const reloaded = runtime(server.baseUrl, { storage: storageB });
    await reloaded.login('Alice', 'alice-pin');
    const reloadedDocuments = await collection(reloaded);
    assert.deepEqual(await reloadedDocuments.doc(quizA.id).get(), quizA);
    assert.deepEqual(await reloadedDocuments.doc(quizB.id).get(), quizB);

    await a.logout();
    await assert.rejects(a.sync(), (error) => error.code === 'session_required');
    await a.login('Alice', 'alice-pin');
    const synced = await a.sync();
    assert.ok(synced.documents.some((document) => document.id === quizA.id));
  } finally {
    await server.cleanup();
  }
});

test('V6 — l’adaptateur fusionne résultats, étoiles et récompenses', { timeout: 300000 }, async () => {
  const server = await startV6();
  try {
    const { docsA, docsB } = await pair(server);
    await docsA.all();
    await docsB.all();
    const stars = await docsA.doc('etoiles').get();
    const entry = { t: 1, s: 2, ok: 2, n: 2, u: 0, p: 'profile-alice', i: 'q-historique-001', sync: 'adapter' };
    const next = { ...stars, total: stars.total + 2, log: [...stars.log, entry], badges: [...stars.badges, 'badge-adapter'] };
    await docsA.doc('etoiles').set(next);
    const synchronized = await docsB.doc('etoiles').get();
    assert.equal(synchronized.total, stars.total + 2);
    assert.ok(synchronized.log.some((entry) => entry.sync === 'adapter'));
    assert.ok(synchronized.badges.includes('badge-adapter'));
    assert.equal(synchronized.unknownFutureField, 'conserver');
    await docsA.doc('etoiles').set(next);
    const afterRepeat = await docsB.doc('etoiles').get();
    assert.equal(afterRepeat.total, synchronized.total);
    assert.equal(afterRepeat.log.length, synchronized.log.length);
    assert.equal(afterRepeat.badges.filter((badge) => badge === 'badge-adapter').length, 1);
  } finally {
    await server.cleanup();
  }
});

test('V6 — la même opération rejoue sans dupliquer un quiz', { timeout: 300000 }, async () => {
  const server = await startV6();
  try {
    const { a, docsA, docsB } = await pair(server);
    await docsA.all();
    await docsB.all();
    const historical = await docsA.doc('q-historique-001').get();
    const quiz = { ...historical, id: 'q-v6-idempotent', title: 'Quiz idempotent', best: null };
    await docsA.doc(quiz.id).set(quiz);
    await docsA.doc(quiz.id).set(quiz);
    assert.equal((await docsB.all()).filter((document) => document.id === quiz.id).length, 1);
    assert.equal(await a.outboxSize(), 0);
  } finally {
    await server.cleanup();
  }
});

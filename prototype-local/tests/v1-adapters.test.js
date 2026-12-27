import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
  startV1,
  restartV1,
  login,
  runtime,
  collection,
  snapshot,
  api,
  apiLogin,
  root,
  repository
} from './v1-helper.mjs';

const delay = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

async function expectCode(promise, code) {
  await assert.rejects(promise, (error) => error.code === code);
}

test('V1 — adaptateurs navigateur, Worker et D1', { timeout: 240000 }, async (t) => {
  let server = await startV1();
  try {
    const alice = await login(server.baseUrl, 'alice', 'alice-pin');
    const bob = await login(server.baseUrl, 'bob', 'bob-pin');
    const aliceCollection = await collection(alice);
    const bobCollection = await collection(bob);
    const aliceCookie = await apiLogin(server.baseUrl, 'alice', 'alice-pin');
    let generated;
    let historical;

    await t.test('session serveur, quiz historiques et documents etoiles isolés', async () => {
      assert.equal(await alice.user.id(), 'profile-alice');
      assert.equal(await bob.user.id(), 'profile-bob');
      assert.equal((await alice.session()).legacyProfileId, 'profile-alice');
      const aliceDocuments = (await snapshot(aliceCollection)).docs.map((entry) => entry.data());
      const bobDocuments = (await snapshot(bobCollection)).docs.map((entry) => entry.data());
      assert.ok(aliceDocuments.some((document) => document.id === 'q-historique-001'));
      assert.ok(bobDocuments.some((document) => document.id === 'q-bob-001'));
      assert.ok(!aliceDocuments.some((document) => document.id === 'q-bob-001'));
      assert.ok(!bobDocuments.some((document) => document.id === 'q-historique-001'));
      assert.equal(aliceDocuments.find((document) => document.id === 'etoiles').unknownFutureField, 'conserver');
      assert.equal(bobDocuments.find((document) => document.id === 'etoiles').name, 'Bob fictif');
      historical = aliceDocuments.find((document) => document.id === 'q-historique-001');
    });

    await t.test('formats historiques et documents arbitraires préservés', async () => {
      const changed = { ...historical, unknownLegacyField: { preserve: true } };
      await aliceCollection.doc(historical.id).set(changed);
      const loaded = await aliceCollection.doc(historical.id).get();
      assert.deepEqual(loaded, changed);
      assert.deepEqual(loaded.questions.map((question) => question.choices), historical.questions.map((question) => question.choices));
      assert.deepEqual(loaded.questions.map((question) => question.answer), historical.questions.map((question) => question.answer));
      const signal = { id: 'signal-v1-fictif', type: 'Une erreur', text: 'fixture', context: 'test', date: '2024-01-01T00:00:00.000Z' };
      await aliceCollection.doc(signal.id).set(signal);
      assert.deepEqual(await aliceCollection.doc(signal.id).get(), signal);
      await expectCode(bobCollection.doc(historical.id).get(), 'not_found');
      await expectCode(bobCollection.doc(signal.id).get(), 'not_found');
    });

    await t.test('sample.json legacy avec prompt et Blob fictif, sans second preparer', async () => {
      let called = false;
      generated = await alice.sample.json('prompt legacy en langage naturel', {
        images: [new Blob(['fixture fictive'], { type: 'text/plain' })],
        idempotencyKey: 'v1-generation-1',
        level: '6e',
        onText: () => { called = true; }
      });
      assert.equal(generated.__flamquizLocalServerQuiz, true);
      assert.equal(generated.questions.length, 8);
      assert.equal(called, true);
      const stored = await aliceCollection.doc(generated.id).get();
      assert.deepEqual(stored, JSON.parse(JSON.stringify(generated)));
      assert.equal('__flamquizLocalServerQuiz' in stored, false);
      const duplicate = await alice.sample.json('prompt legacy en langage naturel', {
        images: [new Blob(['fixture fictive'], { type: 'text/plain' })],
        idempotencyKey: 'v1-generation-1',
        level: '6e'
      });
      assert.equal(duplicate.id, generated.id);
      assert.equal((await aliceCollection.all()).filter((document) => document.id === generated.id).length, 1);
    });

    await t.test('annulation refusée si le quiz a déjà été modifié', async () => {
      await aliceCollection.doc(generated.id).set({ ...generated, best: 1 });
      const cancellation = await api(server.baseUrl, '/api/generations/cancel', {
        cookie: aliceCookie,
        method: 'POST',
        body: { key: 'v1-generation-1' }
      });
      assert.equal(cancellation.data.cancelled, false);
      assert.equal(cancellation.data.conflict, true);
      assert.equal((await aliceCollection.doc(generated.id).get()).best, 1);
    });

    await t.test('résultats, étoiles, récompenses et progression dans le document complet', async () => {
      const stars = await aliceCollection.doc('etoiles').get();
      const initialTotal = stars.total;
      const initialLog = stars.log.length;
      const record = {
        t: Date.now(), s: 1, ok: 2, n: 2, u: 0, c: '6e',
        p: await alice.user.id(), ti: generated.title, i: generated.id, m: generated.subject
      };
      stars.total += 1;
      stars.log = [...stars.log, record];
      stars.badges = [...new Set([...(stars.badges || []), 'v1-badge'])];
      stars.done = { ...stars.done, 'Leçon fictive': 8 };
      await aliceCollection.doc('etoiles').set(stars);
      await aliceCollection.doc(generated.id).set({ ...generated, best: 2 });
      const saved = await aliceCollection.doc('etoiles').get();
      assert.equal(saved.total, initialTotal + 1);
      assert.equal(saved.log.length, initialLog + 1);
      assert.equal(saved.log.at(-1).p, 'profile-alice');
      assert.ok(saved.badges.includes('v1-badge'));
      assert.equal(saved.done['Leçon fictive'], 8);
      assert.equal(saved.unknownFutureField, 'conserver');
      assert.equal((await aliceCollection.doc(generated.id).get()).best, 2);
      await aliceCollection.doc('etoiles').set(saved);
      assert.equal((await aliceCollection.doc('etoiles').get()).log.length, initialLog + 1);
    });

    await t.test('isolation des quiz, résultats, étoiles, récompenses et progression', async () => {
      const bobStars = await bobCollection.doc('etoiles').get();
      const aliceBefore = await aliceCollection.doc('etoiles').get();
      await bobCollection.doc('etoiles').set({ ...bobStars, total: 99, badges: ['bob-badge'], done: { Bob: 4 } });
      const aliceAfter = await aliceCollection.doc('etoiles').get();
      assert.equal(aliceAfter.total, aliceBefore.total);
      assert.deepEqual(aliceAfter.badges, aliceBefore.badges);
      assert.deepEqual(aliceAfter.done, aliceBefore.done);
      assert.equal((await bobCollection.doc('etoiles').get()).total, 99);
      await expectCode(bobCollection.doc(historical.id).get(), 'not_found');
      await expectCode(bobCollection.doc(historical.id).set(historical), 'forbidden');
      await expectCode(bob.db.collection('data/users/profile-alice').all(), 'forbidden');
      const unauthenticated = await api(server.baseUrl, '/api/documents');
      assert.equal(unauthenticated.status, 401);
    });

    await t.test('idempotence et concurrence : un seul quiz et une seule consommation', async () => {
      const before = await api(server.baseUrl, '/api/quota', { cookie: aliceCookie });
      const body = { images: ['fixture-1'], scenario: 'valid', level: '6e' };
      const responses = await Promise.all(Array.from({ length: 5 }, () => api(server.baseUrl, '/api/generations', {
        cookie: aliceCookie, method: 'POST', body, key: 'v1-concurrent-generation'
      })));
      const quizzes = responses.map((response) => response.data.quiz).filter(Boolean);
      assert.ok(quizzes.length > 0);
      assert.equal(new Set(quizzes.map((quiz) => quiz.id)).size, 1);
      const after = await api(server.baseUrl, '/api/quota', { cookie: aliceCookie });
      assert.equal(after.data.quota.used, before.data.quota.used + 1);
      assert.equal(after.data.quota.reserved, 0);
      const documents = await aliceCollection.all();
      assert.equal(documents.filter((document) => document.id === quizzes[0].id).length, 1);
    });

    await t.test('erreurs de génération, annulation et indisponibilité', async () => {
      alice.setScenario('timeout');
      await expectCode(alice.sample.json('prompt', { images: ['fixture-1'] }), 'timeout');
      alice.setScenario('cancelled');
      const controller = new AbortController();
      const pending = alice.sample.json('prompt', { images: ['fixture-1'], signal: controller.signal });
      setTimeout(() => controller.abort(), 5);
      await expectCode(pending, 'cancelled');
      alice.setScenario('unavailable');
      await expectCode(alice.sample.json('prompt', { images: ['fixture-1'] }), 'temporary_unavailable');
      alice.setScenario('valid');
      const unavailable = runtime('http://127.0.0.1:1');
      await expectCode(unavailable.sample.json('prompt', { images: ['fixture-1'] }), 'temporary_unavailable');
      const failing = runtime(server.baseUrl, {
        fetchImpl: async (url, options) => {
          if (String(url).endsWith('/api/documents')) {
            return new Response(JSON.stringify({ ok: false, code: 'temporary_unavailable', retryable: true }), {
              status: 503,
              headers: { 'content-type': 'application/json' }
            });
          }
          return await fetch(url, options);
        }
      });
      await failing.login('alice', 'alice-pin');
      const failingCollection = await collection(failing);
      await expectCode(failingCollection.doc('etoiles').set({ id: 'etoiles', total: 0 }), 'temporary_unavailable');
      assert.equal((await aliceCollection.doc(generated.id).get()).id, generated.id);
    });

    await t.test('rechargement après redémarrage du Worker', async () => {
      const quizBefore = await aliceCollection.doc(generated.id).get();
      const starsBefore = await aliceCollection.doc('etoiles').get();
      server = await restartV1(server);
      const aliceAgain = await login(server.baseUrl, 'alice', 'alice-pin');
      const collectionAgain = await collection(aliceAgain);
      assert.deepEqual(await collectionAgain.doc(generated.id).get(), quizBefore);
      assert.deepEqual(await collectionAgain.doc('etoiles').get(), starsBefore);
    });
  } finally {
    await server.cleanup();
  }
});

test('V1 — la copie HTML conserve les garde-fous legacy', async () => {
  const html = await readFile(join(root, 'v1', 'FlamQuiz-vivante.html'), 'utf8');
  const original = await readFile(join(repository, 'FlamQuiz-vivante.html'), 'utf8');
  assert.notEqual(html, original);
  assert.match(html, /browser-adapters\.cjs/);
  assert.match(html, /localServerQuiz\?brut:preparer\(brut\)/);
  assert.match(html, /function profileMatches/);
  assert.match(html, /La sauvegarde a échoué/);
  assert.doesNotMatch(html, /window\.claude/);
});

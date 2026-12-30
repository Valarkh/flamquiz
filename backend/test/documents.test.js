import assert from 'node:assert/strict';
import test from 'node:test';
import { mergeProgressLog } from '../src/documents.js';

const PROFILE_ID = '11111111-1111-4111-8111-111111111111';

function pendingEntry(overrides = {}) {
  return {
    t: 1000, s: 2, ok: 6, n: 8, u: true, c: '6e', p: PROFILE_ID,
    ti: 'Quiz local', i: 'quiz-a', ch: 'nombres-et-calculs', m: 'Maths',
    a: 'attempt-a', o: 'operation-a', pending: true, quizType: 'photo',
    ...overrides
  };
}

test('documents : conserve uniquement les tentatives locales pending bien formées et les normalise', () => {
  const merged = mergeProgressLog([pendingEntry({ extra: 'ignored' })], [], PROFILE_ID);
  assert.deepEqual(merged, [{
    t: 1000, s: 2, ok: 6, n: 8, u: 1, c: '6e', p: PROFILE_ID,
    ti: 'Quiz local', i: 'quiz-a', ch: 'nombres-et-calculs', m: 'Maths',
    a: 'attempt-a', o: 'operation-a', pending: true, confirmed: false, quizType: 'photo'
  }]);
});

test('documents : la ligne serveur remplace entièrement les champs locaux pour un attemptId confirmé', () => {
  const authoritative = {
    t: 2000, s: 1, ok: 4, n: 8, u: 0, c: '6e', p: PROFILE_ID,
    ti: 'Titre serveur', i: 'quiz-a', ch: '', m: 'Maths',
    a: 'attempt-a', o: 'operation-a', pending: false, confirmed: true, quizType: 'photo'
  };
  const forgedLocal = pendingEntry({
    s: 999, ok: 999, n: 0, ch: 'injected-chapter', ti: 'Injected title', confirmed: true
  });
  assert.deepEqual(mergeProgressLog([forgedLocal], [authoritative], PROFILE_ID), [authoritative]);
});

test('documents : rejette les entrées malformées, confirmées localement ou d’un autre profil', () => {
  const valid = pendingEntry();
  const invalid = [
    { ...valid, pending: false },
    { ...valid, confirmed: true },
    { ...valid, p: '22222222-2222-4222-8222-222222222222' },
    { ...valid, a: null },
    { ...valid, o: '' },
    { ...valid, i: '' },
    { ...valid, t: -1 },
    { ...valid, s: 101 },
    { ...valid, ok: 9, n: 8 },
    { ...valid, u: 'true' },
    { ...valid, quizType: 'unknown' },
    { ...valid, ti: 'titre\u0001injecté' },
    { ...valid, a: undefined }
  ];
  assert.deepEqual(mergeProgressLog(invalid, [], PROFILE_ID), []);
  assert.deepEqual(mergeProgressLog([pendingEntry({ p: 'other-profile' })], [], PROFILE_ID), []);
});

test('documents : déduplique les attemptId locaux et trie les entrées par date', () => {
  const merged = mergeProgressLog([
    pendingEntry({ a: 'attempt-late', o: 'operation-late', t: 3000 }),
    pendingEntry({ a: 'attempt-early', o: 'operation-early', t: 1000 }),
    pendingEntry({ a: 'attempt-late', o: 'operation-duplicate', t: 4000 })
  ], [], PROFILE_ID);
  assert.deepEqual(merged.map(entry => entry.a), ['attempt-early', 'attempt-late']);
  assert.equal(merged.length, 2);
});

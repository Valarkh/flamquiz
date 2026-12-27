import test from 'node:test';
import assert from 'node:assert/strict';
import { startV4, login, collection, api, apiLogin } from './v4-helper.mjs';

async function expectCode(promise, codes) {
  const expected = Array.isArray(codes) ? codes : [codes];
  await assert.rejects(promise, (error) => expected.includes(error.code));
}

test('V4 — isolation, falsification, concurrence et compatibilité p1', { timeout: 240000 }, async () => {
  const source = await startV4();
  let restored;
  try {
    const alice = await login(source.baseUrl, 'Alice', 'alice-pin');
    const bob = await login(source.baseUrl, 'Bob', 'bob-pin');
    const aliceCookie = await apiLogin(source.baseUrl, 'Alice', 'alice-pin');
    const bobCookie = await apiLogin(source.baseUrl, 'Bob', 'bob-pin');
    const aliceDocuments = await collection(alice);
    const bobDocuments = await collection(bob);
    const historical = await aliceDocuments.doc('q-historique-001').get();
    assert.equal((await bobDocuments.all()).some((document) => document.id === historical.id), false);
    await expectCode(bobDocuments.doc(historical.id).get(), 'not_found');
    await expectCode(bobDocuments.doc(historical.id).set({ ...historical, title: 'Modification interdite' }), ['forbidden', 'duplicate_quiz']);
    assert.equal((await aliceDocuments.doc(historical.id).get()).title, historical.title);
    assert.equal((await api(source.baseUrl, '/api/documents/q-historique-001?profileId=profile-alice')).status, 401);

    const forged = await api(source.baseUrl, '/api/documents', {
      cookie: aliceCookie,
      method: 'POST',
      body: { profileId: 'profile-bob', document: { ...historical, id: 'q-v4-forged', title: 'Alice owned' } },
      key: 'v4-forged-operation'
    });
    assert.equal(forged.status, 201, JSON.stringify(forged.data));
    assert.equal((await aliceDocuments.doc('q-v4-forged').get()).title, 'Alice owned');
    await expectCode(bobDocuments.doc('q-v4-forged').get(), 'not_found');
    const filtered = await api(source.baseUrl, '/api/documents?profileId=profile-bob', { cookie: aliceCookie });
    assert.equal(filtered.status, 200);
    assert.ok(filtered.data.documents.every((document) => document.id !== 'q-bob-001'));

    const created = await api(source.baseUrl, '/api/v4/profiles', {
      method: 'POST',
      body: { pseudonym: 'Lea', secret: 'lea-secret-123', avatar: '🦊', className: '6e' }
    });
    assert.equal(created.status, 201);
    const lea = await login(source.baseUrl, 'Lea', 'lea-secret-123');
    const leaDocuments = await collection(lea);
    assert.equal((await leaDocuments.doc('etoiles').get()).name, 'Lea');
    assert.equal((await leaDocuments.all()).some((document) => document.id === historical.id), false);
    const leaQuiz = { ...historical, id: 'q-v4-lea', title: 'Quiz de Lea' };
    await leaDocuments.doc(leaQuiz.id).set(leaQuiz);
    assert.equal((await leaDocuments.doc(leaQuiz.id).get()).title, leaQuiz.title);
    const leaCookie = await apiLogin(source.baseUrl, 'Lea', 'lea-secret-123');
    const updated = await api(source.baseUrl, '/api/v4/profiles/me', {
      cookie: leaCookie,
      method: 'PATCH',
      body: { avatar: '🐯', className: 'Seconde' }
    });
    assert.equal(updated.status, 200, JSON.stringify(updated.data));
    assert.equal(updated.data.profile.avatar, '🐯');
    assert.equal((await leaDocuments.doc('etoiles').get()).avatar, '🐯');
    assert.equal((await leaDocuments.doc('etoiles').get()).level, 'Seconde');
    await expectCode(aliceDocuments.doc(leaQuiz.id).get(), 'not_found');

    const aliceStars = await aliceDocuments.doc('etoiles').get();
    const bobStars = await bobDocuments.doc('etoiles').get();
    await Promise.all([
      aliceDocuments.doc('etoiles').set({ ...aliceStars, total: aliceStars.total + 3 }),
      bobDocuments.doc('etoiles').set({ ...bobStars, total: bobStars.total + 4 })
    ]);
    assert.equal((await aliceDocuments.doc('etoiles').get()).total, aliceStars.total + 3);
    assert.equal((await bobDocuments.doc('etoiles').get()).total, bobStars.total + 4);

    const raceQuiz = { ...historical, id: 'q-v4-race', title: 'Course' };
    const race = await Promise.allSettled([
      aliceDocuments.doc(raceQuiz.id).set({ ...raceQuiz, title: 'Course Alice' }),
      bobDocuments.doc(raceQuiz.id).set({ ...raceQuiz, title: 'Course Bob' })
    ]);
    assert.equal(race.filter((entry) => entry.status === 'fulfilled').length, 1);
    assert.equal(race.filter((entry) => entry.status === 'rejected').length, 1);
    const owners = (await aliceDocuments.all()).concat(await bobDocuments.all()).filter((document) => document.id === raceQuiz.id);
    assert.equal(owners.length, 1);

    const legacyRecord = { t: 1, s: 1, ok: 1, n: 1, p: 'p1' };
    const withLegacy = {
      ...(await aliceDocuments.doc('etoiles').get()),
      log: [...(await aliceDocuments.doc('etoiles').get()).log, legacyRecord],
      unknownFutureField: 'conserver-v4'
    };
    await aliceDocuments.doc('etoiles').set(withLegacy);
    assert.equal((await aliceDocuments.doc('etoiles').get()).log.at(-1).p, 'p1');
    assert.equal((await aliceDocuments.doc('etoiles').get()).unknownFutureField, 'conserver-v4');
    assert.equal((await api(source.baseUrl, '/api/v4/session', { cookie: aliceCookie })).data.legacyProfileId, 'profile-alice');
    assert.equal((await api(source.baseUrl, '/api/v4/session', { cookie: bobCookie })).data.legacyProfileId, null);
    assert.equal((await bobDocuments.doc('etoiles').get()).log.some((entry) => entry.p === 'p1'), false);

    const globalExport = await api(source.baseUrl, '/api/export', { cookie: aliceCookie });
    assert.equal(globalExport.status, 410);
    assert.equal(globalExport.data.code, 'global_export_disabled');
    const exported = await api(source.baseUrl, '/api/v4/export', { cookie: aliceCookie });
    assert.equal(exported.status, 200, JSON.stringify(exported.data));
    const envelope = exported.data.data;
    assert.equal(envelope.profileId, 'profile-alice');
    for (const collectionName of ['quizzes', 'results', 'progress', 'rewards', 'documentOperations', 'v3State', 'v3Results', 'v3Rewards']) {
      if (Array.isArray(envelope.data[collectionName])) {
        assert.ok(envelope.data[collectionName].every((entry) => entry.profileId === 'profile-alice'), collectionName);
      }
    }
    const serialized = JSON.stringify(envelope);
    for (const forbidden of ['profile-bob', 'alice-pin', 'bob-pin', 'password_hash', 'flamquiz_session']) {
      assert.ok(!serialized.includes(forbidden), forbidden);
    }
    const crossRestore = await api(source.baseUrl, '/api/v4/restore', {
      cookie: bobCookie,
      method: 'POST',
      body: { data: envelope }
    });
    assert.equal(crossRestore.status, 422);
    assert.equal(crossRestore.data.code, 'invalid_profile_export');
    const sourceStars = await aliceDocuments.doc('etoiles').get();
    await source.stop();

    restored = await startV4({ seed: 'v4/auth.sql' });
    const restoredAliceCookie = await apiLogin(restored.baseUrl, 'Alice', 'alice-pin');
    const restore = await api(restored.baseUrl, '/api/v4/restore', {
      cookie: restoredAliceCookie,
      method: 'POST',
      body: { data: envelope }
    });
    assert.equal(restore.status, 200, JSON.stringify(restore.data));
    const restoredAlice = await login(restored.baseUrl, 'Alice', 'alice-pin');
    const restoredDocuments = await collection(restoredAlice);
    assert.deepEqual(await restoredDocuments.doc(historical.id).get(), historical);
    assert.deepEqual(await restoredDocuments.doc('etoiles').get(), sourceStars);
    const restoredBob = await login(restored.baseUrl, 'Bob', 'bob-pin');
    assert.equal((await (await collection(restoredBob)).all()).some((document) => document.id === historical.id), false);
  } finally {
    await source.cleanup();
    await restored?.cleanup();
  }
});

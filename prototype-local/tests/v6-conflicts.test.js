import test from 'node:test';
import assert from 'node:assert/strict';
import {
  startV6,
  api,
  apiLogin,
  registerApiDevice,
  pullApiDevice,
  operationBody
} from './v6-helper.mjs';

async function pair(server) {
  const a = await registerApiDevice(server.baseUrl, await apiLogin(server.baseUrl, 'Alice', 'alice-pin'), 'device-a-0001');
  const b = await registerApiDevice(server.baseUrl, await apiLogin(server.baseUrl, 'Alice', 'alice-pin'), 'device-b-0001');
  const pullA = await pull(server.baseUrl, a);
  const pullB = await pull(server.baseUrl, b);
  return { a, b, pullA, pullB };
}

async function pull(baseUrl, device) {
  const response = await pullApiDevice(baseUrl, device);
  assert.equal(response.status, 200, JSON.stringify(response.data));
  return response.data;
}

async function send(server, device, operation) {
  return await api(server.baseUrl, '/api/v6/sync/operations', {
    cookie: device.cookie,
    headers: device.headers,
    method: 'POST',
    body: operation
  });
}

test('V6 — conflits quiz et profil sans dernier appareil gagnant global', { timeout: 300000 }, async () => {
  const server = await startV6();
  try {
    const { a, b, pullA } = await pair(server);
    const historical = pullA.documents.find((document) => document.id === 'q-historique-001');
    const quizA = { ...historical, id: 'q-v6-conflict', title: 'Version A', best: null };
    const quizB = { ...historical, id: 'q-v6-conflict', title: 'Version B', best: null };
    const operationA = operationBody(a, 'quiz-conflict-a', 'quiz', quizA.id, quizA, null, 0);
    const operationB = operationBody(b, 'quiz-conflict-b', 'quiz', quizB.id, quizB, null, 0);
    const results = await Promise.all([send(server, a, operationA), send(server, b, operationB)]);
    assert.deepEqual(results.map((result) => result.status).sort(), [201, 409]);
    const conflict = results.find((result) => result.status === 409);
    assert.equal(conflict.data.code, 'sync_conflict');
    const afterQuiz = await pull(server.baseUrl, a);
    const canonical = afterQuiz.documents.find((document) => document.id === quizA.id);
    assert.ok(['Version A', 'Version B'].includes(canonical.title));
    assert.ok(afterQuiz.conflicts.some((entry) => entry.reason === 'quiz_revision_conflict'));
    const conflictId = conflict.data.conflictId;
    const repeatedConflict = await send(server, results[0].status === 409 ? a : b, results[0].status === 409 ? operationA : operationB);
    assert.equal(repeatedConflict.status, 409);
    assert.equal(repeatedConflict.data.conflictId, conflictId);
    const winner = results[0].status === 201 ? { device: a, operation: operationA } : { device: b, operation: operationB };
    const repeatedWinner = await send(server, winner.device, winner.operation);
    assert.equal(repeatedWinner.status, 200);
    assert.equal(repeatedWinner.data.duplicate, true);
    assert.equal((await pull(server.baseUrl, a)).documents.filter((document) => document.id === quizA.id).length, 1);

    const quizC = { ...historical, id: 'q-v6-compatible-a', title: 'Compatible A', best: null };
    const quizD = { ...historical, id: 'q-v6-compatible-b', title: 'Compatible B', best: null };
    const compatible = await Promise.all([
      send(server, a, operationBody(a, 'quiz-compatible-a', 'quiz', quizC.id, quizC, null, 0)),
      send(server, b, operationBody(b, 'quiz-compatible-b', 'quiz', quizD.id, quizD, null, 0))
    ]);
    assert.ok(compatible.every((result) => result.status === 201));
    const afterCompatible = await pull(server.baseUrl, b);
    assert.ok(afterCompatible.documents.some((document) => document.id === quizC.id));
    assert.ok(afterCompatible.documents.some((document) => document.id === quizD.id));

    const profileBase = afterCompatible.profile;
    const profileRevision = afterCompatible.revisions.profile;
    const profileA = { ...profileBase, avatar: '🐯' };
    const profileB = { ...profileBase, avatar: '🐼' };
    const profileResults = await Promise.all([
      send(server, a, operationBody(a, 'profile-conflict-a', 'profile', profileBase.id, profileA, profileBase, profileRevision)),
      send(server, b, operationBody(b, 'profile-conflict-b', 'profile', profileBase.id, profileB, profileBase, profileRevision))
    ]);
    assert.deepEqual(profileResults.map((result) => result.status).sort(), [201, 409]);
    const afterProfileConflict = await pull(server.baseUrl, a);
    assert.ok(afterProfileConflict.conflicts.some((entry) => entry.reason === 'profile_avatar_conflict'));

    const compatibleBase = afterProfileConflict.profile;
    const compatibleRevision = afterProfileConflict.revisions.profile;
    const compatibleProfileResults = await Promise.all([
      send(server, a, operationBody(a, 'profile-compatible-a', 'profile', compatibleBase.id, { ...compatibleBase, avatar: '🦊' }, compatibleBase, compatibleRevision)),
      send(server, b, operationBody(b, 'profile-compatible-b', 'profile', compatibleBase.id, { ...compatibleBase, className: 'Seconde' }, compatibleBase, compatibleRevision))
    ]);
    assert.ok(compatibleProfileResults.every((result) => result.status === 201), JSON.stringify(compatibleProfileResults.map((result) => result.data)));
    const finalProfile = (await pull(server.baseUrl, b)).profile;
    assert.equal(finalProfile.avatar, '🦊');
    assert.equal(finalProfile.className, 'Seconde');
    const renamed = { ...finalProfile, pseudonym: 'AliceV6' };
    const renameResult = await send(server, a, operationBody(
      a, 'profile-rename', 'profile', finalProfile.id, renamed, finalProfile, (await pull(server.baseUrl, a)).revisions.profile
    ));
    assert.equal(renameResult.status, 201, JSON.stringify(renameResult.data));
    assert.equal((await pull(server.baseUrl, b)).profile.pseudonym, 'AliceV6');
    assert.ok((await apiLogin(server.baseUrl, 'AliceV6', 'alice-pin')).startsWith('flamquiz_session='));
    assert.equal((await api(server.baseUrl, '/api/v4/login', {
      method: 'POST', body: { pseudonym: 'Alice', secret: 'alice-pin' }
    })).status, 401);
  } finally {
    await server.cleanup();
  }
});

test('V6 — résultats, étoiles, récompenses et progression fusionnés sans double comptage', { timeout: 300000 }, async () => {
  const server = await startV6();
  try {
    const { a, b, pullA, pullB } = await pair(server);
    const baseA = pullA.stars;
    const baseB = pullB.stars;
    const entryA = { t: 1, s: 2, ok: 2, n: 2, u: 0, p: 'profile-alice', i: 'q-historique-001', sync: 'A' };
    const entryB = { t: 2, s: 1, ok: 1, n: 1, u: 0, p: 'profile-alice', i: 'q-bob-001', sync: 'B' };
    const nextA = { ...baseA, total: baseA.total + 2, lastQuiz: 'q-a', log: [...baseA.log, entryA], badges: [...baseA.badges, 'badge-a'] };
    const nextB = { ...baseB, total: baseB.total + 1, lastQuiz: 'q-b', log: [...baseB.log, entryB], badges: [...baseB.badges, 'badge-b'] };
    const operationA = operationBody(a, 'stars-a', 'stars', 'etoiles', nextA, baseA, pullA.revisions.stars);
    const operationB = operationBody(b, 'stars-b', 'stars', 'etoiles', nextB, baseB, pullB.revisions.stars);
    const results = await Promise.all([send(server, a, operationA), send(server, b, operationB)]);
    assert.ok(results.every((result) => result.status === 201), JSON.stringify(results.map((result) => result.data)));
    const final = await pull(server.baseUrl, a);
    assert.equal(final.stars.total, baseA.total + 3);
    assert.ok(final.stars.log.some((entry) => entry.sync === 'A'));
    assert.ok(final.stars.log.some((entry) => entry.sync === 'B'));
    assert.ok(final.stars.badges.includes('badge-a'));
    assert.ok(final.stars.badges.includes('badge-b'));
    assert.equal(final.results.length, pullA.results.length + 2);
    assert.equal(final.stars.unknownFutureField, 'conserver');
    assert.ok(final.conflicts.some((entry) => entry.reason === 'field_lastQuiz_conflict'));
    assert.ok(final.operations.some((entry) => entry.deviceCreatedAt === '2000-01-01T00:00:00.000Z'));
    assert.ok(final.operations.every((entry) => entry.deviceId && Number.isInteger(entry.baseRevision) && entry.status));

    const repeated = await send(server, a, operationA);
    assert.equal(repeated.status, 200);
    assert.equal(repeated.data.duplicate, true);
    const afterRepeat = await pull(server.baseUrl, b);
    assert.equal(afterRepeat.stars.total, final.stars.total);
    assert.equal(afterRepeat.stars.log.length, final.stars.log.length);
    assert.equal(afterRepeat.results.length, final.results.length);
    assert.equal(afterRepeat.stars.badges.filter((badge) => badge === 'badge-a').length, 1);
    assert.equal(afterRepeat.stars.badges.filter((badge) => badge === 'badge-b').length, 1);

    const deletion = await send(server, a, operationBody(
      a,
      'stars-delete-result',
      'stars',
      'etoiles',
      { ...final.stars, log: final.stars.log.slice(1) },
      final.stars,
      final.revisions.stars
    ));
    assert.equal(deletion.status, 409);
    assert.equal(deletion.data.reason, 'result_deletion');
    const invalidTotal = await send(server, b, operationBody(
      b,
      'stars-invalid-total',
      'stars',
      'etoiles',
      { ...final.stars, total: final.stars.total + 99, log: [...final.stars.log, { ...entryB, sync: 'invalid' }] },
      final.stars,
      final.revisions.stars
    ));
    assert.equal(invalidTotal.status, 409);
    assert.equal(invalidTotal.data.reason, 'invalid_stars_total');
    assert.deepEqual((await pull(server.baseUrl, a)).stars.log, final.stars.log);

    const progress = await api(server.baseUrl, '/api/progress', { cookie: a.cookie });
    assert.equal(progress.status, 200, JSON.stringify(progress.data));
    assert.equal(progress.data.progress.total, final.stars.total);
    assert.equal(progress.data.progress.log.length, final.stars.log.length);
    assert.ok(Object.values(progress.data.rewards).includes('badge-a'));
    assert.ok(Object.values(progress.data.rewards).includes('badge-b'));
    const structuredResults = await api(server.baseUrl, '/api/results', { cookie: a.cookie });
    assert.equal(structuredResults.data.results.length, final.stars.log.length);
  } finally {
    await server.cleanup();
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  startV5,
  restartV5,
  api,
  apiAdultLogin,
  apiLogin,
  login,
  collection
} from './v5-helper.mjs';

test('V5 — export famille scoped, restauration et preservation historique', { timeout: 300000 }, async () => {
  let source;
  let target;
  try {
    source = await startV5();
    const parentCookie = await apiAdultLogin(source.baseUrl, 'parent', 'parent-test-password');
    const alice = await login(source.baseUrl, 'Alice', 'alice-pin');
    const aliceDocuments = await collection(alice);
    const historical = await aliceDocuments.doc('q-historique-001').get();
    const sourceStars = await aliceDocuments.doc('etoiles').get();
    const exported = await api(source.baseUrl, '/api/v5/families/family-main/export', { cookie: parentCookie });
    assert.equal(exported.status, 200, JSON.stringify(exported.data));
    const envelope = exported.data.data;
    assert.equal(envelope.format, 'flamquiz-local-v5-family');
    assert.equal(envelope.version, 1);
    assert.equal(envelope.children.length, 2);
    assert.deepEqual(envelope.children.map((child) => child.profile.id).sort(), ['profile-alice', 'profile-bob']);
    const serialized = JSON.stringify(envelope);
    for (const forbidden of ['profile-charlie', 'password_hash', 'alice-pin', 'bob-pin', 'parent-test-password', 'flamquiz_session', 'flamquiz_parent_session']) {
      assert.ok(!serialized.includes(forbidden), forbidden);
    }
    for (const child of envelope.children) {
      for (const collectionName of ['quizzes', 'results', 'progress', 'rewards', 'documentOperations', 'v3State', 'v3Results', 'v3Rewards']) {
        if (Array.isArray(child.envelope.data[collectionName])) {
          assert.ok(child.envelope.data[collectionName].every((entry) => entry.profileId === child.profile.id), collectionName);
        }
      }
    }

    target = await startV5({ seed: 'v5/auth.sql' });
    const targetParentCookie = await apiAdultLogin(target.baseUrl, 'parent', 'parent-test-password');
    const otherCookie = await apiAdultLogin(target.baseUrl, 'other', 'other-test-password');
    const crossFamily = await api(target.baseUrl, '/api/v5/families/family-main/restore', {
      cookie: otherCookie, method: 'POST', body: { data: envelope }
    });
    assert.equal(crossFamily.status, 403);
    const forgedOwner = structuredClone(envelope);
    forgedOwner.family.ownerAdultId = 'adult-other';
    assert.equal((await api(target.baseUrl, '/api/v5/families/family-main/restore', {
      cookie: targetParentCookie, method: 'POST', body: { data: forgedOwner }
    })).status, 422);
    const duplicateChild = structuredClone(envelope);
    duplicateChild.children.push(duplicateChild.children[0]);
    assert.equal((await api(target.baseUrl, '/api/v5/families/family-main/restore', {
      cookie: targetParentCookie, method: 'POST', body: { data: duplicateChild }
    })).status, 422);
    const forgedChild = structuredClone(envelope);
    forgedChild.children[0].profile.id = 'profile-charlie';
    forgedChild.children[0].envelope.profileId = 'profile-charlie';
    assert.equal((await api(target.baseUrl, '/api/v5/families/family-main/restore', {
      cookie: targetParentCookie, method: 'POST', body: { data: forgedChild }
    })).status, 422);
    const forgedEnvelope = structuredClone(envelope);
    forgedEnvelope.children[0].envelope.format = 'invalid-format';
    assert.equal((await api(target.baseUrl, '/api/v5/families/family-main/restore', {
      cookie: targetParentCookie, method: 'POST', body: { data: forgedEnvelope }
    })).status, 422);

    const restored = await api(target.baseUrl, '/api/v5/families/family-main/restore', {
      cookie: targetParentCookie, method: 'POST', body: { data: envelope }
    });
    assert.equal(restored.status, 200, JSON.stringify(restored.data));
    assert.equal(restored.data.restored.familyId, 'family-main');
    const restoredAlice = await login(target.baseUrl, 'Alice', 'alice-pin');
    const restoredDocuments = await collection(restoredAlice);
    assert.deepEqual(await restoredDocuments.doc(historical.id).get(), historical);
    assert.deepEqual(await restoredDocuments.doc('etoiles').get(), sourceStars);
    const restoredBob = await login(target.baseUrl, 'Bob', 'bob-pin');
    assert.ok((await (await collection(restoredBob)).all()).some((document) => document.id === 'q-bob-001'));
    const restoredCharlie = await login(target.baseUrl, 'Charlie', 'charlie-pin');
    assert.equal((await (await collection(restoredCharlie)).all()).some((document) => document.id === historical.id), false);
    assert.equal((await api(target.baseUrl, '/api/v5/families/family-main/restore', {
      cookie: targetParentCookie, method: 'POST', body: { data: envelope }
    })).status, 409);
  } finally {
    await source?.cleanup();
    await target?.cleanup();
  }
});

test('V5 — persistance des familles et sessions après redémarrage du Worker', { timeout: 300000 }, async () => {
  let server = await startV5();
  try {
    const parentCookie = await apiAdultLogin(server.baseUrl, 'parent', 'parent-test-password');
    const created = await api(server.baseUrl, '/api/v5/families', {
      cookie: parentCookie, method: 'POST', body: { name: 'Famille persistante fictive' }
    });
    assert.equal(created.status, 201);
    const familyId = created.data.family.id;
    const child = await api(server.baseUrl, `/api/v5/families/${familyId}/children`, {
      cookie: parentCookie,
      method: 'POST',
      body: { pseudonym: 'PersistentV5', secret: 'persistent-v5-secret', avatar: '🦊', className: '6e' }
    });
    assert.equal(child.status, 201, JSON.stringify(child.data));
    const profileId = child.data.profile.id;
    server = await restartV5(server);
    assert.equal((await api(server.baseUrl, '/api/v5/adults/session', { cookie: parentCookie })).status, 200);
    const family = await api(server.baseUrl, `/api/v5/families/${familyId}`, { cookie: parentCookie });
    assert.equal(family.status, 200);
    assert.ok(family.data.family.members.some((member) => member.id === profileId));
    assert.ok((await apiLogin(server.baseUrl, 'PersistentV5', 'persistent-v5-secret')).startsWith('flamquiz_session='));
  } finally {
    await server.cleanup();
  }
});

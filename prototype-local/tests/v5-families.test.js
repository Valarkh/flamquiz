import test from 'node:test';
import assert from 'node:assert/strict';
import {
  startV5,
  api,
  apiAdultLogin,
  apiLogin,
  sql
} from './v5-helper.mjs';

async function createChildWithoutParentCookie(baseUrl, pseudonym, secret) {
  return await api(baseUrl, '/api/v4/profiles', {
    method: 'POST', body: { pseudonym, secret, avatar: '🐼', className: '6e' }
  });
}

test('V5 — familles, enfants fictifs et gestion des accès', { timeout: 300000 }, async () => {
  const server = await startV5();
  try {
    const parentCookie = await apiAdultLogin(server.baseUrl, 'parent', 'parent-test-password');
    const otherCookie = await apiAdultLogin(server.baseUrl, 'other', 'other-test-password');
    const initial = await api(server.baseUrl, '/api/v5/families', { cookie: parentCookie });
    assert.equal(initial.status, 200);
    assert.deepEqual(initial.data.families.map((family) => family.id), ['family-main']);
    assert.deepEqual(initial.data.families[0].members.map((member) => member.id).sort(), ['profile-alice', 'profile-bob']);

    const createdFamily = await api(server.baseUrl, '/api/v5/families', {
      cookie: parentCookie, method: 'POST', body: { name: 'Famille V5 fictive' }
    });
    assert.equal(createdFamily.status, 201, JSON.stringify(createdFamily.data));
    const familyId = createdFamily.data.family.id;
    assert.equal(createdFamily.data.family.ownerAdultId, 'adult-parent');

    const child = await api(server.baseUrl, `/api/v5/families/${familyId}/children`, {
      cookie: parentCookie,
      method: 'POST',
      body: { pseudonym: 'LeaV5', secret: 'lea-v5-secret', avatar: '🦊', className: 'Seconde' }
    });
    assert.equal(child.status, 201, JSON.stringify(child.data));
    assert.equal(child.data.profile.pseudonym, 'LeaV5');
    assert.equal('secret' in child.data, false);
    const childId = child.data.profile.id;
    const childCookie = await apiLogin(server.baseUrl, 'LeaV5', 'lea-v5-secret');
    assert.equal((await api(server.baseUrl, '/api/v4/session', { cookie: childCookie })).data.profile.id, childId);

    const generated = await api(server.baseUrl, `/api/v5/families/${familyId}/children`, {
      cookie: parentCookie, method: 'POST', body: { pseudonym: 'GeneratedV5', avatar: '🐨', className: '6e' }
    });
    assert.equal(generated.status, 201, JSON.stringify(generated.data));
    assert.equal(generated.data.secretReturned, true);
    assert.equal(generated.data.secret.length, 12);
    assert.equal(JSON.stringify(generated.data.profile).includes(generated.data.secret), false);
    assert.ok((await apiLogin(server.baseUrl, 'GeneratedV5', generated.data.secret)).startsWith('flamquiz_session='));
    assert.equal(server.logs().includes(generated.data.secret), false);

    const duplicate = await api(server.baseUrl, `/api/v5/families/${familyId}/children`, {
      cookie: parentCookie, method: 'POST', body: { pseudonym: 'leav5', secret: 'another-v5-secret' }
    });
    assert.equal(duplicate.status, 409);
    assert.equal(duplicate.data.code, 'pseudo_used');

    const members = await api(server.baseUrl, `/api/v5/families/${familyId}/members`, { cookie: parentCookie });
    assert.equal(members.status, 200);
    assert.ok(members.data.family.members.some((member) => member.id === childId));
    assert.ok(members.data.family.members.some((member) => member.pseudonym === 'GeneratedV5'));

    const linked = await api(server.baseUrl, `/api/v5/families/${familyId}/members`, {
      cookie: parentCookie, method: 'POST', body: { profileId: 'profile-admin' }
    });
    assert.equal(linked.status, 201, JSON.stringify(linked.data));
    assert.equal(linked.data.alreadyLinked, false);
    const repeated = await api(server.baseUrl, `/api/v5/families/${familyId}/members`, {
      cookie: parentCookie, method: 'POST', body: { profileId: 'profile-admin' }
    });
    assert.equal(repeated.data.alreadyLinked, true);
    const crossLink = await api(server.baseUrl, '/api/v5/families/family-other/members', {
      cookie: otherCookie, method: 'POST', body: { profileId: 'profile-admin' }
    });
    assert.equal(crossLink.status, 409);
    assert.equal(crossLink.data.code, 'profile_already_linked');
    const removed = await api(server.baseUrl, `/api/v5/families/${familyId}/members/profile-admin`, {
      cookie: parentCookie, method: 'DELETE'
    });
    assert.equal(removed.status, 200);
    assert.equal((await api(server.baseUrl, `/api/v5/families/${familyId}/members/profile-admin`, {
      cookie: parentCookie, method: 'DELETE'
    })).status, 404);

    assert.equal((await api(server.baseUrl, `/api/v5/families/${familyId}`, { cookie: otherCookie })).status, 403);
    assert.equal((await api(server.baseUrl, `/api/v5/families/${familyId}/recover`, {
      cookie: otherCookie, method: 'POST', key: 'fraud-family', body: { profileId: childId, newSecret: 'fraud-v5-secret' }
    })).status, 403);
    const otherFamilies = await api(server.baseUrl, '/api/v5/families', { cookie: otherCookie });
    assert.ok(otherFamilies.data.families.every((family) => family.id !== familyId));

    const security = await sql(server.state, "SELECT password_hash FROM v4_profile_security WHERE profile_id = (SELECT profile_id FROM v4_profiles WHERE pseudonym = 'GeneratedV5')");
    assert.ok(!security.stdout.includes(generated.data.secret));
  } finally {
    await server.cleanup();
  }
});

test('V5 — concurrence des associations et unicité du profil familial', { timeout: 300000 }, async () => {
  const server = await startV5();
  try {
    const parentCookie = await apiAdultLogin(server.baseUrl, 'parent', 'parent-test-password');
    const secondFamily = await api(server.baseUrl, '/api/v5/families', {
      cookie: parentCookie, method: 'POST', body: { name: 'Seconde famille fictive' }
    });
    const secondFamilyId = secondFamily.data.family.id;
    const profile = await createChildWithoutParentCookie(server.baseUrl, 'RaceV5', 'race-v5-secret');
    assert.equal(profile.status, 201, JSON.stringify(profile.data));
    const profileId = profile.data.profile.id;
    const attempts = await Promise.all([
      api(server.baseUrl, `/api/v5/families/family-main/members`, {
        cookie: parentCookie, method: 'POST', body: { profileId }
      }),
      api(server.baseUrl, `/api/v5/families/${secondFamilyId}/members`, {
        cookie: parentCookie, method: 'POST', body: { profileId }
      })
    ]);
    assert.deepEqual(attempts.map((entry) => entry.status).sort(), [201, 409]);
    const members = await api(server.baseUrl, '/api/v5/families', { cookie: parentCookie });
    const occurrences = members.data.families.flatMap((family) => family.members).filter((member) => member.id === profileId);
    assert.equal(occurrences.length, 1);
    const row = await sql(server.state, `SELECT COUNT(*) AS count FROM v5_family_members WHERE profile_id = '${profileId}'`);
    assert.ok(row.stdout.includes('1'));
  } finally {
    await server.cleanup();
  }
});

test('V5 — parent ne peut pas utiliser les routes pédagogiques enfant', { timeout: 300000 }, async () => {
  const server = await startV5();
  try {
    const parentCookie = await apiAdultLogin(server.baseUrl, 'parent', 'parent-test-password');
    const childCookie = await apiLogin(server.baseUrl, 'Alice', 'alice-pin');
    const historical = await api(server.baseUrl, '/api/documents/q-historique-001', { cookie: childCookie });
    assert.equal(historical.status, 200);
    const parentWrite = await api(server.baseUrl, '/api/documents', {
      cookie: parentCookie,
      method: 'POST',
      body: { document: { ...historical.data.document, id: 'q-parent-forbidden' } },
      key: 'parent-forbidden-write'
    });
    assert.equal(parentWrite.status, 403);
    assert.equal(parentWrite.data.code, 'adult_session_active');
    const bothWrite = await api(server.baseUrl, '/api/documents', {
      cookie: `${childCookie}; ${parentCookie}`,
      method: 'POST',
      body: { document: { ...historical.data.document, id: 'q-parent-forbidden-2' } },
      key: 'parent-forbidden-write-2'
    });
    assert.equal(bothWrite.status, 403);
    const childFamily = await api(server.baseUrl, '/api/v5/families', { cookie: childCookie });
    assert.equal(childFamily.status, 401);
    assert.equal(childFamily.data.code, 'adult_required');
  } finally {
    await server.cleanup();
  }
});

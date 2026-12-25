import test from 'node:test';
import assert from 'node:assert/strict';
import {
  startV5,
  api,
  apiAdultLogin,
  apiLogin,
  sql
} from './v5-helper.mjs';

test('V5 — récupération fournie, invalidation des sessions et idempotence', { timeout: 300000 }, async () => {
  const server = await startV5();
  try {
    const parentCookie = await apiAdultLogin(server.baseUrl, 'parent', 'parent-test-password');
    const firstOldSession = await apiLogin(server.baseUrl, 'Alice', 'alice-pin');
    const secondOldSession = await apiLogin(server.baseUrl, 'Alice', 'alice-pin');
    const recovered = await api(server.baseUrl, '/api/v5/families/family-main/recover', {
      cookie: parentCookie,
      method: 'POST',
      key: 'recover-alice-provided',
      body: { profileId: 'profile-alice', newSecret: 'recovered-alice-secret' }
    });
    assert.equal(recovered.status, 200, JSON.stringify(recovered.data));
    assert.equal(recovered.data.alreadyCompleted, false);
    assert.equal(recovered.data.secretReturned, false);
    assert.equal('secret' in recovered.data, false);
    assert.equal((await api(server.baseUrl, '/api/v4/session', { cookie: firstOldSession })).status, 401);
    assert.equal((await api(server.baseUrl, '/api/v4/session', { cookie: secondOldSession })).status, 401);
    assert.equal((await api(server.baseUrl, '/api/v4/login', {
      method: 'POST', body: { pseudonym: 'Alice', secret: 'alice-pin' }
    })).status, 401);
    assert.ok((await apiLogin(server.baseUrl, 'Alice', 'recovered-alice-secret')).startsWith('flamquiz_session='));

    const repeated = await api(server.baseUrl, '/api/v5/families/family-main/recover', {
      cookie: parentCookie,
      method: 'POST',
      key: 'recover-alice-provided',
      body: { profileId: 'profile-alice', newSecret: 'recovered-alice-secret' }
    });
    assert.equal(repeated.status, 200);
    assert.equal(repeated.data.alreadyCompleted, true);
    const conflict = await api(server.baseUrl, '/api/v5/families/family-main/recover', {
      cookie: parentCookie,
      method: 'POST',
      key: 'recover-alice-provided',
      body: { profileId: 'profile-alice', newSecret: 'different-recovered-secret' }
    });
    assert.equal(conflict.status, 409);
    assert.equal(conflict.data.code, 'idempotency_conflict');
    assert.ok((await apiLogin(server.baseUrl, 'Alice', 'recovered-alice-secret')).startsWith('flamquiz_session='));

    const operation = await sql(server.state, "SELECT request_hash, generated_secret FROM v5_recovery_operations WHERE operation_key = 'recover-alice-provided'");
    assert.ok(!operation.stdout.includes('recovered-alice-secret'));
    assert.ok(operation.stdout.includes('0'));
    assert.equal(server.logs().includes('recovered-alice-secret'), false);
  } finally {
    await server.cleanup();
  }
});

test('V5 — code de récupération généré transmis une seule fois', { timeout: 300000 }, async () => {
  const server = await startV5();
  try {
    const parentCookie = await apiAdultLogin(server.baseUrl, 'parent', 'parent-test-password');
    const generated = await api(server.baseUrl, '/api/v5/families/family-main/recover', {
      cookie: parentCookie,
      method: 'POST',
      key: 'recover-bob-generated',
      body: { profileId: 'profile-bob' }
    });
    assert.equal(generated.status, 200, JSON.stringify(generated.data));
    assert.equal(generated.data.secretReturned, true);
    assert.equal(generated.data.secret.length, 12);
    const secret = generated.data.secret;
    assert.ok((await apiLogin(server.baseUrl, 'Bob', secret)).startsWith('flamquiz_session='));
    const repeated = await api(server.baseUrl, '/api/v5/families/family-main/recover', {
      cookie: parentCookie,
      method: 'POST',
      key: 'recover-bob-generated',
      body: { profileId: 'profile-bob' }
    });
    assert.equal(repeated.status, 409);
    assert.equal(repeated.data.code, 'recovery_code_unavailable');
    const operation = await sql(server.state, "SELECT request_hash, generated_secret FROM v5_recovery_operations WHERE operation_key = 'recover-bob-generated'");
    assert.ok(!operation.stdout.includes(secret));
    assert.ok(operation.stdout.includes('1'));
    assert.equal(server.logs().includes(secret), false);
  } finally {
    await server.cleanup();
  }
});

test('V5 — récupération frauduleuse, profil étranger et concurrence idempotente', { timeout: 300000 }, async () => {
  const server = await startV5();
  try {
    const parentCookie = await apiAdultLogin(server.baseUrl, 'parent', 'parent-test-password');
    const otherCookie = await apiAdultLogin(server.baseUrl, 'other', 'other-test-password');
    const childCookie = await apiLogin(server.baseUrl, 'Alice', 'alice-pin');
    const outside = await api(server.baseUrl, '/api/v5/families/family-main/recover', {
      cookie: otherCookie, method: 'POST', key: 'fraud-outside', body: { profileId: 'profile-alice', newSecret: 'fraud-secret-123' }
    });
    assert.equal(outside.status, 403);
    assert.equal(outside.data.code, 'family_forbidden');
    const childAttempt = await api(server.baseUrl, '/api/v5/families/family-main/recover', {
      cookie: childCookie, method: 'POST', key: 'fraud-child', body: { profileId: 'profile-alice', newSecret: 'fraud-secret-123' }
    });
    assert.equal(childAttempt.status, 401);
    const notMember = await api(server.baseUrl, '/api/v5/families/family-main/recover', {
      cookie: parentCookie, method: 'POST', key: 'fraud-member', body: { profileId: 'profile-charlie', newSecret: 'fraud-secret-123' }
    });
    assert.equal(notMember.status, 403);
    assert.equal(notMember.data.code, 'profile_not_in_family');
    const missingKey = await api(server.baseUrl, '/api/v5/families/family-main/recover', {
      cookie: parentCookie, method: 'POST', body: { profileId: 'profile-alice', newSecret: 'fraud-secret-123' }
    });
    assert.equal(missingKey.status, 422);
    assert.equal(missingKey.data.code, 'invalid_idempotency_key');

    const requests = await Promise.all([
      api(server.baseUrl, '/api/v5/families/family-main/recover', {
        cookie: parentCookie, method: 'POST', key: 'recover-race', body: { profileId: 'profile-bob', newSecret: 'race-recovery-secret' }
      }),
      api(server.baseUrl, '/api/v5/families/family-main/recover', {
        cookie: parentCookie, method: 'POST', key: 'recover-race', body: { profileId: 'profile-bob', newSecret: 'race-recovery-secret' }
      })
    ]);
    assert.ok(requests.every((entry) => entry.status === 200), JSON.stringify(requests.map((entry) => entry.data)));
    assert.equal(requests.filter((entry) => entry.data.alreadyCompleted === false).length, 1);
    assert.equal(requests.filter((entry) => entry.data.alreadyCompleted === true).length, 1);
    assert.ok((await apiLogin(server.baseUrl, 'Bob', 'race-recovery-secret')).startsWith('flamquiz_session='));
  } finally {
    await server.cleanup();
  }
});

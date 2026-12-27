import test from 'node:test';
import assert from 'node:assert/strict';
import { startV4, restartV4, api, apiLogin, login, collection, sql } from './v4-helper.mjs';

const delay = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

test('V4 — création de profils, code généré et stockage du secret', { timeout: 180000 }, async () => {
  const server = await startV4();
  try {
    const invalid = await api(server.baseUrl, '/api/v4/profiles', {
      method: 'POST',
      body: { pseudonym: 'L', secret: 'court' }
    });
    assert.equal(invalid.status, 422);
    assert.equal(invalid.data.code, 'invalid_pseudonym');

    const created = await api(server.baseUrl, '/api/v4/profiles', {
      method: 'POST',
      body: { pseudonym: 'Lea', secret: 'lea-secret-123', avatar: '🦊', className: '6e' }
    });
    assert.equal(created.status, 201, JSON.stringify(created.data));
    assert.equal(created.data.profile.pseudonym, 'Lea');
    assert.equal(created.data.profile.avatar, '🦊');
    assert.equal(created.data.profile.className, '6e');
    assert.equal('secret' in created.data, false);

    const duplicate = await api(server.baseUrl, '/api/v4/profiles', {
      method: 'POST',
      body: { pseudonym: 'lea', secret: 'another-secret-123' }
    });
    assert.equal(duplicate.status, 409);
    assert.equal(duplicate.data.code, 'pseudo_used');

    const generated = await api(server.baseUrl, '/api/v4/profiles', {
      method: 'POST',
      body: { pseudonym: 'Generated', avatar: '🐼', className: 'Seconde' }
    });
    assert.equal(generated.status, 201, JSON.stringify(generated.data));
    assert.equal(generated.data.secretReturned, true);
    assert.equal(typeof generated.data.secret, 'string');
    assert.equal(generated.data.secret.length, 12);
    assert.equal(JSON.stringify(generated.data.profile).includes(generated.data.secret), false);
    const cookie = await apiLogin(server.baseUrl, 'Generated', generated.data.secret);
    const session = await api(server.baseUrl, '/api/v4/session', { cookie });
    assert.equal(session.status, 200);
    assert.equal(session.data.profile.pseudonym, 'Generated');
    assert.equal(server.logs().includes(generated.data.secret), false);
    const security = await sql(server.state, "SELECT algorithm, salt, password_hash FROM v4_profile_security WHERE profile_id = 'profile-alice'");
    assert.ok(security.stdout.includes('pbkdf2-sha256'));
    assert.ok(!security.stdout.includes('alice-pin'));
  } finally {
    await server.cleanup();
  }
});

test('V4 — connexion, changement de profil, déconnexion et rotation du code', { timeout: 240000 }, async () => {
  const server = await startV4();
  try {
    await api(server.baseUrl, '/api/v4/profiles', {
      method: 'POST',
      body: { pseudonym: 'Lea', secret: 'lea-secret-123' }
    });
    const aliceCookie = await apiLogin(server.baseUrl, 'Alice', 'alice-pin');
    const switched = await api(server.baseUrl, '/api/v4/switch', {
      cookie: aliceCookie,
      method: 'POST',
      body: { pseudonym: 'Lea', secret: 'lea-secret-123' }
    });
    assert.equal(switched.status, 200, JSON.stringify(switched.data));
    assert.equal(switched.data.profile.pseudonym, 'Lea');
    assert.equal((await api(server.baseUrl, '/api/v4/session', { cookie: aliceCookie })).status, 401);
    const leaCookie = switched.headers.get('set-cookie').split(';')[0];
    assert.equal((await api(server.baseUrl, '/api/v4/session', { cookie: leaCookie })).data.profile.pseudonym, 'Lea');

    const logout = await api(server.baseUrl, '/api/v4/logout', { cookie: leaCookie, method: 'POST' });
    assert.equal(logout.status, 200);
    assert.equal((await api(server.baseUrl, '/api/v4/session', { cookie: leaCookie })).status, 401);

    const loginCookie = await apiLogin(server.baseUrl, 'Alice', 'alice-pin');
    const loginAsBob = await api(server.baseUrl, '/api/v4/login', {
      cookie: loginCookie,
      method: 'POST',
      body: { pseudonym: 'Bob', secret: 'bob-pin' }
    });
    assert.equal(loginAsBob.status, 200);
    assert.equal((await api(server.baseUrl, '/api/v4/session', { cookie: loginCookie })).status, 401);
    const bobCookie = loginAsBob.headers.get('set-cookie').split(';')[0];
    await api(server.baseUrl, '/api/v4/logout', { cookie: bobCookie, method: 'POST' });

    const firstCookie = await apiLogin(server.baseUrl, 'Alice', 'alice-pin');
    const secondCookie = await apiLogin(server.baseUrl, 'Alice', 'alice-pin');
    const wrongChange = await api(server.baseUrl, '/api/v4/secret/change', {
      cookie: firstCookie,
      method: 'POST',
      body: { currentSecret: 'wrong-secret', newSecret: 'new-alice-secret' }
    });
    assert.equal(wrongChange.status, 401);
    const changed = await api(server.baseUrl, '/api/v4/secret/change', {
      cookie: firstCookie,
      method: 'POST',
      body: { currentSecret: 'alice-pin', newSecret: 'new-alice-secret' }
    });
    assert.equal(changed.status, 200, JSON.stringify(changed.data));
    assert.equal(changed.data.revokedSessions, true);
    assert.equal((await api(server.baseUrl, '/api/v4/session', { cookie: firstCookie })).status, 401);
    assert.equal((await api(server.baseUrl, '/api/v4/session', { cookie: secondCookie })).status, 401);
    assert.equal((await api(server.baseUrl, '/api/v4/login', {
      method: 'POST', body: { pseudonym: 'Alice', secret: 'alice-pin' }
    })).status, 401);
    assert.equal((await apiLogin(server.baseUrl, 'Alice', 'new-alice-secret')).includes('flamquiz_session'), true);
  } finally {
    await server.cleanup();
  }
});

test('V4 — tentatives répétées, verrouillage et expiration de session', { timeout: 240000 }, async () => {
  const server = await startV4();
  try {
    for (let attempt = 1; attempt <= 5; attempt += 1) {
      const result = await api(server.baseUrl, '/api/v4/login', {
        method: 'POST', body: { pseudonym: 'Charlie', secret: 'wrong-secret' }
      });
      assert.equal(result.status, attempt === 5 ? 429 : 401);
      assert.equal(result.data.code, attempt === 5 ? 'too_many_attempts' : 'invalid_credentials');
    }
    const locked = await api(server.baseUrl, '/api/v4/login', {
      method: 'POST', body: { pseudonym: 'Charlie', secret: 'charlie-pin' }
    });
    assert.equal(locked.status, 429);
    assert.equal(locked.data.code, 'too_many_attempts');
    assert.ok(locked.data.retryAfter >= 1);
    await delay(1100);
    assert.ok((await apiLogin(server.baseUrl, 'Charlie', 'charlie-pin')).includes('flamquiz_session'));

    const cookie = await apiLogin(server.baseUrl, 'Bob', 'bob-pin');
    const token = cookie.split('=')[1];
    await sql(server.state, `UPDATE sessions SET expires_at = '2000-01-01T00:00:00.000Z' WHERE token = '${token}'`);
    assert.equal((await api(server.baseUrl, '/api/v4/session', { cookie })).status, 401);
    assert.equal((await api(server.baseUrl, '/api/documents', { cookie })).status, 401);
    const legacyLogin = await api(server.baseUrl, '/api/local/login', {
      method: 'POST', body: { login: 'alice', pin: 'alice-pin' }
    });
    assert.equal(legacyLogin.status, 410);
    assert.equal(legacyLogin.data.code, 'legacy_login_disabled');
  } finally {
    await server.cleanup();
  }
});

test('V4 — persistance après redémarrage du Worker', { timeout: 180000 }, async () => {
  let server = await startV4();
  try {
    const created = await api(server.baseUrl, '/api/v4/profiles', {
      method: 'POST',
      body: { pseudonym: 'Lea', secret: 'lea-secret-123', avatar: '🦊', className: '6e' }
    });
    assert.equal(created.status, 201);
    const alice = await login(server.baseUrl, 'Alice', 'alice-pin');
    const historical = await (await collection(alice)).doc('q-historique-001').get();
    const quiz = { ...historical, id: 'q-v4-restart', title: 'Quiz persistant' };
    let lea = await login(server.baseUrl, 'Lea', 'lea-secret-123');
    let documents = await collection(lea);
    await documents.doc(quiz.id).set(quiz);
    const stars = await documents.doc('etoiles').get();
    await documents.doc('etoiles').set({ ...stars, total: 9 });

    server = await restartV4(server);
    lea = await login(server.baseUrl, 'Lea', 'lea-secret-123');
    documents = await collection(lea);
    assert.equal((await lea.session()).profile.pseudonym, 'Lea');
    assert.deepEqual(await documents.doc(quiz.id).get(), quiz);
    assert.equal((await documents.doc('etoiles').get()).total, 9);
  } finally {
    await server.cleanup();
  }
});

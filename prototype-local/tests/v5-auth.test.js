import test from 'node:test';
import assert from 'node:assert/strict';
import {
  startV5,
  api,
  apiAdultLogin,
  apiLogin,
  sql
} from './v5-helper.mjs';

const delay = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

test('V5 — compte adulte, session, changement de mot de passe et déconnexion', { timeout: 300000 }, async () => {
  const server = await startV5();
  try {
    const invalid = await api(server.baseUrl, '/api/v5/adults', {
      method: 'POST', body: { login: 'parent-new', password: 'court' }
    });
    assert.equal(invalid.status, 422);
    assert.equal(invalid.data.code, 'invalid_secret');

    const created = await api(server.baseUrl, '/api/v5/adults', {
      method: 'POST',
      body: { login: 'parent-new', password: 'new-parent-password', displayName: 'Parent nouveau fictif' }
    });
    assert.equal(created.status, 201, JSON.stringify(created.data));
    assert.equal(created.data.adult.login, 'parent-new');
    assert.equal(JSON.stringify(created.data).includes('new-parent-password'), false);
    assert.equal(JSON.stringify(created.data).includes('password_hash'), false);

    const duplicate = await api(server.baseUrl, '/api/v5/adults', {
      method: 'POST', body: { login: 'PARENT-NEW', password: 'another-parent-password' }
    });
    assert.equal(duplicate.status, 409);
    assert.equal(duplicate.data.code, 'adult_login_used');

    const wrong = await api(server.baseUrl, '/api/v5/adults/login', {
      method: 'POST', body: { login: 'parent-new', password: 'wrong-password' }
    });
    assert.equal(wrong.status, 401);
    const login = await api(server.baseUrl, '/api/v5/adults/login', {
      method: 'POST', body: { login: 'parent-new', password: 'new-parent-password' }
    });
    assert.equal(login.status, 200, JSON.stringify(login.data));
    const cookie = login.headers.get('set-cookie').split(';')[0];
    assert.ok(cookie.startsWith('flamquiz_parent_session='));
    assert.equal((await api(server.baseUrl, '/api/v5/adults/session', { cookie })).data.adult.login, 'parent-new');

    const wrongChange = await api(server.baseUrl, '/api/v5/adults/password', {
      cookie, method: 'POST', body: { currentPassword: 'wrong-password', newPassword: 'next-parent-password' }
    });
    assert.equal(wrongChange.status, 401);
    const changed = await api(server.baseUrl, '/api/v5/adults/password', {
      cookie, method: 'POST', body: { currentPassword: 'new-parent-password', newPassword: 'next-parent-password' }
    });
    assert.equal(changed.status, 200, JSON.stringify(changed.data));
    assert.equal(changed.data.revokedSessions, true);
    assert.equal((await api(server.baseUrl, '/api/v5/adults/session', { cookie })).status, 401);
    assert.equal((await api(server.baseUrl, '/api/v5/adults/login', {
      method: 'POST', body: { login: 'parent-new', password: 'new-parent-password' }
    })).status, 401);
    const nextCookie = await apiAdultLogin(server.baseUrl, 'parent-new', 'next-parent-password');
    const logout = await api(server.baseUrl, '/api/v5/adults/logout', { cookie: nextCookie, method: 'POST' });
    assert.equal(logout.status, 200);
    assert.equal((await api(server.baseUrl, '/api/v5/adults/session', { cookie: nextCookie })).status, 401);

    const security = await sql(server.state, "SELECT algorithm, salt, password_hash FROM v5_adult_security WHERE adult_id = (SELECT id FROM v5_adults WHERE login = 'parent-new')");
    assert.ok(security.stdout.includes('pbkdf2-sha256'));
    assert.ok(!security.stdout.includes('next-parent-password'));
    assert.ok(!server.logs().includes('next-parent-password'));
  } finally {
    await server.cleanup();
  }
});

test('V5 — verrouillage des tentatives, expiration et révocation adulte', { timeout: 300000 }, async () => {
  const server = await startV5();
  try {
    for (let attempt = 1; attempt <= 5; attempt += 1) {
      const result = await api(server.baseUrl, '/api/v5/adults/login', {
        method: 'POST', body: { login: 'other', password: 'wrong-other-password' }
      });
      assert.equal(result.status, attempt === 5 ? 429 : 401);
      assert.equal(result.data.code, attempt === 5 ? 'too_many_attempts' : 'invalid_credentials');
    }
    const locked = await api(server.baseUrl, '/api/v5/adults/login', {
      method: 'POST', body: { login: 'other', password: 'other-test-password' }
    });
    assert.equal(locked.status, 429);
    assert.ok(locked.data.retryAfter >= 1);
    await delay(1100);
    const cookie = await apiAdultLogin(server.baseUrl, 'other', 'other-test-password');
    const token = cookie.split('=')[1];
    await sql(server.state, `UPDATE v5_adult_sessions SET expires_at = '2000-01-01T00:00:00.000Z' WHERE token = '${token}'`);
    assert.equal((await api(server.baseUrl, '/api/v5/adults/session', { cookie })).status, 401);
    assert.equal((await api(server.baseUrl, '/api/v5/families', { cookie })).status, 401);

    const revokedCookie = await apiAdultLogin(server.baseUrl, 'other', 'other-test-password');
    const revokedToken = revokedCookie.split('=')[1];
    await sql(server.state, `DELETE FROM v5_adult_sessions WHERE token = '${revokedToken}'`);
    assert.equal((await api(server.baseUrl, '/api/v5/adults/session', { cookie: revokedCookie })).status, 401);
  } finally {
    await server.cleanup();
  }
});

test('V5 — cookies parent et enfant distincts et refus croisés', { timeout: 300000 }, async () => {
  const server = await startV5();
  try {
    const childCookie = await apiLogin(server.baseUrl, 'Alice', 'alice-pin');
    const parentCookie = await apiAdultLogin(server.baseUrl, 'parent', 'parent-test-password');
    assert.notEqual(childCookie.split('=')[0], parentCookie.split('=')[0]);
    assert.equal((await api(server.baseUrl, '/api/v5/adults/session', { cookie: childCookie })).status, 401);
    assert.equal((await api(server.baseUrl, '/api/v5/adults/session', { cookie: parentCookie })).status, 200);
    assert.equal((await api(server.baseUrl, '/api/v4/session', { cookie: parentCookie })).status, 403);
    assert.equal((await api(server.baseUrl, '/api/v4/session', { cookie: `${childCookie}; ${parentCookie}` })).status, 403);
    assert.equal((await api(server.baseUrl, '/api/documents', { cookie: parentCookie })).status, 403);
    await api(server.baseUrl, '/api/v5/adults/logout', { cookie: parentCookie, method: 'POST' });
    assert.equal((await api(server.baseUrl, '/api/v4/session', { cookie: childCookie })).status, 200);
  } finally {
    await server.cleanup();
  }
});

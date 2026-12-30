// M160 — preuves L3 réelles : Supabase Auth + PostgreSQL locaux (via CI Docker).
// Aucune donnée réelle, aucune clé affichée, URLs loopback uniquement.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../../backend/src/app.js';
import { createDatabase } from '../../backend/src/db.js';
import { verifyPinHash } from '../../backend/src/pin.js';

function envValue(...names) {
  for (const name of names) {
    const raw = process.env[name];
    if (raw) return raw.trim().replace(/^['"]|['"]$/g, '');
  }
  return '';
}

// supabase status -o env peut émettre des valeurs entre guillemets : on les retire.
const SUPABASE_URL = envValue('SUPABASE_URL', 'API_URL').replace(/\/$/, '');
const SERVICE_KEY = envValue('SUPABASE_SERVICE_ROLE_KEY', 'SERVICE_ROLE_KEY', 'SECRET_KEY');
const DATABASE_URL = envValue('DATABASE_URL', 'DB_URL');
const PEPPER = process.env.PIN_PEPPER || 'm160-local-test-pepper-0123456789';
const PARENT_PASSWORD = 'parent-pass-123';

assert.ok(SUPABASE_URL, 'SUPABASE_URL/API_URL manquant');
assert.ok(SERVICE_KEY, 'clé service manquante');
assert.ok(DATABASE_URL, 'DATABASE_URL/DB_URL manquant');
for (const [name, value] of [['SUPABASE_URL', SUPABASE_URL], ['DATABASE_URL', DATABASE_URL]]) {
  assert.ok(/127\.0\.0\.1|localhost|::1/.test(value), `${name} doit être loopback`);
}

async function authAdmin(path, body) {
  const response = await fetch(SUPABASE_URL + '/auth/v1' + path, {
    method: 'POST',
    headers: { apikey: SERVICE_KEY, authorization: `Bearer ${SERVICE_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify(body)
  });
  const payload = await response.json().catch(() => ({}));
  return { status: response.status, payload };
}

async function createParent(email) {
  const created = await authAdmin('/admin/users', { email, password: PARENT_PASSWORD, email_confirm: true });
  assert.ok([200, 201].includes(created.status), `création ${email}: ${JSON.stringify(created.payload)}`);
  const signIn = await authAdmin('/token?grant_type=password', { email, password: PARENT_PASSWORD });
  assert.equal(signIn.status, 200, JSON.stringify(signIn.payload));
  return { email, token: signIn.payload.access_token, userId: signIn.payload.user.id };
}

const sql = createDatabase(DATABASE_URL);
let server;
let baseUrl;

test.before(async () => {
  const app = createApp({ sql, supabaseUrl: SUPABASE_URL, serviceRoleKey: SERVICE_KEY, pinPepper: PEPPER, allowedOrigins: [] });
  server = app.server;
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  await new Promise(resolve => server.close(resolve));
  await sql.end();
});

async function api(parent, deviceId, method, path, body) {
  const response = await fetch(baseUrl + path, {
    method,
    headers: { authorization: `Bearer ${parent.token}`, 'x-device-id': deviceId, 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const payload = await response.json().catch(() => ({}));
  return { status: response.status, payload };
}

async function enroll(parent, name) {
  const result = await api(parent, 'enrollment', 'POST', '/devices/enroll', { name });
  assert.equal(result.status, 201, JSON.stringify(result.payload));
  return result.payload.deviceId;
}

async function makeFamily(parent, deviceId, familyName, profileName) {
  const family = await api(parent, deviceId, 'POST', '/family', { name: familyName });
  assert.equal(family.status, 201, JSON.stringify(family.payload));
  const profile = await api(parent, deviceId, 'POST', '/profiles', {
    displayName: profileName, baseRevision: family.payload.snapshot.revision
  });
  assert.equal(profile.status, 201, JSON.stringify(profile.payload));
  return { familyId: family.payload.family.family_id, profileId: profile.payload.profile.profile_id };
}

async function profileRevision(parent, deviceId, profileId) {
  const snapshot = await api(parent, deviceId, 'GET', `/profiles/${profileId}/snapshot?format=dec035`);
  assert.equal(snapshot.status, 200, JSON.stringify(snapshot.payload));
  return snapshot.payload.snapshot.revision;
}

const CRYPTO_PATHS = new Set([
  'payload.deviceVerifier.deviceSalt',
  'payload.deviceVerifier.verifierHash'
]);
const NON_SECRET_NUMBER_PATHS = new Set([
  'payload.pinRevision',
  'payload.deviceVerifier.pinRevision',
  'payload.deviceVerifier.credentialVersion'
]);

function assertPinNotDisclosed(value, pin, path = 'payload') {
  if (CRYPTO_PATHS.has(path)) return;
  if (typeof value === 'string') {
    assert.equal(value.includes(pin), false, `${path} divulgue le PIN brut`);
    return;
  }
  if (typeof value === 'number') {
    assert.ok(String(value) !== pin || NON_SECRET_NUMBER_PATHS.has(path), `${path} divulgue le PIN brut`);
    return;
  }
  if (value === null || typeof value !== 'object') return;
  for (const [key, child] of Object.entries(value)) {
    assert.equal(key.includes(pin), false, `${path}.${key} divulgue le PIN brut dans son nom`);
    assertPinNotDisclosed(child, pin, `${path}.${key}`);
  }
}

test('L3 cycle PIN complet : set, verrouillage persistant, isolation inter-familles, CAS, suppression parentale réauthentifiée, propagation', async () => {
  const suffix = Date.now();
  const parent1 = await createParent(`m160-p1-${suffix}@example.test`);
  const device1 = await enroll(parent1, 'appareil-1');
  const { profileId } = await makeFamily(parent1, device1, 'Famille Un', 'Alice');

  // Activation par l'enfant : aucun PIN brut dans les artefacts.
  const rev0 = await profileRevision(parent1, device1, profileId);
  const set = await api(parent1, device1, 'POST', `/profiles/${profileId}/pin/set`, {
    newPin: '2468', confirmNewPin: '2468', baseRevision: rev0
  });
  assert.equal(set.status, 200, JSON.stringify(set.payload));
  assert.equal(set.payload.ok, true);
  assert.equal(set.payload.pinEnabled, true);
  assert.equal(set.payload.pinRevision, rev0 + 1);
  assert.ok(Number.isInteger(set.payload.pinRevision));
  const verifier = set.payload.deviceVerifier;
  assert.ok(verifier && typeof verifier === 'object' && !Array.isArray(verifier), 'matériel appareil attendu');
  assert.equal(verifier.pinRevision, set.payload.pinRevision);
  assert.equal(verifier.credentialVersion, 1);
  assert.equal(typeof verifier.deviceSalt, 'string');
  assert.equal(typeof verifier.verifierHash, 'string');
  assert.match(verifier.deviceSalt, /^[a-f0-9]{32}$/);
  assert.match(verifier.verifierHash, /^[a-f0-9]{128}$/);
  assert.equal(await verifyPinHash('2468', verifier.deviceSalt, verifier.verifierHash), true);
  assert.equal(await verifyPinHash('0000', verifier.deviceSalt, verifier.verifierHash), false);
  assertPinNotDisclosed(set.payload, '2468');
  assert.throws(() => assertPinNotDisclosed({ clear: '2468' }, '2468'), /divulgue le PIN brut/);
  assert.throws(() => assertPinNotDisclosed({ clear: 2468 }, '2468'), /divulgue le PIN brut/);
  assert.throws(() => assertPinNotDisclosed({ nested: [{ clear: '2468' }] }, '2468'), /divulgue le PIN brut/);
  assert.throws(() => assertPinNotDisclosed({ '2468': 'clear' }, '2468'), /divulgue le PIN brut/);

  // Donnée pédagogique témoin.
  const note = await api(parent1, device1, 'PUT', `/profiles/${profileId}/documents/note`, {
    data: { id: 'note', text: 'à conserver' }, baseRevision: 0
  });
  assert.equal(note.status, 200, JSON.stringify(note.payload));

  // Verrouillage serveur après 5 échecs, persistant entre requêtes (rechargement).
  for (let i = 0; i < 4; i += 1) {
    const wrong = await api(parent1, device1, 'POST', `/profiles/${profileId}/pin/verify`, { pin: '0000' });
    assert.equal(wrong.status, 401, `échec ${i + 1}: ${JSON.stringify(wrong.payload)}`);
    assert.equal(wrong.payload.code, 'PIN_INCORRECT');
  }
  const fifth = await api(parent1, device1, 'POST', `/profiles/${profileId}/pin/verify`, { pin: '0000' });
  assert.equal(fifth.status, 423);
  assert.equal(fifth.payload.code, 'PIN_LOCKED');
  const duringLock = await api(parent1, device1, 'POST', `/profiles/${profileId}/pin/verify`, { pin: '2468' });
  assert.equal(duringLock.status, 423, 'le bon PIN reste bloqué pendant le verrouillage serveur');

  // Isolation inter-familles : le profil d'une autre famille est toujours refusé.
  const parent2 = await createParent(`m160-p2-${suffix}@example.test`);
  const device2 = await enroll(parent2, 'appareil-2');
  const foreign = await makeFamily(parent2, device2, 'Famille Deux', 'Xavier');
  const foreignAttempt = await api(parent1, device1, 'POST', `/profiles/${foreign.profileId}/pin/verify`, { pin: '2468' });
  assert.equal(foreignAttempt.status, 403);
  assert.equal(foreignAttempt.payload.code, 'PROFILE_FORBIDDEN');

  // Un état local obsolète ne peut pas écraser la version serveur.
  const stale = await api(parent1, device1, 'POST', `/profiles/${profileId}/pin/set`, {
    newPin: '1357', confirmNewPin: '1357', baseRevision: rev0
  });
  assert.equal(stale.status, 409);
  assert.equal(stale.payload.code, 'PIN_REVISION_CONFLICT');

  // Suppression parentale : réauthentification obligatoire, puis idempotence.
  const badReauth = await api(parent1, device1, 'POST', `/profiles/${profileId}/pin/remove`, {
    mode: 'parent', confirmation: 'CONFIRM-SUPPRESSION-PIN', reauthPassword: 'wrong-pass'
  });
  assert.equal(badReauth.status, 403);
  assert.equal(badReauth.payload.code, 'REAUTH_FAILED');

  const removed = await api(parent1, device1, 'POST', `/profiles/${profileId}/pin/remove`, {
    mode: 'parent', confirmation: 'CONFIRM-SUPPRESSION-PIN', reauthPassword: PARENT_PASSWORD
  });
  assert.equal(removed.status, 200, JSON.stringify(removed.payload));
  assert.equal(removed.payload.pinEnabled, false);

  const documents = await api(parent1, device1, 'GET', `/profiles/${profileId}/documents`);
  const noteAfter = (documents.payload.documents || []).find(document => document.id === 'note');
  assert.equal(noteAfter?.payload?.text, 'à conserver', 'les données pédagogiques sont intactes');

  const removedAgain = await api(parent1, device1, 'POST', `/profiles/${profileId}/pin/remove`, {
    mode: 'parent', confirmation: 'CONFIRM-SUPPRESSION-PIN', reauthPassword: PARENT_PASSWORD
  });
  assert.equal(removedAgain.status, 200);
  assert.equal(removedAgain.payload.unchanged, true, 'suppression idempotente sans incrément de révision');
  assert.equal(removedAgain.payload.pinRevision, removed.payload.pinRevision);

  // Propagation à un second appareil lors de sa prochaine synchronisation.
  const device1b = await enroll(parent1, 'appareil-1-bis');
  const familySnapshot = await api(parent1, device1b, 'GET', '/family/snapshot');
  const profileState = familySnapshot.payload.snapshot.data.profiles.find(profile => profile.profileId === profileId);
  assert.equal(profileState.pinEnabled, false, 'la suppression prévaut dès la reconnexion');
  assert.equal(profileState.pinRevision, removed.payload.pinRevision);

  // Nouvelle activation puis rotation atomique du matériel appareil à la vérification.
  const revBefore = await profileRevision(parent1, device1, profileId);
  const setAgain = await api(parent1, device1, 'POST', `/profiles/${profileId}/pin/set`, {
    newPin: '1357', confirmNewPin: '1357', baseRevision: revBefore
  });
  assert.equal(setAgain.status, 200, JSON.stringify(setAgain.payload));
  const firstMaterial = setAgain.payload.deviceVerifier;
  const verified = await api(parent1, device1, 'POST', `/profiles/${profileId}/pin/verify`, { pin: '1357' });
  assert.equal(verified.status, 200, JSON.stringify(verified.payload));
  assert.notEqual(verified.payload.deviceVerifier.deviceSalt, firstMaterial.deviceSalt, 'rotation du sel appareil');
  const stored = await api(parent1, device1, 'GET', `/profiles/${profileId}/pin/device`);
  assert.equal(stored.status, 200);
  assert.equal(stored.payload.deviceVerifier.deviceSalt, verified.payload.deviceVerifier.deviceSalt, 'matériel rotaté persisté atomiquement');
  assert.equal(JSON.stringify(stored.payload).includes('1357'), false, 'toujours aucun PIN brut');
});

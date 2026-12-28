// M165.1.1 — preuves L3 réelles du correctif de cohérence des révisions de snapshots de famille.
// Vérifie : profil +1 ET famille +1 atomiques, snapshot de famille cohérent avec sa révision,
// rollback complet si une opération échoue (trigger de test jetable), conflit profil sans aucun
// changement, même niveau répété = no-op défini, ancien snapshot incapable de remplacer le récent,
// second appareil sans conflit de hash à révision identique.
// Chaîne réelle : runtime + backend + GoTrue + PostgreSQL (CI Docker). Storage local mémoire (déclaré).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createApp } from '../../backend/src/app.js';
import { createDatabase } from '../../backend/src/db.js';
import { parseRuntimeConfig, createFlamQuizRuntime, resolveSnapshotApplication } from '../../runtime/src/index.js';

const require = createRequire(new URL('../../backend/package.json', import.meta.url));
const { createClient } = require('@supabase/supabase-js');

function envValue(...names) {
  for (const name of names) {
    const raw = process.env[name];
    if (raw) return raw.trim().replace(/^['"]|['"]$/g, '');
  }
  return '';
}

const SUPABASE_URL = envValue('SUPABASE_URL', 'API_URL').replace(/\/$/, '');
const SERVICE_KEY = envValue('SUPABASE_SERVICE_ROLE_KEY', 'SERVICE_ROLE_KEY', 'SECRET_KEY');
const ANON_KEY = envValue('SUPABASE_ANON_KEY', 'SUPABASE_PUBLISHABLE_KEY', 'ANON_KEY');
const DATABASE_URL = envValue('DATABASE_URL', 'DB_URL');
const PEPPER = process.env.PIN_PEPPER || 'm160-local-test-pepper-0123456789';
const PARENT_PASSWORD = 'parent-pass-123';

assert.ok(SUPABASE_URL && SERVICE_KEY && ANON_KEY && DATABASE_URL, 'environnement L3 incomplet');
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

function memoryStorage() {
  const map = new Map();
  return {
    getItem: key => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => { map.set(key, String(value)); },
    removeItem: key => { map.delete(key); }
  };
}

function memoryDeviceStorage() {
  let deviceId = null;
  return { get: async () => deviceId, set: async value => { deviceId = value ?? null; } };
}

function makeRuntime() {
  const config = parseRuntimeConfig({
    schemaVersion: 1,
    api: { baseUrl },
    supabase: { url: SUPABASE_URL, anonKey: ANON_KEY }
  });
  return createFlamQuizRuntime({
    config,
    deviceStorage: memoryDeviceStorage(),
    createSupabaseClient: (url, key, options) => createClient(url, key, {
      ...options,
      auth: { ...options.auth, storage: memoryStorage(), autoRefreshToken: false, detectSessionInUrl: false }
    })
  });
}

test('L3 M165.1.1 : révisions profil et famille atomiques, rollback, no-op, second appareil, DEC-035', async () => {
  const suffix = Date.now();
  const email = `m16511-${suffix}@example.test`;
  const created = await authAdmin('/admin/users', { email, password: PARENT_PASSWORD, email_confirm: true });
  assert.ok([200, 201].includes(created.status), JSON.stringify(created.payload));

  const runtime1 = makeRuntime();
  await runtime1.signIn(email, PARENT_PASSWORD);
  await runtime1.enrollDevice('l3-m16511-appareil-1');
  const runtime2 = makeRuntime();
  await runtime2.signIn(email, PARENT_PASSWORD);
  await runtime2.enrollDevice('l3-m16511-appareil-2');

  const family = await runtime1.createFamily('Famille M165.1.1');
  const familyId = family.family.family_id;
  const profile = await runtime1.createProfile('Alice', family.snapshot.revision);
  const profileId = profile.profile.profile_id;

  // Révisions initiales (après création du profil, la famille a déjà incrémenté).
  const initialFamily = await runtime1.getFamilySnapshot();
  const R0 = initialFamily.snapshot.revision;
  const H0 = initialFamily.snapshot.payloadHash;
  const initialProfile = await runtime1.getProfileSnapshot(profileId, 'dec035');
  const P0 = initialProfile.snapshot.revision;
  assert.equal(initialFamily.snapshot.data.profiles.find(p => p.profileId === profileId).level, '6e');

  // 1. Changement de niveau : profil +1 ET famille +1, snapshot cohérent avec sa révision.
  const changed = await runtime1.setProfileLevel(profileId, 'Seconde', P0);
  assert.equal(changed.unchanged, false);
  assert.equal(changed.level, 'Seconde');
  assert.equal(changed.revision, P0 + 1, 'révision profil +1');
  assert.equal(changed.familyRevision, R0 + 1, 'révision famille +1');
  assert.equal(changed.familySnapshot.revision, R0 + 1, 'snapshot de famille porte sa nouvelle révision');
  assert.equal(changed.familySnapshot.data.profiles.find(p => p.profileId === profileId).level, 'Seconde', 'contenu cohérent');
  assert.notEqual(changed.familySnapshot.payloadHash, H0, 'hash recalculé pour le nouveau contenu');
  const aggregates = await sql`
    select (select revision from flamquiz.profile_aggregates where family_id = ${familyId} and profile_id = ${profileId}) as profile_revision,
           (select revision from flamquiz.family_aggregates where family_id = ${familyId}) as family_revision,
           (select level from flamquiz.profiles where family_id = ${familyId} and profile_id = ${profileId}) as level`;
  assert.equal(Number(aggregates[0].profile_revision), P0 + 1);
  assert.equal(Number(aggregates[0].family_revision), R0 + 1);
  assert.equal(aggregates[0].level, 'Seconde');

  // 2. Second appareil : même révision, même hash, nouveau niveau récupéré sans conflit.
  const familyDevice2 = await runtime2.getFamilySnapshot();
  assert.equal(familyDevice2.snapshot.revision, R0 + 1);
  assert.equal(familyDevice2.snapshot.payloadHash, changed.familySnapshot.payloadHash, 'même hash à révision identique');
  assert.equal(familyDevice2.snapshot.data.profiles.find(p => p.profileId === profileId).level, 'Seconde');

  // 3. Ancien snapshot incapable de remplacer le récent (garde DEC-035, valeurs réelles).
  assert.deepEqual(resolveSnapshotApplication(initialFamily.snapshot, changed.familySnapshot), { apply: true, reason: 'newer' });
  assert.deepEqual(resolveSnapshotApplication(changed.familySnapshot, initialFamily.snapshot), { apply: false, reason: 'stale' });
  assert.deepEqual(resolveSnapshotApplication(changed.familySnapshot, familyDevice2.snapshot), { apply: false, reason: 'identical' });

  // 4. Conflit de révision profil : aucun changement de niveau ni de révision famille.
  await assert.rejects(() => runtime1.setProfileLevel(profileId, '6e', P0), error => error?.status === 409);
  const afterConflict = await sql`
    select (select revision from flamquiz.profile_aggregates where family_id = ${familyId} and profile_id = ${profileId}) as profile_revision,
           (select revision from flamquiz.family_aggregates where family_id = ${familyId}) as family_revision,
           (select level from flamquiz.profiles where family_id = ${familyId} and profile_id = ${profileId}) as level`;
  assert.equal(Number(afterConflict[0].profile_revision), P0 + 1, 'révision profil inchangée');
  assert.equal(Number(afterConflict[0].family_revision), R0 + 1, 'révision famille inchangée');
  assert.equal(afterConflict[0].level, 'Seconde', 'niveau inchangé');

  // 5. Même niveau répété : no-op défini, aucune incrémentation.
  const P1 = P0 + 1;
  const unchanged = await runtime1.setProfileLevel(profileId, 'Seconde', P1);
  assert.equal(unchanged.unchanged, true, 'no-op explicite');
  assert.equal(unchanged.revision, P1, 'révision profil inchangée');
  assert.equal(unchanged.familyRevision, R0 + 1, 'révision famille inchangée');
  const afterNoop = await sql`
    select (select revision from flamquiz.profile_aggregates where family_id = ${familyId} and profile_id = ${profileId}) as profile_revision,
           (select revision from flamquiz.family_aggregates where family_id = ${familyId}) as family_revision`;
  assert.equal(Number(afterNoop[0].profile_revision), P1);
  assert.equal(Number(afterNoop[0].family_revision), R0 + 1);

  // 6. Atomicité : échec injecté sur la mise à jour famille -> rollback complet (trigger jetable).
  await sql`
    create or replace function flamquiz.test_fail_family_update() returns trigger language plpgsql as $$
    begin raise exception 'test injected family failure'; end; $$`;
  await sql`
    create trigger test_fail_family before update on flamquiz.family_aggregates
    for each row execute function flamquiz.test_fail_family_update()`;
  try {
    await assert.rejects(() => runtime1.setProfileLevel(profileId, '6e', P1), 'échec injecté attendu');
    const afterFailure = await sql`
      select (select revision from flamquiz.profile_aggregates where family_id = ${familyId} and profile_id = ${profileId}) as profile_revision,
             (select revision from flamquiz.family_aggregates where family_id = ${familyId}) as family_revision,
             (select level from flamquiz.profiles where family_id = ${familyId} and profile_id = ${profileId}) as level`;
    assert.equal(afterFailure[0].level, 'Seconde', 'niveau non modifié : rollback complet');
    assert.equal(Number(afterFailure[0].profile_revision), P1, 'révision profil non incrémentée');
    assert.equal(Number(afterFailure[0].family_revision), R0 + 1, 'révision famille non incrémentée');
  } finally {
    await sql`drop trigger if exists test_fail_family on flamquiz.family_aggregates`;
    await sql`drop function if exists flamquiz.test_fail_family_update()`;
  }

  // 7. Après retrait du trigger, une mutation successive fonctionne normalement (pas de double incrément).
  const changedBack = await runtime1.setProfileLevel(profileId, '6e', P1);
  assert.equal(changedBack.unchanged, false);
  assert.equal(changedBack.revision, P1 + 1, 'profil +1 exactement');
  assert.equal(changedBack.familyRevision, R0 + 2, 'famille +1 exactement');
  assert.equal(changedBack.familySnapshot.revision, R0 + 2);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { D1Sqlite } from './d1-sqlite.mjs';
import { resetFakes } from './stubs/d1.mjs';
import { applyOperation, pullProfile } from '../sources/prototype-local/v6/sync.js';

const migration = readFileSync(new URL('../sources/prototype-local/v6/migrations/0001_init.sql', import.meta.url), 'utf8');
const seed = readFileSync(new URL('../sources/prototype-local/v6/seed.sql', import.meta.url), 'utf8');
const auth = {
  'device-a': { profileId: 'profile-alice', familyId: 'family-main', deviceId: 'device-a' },
  'device-b': { profileId: 'profile-alice', familyId: 'family-main', deviceId: 'device-b' },
  'device-c': { profileId: 'profile-charlie', familyId: 'family-other', deviceId: 'device-c' },
  'device-d': { profileId: 'profile-bob', familyId: 'family-main', deviceId: 'device-d' }
};

async function fixture() {
  resetFakes();
  const db = new D1Sqlite();
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec(migration);
  db.exec(seed);
  const now = '2026-01-01T00:00:00.000Z';
  await db.batch([
    db.prepare("INSERT INTO v6_devices (id, profile_id, family_id, device_key, token_hash, status, created_at) VALUES ('device-a', 'profile-alice', 'family-main', 'key-a', 'hash-a', 'active', ?)").bind(now),
    db.prepare("INSERT INTO v6_devices (id, profile_id, family_id, device_key, token_hash, status, created_at) VALUES ('device-b', 'profile-alice', 'family-main', 'key-b', 'hash-b', 'active', ?)").bind(now),
    db.prepare("INSERT INTO v6_devices (id, profile_id, family_id, device_key, token_hash, status, created_at) VALUES ('device-c', 'profile-charlie', 'family-other', 'key-c', 'hash-c', 'active', ?)").bind(now),
    db.prepare("INSERT INTO v6_devices (id, profile_id, family_id, device_key, token_hash, status, created_at) VALUES ('device-d', 'profile-bob', 'family-main', 'key-d', 'hash-d', 'active', ?)").bind(now)
  ]);
  return db;
}

function operation(deviceId, key, kind, targetId, document, baseDocument = null, baseRevision = 0, id = `${deviceId}:${key}`) {
  return { id, key, kind, targetId, document, baseDocument, baseRevision, deviceCreatedAt: '2026-01-01T00:00:00.000Z' };
}

function quiz(id, title) {
  return { id, title, chapter: 'fixtures', questions: [] };
}

function withEntry(base, entry) {
  return {
    ...base,
    total: base.total + entry.s,
    log: [...base.log, entry],
    badges: [...(base.badges ?? [])]
  };
}

async function rows(db, sql, params = []) {
  return (await db.prepare(sql).bind(...params).all()).results;
}

async function scalar(db, sql, params = []) {
  const result = await rows(db, sql, params);
  return Object.values(result[0])[0];
}

test('mécanisme — retry idempotent et hash recalculé par le service', async () => {
  const db = await fixture();
  try {
    const body = operation('device-a', 'retry-1', 'quiz', 'q-retry', quiz('q-retry', 'Initial'));
    body.requestHash = 'valeur-client-forgee';
    body.payloadHash = 'valeur-client-forgee';
    const first = await applyOperation(db, auth['device-a'], body);
    assert.equal(first.status, 201);
    const retry = await applyOperation(db, auth['device-a'], { ...body, requestHash: 'autre-valeur-client' });
    assert.equal(retry.status, 200);
    assert.equal(retry.body.duplicate, true);
    assert.equal(await scalar(db, "SELECT COUNT(*) FROM v6_operations WHERE operation_key = 'retry-1'"), 1);
    await assert.rejects(
      applyOperation(db, auth['device-a'], { ...body, document: quiz('q-retry', 'Modifié') }),
      (error) => error.code === 'idempotency_conflict'
    );
  } finally {
    db.close();
  }
});

test('mécanisme — écriture quiz obsolète refusée et conflit rejoué avec le même identifiant', async () => {
  const db = await fixture();
  try {
    const first = operation('device-a', 'conflict-a', 'quiz', 'q-conflict', quiz('q-conflict', 'Version A'));
    const stale = operation('device-b', 'conflict-b', 'quiz', 'q-conflict', quiz('q-conflict', 'Version B'));
    assert.equal((await applyOperation(db, auth['device-a'], first)).status, 201);
    const conflict = await applyOperation(db, auth['device-b'], stale);
    assert.equal(conflict.status, 409);
    assert.equal(conflict.body.code, 'sync_conflict');
    const replay = await applyOperation(db, auth['device-b'], stale);
    assert.equal(replay.status, 409);
    assert.equal(replay.body.conflictId, conflict.body.conflictId);
    assert.equal(replay.body.duplicate, true);
    const state = await pullProfile(db, 'profile-alice');
    assert.equal(state.documents.find((document) => document.id === 'q-conflict').title, 'Version A');
    assert.equal(state.conflicts.filter((entry) => entry.targetId === 'q-conflict').length, 1);
  } finally {
    db.close();
  }
});

test('reproduction — même tentative avec métadonnée différente comptée deux fois', async () => {
  const db = await fixture();
  try {
    const initial = await pullProfile(db, 'profile-alice');
    const entryA = { t: 1, s: 2, ok: 2, n: 2, u: 0, p: 'profile-alice', i: 'q-attempt', attemptId: 'attempt-stable', sync: 'A' };
    const nextA = withEntry(initial.stars, entryA);
    const first = operation('device-a', 'stars-a', 'stars', 'etoiles', nextA, initial.stars, initial.revisions.stars);
    assert.equal((await applyOperation(db, auth['device-a'], first)).status, 201);
    const current = await pullProfile(db, 'profile-alice');
    const entryB = { ...entryA, sync: 'B' };
    const nextB = withEntry(current.stars, entryB);
    const second = operation('device-b', 'stars-b', 'stars', 'etoiles', nextB, current.stars, current.revisions.stars);
    assert.equal((await applyOperation(db, auth['device-b'], second)).status, 201);
    const final = await pullProfile(db, 'profile-alice');
    assert.equal(final.stars.log.filter((entry) => entry.attemptId === 'attempt-stable').length, 2);
    assert.equal(final.results.filter((entry) => entry.payload.attemptId === 'attempt-stable').length, 2);
    assert.equal(final.stars.total, initial.stars.total + 4);
  } finally {
    db.close();
  }
});

test('reproduction — résultat arbitraire sur quiz inexistant accepté', async () => {
  const db = await fixture();
  try {
    const initial = await pullProfile(db, 'profile-alice');
    const forged = { t: 2, s: 999, ok: 0, n: 1, u: 0, p: 'profile-alice', i: 'quiz-inexistant', attemptId: 'forged-attempt' };
    const next = withEntry(initial.stars, forged);
    const body = operation('device-a', 'forged-result', 'stars', 'etoiles', next, initial.stars, initial.revisions.stars);
    const result = await applyOperation(db, auth['device-a'], body);
    assert.equal(result.status, 201);
    const final = await pullProfile(db, 'profile-alice');
    assert.equal(final.stars.total, initial.stars.total + 999);
    assert.ok(final.results.some((entry) => entry.quizId === 'quiz-inexistant' && entry.payload.attemptId === 'forged-attempt'));
  } finally {
    db.close();
  }
});

test('reproduction — collision d’identifiant client échoue hors conflit et laisse un trou de révision', async () => {
  const db = await fixture();
  try {
    const initial = await pullProfile(db, 'profile-alice');
    await db.prepare(
      `INSERT INTO v6_operations
       (id, profile_id, family_id, device_id, operation_key, kind, target_id, base_revision, payload, request_hash, status, response, created_at)
       VALUES ('shared-operation-id', 'profile-charlie', 'family-other', 'device-c', 'charlie-collision', 'quiz', 'q-other', 0, '{}', 'collision', 'applied', '{"ok":true}', '2026-01-01T00:00:00.000Z')`
    ).run();
    const beforeResults = await scalar(db, "SELECT COUNT(*) FROM results WHERE profile_id = 'profile-alice'");
    const beforeProgress = await scalar(db, "SELECT payload FROM progress WHERE profile_id = 'profile-alice'");
    const entry = { t: 3, s: 1, ok: 1, n: 1, u: 0, p: 'profile-alice', i: 'q-collision', attemptId: 'collision-attempt' };
    const next = withEntry(initial.stars, entry);
    const body = operation('device-a', 'alice-collision', 'stars', 'etoiles', next, initial.stars, initial.revisions.stars, 'shared-operation-id');
    await assert.rejects(
      applyOperation(db, auth['device-a'], body),
      (error) => String(error.message).includes('UNIQUE constraint failed')
    );
    const state = (await rows(db, "SELECT revision, stars_revision, stars_total FROM v6_profile_state WHERE profile_id = 'profile-alice'"))[0];
    assert.equal(state.revision, initial.revision + 1);
    assert.equal(state.stars_revision, initial.revisions.stars);
    assert.equal(state.stars_total, initial.stars.total);
    assert.equal(await scalar(db, "SELECT COUNT(*) FROM results WHERE profile_id = 'profile-alice'"), beforeResults);
    assert.equal(await scalar(db, "SELECT payload FROM progress WHERE profile_id = 'profile-alice'"), beforeProgress);
    assert.equal(await scalar(db, "SELECT COUNT(*) FROM v6_conflicts WHERE operation_id = 'shared-operation-id'"), 0);
  } finally {
    db.close();
  }
});

test('mécanisme — cible de profil étrangère refusée par le service', async () => {
  const db = await fixture();
  try {
    const body = operation('device-c', 'forged-profile', 'profile', 'profile-alice', { id: 'profile-alice', displayName: 'Forgé' });
    await assert.rejects(
      applyOperation(db, auth['device-c'], body),
      (error) => error.code === 'forbidden'
    );
  } finally {
    db.close();
  }
});

test('mécanisme — appareil révoqué refusé lors de l’application', async () => {
  const db = await fixture();
  try {
    await db.prepare("UPDATE v6_devices SET status = 'revoked', revoked_at = '2026-01-01T00:00:00.000Z' WHERE id = 'device-b'").run();
    const body = operation('device-b', 'revoked-write', 'quiz', 'q-revoked', quiz('q-revoked', 'Refusé'));
    await assert.rejects(
      applyOperation(db, auth['device-b'], body),
      (error) => error.code === 'device_revoked'
    );
    assert.equal(await scalar(db, "SELECT COUNT(*) FROM v6_operations WHERE operation_key = 'revoked-write'"), 0);
  } finally {
    db.close();
  }
});

test('limite reproduite — même identifiant quiz entre profils d’une famille produit un conflit global', async () => {
  const db = await fixture();
  try {
    const first = operation('device-a', 'shared-quiz-a', 'quiz', 'q-shared', quiz('q-shared', 'Alice'));
    const second = operation('device-d', 'shared-quiz-b', 'quiz', 'q-shared', quiz('q-shared', 'Bob'));
    assert.equal((await applyOperation(db, auth['device-a'], first)).status, 201);
    const conflict = await applyOperation(db, auth['device-d'], second);
    assert.equal(conflict.status, 409);
    assert.equal(conflict.body.reason, 'duplicate_quiz');
    const alice = await pullProfile(db, 'profile-alice');
    const bob = await pullProfile(db, 'profile-bob');
    assert.equal(alice.documents.find((document) => document.id === 'q-shared').title, 'Alice');
    assert.equal(bob.documents.some((document) => document.id === 'q-shared'), false);
  } finally {
    db.close();
  }
});

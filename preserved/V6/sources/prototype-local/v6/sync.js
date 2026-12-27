import { PrototypeError } from '../src/errors.js';
import { all, first, isRecord, newId, parseJson, timestamp } from '../src/d1.js';
import { createRepository } from '../v3/repository.js';
import { parseDocument } from '../src/validation.js';
import { validateAvatar, validateClassName, validatePseudonym } from '../v4/auth.js';

const encoder = new TextEncoder();
const locks = new Map();

function clone(value) {
  return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
}

function stable(value) {
  if (Array.isArray(value)) return `[${value.map(stable).join(',')}]`;
  if (isRecord(value)) {
    return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${stable(value[key])}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

function equal(left, right) {
  return stable(left) === stable(right);
}

async function hash(value) {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function own(object, key) {
  return Object.prototype.hasOwnProperty.call(object, key);
}

function number(value, fallback = 0) {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function score(entry) {
  return isRecord(entry) ? number(entry.s, 0) : 0;
}

function diffEntries(base, next) {
  const remaining = Array.isArray(base) ? base.map(clone) : [];
  const added = [];
  for (const entry of Array.isArray(next) ? next : []) {
    const index = remaining.findIndex((candidate) => equal(candidate, entry));
    if (index >= 0) remaining.splice(index, 1);
    else added.push(clone(entry));
  }
  return { added, removed: remaining };
}

function targetRevision(kind, targetId) {
  if (kind === 'profile') return 'profile';
  if (kind === 'stars') return 'stars';
  return `${kind}:${targetId}`;
}

function publicProfile(row) {
  return {
    id: row.profile_id,
    displayName: row.display_name,
    pseudonym: row.pseudonym,
    avatar: row.avatar,
    className: row.class_name,
    isAdmin: Boolean(row.is_admin),
    legacyProfileId: row.legacy_profile_id || null
  };
}

function operationHash(operation) {
  return hash(stable({
    id: operation.id,
    key: operation.operationKey,
    kind: operation.kind,
    targetId: operation.targetId,
    baseRevision: operation.baseRevision,
    payload: operation.payload,
    basePayload: operation.basePayload
  }));
}

function insertOperation(db, operation, status, revision, response, now) {
  return db.prepare(
    `INSERT INTO v6_operations
     (id, profile_id, family_id, device_id, operation_key, kind, target_id, base_revision,
      payload, base_payload, request_hash, status, revision, response, device_created_at, created_at, applied_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(
    operation.id,
    operation.profileId,
    operation.familyId,
    operation.deviceId,
    operation.operationKey,
    operation.kind,
    operation.targetId,
    operation.baseRevision,
    JSON.stringify(operation.payload),
    operation.basePayload === null ? null : JSON.stringify(operation.basePayload),
    operation.requestHash,
    status,
    revision,
    JSON.stringify(response),
    operation.deviceCreatedAt,
    now,
    status === 'applied' ? now : null
  );
}

function insertConflict(db, operation, reason, currentPayload, conflictId, now) {
  return db.prepare(
    `INSERT INTO v6_conflicts
     (id, operation_id, profile_id, target_type, target_id, base_payload, operation_payload, current_payload, reason, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(
    conflictId,
    operation.id,
    operation.profileId,
    operation.kind,
    operation.targetId,
    operation.basePayload === null ? null : JSON.stringify(operation.basePayload),
    JSON.stringify(operation.payload),
    currentPayload === null || currentPayload === undefined ? null : JSON.stringify(currentPayload),
    reason,
    now
  );
}

export async function ensureProfile(db, profileId) {
  const existing = await first(db, 'SELECT * FROM v6_profile_state WHERE profile_id = ?', [profileId]);
  if (existing) return existing;
  const repository = createRepository(db);
  const [row, documents] = await Promise.all([
    first(
      db,
      `SELECT p.id AS profile_id, p.display_name, p.is_admin,
              v.pseudonym, v.avatar, v.class_name, v.legacy_profile_id
       FROM profiles p JOIN v4_profiles v ON v.profile_id = p.id
       WHERE p.id = ?`,
      [profileId]
    ),
    repository.listDocuments(profileId)
  ]);
  if (!row) throw new PrototypeError('profile_migration_required', 409);
  const stars = documents.find((document) => document.id === 'etoiles') || {
    id: 'etoiles', total: 0, log: [], badges: []
  };
  const now = timestamp();
  const profile = publicProfile(row);
  const statements = [
    db.prepare(
      `INSERT INTO v6_profile_state
       (profile_id, revision, profile_revision, stars_revision, profile_payload, stars_payload,
        stars_total, has_log, has_badges, initialized_at)
       VALUES (?, 0, 0, 0, ?, ?, ?, ?, ?, ?)`
    ).bind(
      profileId,
      JSON.stringify(profile),
      JSON.stringify(stars),
      number(stars.total, 0),
      Array.isArray(stars.log) ? 1 : 0,
      Array.isArray(stars.badges) ? 1 : 0,
      now
    )
  ];
  for (const document of documents) {
    if (document.id === 'etoiles') continue;
    statements.push(
      db.prepare(
        'INSERT OR IGNORE INTO v6_quiz_state (profile_id, quiz_id, revision, payload) VALUES (?, ?, 0, ?)'
      ).bind(profileId, document.id, JSON.stringify(document))
    );
  }
  for (const [index, entry] of (Array.isArray(stars.log) ? stars.log : []).entries()) {
    statements.push(
      db.prepare(
        `INSERT OR IGNORE INTO v6_star_events
         (profile_id, event_key, kind, position, revision, operation_id, payload, counted)
         VALUES (?, ?, 'log', ?, 0, NULL, ?, 1)`
      ).bind(profileId, `legacy-log-${index}`, index, JSON.stringify(entry))
    );
  }
  for (const [index, entry] of (Array.isArray(stars.badges) ? stars.badges : []).entries()) {
    statements.push(
      db.prepare(
        `INSERT OR IGNORE INTO v6_star_events
         (profile_id, event_key, kind, position, revision, operation_id, payload, counted)
         VALUES (?, ?, 'badge', ?, 0, NULL, ?, 1)`
      ).bind(profileId, `legacy-badge-${index}`, index, JSON.stringify(entry))
    );
  }
  try {
    await db.batch(statements);
  } catch (error) {
    const current = await first(db, 'SELECT * FROM v6_profile_state WHERE profile_id = ?', [profileId]);
    if (current) return current;
    throw error;
  }
  return await first(db, 'SELECT * FROM v6_profile_state WHERE profile_id = ?', [profileId]);
}

async function starEvents(db, profileId, kind) {
  return await all(
    db,
    `SELECT * FROM v6_star_events WHERE profile_id = ? AND kind = ?
     ORDER BY revision, operation_id, position, event_key`,
    [profileId, kind]
  );
}

async function materializeStars(db, state) {
  const document = parseJson(state.stars_payload);
  const [logRows, badgeRows] = await Promise.all([
    starEvents(db, state.profile_id, 'log'),
    starEvents(db, state.profile_id, 'badge')
  ]);
  if (state.has_log || logRows.length > 0) document.log = logRows.map((row) => parseJson(row.payload));
  if (state.has_badges || badgeRows.length > 0) document.badges = badgeRows.map((row) => parseJson(row.payload));
  document.id = 'etoiles';
  document.total = state.stars_total;
  return document;
}

async function quizRows(db, profileId) {
  return await all(db, 'SELECT * FROM v6_quiz_state WHERE profile_id = ? ORDER BY quiz_id', [profileId]);
}

function revisions(state, rows) {
  const value = {
    profile: state.profile_revision,
    stars: state.stars_revision
  };
  for (const row of rows) {
    const document = parseJson(row.payload);
    value[Array.isArray(document.questions) ? `quiz:${row.quiz_id}` : `document:${row.quiz_id}`] = row.revision;
  }
  return value;
}

async function currentRevisions(db, state) {
  return revisions(state, await quizRows(db, state.profile_id));
}

async function reconcileLegacy(db, profileId) {
  let state = await ensureProfile(db, profileId);
  const rows = await all(db, "SELECT * FROM quizzes WHERE profile_id = ? AND id != 'etoiles'", [profileId]);
  const known = new Set((await quizRows(db, profileId)).map((row) => row.quiz_id));
  const statements = [];
  for (const row of rows) {
    if (known.has(row.id)) continue;
    statements.push(
      db.prepare(
        'INSERT OR IGNORE INTO v6_quiz_state (profile_id, quiz_id, revision, payload) VALUES (?, ?, ?, ?)'
      ).bind(profileId, row.id, state.revision, row.payload)
    );
    known.add(row.id);
  }
  if (statements.length > 0) {
    await db.batch(statements);
    state = await first(db, 'SELECT * FROM v6_profile_state WHERE profile_id = ?', [profileId]);
  }
  return state;
}

async function projectStars(db, state) {
  const document = await materializeStars(db, state);
  try {
    await createRepository(db).saveDocumentOperation(
      state.profile_id,
      document,
      `v6-projection-${state.profile_id}-${state.revision}`
    );
    return { document, projectionPending: false };
  } catch (error) {
    return { document, projectionPending: true, projectionError: error.code || 'projection_failed' };
  }
}

async function pullProfileLocked(db, profileId) {
  let state = await reconcileLegacy(db, profileId);
  const projection = await projectStars(db, state);
  state = await first(db, 'SELECT * FROM v6_profile_state WHERE profile_id = ?', [profileId]) || state;
  const [rows, resultRows, conflictRows, operationRows] = await Promise.all([
    quizRows(db, profileId),
    all(db, 'SELECT * FROM results WHERE profile_id = ? ORDER BY created_at, id', [profileId]),
    all(db, 'SELECT * FROM v6_conflicts WHERE profile_id = ? ORDER BY created_at, id', [profileId]),
    all(db, 'SELECT * FROM v6_operations WHERE profile_id = ? ORDER BY revision, created_at, id', [profileId])
  ]);
  const documents = rows.map((row) => parseJson(row.payload));
  documents.push(projection.document);
  return {
    ok: true,
    revision: state.revision,
    revisions: revisions(state, rows),
    documents,
    profile: parseJson(state.profile_payload),
    stars: projection.document,
    results: resultRows.map((row) => ({
      id: row.id,
      quizId: row.quiz_id,
      payload: parseJson(row.payload),
      idempotencyKey: row.idempotency_key,
      createdAt: row.created_at
    })),
    conflicts: conflictRows.map((row) => ({
      id: row.id,
      operationId: row.operation_id,
      targetType: row.target_type,
      targetId: row.target_id,
      basePayload: row.base_payload === null ? null : parseJson(row.base_payload),
      operationPayload: parseJson(row.operation_payload),
      currentPayload: row.current_payload === null ? null : parseJson(row.current_payload),
      reason: row.reason,
      createdAt: row.created_at
    })),
    operations: operationRows.map((row) => ({
      id: row.id,
      deviceId: row.device_id,
      operationKey: row.operation_key,
      kind: row.kind,
      targetId: row.target_id,
      baseRevision: row.base_revision,
      revision: row.revision,
      status: row.status,
      deviceCreatedAt: row.device_created_at,
      createdAt: row.created_at,
      appliedAt: row.applied_at
    })),
    projectionPending: projection.projectionPending,
    ...(projection.projectionError ? { projectionError: projection.projectionError } : {})
  };
}

export async function pullProfile(db, profileId) {
  return await withLock(profileId, async () => await pullProfileLocked(db, profileId));
}

async function conflictResult(db, operation, reason, currentPayload) {
  const conflictId = newId('conflict-');
  const now = timestamp();
  const response = { ok: false, code: 'sync_conflict', retryable: false, reason, conflictId };
  await db.batch([
    insertConflict(db, operation, reason, currentPayload, conflictId, now),
    insertOperation(db, operation, 'conflict', null, response, now)
  ]);
  return { status: 409, body: response };
}

async function existingOperation(db, operation) {
  const row = await first(
    db,
    'SELECT * FROM v6_operations WHERE profile_id = ? AND device_id = ? AND operation_key = ?',
    [operation.profileId, operation.deviceId, operation.operationKey]
  );
  if (!row) return null;
  if (row.request_hash !== operation.requestHash) throw new PrototypeError('idempotency_conflict', 409);
  return {
    status: row.status === 'conflict' ? 409 : 200,
    body: { ...parseJson(row.response), duplicate: true }
  };
}

async function applyQuiz(db, state, operation) {
  const current = await first(
    db,
    'SELECT * FROM v6_quiz_state WHERE profile_id = ? AND quiz_id = ?',
    [state.profile_id, operation.targetId]
  );
  const currentPayload = current ? parseJson(current.payload) : null;
  if ((current && current.revision !== operation.baseRevision) || (!current && operation.baseRevision !== 0)) {
    return await conflictResult(db, operation, 'quiz_revision_conflict', currentPayload);
  }
  if (current && equal(currentPayload, operation.payload)) {
    const response = { ok: true, document: currentPayload, duplicate: true, revisions: await currentRevisions(db, state) };
    await db.prepare(
      `INSERT INTO v6_operations
       (id, profile_id, family_id, device_id, operation_key, kind, target_id, base_revision,
        payload, base_payload, request_hash, status, revision, response, device_created_at, created_at, applied_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'applied', ?, ?, ?, ?, ?)`
    ).bind(
      operation.id, operation.profileId, operation.familyId, operation.deviceId, operation.operationKey,
      operation.kind, operation.targetId, operation.baseRevision, JSON.stringify(operation.payload),
      operation.basePayload === null ? null : JSON.stringify(operation.basePayload), operation.requestHash,
      state.revision, JSON.stringify(response), operation.deviceCreatedAt, timestamp(), timestamp()
    ).run();
    return { status: 200, body: response };
  }
  const owner = await first(
    db,
    "SELECT profile_id FROM quizzes WHERE id = ? AND json_extract(payload, '$.questions') IS NOT NULL",
    [operation.targetId]
  );
  if (owner && owner.profile_id !== state.profile_id) {
    return await conflictResult(db, operation, 'duplicate_quiz', currentPayload);
  }
  const revision = state.revision;
  const now = timestamp();
  const response = { ok: true, document: operation.payload, revisions: { ...(await currentRevisions(db, state)), [`${operation.kind}:${operation.targetId}`]: revision } };
  try {
    await db.batch([
      db.prepare('UPDATE v6_profile_state SET revision = ? WHERE profile_id = ?').bind(revision, state.profile_id),
      db.prepare(
        `INSERT INTO v6_quiz_state (profile_id, quiz_id, revision, payload) VALUES (?, ?, ?, ?)
         ON CONFLICT(profile_id, quiz_id) DO UPDATE SET revision = excluded.revision, payload = excluded.payload`
      ).bind(state.profile_id, operation.targetId, revision, JSON.stringify(operation.payload)),
      db.prepare(
        `INSERT INTO quizzes (id, profile_id, payload, created_at, updated_at) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(profile_id, id) DO UPDATE SET payload = excluded.payload, updated_at = excluded.updated_at
         WHERE quizzes.profile_id = excluded.profile_id`
      ).bind(operation.targetId, state.profile_id, JSON.stringify(operation.payload), now, now),
      insertOperation(db, operation, 'applied', revision, response, now)
    ]);
  } catch (error) {
    if (String(error?.message ?? '').includes('UNIQUE constraint failed')) {
      return await conflictResult(db, operation, 'duplicate_quiz', currentPayload);
    }
    throw error;
  }
  return { status: 201, body: response };
}

async function applyProfile(db, state, operation) {
  const current = parseJson(state.profile_payload);
  const base = operation.basePayload && isRecord(operation.basePayload)
    ? operation.basePayload
    : operation.baseRevision === state.profile_revision ? current : null;
  if (!base) return await conflictResult(db, operation, 'base_required', current);
  const merged = { ...current };
  const warnings = [];
  for (const field of ['displayName', 'pseudonym', 'avatar', 'className']) {
    if (!own(operation.payload, field) || equal(operation.payload[field], base[field])) continue;
    if (equal(current[field], base[field]) || equal(operation.payload[field], current[field])) {
      merged[field] = clone(operation.payload[field]);
    } else {
      warnings.push(`profile_${field}_conflict`);
    }
  }
  if (warnings.length > 0) return await conflictResult(db, operation, warnings[0], current);
  try {
    merged.pseudonym = validatePseudonym(merged.pseudonym);
    merged.avatar = validateAvatar(merged.avatar);
    merged.className = validateClassName(merged.className);
  } catch (error) {
    return await conflictResult(db, operation, error.code || 'invalid_profile', current);
  }
  if (typeof merged.displayName !== 'string' || merged.displayName.trim().length < 1 || merged.displayName.length > 80 || /[\x00-\x1F\x7F]/.test(merged.displayName)) {
    return await conflictResult(db, operation, 'invalid_display_name', current);
  }
  const duplicate = await first(
    db,
    'SELECT profile_id FROM v4_profiles WHERE pseudonym = ? COLLATE NOCASE AND profile_id != ?',
    [merged.pseudonym, state.profile_id]
  );
  if (duplicate) return await conflictResult(db, operation, 'pseudo_used', current);
  const revision = state.revision;
  const profileRevision = state.profile_revision + 1;
  const starsRevision = state.stars_revision + 1;
  const stars = await materializeStars(db, state);
  if (merged.pseudonym !== current.pseudonym) stars.name = merged.pseudonym;
  stars.avatar = merged.avatar;
  stars.level = merged.className;
  const now = timestamp();
  const response = {
    ok: true,
    profile: merged,
    document: stars,
    revisions: { ...(await currentRevisions(db, state)), profile: profileRevision, stars: starsRevision }
  };
  try {
    await db.batch([
      db.prepare(
        `UPDATE v6_profile_state SET revision = ?, profile_revision = ?, stars_revision = ?,
         profile_payload = ?, stars_payload = ? WHERE profile_id = ?`
      ).bind(revision, profileRevision, starsRevision, JSON.stringify(merged), JSON.stringify(stars), state.profile_id),
      db.prepare(
        'UPDATE profiles SET display_name = ? WHERE id = ?'
      ).bind(merged.displayName, state.profile_id),
      db.prepare(
        `UPDATE v4_profiles SET pseudonym = ?, avatar = ?, class_name = ?, updated_at = ? WHERE profile_id = ?`
      ).bind(merged.pseudonym, merged.avatar, merged.className, now, state.profile_id),
      db.prepare(
        `UPDATE quizzes SET payload = ?, updated_at = ? WHERE profile_id = ? AND id = 'etoiles'`
      ).bind(JSON.stringify(stars), now, state.profile_id),
      db.prepare(
        `UPDATE v3_state SET progress_payload = json_set(progress_payload, '$.name', ?, '$.avatar', ?, '$.level', ?), updated_at = ?
         WHERE profile_id = ?`
      ).bind(merged.pseudonym, merged.avatar, merged.className, now, state.profile_id),
      insertOperation(db, operation, 'applied', revision, response, now)
    ]);
  } catch (error) {
    if (String(error?.message ?? '').includes('UNIQUE constraint failed')) {
      return await conflictResult(db, operation, 'pseudo_used', current);
    }
    throw error;
  }
  return { status: 201, body: response };
}

async function applyStars(db, state, operation) {
  const current = await materializeStars(db, state);
  const base = operation.basePayload && isRecord(operation.basePayload)
    ? operation.basePayload
    : operation.baseRevision === state.stars_revision ? current : null;
  if (!base) return await conflictResult(db, operation, 'base_required', current);
  if (operation.baseRevision > state.stars_revision) return await conflictResult(db, operation, 'invalid_base_revision', current);
  const next = operation.payload;
  const logDiff = diffEntries(base.log, next.log);
  const badgeDiff = diffEntries(base.badges, next.badges);
  if (logDiff.removed.length > 0) return await conflictResult(db, operation, 'result_deletion', current);
  if (badgeDiff.removed.length > 0) return await conflictResult(db, operation, 'reward_deletion', current);
  const expectedTotal = number(base.total, 0) + logDiff.added.reduce((sum, entry) => sum + score(entry), 0);
  if (!Number.isFinite(next.total) || next.total !== expectedTotal) {
    return await conflictResult(db, operation, 'invalid_stars_total', current);
  }
  const currentLog = Array.isArray(current.log) ? current.log : [];
  const currentBadges = Array.isArray(current.badges) ? current.badges : [];
  const addedLog = logDiff.added.filter((entry) => !currentLog.some((candidate) => equal(candidate, entry)));
  const addedBadges = badgeDiff.added.filter((entry) => !currentBadges.some((candidate) => equal(candidate, entry)));
  const merged = { ...current };
  const warnings = [];
  const keys = new Set([...Object.keys(base), ...Object.keys(next), ...Object.keys(current)]);
  for (const key of keys) {
    if (['id', 'log', 'badges', 'total'].includes(key)) continue;
    const baseHas = own(base, key);
    const nextHas = own(next, key);
    const currentHas = own(current, key);
    if (!nextHas) {
      if (baseHas && currentHas && equal(current[key], base[key])) delete merged[key];
      else if (baseHas && currentHas) warnings.push(`field_${key}_conflict`);
      continue;
    }
    if (baseHas && equal(next[key], base[key])) continue;
    if ((!currentHas && !baseHas) ||
      (currentHas && baseHas && equal(current[key], base[key])) ||
      (currentHas && equal(current[key], next[key]))) {
      merged[key] = clone(next[key]);
    } else {
      warnings.push(`field_${key}_conflict`);
    }
  }
  const revision = state.revision;
  const starsRevision = state.stars_revision + 1;
  const total = state.stars_total + addedLog.reduce((sum, entry) => sum + score(entry), 0);
  const document = {
    ...merged,
    id: 'etoiles',
    total,
    log: [...currentLog, ...addedLog],
    badges: [...currentBadges, ...addedBadges]
  };
  const now = timestamp();
  const response = {
    ok: true,
    document,
    revisions: { ...(await currentRevisions(db, state)), stars: starsRevision },
    ...(warnings.length > 0 ? { warnings } : {})
  };
  const statements = [
    db.prepare(
      `UPDATE v6_profile_state SET revision = ?, stars_revision = ?, stars_payload = ?, stars_total = ?,
       has_log = ?, has_badges = ? WHERE profile_id = ?`
    ).bind(
      revision,
      starsRevision,
      JSON.stringify({ ...merged, log: currentLog, badges: currentBadges, total }),
      total,
      state.has_log || Array.isArray(next.log) || addedLog.length > 0 ? 1 : 0,
      state.has_badges || Array.isArray(next.badges) || addedBadges.length > 0 ? 1 : 0,
      state.profile_id
    )
  ];
  for (const [index, entry] of addedLog.entries()) {
    statements.push(
      db.prepare(
        `INSERT INTO v6_star_events
         (profile_id, event_key, kind, position, revision, operation_id, payload, counted)
         VALUES (?, ?, 'log', ?, ?, ?, ?, 1)`
      ).bind(state.profile_id, `${operation.id}:log:${index}`, index, revision, operation.id, JSON.stringify(entry)),
      db.prepare(
        `INSERT OR IGNORE INTO results (id, profile_id, quiz_id, payload, idempotency_key, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).bind(`v6-${operation.id}-${index}`, state.profile_id, isRecord(entry) ? entry.i || entry.u || null : null, JSON.stringify(entry), `${operation.id}:log:${index}`, now)
    );
  }
  for (const [index, entry] of addedBadges.entries()) {
    statements.push(
      db.prepare(
        `INSERT INTO v6_star_events
         (profile_id, event_key, kind, position, revision, operation_id, payload, counted)
         VALUES (?, ?, 'badge', ?, ?, ?, ?, 1)`
      ).bind(state.profile_id, `${operation.id}:badge:${index}`, index, revision, operation.id, JSON.stringify(entry))
    );
  }
  statements.push(
    db.prepare(
      `INSERT INTO quizzes (id, profile_id, payload, created_at, updated_at) VALUES ('etoiles', ?, ?, ?, ?)
       ON CONFLICT(profile_id, id) DO UPDATE SET payload = excluded.payload, updated_at = excluded.updated_at`
    ).bind(state.profile_id, JSON.stringify(document), now, now),
    db.prepare(
      `INSERT INTO progress (profile_id, payload, updated_at) VALUES (?, ?, ?)
       ON CONFLICT(profile_id) DO UPDATE SET payload = excluded.payload, updated_at = excluded.updated_at`
    ).bind(state.profile_id, JSON.stringify((({ id, ...progress }) => progress)(document)), now)
  );
  for (const entry of document.badges || []) {
    const rewardKey = typeof entry === 'string' ? entry : isRecord(entry) && typeof entry.name === 'string' ? entry.name : `v6-${await hash(stable(entry))}`;
    statements.push(
      db.prepare(
        `INSERT INTO rewards (profile_id, reward_key, payload, updated_at) VALUES (?, ?, ?, ?)
         ON CONFLICT(profile_id, reward_key) DO UPDATE SET payload = excluded.payload, updated_at = excluded.updated_at`
      ).bind(state.profile_id, rewardKey, JSON.stringify(entry), now)
    );
  }
  for (const warning of warnings) {
    statements.push(insertConflict(db, operation, warning, current, newId('conflict-'), now));
  }
  statements.push(insertOperation(db, operation, 'applied', revision, response, now));
  try {
    await db.batch(statements);
  } catch (error) {
    return await conflictResult(db, operation, 'stars_write_conflict', current);
  }
  return { status: 201, body: response };
}

async function claimRevision(db, state) {
  const revision = state.revision + 1;
  const result = await db.prepare(
    'UPDATE v6_profile_state SET revision = ? WHERE profile_id = ? AND revision = ?'
  ).bind(revision, state.profile_id, state.revision).run();
  if ((result.meta?.changes ?? 0) !== 1) throw new PrototypeError('sync_retry', 409, true);
  return { ...state, revision };
}

async function applyLocked(db, auth, body) {
  let state = await reconcileLegacy(db, auth.profileId);
  if (!isRecord(body)) throw new PrototypeError('invalid_operation', 422);
  const id = body.id;
  const operationKey = body.key || body.operationKey;
  const kind = body.kind;
  const targetId = kind === 'profile' ? auth.profileId : body.targetId;
  if (typeof id !== 'string' || id.length < 1 || id.length > 180 ||
    typeof operationKey !== 'string' || operationKey.length < 1 || operationKey.length > 120 ||
    !['quiz', 'document', 'stars', 'profile'].includes(kind) ||
    typeof targetId !== 'string' || targetId.length < 1 || targetId.length > 180) {
    throw new PrototypeError('invalid_operation', 422);
  }
  if (kind === 'stars' && targetId !== 'etoiles') throw new PrototypeError('invalid_operation', 422);
  if (!isRecord(body.document)) throw new PrototypeError('invalid_document', 422);
  if (body.baseRevision !== undefined && (!Number.isInteger(body.baseRevision) || body.baseRevision < 0)) {
    throw new PrototypeError('invalid_operation', 422);
  }
  const baseRevision = body.baseRevision ?? 0;
  if (kind === 'profile' && body.targetId !== undefined && body.targetId !== auth.profileId) {
    throw new PrototypeError('forbidden', 403);
  }
  if (kind === 'profile' && body.document.id !== undefined && body.document.id !== auth.profileId) {
    throw new PrototypeError('forbidden', 403);
  }
  const operation = {
    id,
    profileId: auth.profileId,
    familyId: auth.familyId,
    deviceId: auth.deviceId,
    operationKey,
    kind,
    targetId,
    baseRevision,
    payload: clone(body.document),
    basePayload: body.baseDocument === undefined || body.baseDocument === null ? null : clone(body.baseDocument),
    deviceCreatedAt: typeof body.deviceCreatedAt === 'string' ? body.deviceCreatedAt : null,
    requestHash: ''
  };
  operation.requestHash = await operationHash(operation);
  const existing = await existingOperation(db, operation);
  if (existing) return existing;
  if (kind === 'stars') operation.payload = parseDocument(operation.payload);
  if (kind === 'quiz' || kind === 'document') {
    operation.payload = parseDocument(operation.payload);
    if (operation.payload.id !== targetId) throw new PrototypeError('invalid_document', 422);
  }
  if (kind === 'quiz' && !Array.isArray(operation.payload.questions)) throw new PrototypeError('invalid_document', 422);
  if (kind === 'profile') {
    if (targetId !== auth.profileId) throw new PrototypeError('forbidden', 403);
  }
  const device = await first(
    db,
    'SELECT status FROM v6_devices WHERE id = ? AND profile_id = ?',
    [auth.deviceId, auth.profileId]
  );
  if (!device) throw new PrototypeError('device_forbidden', 403);
  if (device.status === 'revoked') throw new PrototypeError('device_revoked', 403);
  state = await claimRevision(db, state);
  if (kind === 'quiz' || kind === 'document') return await applyQuiz(db, state, operation);
  if (kind === 'profile') return await applyProfile(db, state, operation);
  return await applyStars(db, state, operation);
}

async function withLock(profileId, callback) {
  const previous = locks.get(profileId) || Promise.resolve();
  let release;
  const current = new Promise((resolve) => { release = resolve; });
  locks.set(profileId, current);
  await previous;
  try {
    return await callback();
  } finally {
    release();
    if (locks.get(profileId) === current) locks.delete(profileId);
  }
}

export async function applyOperation(db, auth, body) {
  for (let attempt = 0; attempt < 6; attempt += 1) {
    try {
      return await withLock(auth.profileId, async () => await applyLocked(db, auth, body));
    } catch (error) {
      if (error.code !== 'sync_retry' || attempt === 5) throw error;
    }
  }
  throw new PrototypeError('sync_retry', 409, true);
}

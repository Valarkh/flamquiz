import { PrototypeError } from './errors.js';
import { all, first, isRecord, parseJson, timestamp } from './d1.js';
import { parseDocument } from './validation.js';

const FORMAT = 'flamquiz-local-v0';
const VERSION = 1;

function requiredArray(value, name) {
  if (!Array.isArray(value)) {
    throw new PrototypeError(`invalid_export_${name}`);
  }
  return value;
}

function checkProfile(profileId, profiles) {
  if (typeof profileId !== 'string' || !profiles.has(profileId)) {
    throw new PrototypeError('invalid_export_profile', 422);
  }
}

function nonNegativeInteger(value, code) {
  if (!Number.isInteger(value) || value < 0) {
    throw new PrototypeError(code, 422);
  }
  return value;
}

export async function exportData(db) {
  const profileRows = await all(db, 'SELECT id, display_name, is_admin, created_at FROM profiles ORDER BY id');
  const quizRows = await all(db, 'SELECT * FROM quizzes ORDER BY id');
  const resultRows = await all(db, 'SELECT * FROM results ORDER BY id');
  const progressRows = await all(db, 'SELECT * FROM progress ORDER BY profile_id');
  const rewardRows = await all(db, 'SELECT * FROM rewards ORDER BY profile_id, reward_key');
  const quotaRows = await all(db, 'SELECT * FROM quotas ORDER BY profile_id, period');
  const reservationRows = await all(db, 'SELECT * FROM quota_reservations ORDER BY id');
  const requestRows = await all(db, 'SELECT * FROM generation_requests ORDER BY profile_id, idempotency_key');
  const eventRows = await all(db, 'SELECT * FROM events ORDER BY id');
  const operationTable = await first(db, "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'document_operations'");
  const operationRows = operationTable
    ? await all(db, 'SELECT * FROM document_operations ORDER BY profile_id, operation_key')
    : [];
  const v3StateTable = await first(db, "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'v3_state'");
  const v3ResultTable = await first(db, "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'v3_results'");
  const v3RewardTable = await first(db, "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'v3_rewards'");
  const v3StateRows = v3StateTable ? await all(db, 'SELECT * FROM v3_state ORDER BY profile_id') : [];
  const v3ResultRows = v3ResultTable ? await all(db, 'SELECT * FROM v3_results ORDER BY profile_id, position') : [];
  const v3RewardRows = v3RewardTable ? await all(db, 'SELECT * FROM v3_rewards ORDER BY profile_id, position') : [];
  const v3Export = v3StateTable ? {
    v3State: v3StateRows.map((row) => ({
      profileId: row.profile_id,
      version: row.version,
      initializationId: row.initialization_id,
      progress: parseJson(row.progress_payload),
      hasLog: Boolean(row.has_log),
      hasBadges: Boolean(row.has_badges),
      legacyPayload: row.legacy_payload === null ? null : parseJson(row.legacy_payload),
      createdAt: row.created_at,
      updatedAt: row.updated_at
    })),
    v3Results: v3ResultRows.map((row) => ({
      profileId: row.profile_id,
      position: row.position,
      payload: parseJson(row.payload),
      quizId: row.quiz_id
    })),
    v3Rewards: v3RewardRows.map((row) => ({
      profileId: row.profile_id,
      position: row.position,
      payload: parseJson(row.payload)
    }))
  } : {};

  return {
    format: FORMAT,
    version: VERSION,
    exportedAt: timestamp(),
    profiles: profileRows.map((row) => ({
      id: row.id,
      displayName: row.display_name,
      isAdmin: Boolean(row.is_admin),
      createdAt: row.created_at
    })),
    quizzes: quizRows.map((row) => ({
      profileId: row.profile_id,
      id: row.id,
      payload: parseJson(row.payload),
      createdAt: row.created_at,
      updatedAt: row.updated_at
    })),
    results: resultRows.map((row) => ({
      profileId: row.profile_id,
      id: row.id,
      quizId: row.quiz_id,
      payload: parseJson(row.payload),
      idempotencyKey: row.idempotency_key,
      createdAt: row.created_at
    })),
    progress: progressRows.map((row) => ({
      profileId: row.profile_id,
      payload: parseJson(row.payload),
      updatedAt: row.updated_at
    })),
    rewards: rewardRows.map((row) => ({
      profileId: row.profile_id,
      key: row.reward_key,
      payload: parseJson(row.payload),
      updatedAt: row.updated_at
    })),
    quotas: quotaRows.map((row) => ({
      profileId: row.profile_id,
      period: row.period,
      limit: row.quota_limit,
      used: row.used,
      reserved: row.reserved,
      updatedAt: row.updated_at
    })),
    reservations: reservationRows.map((row) => ({
      id: row.id,
      profileId: row.profile_id,
      period: row.period,
      status: row.status,
      createdAt: row.created_at
    })),
    generationRequests: requestRows.map((row) => ({
      profileId: row.profile_id,
      key: row.idempotency_key,
      status: row.status,
      quizId: row.quiz_id,
      response: row.response ? parseJson(row.response) : null,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    })),
    documentOperations: operationRows.map((row) => ({
      profileId: row.profile_id,
      operationKey: row.operation_key,
      documentId: row.document_id,
      requestHash: row.request_hash,
      response: parseJson(row.response),
      createdAt: row.created_at
    })),
    ...v3Export,
    events: eventRows.map((row) => ({
      id: row.id,
      profileId: row.profile_id,
      type: row.type,
      payload: parseJson(row.payload),
      createdAt: row.created_at
    }))
  };
}

export async function restoreData(db, data) {
  if (!isRecord(data) || data.format !== FORMAT || data.version !== VERSION) {
    throw new PrototypeError('invalid_export', 422);
  }
  const arrays = {
    profiles: requiredArray(data.profiles, 'profiles'),
    quizzes: requiredArray(data.quizzes, 'quizzes'),
    results: requiredArray(data.results, 'results'),
    progress: requiredArray(data.progress, 'progress'),
    rewards: requiredArray(data.rewards, 'rewards'),
    quotas: requiredArray(data.quotas, 'quotas'),
    reservations: requiredArray(data.reservations, 'reservations'),
    generationRequests: requiredArray(data.generationRequests, 'generationRequests'),
    events: requiredArray(data.events, 'events')
  };
  const operationTable = await first(db, "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'document_operations'");
  const operationRows = data.documentOperations === undefined
    ? []
    : requiredArray(data.documentOperations, 'documentOperations');
  if (operationRows.length > 0 && !operationTable) {
    throw new PrototypeError('invalid_export_operations', 422);
  }
  const v3StateTable = await first(db, "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'v3_state'");
  const v3ResultTable = await first(db, "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'v3_results'");
  const v3RewardTable = await first(db, "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'v3_rewards'");
  const v3StateRows = data.v3State === undefined ? [] : requiredArray(data.v3State, 'v3State');
  const v3ResultRows = data.v3Results === undefined ? [] : requiredArray(data.v3Results, 'v3Results');
  const v3RewardRows = data.v3Rewards === undefined ? [] : requiredArray(data.v3Rewards, 'v3Rewards');
  if ((v3StateRows.length > 0 && !v3StateTable) ||
    (v3ResultRows.length > 0 && !v3ResultTable) ||
    (v3RewardRows.length > 0 && !v3RewardTable)) {
    throw new PrototypeError('invalid_export_v3', 422);
  }
  const profileRows = await all(db, 'SELECT id FROM profiles');
  const profiles = new Set(profileRows.map((row) => row.id));
  for (const profile of arrays.profiles) {
    if (!isRecord(profile) || typeof profile.id !== 'string') {
      throw new PrototypeError('invalid_export_profile', 422);
    }
  }
  for (const collection of ['quizzes', 'results', 'progress', 'rewards', 'quotas', 'reservations', 'generationRequests', 'documentOperations', 'events']) {
    for (const entry of collection === 'documentOperations' ? operationRows : arrays[collection]) {
      if (!isRecord(entry)) {
        throw new PrototypeError(`invalid_export_${collection}`, 422);
      }
      checkProfile(entry.profileId, profiles);
    }
  }
  for (const [collection, rows] of [['v3State', v3StateRows], ['v3Results', v3ResultRows], ['v3Rewards', v3RewardRows]]) {
    for (const entry of rows) {
      if (!isRecord(entry)) {
        throw new PrototypeError(`invalid_export_${collection}`, 422);
      }
      checkProfile(entry.profileId, profiles);
    }
  }
  const v3StateProfiles = new Set(v3StateRows.map((entry) => entry.profileId));
  for (const entry of [...v3ResultRows, ...v3RewardRows]) {
    if (!v3StateProfiles.has(entry.profileId)) {
      throw new PrototypeError('invalid_export_v3_state', 422);
    }
  }

  const empty = await first(
    db,
    `SELECT
      (SELECT COUNT(*) FROM quizzes) +
      (SELECT COUNT(*) FROM results) +
      (SELECT COUNT(*) FROM progress) +
      (SELECT COUNT(*) FROM rewards) +
      (SELECT COUNT(*) FROM quota_reservations) +
      (SELECT COUNT(*) FROM generation_requests) +
      (SELECT COUNT(*) FROM events) AS total`
  );
  const operationCount = operationTable
    ? await first(db, 'SELECT COUNT(*) AS count FROM document_operations')
    : { count: 0 };
  const v3StateCount = v3StateTable ? await first(db, 'SELECT COUNT(*) AS count FROM v3_state') : { count: 0 };
  const v3ResultCount = v3ResultTable ? await first(db, 'SELECT COUNT(*) AS count FROM v3_results') : { count: 0 };
  const v3RewardCount = v3RewardTable ? await first(db, 'SELECT COUNT(*) AS count FROM v3_rewards') : { count: 0 };
  const v3Total = Number(v3StateCount?.count ?? 0) + Number(v3ResultCount?.count ?? 0) + Number(v3RewardCount?.count ?? 0);
  if (Number(empty?.total ?? 0) + Number(operationCount?.count ?? 0) + v3Total !== 0) {
    throw new PrototypeError('restore_not_empty', 409);
  }

  const now = timestamp();
  const statements = [];
  const quizKeys = new Set();
  for (const entry of arrays.quizzes) {
    const document = parseDocument(entry.payload);
    if (document.id !== entry.id || typeof entry.id !== 'string') {
      throw new PrototypeError('invalid_export_quiz', 422);
    }
    quizKeys.add(`${entry.profileId}:${entry.id}`);
    statements.push(
      db.prepare(
        'INSERT INTO quizzes (id, profile_id, payload, created_at, updated_at) VALUES (?, ?, ?, ?, ?)'
      ).bind(
        entry.id,
        entry.profileId,
        JSON.stringify(document),
        entry.createdAt ?? now,
        entry.updatedAt ?? now
      )
    );
  }
  for (const entry of arrays.results) {
    if (
      typeof entry.id !== 'string' ||
      typeof entry.idempotencyKey !== 'string' ||
      !isRecord(entry.payload) ||
      (entry.quizId !== null && entry.quizId !== undefined && !quizKeys.has(`${entry.profileId}:${entry.quizId}`))
    ) {
      throw new PrototypeError('invalid_export_result', 422);
    }
    statements.push(
      db.prepare(
        'INSERT INTO results (id, profile_id, quiz_id, payload, idempotency_key, created_at) VALUES (?, ?, ?, ?, ?, ?)'
      ).bind(
        entry.id,
        entry.profileId,
        entry.quizId ?? null,
        JSON.stringify(entry.payload),
        entry.idempotencyKey,
        entry.createdAt ?? now
      )
    );
  }
  for (const entry of arrays.progress) {
    if (!isRecord(entry.payload)) {
      throw new PrototypeError('invalid_export_progress', 422);
    }
    statements.push(
      db.prepare('INSERT INTO progress (profile_id, payload, updated_at) VALUES (?, ?, ?)').bind(
        entry.profileId,
        JSON.stringify(entry.payload),
        entry.updatedAt ?? now
      )
    );
  }
  for (const entry of arrays.rewards) {
    if (typeof entry.key !== 'string' || !isRecord(entry.payload)) {
      throw new PrototypeError('invalid_export_reward', 422);
    }
    statements.push(
      db.prepare('INSERT INTO rewards (profile_id, reward_key, payload, updated_at) VALUES (?, ?, ?, ?)').bind(
        entry.profileId,
        entry.key,
        JSON.stringify(entry.payload),
        entry.updatedAt ?? now
      )
    );
  }
  for (const entry of arrays.quotas) {
    const limit = nonNegativeInteger(entry.limit, 'invalid_export_quota');
    const used = nonNegativeInteger(entry.used, 'invalid_export_quota');
    const reserved = nonNegativeInteger(entry.reserved, 'invalid_export_quota');
    statements.push(
      db.prepare(
        `INSERT INTO quotas (profile_id, period, quota_limit, used, reserved, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(profile_id, period) DO UPDATE SET
           quota_limit = excluded.quota_limit,
           used = excluded.used,
           reserved = excluded.reserved,
           updated_at = excluded.updated_at`
      ).bind(entry.profileId, entry.period, limit, used, reserved, entry.updatedAt ?? now)
    );
  }
  for (const entry of arrays.reservations) {
    if (!['reserved', 'consumed', 'released'].includes(entry.status) || typeof entry.id !== 'string') {
      throw new PrototypeError('invalid_export_reservation', 422);
    }
    statements.push(
      db.prepare('INSERT INTO quota_reservations (id, profile_id, period, status, created_at) VALUES (?, ?, ?, ?, ?)').bind(
        entry.id,
        entry.profileId,
        entry.period,
        entry.status,
        entry.createdAt ?? now
      )
    );
  }
  for (const entry of arrays.generationRequests) {
    if (
      typeof entry.key !== 'string' ||
      !['reserved', 'completed', 'failed'].includes(entry.status) ||
      (entry.response !== null && entry.response !== undefined && !isRecord(entry.response))
    ) {
      throw new PrototypeError('invalid_export_generation_request', 422);
    }
    statements.push(
      db.prepare(
        `INSERT INTO generation_requests
         (profile_id, idempotency_key, status, quiz_id, response, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      ).bind(
        entry.profileId,
        entry.key,
        entry.status,
        entry.quizId ?? null,
        entry.response === null || entry.response === undefined ? null : JSON.stringify(entry.response),
        entry.createdAt ?? now,
        entry.updatedAt ?? now
      )
    );
  }
  for (const entry of operationRows) {
    if (
      typeof entry.operationKey !== 'string' ||
      typeof entry.documentId !== 'string' ||
      typeof entry.requestHash !== 'string' ||
      !isRecord(entry.response)
    ) {
      throw new PrototypeError('invalid_export_operation', 422);
    }
    statements.push(
      db.prepare(
        `INSERT INTO document_operations
         (profile_id, operation_key, document_id, request_hash, response, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).bind(
        entry.profileId,
        entry.operationKey,
        entry.documentId,
        entry.requestHash,
        JSON.stringify(entry.response),
        entry.createdAt ?? now
      )
    );
  }
  for (const entry of v3StateRows) {
    if (
      typeof entry.initializationId !== 'string' ||
      !Number.isInteger(entry.version) ||
      !isRecord(entry.progress) ||
      typeof entry.hasLog !== 'boolean' ||
      typeof entry.hasBadges !== 'boolean' ||
      (entry.legacyPayload !== null && entry.legacyPayload !== undefined && !isRecord(entry.legacyPayload))
    ) {
      throw new PrototypeError('invalid_export_v3_state', 422);
    }
    statements.push(
      db.prepare(
        `INSERT INTO v3_state
         (profile_id, version, initialization_id, progress_payload, has_log, has_badges, legacy_payload, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(
        entry.profileId,
        entry.version,
        entry.initializationId,
        JSON.stringify(entry.progress),
        entry.hasLog ? 1 : 0,
        entry.hasBadges ? 1 : 0,
        entry.legacyPayload === null || entry.legacyPayload === undefined ? null : JSON.stringify(entry.legacyPayload),
        entry.createdAt ?? now,
        entry.updatedAt ?? now
      )
    );
  }
  for (const entry of v3ResultRows) {
    if (
      !Number.isInteger(entry.position) || entry.position < 0 ||
      entry.payload === undefined ||
      (entry.quizId !== null && entry.quizId !== undefined && typeof entry.quizId !== 'string')
    ) {
      throw new PrototypeError('invalid_export_v3_result', 422);
    }
    statements.push(
      db.prepare(
        'INSERT INTO v3_results (profile_id, position, payload, quiz_id) VALUES (?, ?, ?, ?)'
      ).bind(entry.profileId, entry.position, JSON.stringify(entry.payload), entry.quizId ?? null)
    );
  }
  for (const entry of v3RewardRows) {
    if (!Number.isInteger(entry.position) || entry.position < 0 || entry.payload === undefined) {
      throw new PrototypeError('invalid_export_v3_reward', 422);
    }
    statements.push(
      db.prepare(
        'INSERT INTO v3_rewards (profile_id, position, payload) VALUES (?, ?, ?)'
      ).bind(entry.profileId, entry.position, JSON.stringify(entry.payload))
    );
  }
  for (const entry of arrays.events) {
    if (typeof entry.id !== 'string' || typeof entry.type !== 'string' || !isRecord(entry.payload)) {
      throw new PrototypeError('invalid_export_event', 422);
    }
    statements.push(
      db.prepare('INSERT INTO events (id, profile_id, type, payload, created_at) VALUES (?, ?, ?, ?, ?)').bind(
        entry.id,
        entry.profileId,
        entry.type,
        JSON.stringify(entry.payload),
        entry.createdAt ?? now
      )
    );
  }
  if (statements.length > 0) {
    await db.batch(statements);
  }
  return {
    quizzes: arrays.quizzes.length,
    results: arrays.results.length,
    progress: arrays.progress.length,
    rewards: arrays.rewards.length,
    quotas: arrays.quotas.length,
    events: arrays.events.length
  };
}

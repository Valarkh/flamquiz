import { createRepository as createV2Repository } from '../v2/repository.js';
import { PrototypeError } from '../src/errors.js';
import { all, first, isRecord, newId, parseJson, timestamp } from '../src/d1.js';
import { parseDocument } from '../src/validation.js';

const STATE_VERSION = 1;

function mapWriteError(error) {
  const message = String(error?.message ?? '');
  if (message.includes('quizzes') && message.includes('UNIQUE constraint failed')) {
    return new PrototypeError('duplicate_quiz', 409);
  }
  if (message.includes('FOREIGN KEY constraint failed')) {
    return new PrototypeError('forbidden', 403);
  }
  return error;
}

async function hash(value) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

function own(object, key) {
  return Object.prototype.hasOwnProperty.call(object, key);
}

function quizIdOf(payload) {
  if (!isRecord(payload)) return null;
  if (typeof payload.i === 'string' && payload.i.length > 0) return payload.i;
  if (typeof payload.u === 'string' && payload.u.length > 0) return payload.u;
  return null;
}

function legacyParts(document) {
  if (!isRecord(document) || document.id !== 'etoiles' || Array.isArray(document.questions)) {
    throw new PrototypeError('invalid_document');
  }
  const progress = { ...document };
  delete progress.id;
  let log = [];
  let badges = [];
  let hasLog = false;
  let hasBadges = false;
  if (Array.isArray(document.log)) {
    hasLog = true;
    log = document.log;
    delete progress.log;
  }
  if (Array.isArray(document.badges)) {
    hasBadges = true;
    badges = document.badges;
    delete progress.badges;
  }
  return { progress, log, badges, hasLog, hasBadges };
}

function rewardValue(key, payload) {
  if (isRecord(payload) && own(payload, 'value')) return payload.value;
  if (isRecord(payload) && typeof payload.name === 'string') return payload.name;
  return key;
}

export function createRepository(db) {
  const v2 = createV2Repository(db);
  const base = v2;

  async function rawState(profileId) {
    return await first(db, 'SELECT * FROM v3_state WHERE profile_id = ?', [profileId]);
  }

  async function initializeState(profileId) {
    const existing = await rawState(profileId);
    if (existing) return existing;
    const legacyRow = await first(
      db,
      "SELECT payload FROM quizzes WHERE profile_id = ? AND id = 'etoiles'",
      [profileId]
    );
    let document = legacyRow ? parseJson(legacyRow.payload) : null;
    let legacyPayload = legacyRow ? JSON.stringify(document) : null;
    if (!document) {
      const [oldResults, oldProgress, oldRewards] = await Promise.all([
        base.listResults(profileId),
        base.getProgress(profileId),
        base.listRewards(profileId)
      ]);
      const hasOldData = oldResults.length > 0 || Object.keys(oldProgress).length > 0 || Object.keys(oldRewards).length > 0;
      if (!hasOldData) return null;
      const progress = { ...oldProgress };
      const oldLog = Array.isArray(progress.log) ? progress.log : oldResults.map((entry) => entry.payload);
      const oldBadges = Array.isArray(progress.badges)
        ? progress.badges
        : Object.entries(oldRewards).map(([rewardKey, payload]) => rewardValue(rewardKey, payload));
      if (oldLog.length > 0 || oldResults.length > 0) progress.log = oldLog;
      if (oldBadges.length > 0 || Object.keys(oldRewards).length > 0) progress.badges = oldBadges;
      document = { ...progress, id: 'etoiles' };
    }
    const parts = legacyParts(document);
    const initializationId = newId('v3-init-');
    const now = timestamp();
    const statements = [
      db.prepare(
        `INSERT OR IGNORE INTO v3_state
         (profile_id, version, initialization_id, progress_payload, has_log, has_badges, legacy_payload, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(
        profileId,
        STATE_VERSION,
        initializationId,
        JSON.stringify(parts.progress),
        parts.hasLog ? 1 : 0,
        parts.hasBadges ? 1 : 0,
        legacyPayload,
        now,
        now
      )
    ];
    for (const [position, payload] of parts.log.entries()) {
      statements.push(
        db.prepare(
          `INSERT OR IGNORE INTO v3_results (profile_id, position, payload, quiz_id)
           SELECT ?, ?, ?, ? WHERE EXISTS (
             SELECT 1 FROM v3_state WHERE profile_id = ? AND initialization_id = ?
           )`
        ).bind(profileId, position, JSON.stringify(payload), quizIdOf(payload), profileId, initializationId)
      );
    }
    for (const [position, payload] of parts.badges.entries()) {
      statements.push(
        db.prepare(
          `INSERT OR IGNORE INTO v3_rewards (profile_id, position, payload)
           SELECT ?, ?, ? WHERE EXISTS (
             SELECT 1 FROM v3_state WHERE profile_id = ? AND initialization_id = ?
           )`
        ).bind(profileId, position, JSON.stringify(payload), profileId, initializationId)
      );
    }
    try {
      await db.batch(statements);
    } catch (error) {
      const current = await rawState(profileId);
      if (current) return current;
      throw mapWriteError(error);
    }
    return await rawState(profileId);
  }

  async function canonicalState(profileId) {
    const state = await initializeState(profileId);
    if (!state) return null;
    const [resultRows, rewardRows] = await Promise.all([
      all(db, 'SELECT * FROM v3_results WHERE profile_id = ? ORDER BY position', [profileId]),
      all(db, 'SELECT * FROM v3_rewards WHERE profile_id = ? ORDER BY position', [profileId])
    ]);
    return {
      state,
      progress: parseJson(state.progress_payload),
      results: resultRows.map((row) => ({
        position: row.position,
        quizId: row.quiz_id,
        payload: parseJson(row.payload)
      })),
      rewards: rewardRows.map((row) => ({
        position: row.position,
        payload: parseJson(row.payload)
      })),
      hasLog: Boolean(state.has_log),
      hasBadges: Boolean(state.has_badges)
    };
  }

  async function materializeStars(profileId) {
    const canonical = await canonicalState(profileId);
    if (!canonical) return null;
    const document = { ...canonical.progress, id: 'etoiles' };
    if (canonical.hasLog) document.log = canonical.results.map((entry) => entry.payload);
    if (canonical.hasBadges) document.badges = canonical.rewards.map((entry) => entry.payload);
    return document;
  }

  async function listDocuments(profileId) {
    const documents = await base.listDocuments(profileId);
    const stars = await materializeStars(profileId);
    if (!stars) return documents;
    let found = false;
    const mapped = documents.map((document) => {
      if (document.id !== 'etoiles') return document;
      found = true;
      return stars;
    });
    if (!found) mapped.push(stars);
    return mapped;
  }

  async function getDocument(profileId, id) {
    if (id === 'etoiles') {
      const stars = await materializeStars(profileId);
      if (stars) return stars;
    }
    return await base.getDocument(profileId, id);
  }

  async function saveDocument(profileId, raw) {
    const document = parseDocument(raw);
    if (document.id !== 'etoiles') return await v2.saveDocument(profileId, document);
    return await saveDocumentOperation(profileId, document, `doc-${newId('v3-')}`);
  }

  async function saveDocumentOperation(profileId, raw, operationKey) {
    const document = parseDocument(raw);
    if (document.id !== 'etoiles') return await v2.saveDocumentOperation(profileId, document, operationKey);
    if (typeof operationKey !== 'string' || operationKey.length === 0 || operationKey.length > 120) {
      throw new PrototypeError('invalid_idempotency_key');
    }
    const serialized = JSON.stringify(document);
    const requestHash = await hash(serialized);
    const existingOperation = await first(
      db,
      'SELECT * FROM document_operations WHERE profile_id = ? AND operation_key = ?',
      [profileId, operationKey]
    );
    if (existingOperation) {
      if (existingOperation.request_hash !== requestHash) {
        throw new PrototypeError('idempotency_conflict', 409);
      }
      return { ...parseJson(existingOperation.response), duplicate: true };
    }
    const currentState = await initializeState(profileId);
    const parts = legacyParts(document);
    const now = timestamp();
    const response = { ok: true, document };
    const statements = [
      db.prepare(
        `INSERT INTO v3_state
         (profile_id, version, initialization_id, progress_payload, has_log, has_badges, legacy_payload, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(profile_id) DO UPDATE SET
           progress_payload = excluded.progress_payload,
           has_log = excluded.has_log,
           has_badges = excluded.has_badges,
           updated_at = excluded.updated_at`
      ).bind(
        profileId,
        STATE_VERSION,
        currentState?.initialization_id || newId('v3-init-'),
        JSON.stringify(parts.progress),
        parts.hasLog ? 1 : 0,
        parts.hasBadges ? 1 : 0,
        currentState?.legacy_payload || null,
        currentState?.created_at || now,
        now
      ),
      db.prepare('DELETE FROM v3_results WHERE profile_id = ?').bind(profileId),
      db.prepare('DELETE FROM v3_rewards WHERE profile_id = ?').bind(profileId)
    ];
    for (const [position, payload] of parts.log.entries()) {
      statements.push(
        db.prepare(
          'INSERT INTO v3_results (profile_id, position, payload, quiz_id) VALUES (?, ?, ?, ?)'
        ).bind(profileId, position, JSON.stringify(payload), quizIdOf(payload))
      );
    }
    for (const [position, payload] of parts.badges.entries()) {
      statements.push(
        db.prepare(
          'INSERT INTO v3_rewards (profile_id, position, payload) VALUES (?, ?, ?)'
        ).bind(profileId, position, JSON.stringify(payload))
      );
    }
    statements.push(
      db.prepare(
        `INSERT INTO quizzes (id, profile_id, payload, created_at, updated_at)
         VALUES ('etoiles', ?, ?, ?, ?)
         ON CONFLICT DO UPDATE SET
           payload = excluded.payload,
           updated_at = excluded.updated_at
         WHERE quizzes.profile_id = excluded.profile_id`
      ).bind(profileId, serialized, now, now),
      db.prepare(
        `INSERT INTO document_operations
         (profile_id, operation_key, document_id, request_hash, response, created_at)
         VALUES (?, ?, 'etoiles', ?, ?, ?)`
      ).bind(profileId, operationKey, requestHash, JSON.stringify(response), now)
    );
    try {
      await db.batch(statements);
    } catch (error) {
      const current = await first(
        db,
        'SELECT * FROM document_operations WHERE profile_id = ? AND operation_key = ?',
        [profileId, operationKey]
      );
      if (current) {
        if (current.request_hash !== requestHash) {
          throw new PrototypeError('idempotency_conflict', 409);
        }
        return { ...parseJson(current.response), duplicate: true };
      }
      throw mapWriteError(error);
    }
    return response;
  }

  async function getStructuredState(profileId) {
    const canonical = await canonicalState(profileId);
    if (!canonical) {
      return {
        version: STATE_VERSION,
        progress: {},
        results: [],
        rewards: [],
        hasLog: false,
        hasBadges: false,
        updatedAt: null
      };
    }
    return {
      version: STATE_VERSION,
      progress: canonical.progress,
      results: canonical.results,
      rewards: canonical.rewards,
      hasLog: canonical.hasLog,
      hasBadges: canonical.hasBadges,
      updatedAt: canonical.state.updated_at
    };
  }

  async function replaceStructuredState(profileId, input, operationKey) {
    if (!isRecord(input) || !isRecord(input.progress) ||
      (input.results !== undefined && !Array.isArray(input.results)) ||
      (input.rewards !== undefined && !Array.isArray(input.rewards))) {
      throw new PrototypeError('invalid_structured_state');
    }
    const document = { ...input.progress, id: 'etoiles' };
    if (input.hasLog === true || input.results !== undefined) {
      document.log = input.results.map((entry) => isRecord(entry) && own(entry, 'payload') ? entry.payload : entry);
    }
    if (input.hasBadges === true || input.rewards !== undefined) {
      document.badges = input.rewards.map((entry) => isRecord(entry) && own(entry, 'payload') ? entry.payload : entry);
    }
    const key = operationKey || `v3-state-${newId('operation-')}`;
    await saveDocumentOperation(profileId, document, key);
    return await getStructuredState(profileId);
  }

  return {
    ...v2,
    listDocuments,
    getDocument,
    saveDocument,
    saveDocumentOperation,
    getStructuredState,
    replaceStructuredState,
    materializeStars
  };
}

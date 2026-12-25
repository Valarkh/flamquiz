import { PrototypeError } from './errors.js';
import { QUOTA_PERIOD } from './constants.js';
import { all, first, isRecord, newId, parseJson, run, timestamp } from './d1.js';
import { parseDocument } from './validation.js';

function changes(result) {
  return result?.meta?.changes ?? 0;
}

function documentFromRow(row) {
  const document = parseDocument(row.payload);
  if (document.id !== row.id) {
    throw new PrototypeError('invalid_document');
  }
  return document;
}

function requestFromRow(row) {
  if (!row) {
    return null;
  }
  return {
    profileId: row.profile_id,
    key: row.idempotency_key,
    status: row.status,
    quizId: row.quiz_id,
    response: row.response ? parseJson(row.response) : null,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export function createRepository(db) {
  async function getProfileByLogin(login) {
    return await first(db, 'SELECT * FROM profiles WHERE login = ?', [login]);
  }

  async function createSession(profileId, token, expiresAt) {
    const createdAt = timestamp();
    await run(
      db,
      'INSERT INTO sessions (token, profile_id, expires_at, created_at) VALUES (?, ?, ?, ?)',
      [token, profileId, expiresAt, createdAt]
    );
  }

  async function listDocuments(profileId) {
    const rows = await all(db, 'SELECT id, payload FROM quizzes WHERE profile_id = ? ORDER BY id DESC', [profileId]);
    return rows.map(documentFromRow);
  }

  async function listQuizzes(profileId) {
    const documents = await listDocuments(profileId);
    return documents.filter((document) => Array.isArray(document.questions));
  }

  async function getDocument(profileId, id) {
    const row = await first(db, 'SELECT id, payload FROM quizzes WHERE profile_id = ? AND id = ?', [profileId, id]);
    return row ? documentFromRow(row) : null;
  }

  async function getDocumentOwner(id) {
    return await first(db, 'SELECT profile_id FROM quizzes WHERE id = ?', [id]);
  }

  async function saveDocument(profileId, raw) {
    const document = parseDocument(raw);
    const now = timestamp();
    if (Array.isArray(document.questions)) {
      const owner = await getDocumentOwner(document.id);
      if (owner && owner.profile_id !== profileId) {
        throw new PrototypeError('forbidden', 403);
      }
    }
    await run(
      db,
      `INSERT INTO quizzes (id, profile_id, payload, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT DO UPDATE SET
         payload = excluded.payload,
         updated_at = excluded.updated_at
       WHERE quizzes.profile_id = excluded.profile_id`,
      [document.id, profileId, JSON.stringify(document), now, now]
    );
    const owner = await first(
      db,
      'SELECT profile_id FROM quizzes WHERE id = ? AND profile_id = ?',
      [document.id, profileId]
    );
    if (!owner) {
      throw new PrototypeError('forbidden', 403);
    }
    return document;
  }

  async function saveQuiz(profileId, quiz) {
    return await saveDocument(profileId, quiz);
  }

  async function saveResult(profileId, { id, quizId, payload, idempotencyKey }) {
    if (!isRecord(payload) || typeof id !== 'string' || typeof idempotencyKey !== 'string') {
      throw new PrototypeError('invalid_result');
    }
    if (quizId !== null && quizId !== undefined) {
      const owner = await getDocumentOwner(quizId);
      if (!owner) {
        throw new PrototypeError('not_found', 404);
      }
      if (owner.profile_id !== profileId) {
        throw new PrototypeError('forbidden', 403);
      }
    }
    const createdAt = timestamp();
    const result = await run(
      db,
      `INSERT INTO results (id, profile_id, quiz_id, payload, idempotency_key, created_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT DO NOTHING`,
      [id, profileId, quizId ?? null, JSON.stringify(payload), idempotencyKey, createdAt]
    );
    if (changes(result) === 1) {
      return { id, quizId: quizId ?? null, payload, createdAt };
    }
    const existing = await first(
      db,
      'SELECT * FROM results WHERE profile_id = ? AND idempotency_key = ?',
      [profileId, idempotencyKey]
    );
    if (existing) {
      return {
        id: existing.id,
        quizId: existing.quiz_id,
        payload: parseJson(existing.payload),
        createdAt: existing.created_at
      };
    }
    const owner = await first(db, 'SELECT profile_id FROM results WHERE id = ?', [id]);
    if (owner && owner.profile_id !== profileId) {
      throw new PrototypeError('forbidden', 403);
    }
    throw new PrototypeError('duplicate_result', 409);
  }

  async function listResults(profileId) {
    const rows = await all(db, 'SELECT * FROM results WHERE profile_id = ? ORDER BY created_at, id', [profileId]);
    return rows.map((row) => ({
      id: row.id,
      quizId: row.quiz_id,
      payload: parseJson(row.payload),
      createdAt: row.created_at
    }));
  }

  async function getProgress(profileId) {
    const row = await first(db, 'SELECT payload FROM progress WHERE profile_id = ?', [profileId]);
    return row ? parseJson(row.payload) : {};
  }

  async function saveProgress(profileId, payload) {
    if (!isRecord(payload)) {
      throw new PrototypeError('invalid_progress');
    }
    await run(
      db,
      `INSERT INTO progress (profile_id, payload, updated_at) VALUES (?, ?, ?)
       ON CONFLICT(profile_id) DO UPDATE SET payload = excluded.payload, updated_at = excluded.updated_at`,
      [profileId, JSON.stringify(payload), timestamp()]
    );
    return payload;
  }

  async function saveReward(profileId, rewardKey, payload) {
    if (typeof rewardKey !== 'string' || rewardKey.length === 0 || !isRecord(payload)) {
      throw new PrototypeError('invalid_reward');
    }
    await run(
      db,
      `INSERT INTO rewards (profile_id, reward_key, payload, updated_at) VALUES (?, ?, ?, ?)
       ON CONFLICT(profile_id, reward_key) DO UPDATE SET
         payload = excluded.payload,
         updated_at = excluded.updated_at`,
      [profileId, rewardKey, JSON.stringify(payload), timestamp()]
    );
    return payload;
  }

  async function listRewards(profileId) {
    const rows = await all(db, 'SELECT reward_key, payload FROM rewards WHERE profile_id = ? ORDER BY reward_key', [profileId]);
    return Object.fromEntries(rows.map((row) => [row.reward_key, parseJson(row.payload)]));
  }

  async function getQuota(profileId) {
    const row = await first(db, 'SELECT * FROM quotas WHERE profile_id = ? AND period = ?', [profileId, QUOTA_PERIOD]);
    if (!row) {
      throw new PrototypeError('quota_not_found', 404);
    }
    return {
      profileId: row.profile_id,
      period: row.period,
      limit: row.quota_limit,
      used: row.used,
      reserved: row.reserved
    };
  }

  async function getGenerationRequest(profileId, key) {
    const row = await first(
      db,
      'SELECT * FROM generation_requests WHERE profile_id = ? AND idempotency_key = ?',
      [profileId, key]
    );
    return requestFromRow(row);
  }

  async function releaseReservedQuota(profileId) {
    await run(
      db,
      `UPDATE quotas SET reserved = reserved - 1, updated_at = ?
       WHERE profile_id = ? AND period = ? AND reserved > 0`,
      [timestamp(), profileId, QUOTA_PERIOD]
    );
  }

  async function beginGeneration(profileId, key) {
    if (typeof key !== 'string' || key.length === 0 || key.length > 120) {
      throw new PrototypeError('invalid_idempotency_key');
    }
    const existing = await getGenerationRequest(profileId, key);
    if (existing) {
      return { status: existing.status, request: existing };
    }
    const reservationId = newId('reservation-');
    const now = timestamp();
    const updated = await run(
      db,
      `UPDATE quotas SET reserved = reserved + 1, updated_at = ?
       WHERE profile_id = ? AND period = ? AND used + reserved < quota_limit`,
      [now, profileId, QUOTA_PERIOD]
    );
    if (changes(updated) !== 1) {
      return { status: 'quota_exceeded' };
    }
    try {
      await db.batch([
        db.prepare(
          'INSERT INTO quota_reservations (id, profile_id, period, status, created_at) VALUES (?, ?, ?, ?, ?)'
        ).bind(reservationId, profileId, QUOTA_PERIOD, 'reserved', now),
        db.prepare(
          `INSERT INTO generation_requests
           (profile_id, idempotency_key, status, quiz_id, response, created_at, updated_at)
           VALUES (?, ?, ?, NULL, NULL, ?, ?)`
        ).bind(profileId, key, 'reserved', now, now)
      ]);
    } catch (error) {
      await releaseReservedQuota(profileId);
      const current = await getGenerationRequest(profileId, key);
      if (current) {
        return { status: current.status, request: current };
      }
      throw error;
    }
    return { status: 'started', reservationId };
  }

  async function completeGeneration({ profileId, key, reservationId, quiz, response }) {
    const now = timestamp();
    const eventId = newId('event-');
    await db.batch([
      db.prepare(
        'INSERT INTO quizzes (id, profile_id, payload, created_at, updated_at) VALUES (?, ?, ?, ?, ?)'
      ).bind(quiz.id, profileId, JSON.stringify(quiz), now, now),
      db.prepare(
        `UPDATE quotas SET used = used + 1, reserved = reserved - 1, updated_at = ?
         WHERE profile_id = ? AND period = ? AND reserved > 0`
      ).bind(now, profileId, QUOTA_PERIOD),
      db.prepare(
        `UPDATE quota_reservations SET status = 'consumed'
         WHERE id = ? AND profile_id = ? AND status = 'reserved'`
      ).bind(reservationId, profileId),
      db.prepare(
        `UPDATE generation_requests
         SET status = 'completed', quiz_id = ?, response = ?, updated_at = ?
         WHERE profile_id = ? AND idempotency_key = ? AND status = 'reserved'`
      ).bind(quiz.id, JSON.stringify(response), now, profileId, key),
      db.prepare(
        'INSERT INTO events (id, profile_id, type, payload, created_at) VALUES (?, ?, ?, ?, ?)'
      ).bind(eventId, profileId, 'generation_completed', JSON.stringify({ quizId: quiz.id }), now)
    ]);
  }

  async function failGeneration({ profileId, key, reservationId, response, code }) {
    const now = timestamp();
    await db.batch([
      db.prepare(
        `UPDATE quotas SET reserved = reserved - 1, updated_at = ?
         WHERE profile_id = ? AND period = ? AND reserved > 0`
      ).bind(now, profileId, QUOTA_PERIOD),
      db.prepare(
        `UPDATE quota_reservations SET status = 'released'
         WHERE id = ? AND profile_id = ? AND status = 'reserved'`
      ).bind(reservationId, profileId),
      db.prepare(
        `UPDATE generation_requests
         SET status = 'failed', response = ?, updated_at = ?
         WHERE profile_id = ? AND idempotency_key = ? AND status = 'reserved'`
      ).bind(JSON.stringify(response), now, profileId, key),
      db.prepare(
        'INSERT INTO events (id, profile_id, type, payload, created_at) VALUES (?, ?, ?, ?, ?)'
      ).bind(newId('event-'), profileId, 'generation_failed', JSON.stringify({ code }), now)
    ]);
  }

  async function recordEvent(profileId, type, payload) {
    try {
      await run(
        db,
        'INSERT INTO events (id, profile_id, type, payload, created_at) VALUES (?, ?, ?, ?, ?)',
        [newId('event-'), profileId, type, JSON.stringify(payload), timestamp()]
      );
    } catch {}
  }

  return {
    getProfileByLogin,
    createSession,
    listDocuments,
    listQuizzes,
    getDocument,
    getDocumentOwner,
    saveDocument,
    saveQuiz,
    saveResult,
    listResults,
    getProgress,
    saveProgress,
    saveReward,
    listRewards,
    getQuota,
    getGenerationRequest,
    beginGeneration,
    completeGeneration,
    failGeneration,
    recordEvent
  };
}

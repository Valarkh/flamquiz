import { createRepository as createBaseRepository } from '../src/repository.js';
import { PrototypeError } from '../src/errors.js';
import { QUOTA_PERIOD } from '../src/constants.js';
import { all, first, isRecord, newId, parseJson, run, timestamp } from '../src/d1.js';
import { parseDocument } from '../src/validation.js';

const STAGES = new Set(['reserved', 'generating', 'validating', 'saving', 'recovering', 'cancelling']);

function changes(result) {
  return result?.meta?.changes ?? 0;
}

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

function metadataOf(row) {
  if (!row?.response) return {};
  const value = parseJson(row.response);
  return isRecord(value) ? value : {};
}

function publicRequest(row) {
  if (!row) return null;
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
  const base = createBaseRepository(db);

  async function rawGeneration(profileId, key) {
    return await first(
      db,
      'SELECT * FROM generation_requests WHERE profile_id = ? AND idempotency_key = ?',
      [profileId, key]
    );
  }

  async function releaseReserved(profileId) {
    await run(
      db,
      `UPDATE quotas SET reserved = reserved - 1, updated_at = ?
       WHERE profile_id = ? AND period = ? AND reserved > 0`,
      [timestamp(), profileId, QUOTA_PERIOD]
    );
  }

  async function saveDocument(profileId, raw) {
    const document = parseDocument(raw);
    const existing = await first(
      db,
      'SELECT payload FROM quizzes WHERE profile_id = ? AND id = ?',
      [profileId, document.id]
    );
    if (existing) {
      const previous = parseJson(existing.payload);
      if (Array.isArray(previous.questions) !== Array.isArray(document.questions)) {
        throw new PrototypeError('invalid_document');
      }
    }
    try {
      return await base.saveDocument(profileId, document);
    } catch (error) {
      throw mapWriteError(error);
    }
  }

  async function saveDocumentOperation(profileId, raw, operationKey) {
    const document = parseDocument(raw);
    if (typeof operationKey !== 'string' || operationKey.length === 0 || operationKey.length > 120) {
      throw new PrototypeError('invalid_idempotency_key');
    }
    const existingOperation = await first(
      db,
      'SELECT * FROM document_operations WHERE profile_id = ? AND operation_key = ?',
      [profileId, operationKey]
    );
    const serialized = JSON.stringify(document);
    const requestHash = await hash(serialized);
    if (existingOperation) {
      if (existingOperation.request_hash !== requestHash) {
        throw new PrototypeError('idempotency_conflict', 409);
      }
      return { ...parseJson(existingOperation.response), duplicate: true };
    }
    const existing = await first(
      db,
      'SELECT payload FROM quizzes WHERE profile_id = ? AND id = ?',
      [profileId, document.id]
    );
    if (existing) {
      const previous = parseJson(existing.payload);
      if (Array.isArray(previous.questions) !== Array.isArray(document.questions)) {
        throw new PrototypeError('invalid_document');
      }
    }
    if (Array.isArray(document.questions)) {
      const owner = await base.getDocumentOwner(document.id);
      if (owner && owner.profile_id !== profileId) {
        throw new PrototypeError('forbidden', 403);
      }
    }
    const now = timestamp();
    const response = { ok: true, document };
    try {
      await db.batch([
        db.prepare(
          `INSERT INTO quizzes (id, profile_id, payload, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?)
           ON CONFLICT DO UPDATE SET
             payload = excluded.payload,
             updated_at = excluded.updated_at
           WHERE quizzes.profile_id = excluded.profile_id`
        ).bind(document.id, profileId, serialized, now, now),
        db.prepare(
          `INSERT INTO document_operations
           (profile_id, operation_key, document_id, request_hash, response, created_at)
           SELECT ?, ?, ?, ?, ?, ?
           WHERE EXISTS (
             SELECT 1 FROM quizzes WHERE profile_id = ? AND id = ? AND payload = ?
           )`
        ).bind(profileId, operationKey, document.id, requestHash, JSON.stringify(response), now, profileId, document.id, serialized)
      ]);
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
    const confirmed = await first(
      db,
      'SELECT response FROM document_operations WHERE profile_id = ? AND operation_key = ?',
      [profileId, operationKey]
    );
    if (!confirmed) {
      throw new PrototypeError('write_not_confirmed', 503, true);
    }
    return parseJson(confirmed.response);
  }

  async function beginGeneration(profileId, key) {
    if (typeof key !== 'string' || key.length === 0 || key.length > 120) {
      throw new PrototypeError('invalid_idempotency_key');
    }
    const existing = await rawGeneration(profileId, key);
    if (existing) {
      return { status: existing.status, request: publicRequest(existing) };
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
    const metadata = { stage: 'reserved', reservationId };
    try {
      await db.batch([
        db.prepare(
          'INSERT INTO quota_reservations (id, profile_id, period, status, created_at) VALUES (?, ?, ?, ?, ?)'
        ).bind(reservationId, profileId, QUOTA_PERIOD, 'reserved', now),
        db.prepare(
          `INSERT INTO generation_requests
           (profile_id, idempotency_key, status, quiz_id, response, created_at, updated_at)
           VALUES (?, ?, 'reserved', NULL, ?, ?, ?)`
        ).bind(profileId, key, JSON.stringify(metadata), now, now)
      ]);
    } catch (error) {
      await releaseReserved(profileId);
      const current = await rawGeneration(profileId, key);
      if (current) return { status: current.status, request: publicRequest(current) };
      throw error;
    }
    return { status: 'started', reservationId };
  }

  async function setStage(profileId, key, reservationId, stage, extra = {}) {
    if (!STAGES.has(stage)) throw new PrototypeError('invalid_generation_stage');
    const row = await rawGeneration(profileId, key);
    if (!row || row.status !== 'reserved') {
      return { changed: false, request: publicRequest(row) };
    }
    const metadata = metadataOf(row);
    if (metadata.reservationId !== reservationId) {
      return { changed: false, request: publicRequest(row) };
    }
    const next = { ...metadata, ...extra, stage, reservationId };
    const updated = await run(
      db,
      `UPDATE generation_requests SET response = ?, updated_at = ?
       WHERE profile_id = ? AND idempotency_key = ? AND status = 'reserved' AND response = ?`,
      [JSON.stringify(next), timestamp(), profileId, key, row.response]
    );
    if (changes(updated) !== 1) {
      return { changed: false, request: publicRequest(await rawGeneration(profileId, key)) };
    }
    return { changed: true, request: publicRequest(await rawGeneration(profileId, key)) };
  }

  async function completeGeneration({ profileId, key, reservationId, quiz, response, alreadySaved = false }) {
    const row = await rawGeneration(profileId, key);
    if (!row) return { status: 'not_found', request: null };
    if (row.status === 'completed') {
      return { status: 'completed', request: publicRequest(row) };
    }
    if (row.status !== 'reserved') {
      return { status: row.status, request: publicRequest(row) };
    }
    const metadata = metadataOf(row);
    if (metadata.reservationId !== reservationId) {
      return { status: row.status, request: publicRequest(row) };
    }
    if (alreadySaved) {
      const owner = await base.getDocumentOwner(quiz.id);
      if (owner && owner.profile_id !== profileId) throw new PrototypeError('forbidden', 403);
      const saved = await base.getDocument(profileId, quiz.id);
      if (!saved || JSON.stringify(saved) !== JSON.stringify(quiz)) {
        throw new PrototypeError('duplicate_quiz', 409);
      }
    }
    const now = timestamp();
    const eventId = newId('event-');
    const expected = row.response;
    const guard = `EXISTS (
      SELECT 1 FROM generation_requests
      WHERE profile_id = ? AND idempotency_key = ? AND status = 'reserved' AND response = ?
    )`;
    const insertQuiz = alreadySaved
      ? `INSERT INTO quizzes (id, profile_id, payload, created_at, updated_at)
         SELECT ?, ?, ?, ?, ? WHERE ${guard}
         ON CONFLICT DO NOTHING`
      : `INSERT INTO quizzes (id, profile_id, payload, created_at, updated_at)
         SELECT ?, ?, ?, ?, ? WHERE ${guard}`;
    try {
      await db.batch([
        db.prepare(insertQuiz).bind(quiz.id, profileId, JSON.stringify(quiz), now, now, profileId, key, expected),
        db.prepare(
          `UPDATE quotas SET used = used + 1, reserved = reserved - 1, updated_at = ?
           WHERE profile_id = ? AND period = ? AND reserved > 0 AND ${guard}`
        ).bind(now, profileId, QUOTA_PERIOD, profileId, key, expected),
        db.prepare(
          `UPDATE quota_reservations SET status = 'consumed'
           WHERE id = ? AND profile_id = ? AND status = 'reserved' AND ${guard}`
        ).bind(reservationId, profileId, profileId, key, expected),
        db.prepare(
          `INSERT INTO events (id, profile_id, type, payload, created_at)
           SELECT ?, ?, ?, ?, ? WHERE ${guard}`
        ).bind(eventId, profileId, 'generation_completed', JSON.stringify({ quizId: quiz.id }), now, profileId, key, expected),
        db.prepare(
          `UPDATE generation_requests
           SET status = 'completed', quiz_id = ?, response = ?, updated_at = ?
           WHERE profile_id = ? AND idempotency_key = ? AND status = 'reserved' AND response = ?`
        ).bind(quiz.id, JSON.stringify(response), now, profileId, key, expected)
      ]);
    } catch (error) {
      throw mapWriteError(error);
    }
    const current = await rawGeneration(profileId, key);
    return { status: current.status, request: publicRequest(current) };
  }

  async function failGeneration({ profileId, key, reservationId, response, code }) {
    const row = await rawGeneration(profileId, key);
    if (!row || row.status !== 'reserved') {
      return { status: row?.status ?? 'not_found', request: publicRequest(row) };
    }
    const metadata = metadataOf(row);
    if (metadata.reservationId !== reservationId) {
      return { status: row.status, request: publicRequest(row) };
    }
    const now = timestamp();
    const expected = row.response;
    const guard = `EXISTS (
      SELECT 1 FROM generation_requests
      WHERE profile_id = ? AND idempotency_key = ? AND status = 'reserved' AND response = ?
    )`;
    await db.batch([
      db.prepare(
        `UPDATE quotas SET reserved = reserved - 1, updated_at = ?
         WHERE profile_id = ? AND period = ? AND reserved > 0 AND ${guard}`
      ).bind(now, profileId, QUOTA_PERIOD, profileId, key, expected),
      db.prepare(
        `UPDATE quota_reservations SET status = 'released'
         WHERE id = ? AND profile_id = ? AND status = 'reserved' AND ${guard}`
      ).bind(reservationId, profileId, profileId, key, expected),
      db.prepare(
        `INSERT INTO events (id, profile_id, type, payload, created_at)
         SELECT ?, ?, ?, ?, ? WHERE ${guard}`
      ).bind(newId('event-'), profileId, 'generation_failed', JSON.stringify({ code }), now, profileId, key, expected),
      db.prepare(
        `UPDATE generation_requests
         SET status = 'failed', response = ?, updated_at = ?
         WHERE profile_id = ? AND idempotency_key = ? AND status = 'reserved' AND response = ?`
      ).bind(JSON.stringify(response), now, profileId, key, expected)
    ]);
    const current = await rawGeneration(profileId, key);
    return { status: current.status, request: publicRequest(current) };
  }

  async function cancelGeneration(profileId, key) {
    const row = await rawGeneration(profileId, key);
    if (!row) return { cancelled: false };
    if (row.status === 'reserved') {
      const metadata = metadataOf(row);
      if (metadata.quizId || metadata.draft) return { cancelled: false, conflict: true };
      const now = timestamp();
      const expected = row.response;
      const guard = `EXISTS (
        SELECT 1 FROM generation_requests
        WHERE profile_id = ? AND idempotency_key = ? AND status = 'reserved' AND response = ?
      )`;
      await db.batch([
        db.prepare(
          `UPDATE quotas SET reserved = reserved - 1, updated_at = ?
           WHERE profile_id = ? AND period = ? AND reserved > 0 AND ${guard}`
        ).bind(now, profileId, QUOTA_PERIOD, profileId, key, expected),
        db.prepare(
          `UPDATE quota_reservations SET status = 'released'
           WHERE id = ? AND profile_id = ? AND status = 'reserved' AND ${guard}`
        ).bind(metadata.reservationId, profileId, profileId, key, expected),
        db.prepare(
          `UPDATE generation_requests
           SET status = 'failed', response = ?, updated_at = ?
           WHERE profile_id = ? AND idempotency_key = ? AND status = 'reserved' AND response = ?`
        ).bind(
          JSON.stringify({ ok: false, code: 'cancelled', retryable: false }),
          now,
          profileId,
          key,
          expected
        )
      ]);
      const current = await rawGeneration(profileId, key);
      return { cancelled: current?.status === 'failed', request: publicRequest(current) };
    }
    if (row.status !== 'completed' || !row.quiz_id) return { cancelled: false };
    const quiz = await base.getDocument(profileId, row.quiz_id);
    if (!quiz) return { cancelled: false };
    const currentResponse = row.response ? parseJson(row.response) : null;
    if (!currentResponse?.quiz || JSON.stringify(currentResponse.quiz) !== JSON.stringify(quiz)) {
      return { cancelled: false, conflict: true };
    }
    const now = timestamp();
    const expected = row.response;
    const generationGuard = `EXISTS (
      SELECT 1 FROM generation_requests
      WHERE profile_id = ? AND idempotency_key = ? AND status = 'completed' AND response = ?
    )`;
    const quizGuard = `EXISTS (
      SELECT 1 FROM quizzes WHERE id = ? AND profile_id = ? AND payload = ?
    )`;
    await db.batch([
      db.prepare(
        `DELETE FROM quizzes WHERE id = ? AND profile_id = ? AND ${generationGuard} AND ${quizGuard}`
      ).bind(row.quiz_id, profileId, profileId, key, expected, row.quiz_id, profileId, JSON.stringify(quiz)),
      db.prepare(
        `UPDATE quotas SET used = used - 1, updated_at = ?
         WHERE profile_id = ? AND period = ? AND used > 0 AND ${generationGuard} AND ${quizGuard}`
      ).bind(now, profileId, QUOTA_PERIOD, profileId, key, expected, row.quiz_id, profileId, JSON.stringify(quiz)),
      db.prepare(
        `UPDATE quota_reservations SET status = 'released'
         WHERE profile_id = ? AND period = ? AND status = 'consumed' AND created_at = ?
         AND ${generationGuard} AND ${quizGuard}`
      ).bind(profileId, QUOTA_PERIOD, row.created_at, profileId, key, expected, row.quiz_id, profileId, JSON.stringify(quiz)),
      db.prepare(
        `DELETE FROM generation_requests
         WHERE profile_id = ? AND idempotency_key = ? AND status = 'completed' AND response = ? AND ${quizGuard}`
      ).bind(profileId, key, expected, row.quiz_id, profileId, JSON.stringify(quiz))
    ]);
    const current = await rawGeneration(profileId, key);
    return { cancelled: !current, request: publicRequest(current) };
  }

  async function reconcileQuota(profileId) {
    const now = timestamp();
    await run(
      db,
      `UPDATE quotas SET
         reserved = (SELECT COUNT(*) FROM quota_reservations
                     WHERE profile_id = ? AND period = ? AND status = 'reserved'),
         used = (SELECT COUNT(*) FROM quota_reservations
                 WHERE profile_id = ? AND period = ? AND status = 'consumed'),
         updated_at = ?
       WHERE profile_id = ? AND period = ?`,
      [profileId, QUOTA_PERIOD, profileId, QUOTA_PERIOD, now, profileId, QUOTA_PERIOD]
    );
    return await base.getQuota(profileId);
  }

  async function recoverInterruptedOperations(profileId = null, { olderThanMs = 30000 } = {}) {
    const rows = await all(db, "SELECT * FROM generation_requests WHERE status = 'reserved' ORDER BY created_at");
    const cutoff = Date.now() - olderThanMs;
    let completed = 0;
    let failed = 0;
    let recovered = 0;
    const profiles = new Set();
    for (const row of rows) {
      if (profileId && row.profile_id !== profileId) continue;
      if (Date.parse(row.updated_at) > cutoff) continue;
      recovered += 1;
      profiles.add(row.profile_id);
      const metadata = metadataOf(row);
      if (metadata.stage === 'saving' && metadata.draft && metadata.quizId) {
        const existing = await base.getDocument(row.profile_id, metadata.quizId);
        const alreadySaved = Boolean(existing);
        try {
          const result = await completeGeneration({
            profileId: row.profile_id,
            key: row.idempotency_key,
            reservationId: metadata.reservationId,
            quiz: metadata.draft,
            response: { ok: true, quiz: metadata.draft },
            alreadySaved
          });
          if (result.status === 'completed') completed += 1;
          else failed += 1;
        } catch (error) {
          const failure = error instanceof PrototypeError ? error : new PrototypeError('interrupted', 503, true);
          await failGeneration({
            profileId: row.profile_id,
            key: row.idempotency_key,
            reservationId: metadata.reservationId,
            response: { ok: false, code: failure.code, retryable: failure.retryable },
            code: failure.code
          });
          failed += 1;
        }
      } else {
        await failGeneration({
          profileId: row.profile_id,
          key: row.idempotency_key,
          reservationId: metadata.reservationId,
          response: { ok: false, code: 'interrupted', retryable: true },
          code: 'interrupted'
        });
        failed += 1;
      }
    }
    for (const owner of profiles) await reconcileQuota(owner);
    return { recovered, completed, failed };
  }

  return {
    ...base,
    saveDocument,
    saveDocumentOperation,
    beginGeneration,
    setStage,
    completeGeneration,
    failGeneration,
    cancelGeneration,
    recoverInterruptedOperations,
    reconcileQuota
  };
}

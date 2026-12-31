import { createHash } from 'node:crypto';
import { revisionFromClient, revisionFromDatabase } from './db.js';
import { assert, HttpError } from './http.js';
import { lockActiveSession } from './auth.js';

const ID = /^[A-Za-z0-9_-]{1,128}$/;
const MAX_DOCUMENT_BYTES = 48 * 1024;
const MAX_STARS_DOCUMENT_BYTES = 200 * 1024;
const MAX_PROFILE_DOCUMENT_BYTES = 256 * 1024;

function canonical(value) {
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(canonical);
  const output = {};
  for (const key of Object.keys(value).sort()) output[key] = canonical(value[key]);
  return output;
}

function generationContent(payload) {
  const { best: _best, ...content } = payload;
  return content;
}

function revisionResourceContent(payload) {
  const { best: _best, documentRevision: _documentRevision, generationStatus: _generationStatus, ...content } = payload;
  return content;
}

function hasRevisionResourceContract(payload) {
  return payload?.revisionResourceContractVersion !== undefined
    || payload?.revisionLinks !== undefined || payload?.revisionResource !== undefined;
}

function inspect(value, key = '', seen = new WeakSet()) {
  if (typeof value === 'string') {
    if (/^\s*data:image\//i.test(value)) throw new HttpError(400, 'DOCUMENT_IMAGE_FORBIDDEN', 'images must not be stored in profile documents');
    return;
  }
  if (!value || typeof value !== 'object') return;
  if (seen.has(value)) throw new HttpError(400, 'DOCUMENT_INVALID', 'cyclic document data is invalid');
  seen.add(value);
  for (const [childKey, child] of Object.entries(value)) {
    const normalized = childKey.replace(/[^a-z0-9]/gi, '').toLowerCase();
    if (/password|passwd|token|cookie|secret|authorization|credential|accesskey|apikey/.test(normalized)) {
      throw new HttpError(400, 'DOCUMENT_SENSITIVE_FIELD', 'sensitive authentication data cannot be stored');
    }
    inspect(child, childKey, seen);
  }
  seen.delete(value);
}

function normalizeDocument(documentId, data) {
  assert(typeof documentId === 'string' && ID.test(documentId), 400, 'DOCUMENT_ID_INVALID', 'document id is invalid');
  assert(data && typeof data === 'object' && !Array.isArray(data), 400, 'DOCUMENT_INVALID', 'document data must be an object');
  assert(String(data.id) === documentId, 400, 'DOCUMENT_ID_MISMATCH', 'document id does not match payload');
  inspect(data);
  const json = JSON.stringify(canonical(data));
  const limit = documentId === 'etoiles' ? MAX_STARS_DOCUMENT_BYTES : MAX_DOCUMENT_BYTES;
  assert(Buffer.byteLength(json, 'utf8') <= limit, 413, 'DOCUMENT_TOO_LARGE', 'profile document exceeds size limit');
  return { payload: JSON.parse(json), hash: createHash('sha256').update(json).digest('hex') };
}

function serverProgressLog(rows, profileId) {
  return rows.map(row => ({
    t: row.created_at instanceof Date ? row.created_at.getTime() : new Date(row.created_at).getTime(),
    s: Number(row.stars || 0),
    ok: Number(row.outcome.earnedPoints),
    n: Number(row.outcome.maxScore),
    u: row.new_record === true ? 1 : 0,
    c: row.level || '',
    p: profileId,
    ti: row.title || '',
    i: row.quiz_id,
    ch: row.chapter_id || '',
    m: row.subject || '',
    a: row.attempt_id,
    o: row.operation_id,
    pending: false,
    confirmed: true,
    quizType: row.quiz_type || 'photo'
  }));
}

function safeLogText(value, maxLength) {
  return typeof value === 'string'
    && value.length <= maxLength
    && !/[\x00-\x1f\x7f]/.test(value);
}

function normalizePendingProgressEntry(entry, profileId) {
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)
    || entry.pending !== true || entry.confirmed === true
    || typeof profileId !== 'string' || entry.p !== profileId) return null;
  const identity = value => typeof value === 'string' && /^[A-Za-z0-9._:-]{1,128}$/.test(value);
  if (!Number.isSafeInteger(entry.t) || entry.t < 0
    || !Number.isSafeInteger(entry.s) || entry.s < 0 || entry.s > 100
    || !Number.isSafeInteger(entry.ok) || entry.ok < 0
    || !Number.isSafeInteger(entry.n) || entry.n < 1 || entry.ok > entry.n
    || !(entry.u === true || entry.u === false || entry.u === 0 || entry.u === 1)
    || !identity(entry.a) || !identity(entry.o) || !identity(entry.i)
    || !safeLogText(entry.c ?? '', 32)
    || !safeLogText(entry.ti, 80)
    || !safeLogText(entry.ch ?? '', 80)
    || !safeLogText(entry.m ?? '', 80)
    || !['photo', 'training', 'revision', 'bonus'].includes(entry.quizType ?? 'photo')) return null;
  return {
    t: entry.t,
    s: entry.s,
    ok: entry.ok,
    n: entry.n,
    u: entry.u === true || entry.u === 1 ? 1 : 0,
    c: entry.c ?? '',
    p: profileId,
    ti: entry.ti,
    i: entry.i,
    ch: entry.ch ?? '',
    m: entry.m ?? '',
    a: entry.a,
    o: entry.o,
    pending: true,
    confirmed: false,
    quizType: entry.quizType ?? 'photo'
  };
}

export function mergeProgressLog(localLog, authoritativeLog, profileId) {
  const byAttempt = new Map(authoritativeLog.map(entry => [entry.a, entry]));
  const merged = [];
  const seenAttempts = new Set();
  for (const entry of Array.isArray(localLog) ? localLog : []) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const attemptId = typeof entry.a === 'string' ? entry.a : null;
    if (attemptId && byAttempt.has(attemptId)) {
      if (!seenAttempts.has(attemptId)) merged.push(byAttempt.get(attemptId));
      seenAttempts.add(attemptId);
      byAttempt.delete(attemptId);
      continue;
    }
    const pending = normalizePendingProgressEntry(entry, profileId);
    if (!pending || seenAttempts.has(pending.a)) continue;
    merged.push(pending);
    seenAttempts.add(pending.a);
  }
  for (const entry of byAttempt.values()) {
    if (!seenAttempts.has(entry.a)) merged.push(entry);
  }
  merged.sort((left, right) => left.t - right.t);
  let bounded = merged.slice(-1500);
  while (bounded.length > 1 && Buffer.byteLength(JSON.stringify(bounded), 'utf8') > MAX_STARS_DOCUMENT_BYTES) {
    bounded = bounded.slice(1);
  }
  return bounded;
}
async function loadServerProgress(sql, principal) {
  const rows = await sql`
    select
      a.attempt_id, a.operation_id, a.quiz_id, a.outcome, a.created_at,
      coalesce(q.title, c.title) as title,
      coalesce(q.subject, c.subject) as subject,
      coalesce(q.level, c.level) as level,
      coalesce(q.chapter_id, c.chapter_id) as chapter_id,
      coalesce(q.quiz_type, c.quiz_type) as quiz_type,
      coalesce(r.stars, 0) as stars,
      coalesce(r.new_record, false) as new_record
    from flamquiz.attempts a
    left join flamquiz.quiz_versions q
      on a.quiz_id not like 'catalogue-%'
      and q.family_id = a.family_id
      and q.profile_id = a.profile_id
      and q.quiz_id = a.quiz_id
      and q.quiz_version = a.quiz_version
    left join flamquiz.catalogue_quiz_authorizations c
      on a.quiz_id like 'catalogue-%'
      and c.quiz_id = a.quiz_id
      and c.quiz_version = a.quiz_version
    left join flamquiz.reward_events r
      on r.family_id = a.family_id
      and r.profile_id = a.profile_id
      and r.attempt_id = a.attempt_id
    where a.family_id = ${principal.familyId} and a.profile_id = ${principal.profileId}
    order by a.created_at, a.attempt_id
  `;
  return serverProgressLog(rows, principal.profileId);
}

export async function listProfileDocuments(sql, principal) {
  const [rows, aggregateRows, bestRows, authoritativeLog] = await Promise.all([
    sql`
      select document_id, revision, payload, payload_hash, updated_at
      from flamquiz.profile_documents
      where family_id = ${principal.familyId} and profile_id = ${principal.profileId}
      order by document_id
    `,
    sql`
      select projection from flamquiz.profile_aggregates
      where family_id = ${principal.familyId} and profile_id = ${principal.profileId}
    `,
    sql`
      select a.quiz_id, max((a.outcome->>'earnedPoints')::integer) as best
      from flamquiz.attempts a
      left join flamquiz.quiz_versions q
        on a.quiz_id not like 'catalogue-%'
        and q.family_id = a.family_id
        and q.profile_id = a.profile_id
        and q.quiz_id = a.quiz_id
        and q.quiz_version = a.quiz_version
      left join flamquiz.catalogue_quiz_authorizations c
        on a.quiz_id like 'catalogue-%'
        and c.quiz_id = a.quiz_id
        and c.quiz_version = a.quiz_version
      where a.family_id = ${principal.familyId}
        and a.profile_id = ${principal.profileId}
        and coalesce((q.reward->>'bonus')::boolean, (c.reward->>'bonus')::boolean, false) = false
      group by a.quiz_id
    `,
    loadServerProgress(sql, principal)
  ]);
  const starsTotal = Number(aggregateRows[0]?.projection?.starsTotal ?? 0);
  const bestByQuiz = new Map(bestRows.map(row => [row.quiz_id, row.best === null ? null : Number(row.best)]));
  const documents = rows.map(row => {
    let payload = row.payload;
    if (row.document_id === 'etoiles') {
      payload = {
        ...payload,
        total: starsTotal,
        log: mergeProgressLog(payload.log, authoritativeLog, principal.profileId)
      };
    } else if (Array.isArray(payload?.questions) && Object.hasOwn(payload, 'best')) {
      const quizId = typeof payload.quizId === 'string' ? payload.quizId : row.document_id;
      payload = { ...payload, best: bestByQuiz.get(quizId) ?? null };
    }
    return {
      id: row.document_id,
      revision: revisionFromDatabase(row.revision),
      payload,
      payloadHash: createHash('sha256').update(JSON.stringify(canonical(payload))).digest('hex'),
      updatedAt: row.updated_at instanceof Date ? row.updated_at.toISOString() : new Date(row.updated_at).toISOString()
    };
  });
  if (authoritativeLog.length && !documents.some(document => document.id === 'etoiles')) {
    const payload = { id: 'etoiles', total: starsTotal, log: authoritativeLog };
    documents.push({
      id: 'etoiles',
      revision: 0,
      payload,
      payloadHash: createHash('sha256').update(JSON.stringify(canonical(payload))).digest('hex'),
      updatedAt: new Date(authoritativeLog[authoritativeLog.length - 1].t).toISOString()
    });
  }
  return documents;
}

export async function putProfileDocument(sql, principal, documentId, body) {
  assert(body && typeof body === 'object' && !Array.isArray(body), 400, 'INVALID_OPERATION', 'request body is invalid');
  const baseRevision = revisionFromClient(body.baseRevision);
  let { payload, hash } = normalizeDocument(documentId, body.data);
  if (hasRevisionResourceContract(payload)) {
    assert(payload.profileId === undefined || payload.profileId === principal.profileId,
      403, 'REVISION_PROFILE_FORBIDDEN', 'revision resource document belongs to another profile');
  }
  const officialCopy = documentId.startsWith('catalogue-') || payload.contentScope === 'official'
    || (documentId !== 'session-quiz' && typeof payload.quizId === 'string' && payload.quizId.startsWith('catalogue-'));
  assert(!officialCopy, 403, 'CATALOGUE_IDENTITY_RESERVED',
    'official catalogue content cannot be copied into a private profile document');
  return await sql.begin(async tx => {
    await lockActiveSession(tx, principal);
    if (Object.hasOwn(payload, 'generationId')) {
      // Ces deux champs appartiennent à l'enveloppe runtime, pas au document persistant.
      delete payload.documentRevision;
      delete payload.generationStatus;
      const generationId = payload.generationId;
      assert(typeof generationId === 'string' && /^[A-Za-z0-9._:-]{1,128}$/.test(generationId),
        409, 'AI_GENERATION_RESULT_UNAVAILABLE', 'AI generation identity is invalid');
      const generationRows = await tx`
        select status, document_id, quiz_id, quiz_version, document_content_hash
        from flamquiz.ai_generations
        where family_id = ${principal.familyId}
          and profile_id = ${principal.profileId}
          and generation_id = ${generationId}
        for update
      `;
      const generation = generationRows[0];
      const immutableJson = JSON.stringify(canonical(generationContent(payload)));
      const immutableHash = createHash('sha256').update(immutableJson).digest('hex');
      assert(generation && generation.status === 'completed'
        && generation.document_id === documentId
        && generation.quiz_id === payload.quizId
        && generation.quiz_version === payload.quizVersion
        && typeof generation.document_content_hash === 'string'
        && /^[a-f0-9]{64}$/.test(generation.document_content_hash)
        && immutableHash === generation.document_content_hash,
      409, 'AI_GENERATION_RESULT_UNAVAILABLE',
      'AI quiz document differs from its immutable completed generation content');
    }
    const aggregateRows = await tx`
      select profile_id, projection from flamquiz.profile_aggregates
      where family_id = ${principal.familyId} and profile_id = ${principal.profileId}
      for update
    `;
    assert(aggregateRows[0], 404, 'PROFILE_NOT_FOUND', 'profile aggregate not found');
    if (documentId === 'etoiles') {
      const authoritativeLog = await loadServerProgress(tx, principal);
      payload = {
        ...payload,
        total: Number(aggregateRows[0].projection?.starsTotal ?? 0),
        log: mergeProgressLog(payload.log, authoritativeLog, principal.profileId)
      };
    } else if (Array.isArray(payload.questions) && Object.hasOwn(payload, 'best')) {
      const quizId = typeof payload.quizId === 'string' ? payload.quizId : documentId;
      const bestRows = await tx`
        select max((a.outcome->>'earnedPoints')::integer) as best
        from flamquiz.attempts a
        left join flamquiz.quiz_versions q
          on a.quiz_id not like 'catalogue-%'
          and q.family_id = a.family_id
          and q.profile_id = a.profile_id
          and q.quiz_id = a.quiz_id
          and q.quiz_version = a.quiz_version
        left join flamquiz.catalogue_quiz_authorizations c
          on a.quiz_id like 'catalogue-%'
          and c.quiz_id = a.quiz_id
          and c.quiz_version = a.quiz_version
        where a.family_id = ${principal.familyId}
          and a.profile_id = ${principal.profileId}
          and a.quiz_id = ${quizId}
          and coalesce((q.reward->>'bonus')::boolean, (c.reward->>'bonus')::boolean, false) = false
      `;
      payload = { ...payload, best: bestRows[0].best === null ? null : Number(bestRows[0].best) };
    }
    const canonicalJson = JSON.stringify(canonical(payload));
    const documentLimit = documentId === 'etoiles' ? MAX_STARS_DOCUMENT_BYTES : MAX_DOCUMENT_BYTES;
    assert(Buffer.byteLength(canonicalJson, 'utf8') <= documentLimit, 413, 'DOCUMENT_TOO_LARGE', 'profile document exceeds size limit');
    hash = createHash('sha256').update(canonicalJson).digest('hex');
    const currentRows = await tx`
      select revision, payload, payload_hash, octet_length(payload::text) as payload_bytes from flamquiz.profile_documents
      where family_id = ${principal.familyId}
        and profile_id = ${principal.profileId}
        and document_id = ${documentId}
      for update
    `;
    if (currentRows[0] && (hasRevisionResourceContract(currentRows[0].payload) || hasRevisionResourceContract(payload))) {
      assert(JSON.stringify(canonical(revisionResourceContent(payload))) === JSON.stringify(canonical(revisionResourceContent(currentRows[0].payload))),
        409, 'REVISION_DOCUMENT_IMMUTABLE', 'revision resource content is immutable; only best may change');
    }
    const current = currentRows[0] ? revisionFromDatabase(currentRows[0].revision) : 0;
    const totalRows = await tx`
      select coalesce(sum(octet_length(payload::text)), 0) as total_bytes
      from flamquiz.profile_documents
      where family_id = ${principal.familyId} and profile_id = ${principal.profileId}
    `;
    const totalBytes = Number(totalRows[0]?.total_bytes || 0);
    const previousBytes = Number(currentRows[0]?.payload_bytes || 0);
    const nextBytes = Buffer.byteLength(canonicalJson, 'utf8');
    assert(totalBytes - previousBytes + nextBytes <= MAX_PROFILE_DOCUMENT_BYTES, 413, 'PROFILE_STORAGE_LIMIT', 'profile document storage limit reached');
    if (current !== baseRevision) {
      throw new HttpError(409, 'DOCUMENT_REVISION_CONFLICT', 'profile document changed on another device', {
        details: { documentId, baseRevision, currentRevision: current }
      });
    }
    assert(current < Number.MAX_SAFE_INTEGER, 507, 'REVISION_EXHAUSTED', 'document revision limit reached');
    const next = current + 1;
    if (current === 0) {
      await tx`
        insert into flamquiz.profile_documents(family_id, profile_id, document_id, revision, payload, payload_hash)
        values (${principal.familyId}, ${principal.profileId}, ${documentId}, ${next}, ${payload}, ${hash})
      `;
    } else {
      const updated = await tx`
        update flamquiz.profile_documents
        set revision = ${next}, payload = ${payload}, payload_hash = ${hash}, updated_at = now()
        where family_id = ${principal.familyId}
          and profile_id = ${principal.profileId}
          and document_id = ${documentId}
          and revision = ${current}
        returning revision
      `;
      assert(updated.length === 1, 409, 'DOCUMENT_REVISION_CONFLICT', 'profile document changed during save');
    }
    return { id: documentId, revision: next, payloadHash: hash };
  });
}

import { createHash } from 'node:crypto';
import { revisionFromClient, revisionFromDatabase } from './db.js';
import { assert, HttpError } from './http.js';
import { lockActiveSession } from './auth.js';

const ID = /^[A-Za-z0-9_-]{1,128}$/;
const MAX_DOCUMENT_BYTES = 48 * 1024;
const MAX_PROFILE_DOCUMENT_BYTES = 200 * 1024;

function canonical(value) {
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(canonical);
  const output = {};
  for (const key of Object.keys(value).sort()) output[key] = canonical(value[key]);
  return output;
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
  assert(Buffer.byteLength(json, 'utf8') <= MAX_DOCUMENT_BYTES, 413, 'DOCUMENT_TOO_LARGE', 'profile document exceeds size limit');
  return { payload: JSON.parse(json), hash: createHash('sha256').update(json).digest('hex') };
}

export async function listProfileDocuments(sql, principal) {
  const [rows, aggregateRows, bestRows] = await Promise.all([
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
      select quiz_id, max((outcome->>'earnedPoints')::integer) as best
      from flamquiz.attempts
      where family_id = ${principal.familyId} and profile_id = ${principal.profileId}
      group by quiz_id
    `
  ]);
  const starsTotal = Number(aggregateRows[0]?.projection?.starsTotal ?? 0);
  const bestByQuiz = new Map(bestRows.map(row => [row.quiz_id, row.best === null ? null : Number(row.best)]));
  return rows.map(row => {
    let payload = row.payload;
    if (row.document_id === 'etoiles') {
      payload = { ...payload, total: starsTotal };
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
}

export async function putProfileDocument(sql, principal, documentId, body) {
  assert(body && typeof body === 'object' && !Array.isArray(body), 400, 'INVALID_OPERATION', 'request body is invalid');
  const baseRevision = revisionFromClient(body.baseRevision);
  let { payload, hash } = normalizeDocument(documentId, body.data);
  return await sql.begin(async tx => {
    await lockActiveSession(tx, principal);
    const aggregateRows = await tx`
      select profile_id, projection from flamquiz.profile_aggregates
      where family_id = ${principal.familyId} and profile_id = ${principal.profileId}
      for update
    `;
    assert(aggregateRows[0], 404, 'PROFILE_NOT_FOUND', 'profile aggregate not found');
    if (documentId === 'etoiles') {
      payload = { ...payload, total: Number(aggregateRows[0].projection?.starsTotal ?? 0) };
    } else if (Array.isArray(payload.questions) && Object.hasOwn(payload, 'best')) {
      const quizId = typeof payload.quizId === 'string' ? payload.quizId : documentId;
      const bestRows = await tx`
        select max((outcome->>'earnedPoints')::integer) as best
        from flamquiz.attempts
        where family_id = ${principal.familyId}
          and profile_id = ${principal.profileId}
          and quiz_id = ${quizId}
      `;
      payload = { ...payload, best: bestRows[0].best === null ? null : Number(bestRows[0].best) };
    }
    const canonicalJson = JSON.stringify(canonical(payload));
    assert(Buffer.byteLength(canonicalJson, 'utf8') <= MAX_DOCUMENT_BYTES, 413, 'DOCUMENT_TOO_LARGE', 'profile document exceeds size limit');
    hash = createHash('sha256').update(canonicalJson).digest('hex');
    const currentRows = await tx`
      select revision, payload_hash, octet_length(payload::text) as payload_bytes from flamquiz.profile_documents
      where family_id = ${principal.familyId}
        and profile_id = ${principal.profileId}
        and document_id = ${documentId}
      for update
    `;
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

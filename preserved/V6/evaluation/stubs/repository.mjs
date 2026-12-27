import { all, first, timestamp } from './d1.mjs';

export function createRepository(db) {
  return {
    async listDocuments(profileId) {
      const rows = await all(db, 'SELECT id, payload FROM quizzes WHERE profile_id = ? ORDER BY id', [profileId]);
      return rows.map((row) => ({ ...JSON.parse(row.payload), id: row.id }));
    },
    async saveDocumentOperation(profileId, document, operationKey) {
      const existing = await first(db, 'SELECT response FROM document_operations WHERE profile_id = ? AND operation_key = ?', [profileId, operationKey]);
      if (existing) return JSON.parse(existing.response);
      const now = timestamp();
      const response = { ok: true, document };
      await db.batch([
        db.prepare(
          `INSERT INTO document_operations
           (profile_id, operation_key, document_id, request_hash, response, created_at)
           VALUES (?, ?, ?, ?, ?, ?)`
        ).bind(profileId, operationKey, document.id, 'm152-simulation', JSON.stringify(response), now),
        db.prepare(
          `INSERT INTO quizzes (id, profile_id, payload, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?)
           ON CONFLICT(profile_id, id) DO UPDATE SET payload = excluded.payload, updated_at = excluded.updated_at`
        ).bind(document.id, profileId, JSON.stringify(document), now, now)
      ]);
      return response;
    }
  };
}

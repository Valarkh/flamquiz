// M160 — pause/reprise durable d'un quiz lors d'un changement de profil (DEC-032, arbitrage 5).
// L'état est capturé avec le profil d'origine et n'est jamais réattribué à un autre profil.
// Copie locale immédiate (hors ligne) + document profil « session-quiz » synchronisé (M153/M157).

export const QUIZ_SESSION_DOCUMENT_ID = "session-quiz";

export function createQuizSessionStore({ runtime, profileId, storage }) {
  if (!runtime || typeof profileId !== "string" || !profileId) throw new TypeError("runtime and profileId are required");
  if (!storage || typeof storage.get !== "function" || typeof storage.set !== "function") throw new TypeError("storage adapter is required");
  const key = `flamquiz.quiz-session.v1.${profileId}`;

  async function readLocal() {
    try {
      const raw = await storage.get(key);
      return raw ? JSON.parse(typeof raw === "string" ? raw : JSON.stringify(raw)) : null;
    } catch { return null; }
  }

  async function putRemote(payload, baseRevision) {
    const response = await runtime.putProfileDocument(profileId, QUIZ_SESSION_DOCUMENT_ID, payload, baseRevision);
    return response;
  }

  return Object.freeze({
    async pause(state) {
      // Capture définitive du profil d'origine pour cette opération.
      const captured = { id: QUIZ_SESSION_DOCUMENT_ID, ...state, profileId, pausedAt: new Date().toISOString() };
      await storage.set(key, JSON.stringify(captured));
      try {
        const docs = await runtime.getProfileDocuments(profileId);
        const existing = (docs.documents || []).find(document => document.id === QUIZ_SESSION_DOCUMENT_ID);
        try {
          await putRemote(captured, existing?.revision || 0);
        } catch (error) {
          if (error?.code !== "DOCUMENT_REVISION_CONFLICT") throw error;
          const latest = await runtime.getProfileDocuments(profileId);
          const current = (latest.documents || []).find(document => document.id === QUIZ_SESSION_DOCUMENT_ID);
          await putRemote(captured, current?.revision || 0);
        }
      } catch (error) {
        if (error?.code !== "NETWORK_UNAVAILABLE") throw error;
        // Hors ligne : la copie locale datée fait foi jusqu'à la prochaine synchronisation.
      }
      return captured;
    },

    async resume() {
      let remote = null;
      try {
        const docs = await runtime.getProfileDocuments(profileId);
        remote = (docs.documents || []).find(document => document.id === QUIZ_SESSION_DOCUMENT_ID)?.payload || null;
      } catch (error) {
        if (error?.code !== "NETWORK_UNAVAILABLE") throw error;
      }
      const local = await readLocal();
      const candidate = remote || local;
      if (!candidate) return null;
      // Jamais de réattribution : un état d'un autre profil est refusé.
      if (candidate.profileId !== profileId) {
        const error = new Error("paused quiz belongs to another profile");
        error.code = "QUIZ_SESSION_FOREIGN_PROFILE";
        throw error;
      }
      if (remote) await storage.set(key, JSON.stringify(remote));
      return candidate;
    },

    async clear() {
      await storage.set(key, null);
      try {
        const docs = await runtime.getProfileDocuments(profileId);
        const existing = (docs.documents || []).find(document => document.id === QUIZ_SESSION_DOCUMENT_ID);
        if (existing) {
          await runtime.putProfileDocument(profileId, QUIZ_SESSION_DOCUMENT_ID, { id: QUIZ_SESSION_DOCUMENT_ID, profileId, clearedAt: new Date().toISOString() }, existing.revision);
        }
      } catch (error) {
        if (error?.code !== "NETWORK_UNAVAILABLE") throw error;
      }
    }
  });
}

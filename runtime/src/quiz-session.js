// M160 — pause/reprise durable d'un quiz lors d'un changement de profil (DEC-032, arbitrage 5).
// M164 — sauvegarde continue au fil du quiz, reprise fidèle de la question et des réponses.
// L'état est capturé avec le profil d'origine et n'est jamais réattribué à un autre profil.
// Copie locale immédiate (hors ligne) + document profil « session-quiz » synchronisé (M153/M157).
// Les écritures sont sérialisées (une file par store) pour éviter les courses CAS ;
// une session distante strictement plus récente n'est jamais écrasée par une copie plus ancienne ;
// une session supprimée (cleared) ne ressuscite pas après synchronisation.

import { sessionStamp, isClearedSession } from "./session-protocol.js";
import { isProfileDeletedLocally } from "./profile-deletion.js";

export const QUIZ_SESSION_DOCUMENT_ID = "session-quiz";

export function createQuizSessionStore({
  runtime, profileId, storage, familyId = null, deletionStorage = globalThis.localStorage, onProfileDeleted = null
}) {
  if (!runtime || typeof profileId !== "string" || !profileId) throw new TypeError("runtime and profileId are required");
  if (!storage || typeof storage.get !== "function" || typeof storage.set !== "function") throw new TypeError("storage adapter is required");
  const key = `flamquiz.quiz-session.v1.${profileId}`;
  let queue = Promise.resolve();

  function deletedLocally() {
    return familyId ? isProfileDeletedLocally(deletionStorage, familyId, profileId) : false;
  }

  function assertProfileNotDeleted() {
    if (!deletedLocally()) return;
    const error = new Error("profile was deleted by a parent");
    error.code = "PROFILE_DELETED";
    throw error;
  }

  async function guardedCall(operation) {
    assertProfileNotDeleted();
    const result = await operation();
    assertProfileNotDeleted();
    return result;
  }

  const guardedStorage = Object.freeze({
    get: key => guardedCall(() => storage.get(key)),
    set: (key, value) => guardedCall(() => storage.set(key, value))
  });
  const guardedRuntime = Object.freeze({
    getProfileDocuments: () => guardedCall(() => runtime.getProfileDocuments(profileId)),
    putProfileDocument: (payload, baseRevision) => guardedCall(() =>
      runtime.putProfileDocument(profileId, QUIZ_SESSION_DOCUMENT_ID, payload, baseRevision))
  });

  function enqueue(operation) {
    const run = queue.then(async () => {
      try {
        assertProfileNotDeleted();
        const result = await operation();
        assertProfileNotDeleted();
        return result;
      } catch (error) {
        if (deletedLocally() || error?.code === "PROFILE_DELETED") {
          try { await onProfileDeleted?.(profileId); } catch {}
        }
        throw error;
      }
    });
    queue = run.then(() => undefined, () => undefined);
    return run;
  }

  async function readLocal() {
    try {
      const raw = await guardedStorage.get(key);
      return raw ? JSON.parse(typeof raw === "string" ? raw : JSON.stringify(raw)) : null;
    } catch (error) {
      if (error?.code === "PROFILE_DELETED") throw error;
      return null;
    }
  }

  async function readRemote() {
    const docs = await guardedRuntime.getProfileDocuments();
    const document = (docs.documents || []).find(candidate => candidate.id === QUIZ_SESSION_DOCUMENT_ID);
    return { payload: document?.payload || null, revision: document?.revision || 0 };
  }

  async function putRemote(payload, baseRevision) {
    return await guardedRuntime.putProfileDocument(payload, baseRevision);
  }

  function assertOwnership(candidate) {
    if (candidate && candidate.profileId !== undefined && candidate.profileId !== profileId) {
      const error = new Error("paused quiz belongs to another profile");
      error.code = "QUIZ_SESSION_FOREIGN_PROFILE";
      throw error;
    }
  }

  async function synchronizeWithCas(candidate, compare, compareFirstAttempt = compare) {
    let lastConflict = null;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      let existing;
      try {
        existing = await readRemote();
      } catch (error) {
        if (error?.code === "NETWORK_UNAVAILABLE") return { payload: candidate, synchronized: false };
        throw error;
      }
      assertOwnership(existing.payload);
      const compareAttempt = attempt === 0 ? compareFirstAttempt : compare;
      const current = compareAttempt(existing.payload, candidate);
      if (current) return { payload: current, synchronized: true };
      try {
        await putRemote(candidate, existing.revision);
        return { payload: candidate, synchronized: true };
      } catch (error) {
        if (error?.code === "NETWORK_UNAVAILABLE") return { payload: candidate, synchronized: false };
        if (error?.code !== "DOCUMENT_REVISION_CONFLICT") throw error;
        lastConflict = error;
      }
    }
    throw lastConflict;
  }

  function compareActive(existing, candidate) {
    if (existing && sessionStamp(existing) >= sessionStamp(candidate)) return existing;
    return null;
  }

  function compareCleared(existing, marker) {
    if (!existing || isClearedSession(existing)) return existing || marker;
    if (sessionStamp(existing) > sessionStamp(marker)) return existing;
    return null;
  }

  return Object.freeze({
    async pause(state) {
      return await enqueue(async () => {
        // Vérifier le propriétaire AVANT d'ajouter le profileId du store :
        // sinon un state étranger serait silencieusement réattribué au profil courant.
        assertOwnership(state);
        // Capture définitive du profil d'origine pour cette opération.
        const now = new Date().toISOString();
        const captured = {
          id: QUIZ_SESSION_DOCUMENT_ID, ...state, profileId,
          status: state?.status || "active",
          pausedAt: now, updatedAt: now
        };
        assertOwnership(captured);
        await guardedStorage.set(key, JSON.stringify(captured));
        try {
          const existing = await readRemote();
          assertOwnership(existing.payload);
          // Une session distante strictement plus récente ne doit pas être écrasée.
          if (existing.payload && !isClearedSession(existing.payload)
              && sessionStamp(existing.payload) > sessionStamp(captured)) {
            return existing.payload;
          }
          try {
            await putRemote(captured, existing.revision);
          } catch (error) {
            if (error?.code !== "DOCUMENT_REVISION_CONFLICT") throw error;
            const latest = await readRemote();
            assertOwnership(latest.payload);
            if (latest.payload && !isClearedSession(latest.payload)
                && sessionStamp(latest.payload) > sessionStamp(captured)) {
              return latest.payload;
            }
            await putRemote(captured, latest.revision);
          }
        } catch (error) {
          if (error?.code !== "NETWORK_UNAVAILABLE") throw error;
          // Hors ligne : la copie locale datée fait foi jusqu'à la prochaine synchronisation.
        }
        return captured;
      });
    },

    async resume() {
      return await enqueue(async () => {
        let remote = null;
        try {
          const current = await readRemote();
          remote = current.payload;
          assertOwnership(remote);
        } catch (error) {
          if (error?.code !== "NETWORK_UNAVAILABLE") throw error;
        }
        const local = await readLocal();
        assertOwnership(local);
        const candidates = [remote, local].filter(Boolean);
        if (candidates.length === 0) return null;
        // La copie la plus récente fait foi, à égalité le distant.
        const latest = candidates.reduce((best, candidate) =>
          sessionStamp(candidate) > sessionStamp(best) ? candidate : best, remote || local);
        // Une session supprimée ne ressuscite pas : on purge la copie locale et on ne propose rien.
        if (isClearedSession(latest)) {
          // M169 — une session terminée HORS LIGNE n'a pas pu pousser son marqueur « cleared »
          // (clear() tolère NETWORK_UNAVAILABLE) : sans propagation, le document distant
          // resterait « active » et la session terminée ressusciterait sur un autre appareil
          // (avec un risque de double complétion). On propage donc le marqueur dès qu'un
          // resume() aboutit en ligne, SANS jamais écraser une session distante plus récente
          // qui ne serait pas cleared (règle de fraîcheur existante, CAS préservé).
          const result = isClearedSession(remote)
            ? { payload: remote, synchronized: true }
            : await synchronizeWithCas(latest, compareCleared);
          if (!isClearedSession(result.payload)) {
            await guardedStorage.set(key, JSON.stringify(result.payload));
            return result.payload;
          }
          if (result.synchronized) await guardedStorage.set(key, null);
          return null;
        }
        // Resynchronisation : une copie locale plus récente est repoussée vers le serveur.
        if (latest === local && (!remote || sessionStamp(local) > sessionStamp(remote))) {
          const result = await synchronizeWithCas(local, compareActive);
          if (isClearedSession(result.payload)) {
            if (result.synchronized) await guardedStorage.set(key, null);
            return null;
          }
          if (result.payload !== local) await guardedStorage.set(key, JSON.stringify(result.payload));
          return result.payload;
        }
        if (latest === remote) await guardedStorage.set(key, JSON.stringify(remote));
        return latest;
      });
    },

    async clear() {
      return await enqueue(async () => {
        const now = new Date().toISOString();
        const marker = { id: QUIZ_SESSION_DOCUMENT_ID, profileId, status: "cleared", clearedAt: now, updatedAt: now };
        // Marqueur local « cleared » : une session terminée hors ligne ne ressuscite pas au rechargement.
        await guardedStorage.set(key, JSON.stringify(marker));
        // Une session distante strictement plus récente peut être en cours sur un autre appareil :
        // elle est conservée dès la première lecture, pas seulement après un conflit CAS.
        const result = await synchronizeWithCas(marker, compareCleared);
        if (!isClearedSession(result.payload)) await guardedStorage.set(key, JSON.stringify(result.payload));
        return result.payload;
      });
    }
  });
}

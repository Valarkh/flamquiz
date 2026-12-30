import { validateSnapshot as validateM153Snapshot } from "../../prototype-local/m153-quiz-completion/src/model.js";

// M165.1.1 — garde de cohérence des révisions de snapshots (DEC-035).
// Un snapshot plus ancien ne doit jamais remplacer un plus récent ; à révision identique,
// seul un contenu identique (même payloadHash) est acceptable, sinon c'est un conflit.

export function resolveSnapshotApplication(current, next) {
  if (!next || typeof next !== "object" || !Number.isSafeInteger(next.revision) || next.revision < 0) {
    return { apply: false, reason: "invalid" };
  }
  if (!current || typeof current !== "object") return { apply: true, reason: "initial" };
  if (!Number.isSafeInteger(current.revision)) return { apply: true, reason: "initial" };
  if (next.revision > current.revision) return { apply: true, reason: "newer" };
  if (next.revision < current.revision) return { apply: false, reason: "stale" };
  if (next.payloadHash === current.payloadHash) return { apply: false, reason: "identical" };
  return { apply: false, reason: "conflict" };
}

export function snapshotGuardError(decision) {
  const error = new Error("Snapshot conflict at identical revision");
  error.code = "SNAPSHOT_CONFLICT";
  error.decision = decision;
  return error;
}

export async function validateServerSnapshot(snapshot, expectedScope, cryptoImpl = globalThis.crypto) {
  if (!expectedScope || typeof expectedScope.familyId !== "string" || typeof expectedScope.profileId !== "string") {
    const error = new Error("Expected snapshot scope is required");
    error.code = "SNAPSHOT_SCOPE_REQUIRED";
    throw error;
  }
  if (!cryptoImpl?.subtle || typeof cryptoImpl.subtle.digest !== "function") {
    const error = new Error("Secure snapshot verification is unavailable");
    error.code = "CRYPTO_UNAVAILABLE";
    throw error;
  }
  const hashPort = {
    async sha256(value) {
      const digest = await cryptoImpl.subtle.digest("SHA-256", new TextEncoder().encode(value));
      return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
    }
  };
  return validateM153Snapshot(snapshot, expectedScope, hashPort);
}

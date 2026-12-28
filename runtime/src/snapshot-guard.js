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

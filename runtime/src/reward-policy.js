export const BADGE_IDS = Object.freeze([
  "q1", "q10", "q50", "j5", "j30", "p1", "p10", "u1", "u10",
  "s25", "s100", "r1", "r10", "r30", "e3", "em", "ef", "ea", "ex"
]);

export const PEDAGOGICAL_BADGE_IDS = Object.freeze(["e3", "em", "ef", "ea", "ex"]);

export const LEGACY_BADGE_IDS = Object.freeze(
  BADGE_IDS.filter(id => !PEDAGOGICAL_BADGE_IDS.includes(id))
);

export const PEDAGOGICAL_BADGE_THRESHOLDS = Object.freeze([
  Object.freeze(["e3", "explored", 3]),
  Object.freeze(["em", "maths", 10]),
  Object.freeze(["ef", "fr", 7]),
  Object.freeze(["ea", "explored", 33]),
  Object.freeze(["ex", "mastered", 33])
]);

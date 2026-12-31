import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import {
  BADGE_IDS,
  PEDAGOGICAL_BADGE_IDS,
  PEDAGOGICAL_BADGE_THRESHOLDS
} from "../../../runtime/src/reward-policy.js";

const legacy = readFileSync(new URL("../../public/legacy/index.html", import.meta.url), "utf8");
const nativeMain = readFileSync(new URL("../../src/main.js", import.meta.url), "utf8");

function inlineBadges() {
  const start = legacy.indexOf("const BADGES=");
  const end = legacy.indexOf("function explored()", start);
  assert.ok(start >= 0 && end > start);
  const context = {};
  vm.runInNewContext(legacy.slice(start, end) + "\n;globalThis.result={BADGES,PEDAGOGICAL_BADGE_IDS};", context);
  return context.result;
}

test("M176 — le miroir inline conserve exactement les 19 IDs et les cinq seuils pédagogiques", () => {
  const { BADGES, PEDAGOGICAL_BADGE_IDS: inlinePedagogical } = inlineBadges();
  assert.deepEqual(Array.from(BADGES, badge => badge[0]), [...BADGE_IDS]);
  assert.deepEqual([...inlinePedagogical], [...PEDAGOGICAL_BADGE_IDS]);
  const inlineThresholds = JSON.parse(JSON.stringify(BADGES.filter(badge => PEDAGOGICAL_BADGE_IDS.includes(badge[0])).map(badge => [badge[0], badge[4], badge[5]])));
  assert.deepEqual(inlineThresholds, PEDAGOGICAL_BADGE_THRESHOLDS.map(threshold => [...threshold]));
});

test("M176 — les mécanismes de combo, série punitive et récupération de flamme sont absents des parcours enfant", () => {
  const forbidden = [
    "updateCombo(", "showComboAnimation(", "bestCombo", "bonusFlame(", "showFlame(",
    "récupérer ma flamme", "garder ta flamme", "Flamme récupérée", "jours d’affilée",
    "Objectif du jour", "Défi du jour", "Série quotidienne", "serieAnim", "stars.serieVue"
  ];
  for (const value of forbidden) {
    assert.equal(legacy.includes(value), false, value);
    assert.equal(nativeMain.includes(value), false, value);
  }
  assert.equal(nativeMain.includes("data-progression-flame"), false);
});

test("M176 — seules les projections avec acquiredBadges certifié alimentent les badges acquis du jeu", () => {
  const match = legacy.match(/function acquiredBadges\(\)\{([\s\S]*?)\n\}/);
  assert.ok(match);
  assert.match(match[1], /certified\.acquiredBadges/);
  assert.doesNotMatch(match[1], /stars\.badges/);
  assert.match(legacy, /Valeur locale historique — non certifiée/);
  assert.match(legacy, /const hadCertifiedProgression=!!certifiedProgression\(\)/);
});

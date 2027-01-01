import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateCoverage, SCENARIOS } from '../scripts/check-m170-coverage.mjs';

function tapFor(kind, mode) {
  const scenario = SCENARIOS[kind][mode];
  const lines = ['TAP version 13'];
  let index = 1;
  for (const name of scenario.executed) {
    lines.push(`ok ${index} - ${name}`);
    index += 1;
  }
  for (const name of scenario.skipped) {
    lines.push(`ok ${index} - ${name} # SKIP synthetic justification`);
    index += 1;
  }
  const skipped = scenario.skipped.length;
  const passed = scenario.executed.length;
  lines.push(`# tests ${passed + skipped}`);
  lines.push(`# pass ${passed}`);
  lines.push('# fail 0');
  lines.push(`# skipped ${skipped}`);
  return lines.join('\n');
}

test('all complementary M170 scenarios accept their intended executed and skipped tests', () => {
  for (const kind of ['b1-l3', 'b1-e2e']) {
    for (const mode of ['normal', 'autoconfirm']) {
      const result = evaluateCoverage(tapFor(kind, mode), kind, mode);
      assert.equal(result.ok, true, JSON.stringify(result));
      assert.equal(result.summary.skipped, SCENARIOS[kind][mode].skipped.length);
    }
  }
  for (const kind of ['b2-l3', 'b2-e2e']) {
    const result = evaluateCoverage(tapFor(kind, 'normal'), kind, 'normal');
    assert.equal(result.ok, true, JSON.stringify(result));
    assert.equal(result.summary.skipped, 0);
  }
});

test('M170 normal mode fails when the autoconfirmation scenario executes instead of being explicitly skipped', () => {
  const input = tapFor('b1-l3', 'autoconfirm');
  const result = evaluateCoverage(input, 'b1-l3', 'normal');
  assert.equal(result.ok, false);
  assert.ok(result.failures.includes('missing-executed-scenario'));
  assert.ok(result.failures.includes('missing-expected-skip'));
});

test('M170 autoconfirm mode fails when its required scenario remains skipped', () => {
  const input = tapFor('b1-e2e', 'normal');
  const result = evaluateCoverage(input, 'b1-e2e', 'autoconfirm');
  assert.equal(result.ok, false);
  assert.ok(result.failures.includes('missing-executed-scenario'));
});

test('B2 coverage fails on any skip, TAP failure or missing result', () => {
  const skipped = tapFor('b2-l3', 'normal').replace('# skipped 0', '# skipped 1');
  assert.equal(evaluateCoverage(skipped, 'b2-l3', 'normal').ok, false);
  const failed = tapFor('b2-e2e', 'normal').replace('# fail 0', '# fail 1');
  assert.equal(evaluateCoverage(failed, 'b2-e2e', 'normal').ok, false);
  assert.equal(evaluateCoverage('TAP version 13\n# tests 0\n# pass 0\n# fail 0\n# skipped 0', 'b2-l3', 'normal').ok, false);
});

test('coverage evaluation rejects a skip without an explicit justification', () => {
  const input = tapFor('b1-e2e', 'normal').replace('# SKIP synthetic justification', '# SKIP');
  const result = evaluateCoverage(input, 'b1-e2e', 'normal');
  assert.equal(result.ok, false);
  assert.ok(result.failures.includes('missing-skip-justification'));
  assert.equal(result.unjustifiedSkips.length, 1);
});

test('coverage evaluation rejects unknown scenarios', () => {
  assert.throws(() => evaluateCoverage('', 'unknown', 'normal'), /Unknown coverage scenario/);
});

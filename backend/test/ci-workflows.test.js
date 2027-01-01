import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ACTIVE = ['home-native-v1.yml', 'm169-offline-resilience.yml', 'progression-hardening-m171.yml'];

function workflow(name) {
  return readFileSync(fileURLToPath(new URL(`../../.github/workflows/${name}`, import.meta.url)), 'utf8');
}

test('active workflows never use GITHUB_ENV, raw tee or optional proof artifacts', () => {
  for (const name of ACTIVE) {
    const text = workflow(name);
    assert.equal(text.includes('$GITHUB_ENV'), false, name);
    assert.doesNotMatch(text, /\|\s*tee\s+/,
      name);
    assert.equal(text.includes('if-no-files-found: ignore'), false, name);
    assert.match(text, /if-no-files-found: error/, name);
    assert.match(text, /ci-command\.mjs/, name);
    assert.match(text, /ci-log-sanitizer\.mjs --directory/, name);
    assert.doesNotMatch(text, /^\s*(?:if\s+!?\s*)?npx supabase/m, name);
  }
});

test('M169 executes B2 L3 and complementary B1 normal and autoconfirm scenarios', () => {
  const text = workflow('m169-offline-resilience.yml');
  assert.match(text, /tests\/l3\/m170b2\.test\.js/);
  assert.match(text, /m170b1-autoconfirm:/);
  assert.match(text, /B1_AUTOCONFIRM: '1'/);
  assert.ok(text.split('test/integrated/m170b1.e2e.test.js').length - 1 >= 2);
  assert.match(text, /--kind b1-e2e --mode normal/);
  assert.match(text, /--kind b1-e2e --mode autoconfirm/);
  assert.match(text, /--kind b1-l3 --mode autoconfirm/);
  assert.match(text, /--kind b2-l3 --mode normal/);
  assert.match(text, /--kind b2-e2e --mode normal/);
});

test('HOME keeps nine independent integrated results, metadata and a failing aggregate exit', () => {
  const text = workflow('home-native-v1.yml');
  const start = text.indexOf('- name: Integrated M166');
  const end = text.indexOf('- name: Cleanup and collect sanitized proof');
  assert.ok(start >= 0 && end > start);
  const block = text.slice(start, end);
  assert.equal(block.split('ci-command.mjs').length - 1, 9);
  assert.equal(block.split('--metadata').length - 1, 9);
  assert.ok(block.split('|| status=1').length - 1 >= 9);
  assert.match(block, /exit "\$status"/);
  assert.match(text, /--kind b1-l3 --mode normal/);
});

test('all active artifact uploads are unconditional and bound to run identity', () => {
  for (const name of ACTIVE) {
    const text = workflow(name);
    assert.match(text, /actions\/upload-artifact@v4\n\s+if: always\(\)/, name);
    assert.match(text, /\$\{\{ github\.run_id \}\}-\$\{\{ github\.run_attempt \}\}/, name);
    assert.match(text, /CI_HEAD_SHA: \$\{\{ github\.event\.pull_request\.head\.sha \|\| github\.sha \}\}/, name);
    assert.match(text, /CI_MERGE_SHA: \$\{\{ github\.sha \}\}/, name);
  }
});

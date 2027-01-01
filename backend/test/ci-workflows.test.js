import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const LOT_A = ['home-native-v1.yml', 'm169-offline-resilience.yml', 'progression-hardening-m171.yml'];
const LOT_B = [
  'm159-l3-reconstruction.yml',
  'm160-pin-l3.yml',
  'm163-packaging-l3.yml',
  'm164-session-l3.yml',
  'm165-1-1-family-revision-l3.yml',
  'm165-1-fidelity-l3.yml',
  'm165-progression-l3.yml',
  'm166-e2e-integrated.yml',
  'm167-visual.yml',
  'm168-ai-reliability.yml'
];

function workflow(name) {
  return readFileSync(fileURLToPath(new URL(`../../.github/workflows/${name}`, import.meta.url)), 'utf8');
}

function workflowNames() {
  return readdirSync(fileURLToPath(new URL('../../.github/workflows/', import.meta.url)))
    .filter(name => name.endsWith('.yml') || name.endsWith('.yaml'))
    .sort();
}

test('lot A has exclusive PR triggers, protected Supabase output and mandatory SHA-bound artifacts', () => {
  assert.equal(workflowNames().length, 21);
  for (const name of workflowNames()) {
    const text = workflow(name);
    assert.equal(text.includes('pull_request:'), LOT_A.includes(name), name);
    if (!LOT_A.includes(name)) continue;
    assert.equal(text.includes('$GITHUB_ENV'), false, name);
    assert.doesNotMatch(text, /\|\s*tee\s+/, name);
    assert.doesNotMatch(text, /^\s*(?:if\s+!?\s*)?npx supabase/m, name);
    assert.equal(text.includes('if-no-files-found: ignore'), false, name);
    assert.equal(text.includes('if-no-files-found: warn'), false, name);
    assert.match(text, /if-no-files-found: error/, name);
    assert.match(text, /ci-command\.mjs/, name);
    assert.match(text, /ci-log-sanitizer\.mjs --directory/, name);
    assert.match(text, /CI_HEAD_SHA: \$\{\{ github\.event\.pull_request\.head\.sha \|\| github\.sha \}\}/, name);
    assert.match(text, /CI_MERGE_SHA: \$\{\{ github\.sha \}\}/, name);
    assert.match(text, /\$\{\{ github\.run_id \}\}-\$\{\{ github\.run_attempt \}\}/, name);
    assert.match(text, /actions\/upload-artifact@v4\n\s+if: always\(\)/, name);
  }
});

test('HOME and M169 share the protected Supabase environment helper', () => {
  for (const name of ['home-native-v1.yml', 'm169-offline-resilience.yml']) {
    const text = workflow(name);
    assert.match(text, /ci-supabase-env\.mjs/, name);
    assert.match(text, /--env \/tmp\/[^\s]+\.env/, name);
    assert.match(text, /source \/tmp\/[^\s]+\.env/, name);
    assert.doesNotMatch(text, /while IFS='=' read -r name value/, name);
    assert.doesNotMatch(text, />>\s*"?\$GITHUB_ENV/, name);
  }
});

test('HOME preserves its eight integrated scenarios and aggregates every result', () => {
  const text = workflow('home-native-v1.yml');
  const start = text.indexOf('- name: Integrated M166');
  const end = text.indexOf('- name: Cleanup and collect sanitized proof');
  assert.ok(start >= 0 && end > start);
  const block = text.slice(start, end);
  assert.equal(block.split('ci-command.mjs').length - 1, 8);
  assert.equal(block.split('--metadata').length - 1, 8);
  assert.equal(block.split('|| status=1').length - 1, 8);
  assert.match(block, /exit "\$status"/);
  assert.equal(block.includes('m184'), false);
  assert.equal(text.includes('check-m170-coverage'), false);
});

test('M169 preserves its base L3 and three integrated scenarios without later-mission tests', () => {
  const text = workflow('m169-offline-resilience.yml');
  assert.equal(text.includes('m170b1-autoconfirm:'), false);
  assert.equal(text.includes('check-m170-coverage'), false);
  assert.equal(text.includes('m184'), false);
  const integrated = text.slice(text.indexOf('- name: Parcours intégrés'), text.indexOf('- name: Nettoyage garanti'));
  assert.equal(integrated.split('ci-command.mjs').length - 1, 3);
  assert.equal(integrated.split('--metadata').length - 1, 3);
  assert.equal(integrated.split('|| status=1').length - 1, 3);
  for (const name of ['m166', 'm168', 'm169']) {
    assert.match(integrated, new RegExp(`test/integrated/${name}\\.e2e\\.test\\.js`));
  }
  const l3 = text.slice(text.indexOf('- name: Tests L3 réels'), text.indexOf('- name: Installation application'));
  assert.equal(l3.includes('m170b2'), false);
  for (const name of ['m160', 'm163', 'm164', 'm165', 'm165_1', 'm165_1_1', 'm168']) {
    assert.match(l3, new RegExp(`tests/l3/${name}\\.test\\.js`));
  }
});

test('Progression keeps every base boundary test and publishes both job proofs', () => {
  const text = workflow('progression-hardening-m171.yml');
  for (const name of [
    'progression.test.js',
    'progression-calendar.test.js',
    'progression-reward-boundaries.test.js',
    'progression-streak-invariants.test.js',
    'reward-calculation-boundaries.test.js',
    'm176-reward-policy.test.js',
    'lesson-catalogue-integrity.test.js',
    'm182-catalogue-contract.test.js',
    'm182-import-cli.test.js',
    'm182-real-corpus-5e-operations.test.js',
    'm182-real-corpus-5e-fractions-litteral.test.js',
    'm182-real-corpus-5e-relatifs.test.js',
    'm182-real-corpus-5e-relatifs-lot02.test.js',
    'm182-real-corpus-6e.test.js'
  ]) {
    assert.match(text, new RegExp(name.replaceAll('.', '\\.')));
  }
  assert.equal(text.split('actions/upload-artifact@v4').length - 1, 2);
  assert.match(text, /node --test runtime-app\/test\/unit\/runtime-config-generator\.test\.js/);
  assert.match(text, /node --test runtime\/test\/\*\.test\.js/);
});

test('lot B removes raw Supabase environment channels and publishes protected proofs', () => {
  for (const name of LOT_B) {
    const text = workflow(name);
    assert.equal(text.includes('pull_request:'), false, name);
    assert.equal(text.includes('$GITHUB_ENV'), false, name);
    assert.doesNotMatch(text, /\|\s*tee\s+/, name);
    assert.doesNotMatch(text, /^\s*(?:if\s+!?\s*)?npx supabase/m, name);
    assert.doesNotMatch(text, /env:\n\s*run:/, name);
    assert.equal(text.includes('if-no-files-found: ignore'), false, name);
    assert.equal(text.includes('if-no-files-found: warn'), false, name);
    assert.match(text, /if-no-files-found: error/, name);
    assert.match(text, /ci-command\.mjs/, name);
    assert.match(text, /ci-supabase-env\.mjs/, name);
    assert.match(text, /ci-log-sanitizer\.mjs --directory/, name);
    assert.match(text, /CI_HEAD_SHA: \$\{\{ github\.event\.pull_request\.head\.sha \|\| github\.sha \}\}/, name);
    assert.match(text, /CI_MERGE_SHA: \$\{\{ github\.sha \}\}/, name);
    assert.match(text, /\$\{\{ github\.run_id \}\}-\$\{\{ github\.run_attempt \}\}/, name);
    assert.match(text, /actions\/upload-artifact@v4\n\s+if: always\(\)/, name);
  }
});

test('lot B preserves the six historical L3 test selections', () => {
  const expected = new Map([
    ['m160-pin-l3.yml', ['m160']],
    ['m163-packaging-l3.yml', ['m160', 'm163']],
    ['m164-session-l3.yml', ['m160', 'm163', 'm164']],
    ['m165-1-1-family-revision-l3.yml', ['m160', 'm163', 'm164', 'm165', 'm165_1', 'm165_1_1']],
    ['m165-1-fidelity-l3.yml', ['m160', 'm163', 'm164', 'm165', 'm165_1']],
    ['m165-progression-l3.yml', ['m160', 'm163', 'm164', 'm165']]
  ]);
  for (const [name, tests] of expected) {
    const text = workflow(name);
    const command = text.split('-- node --test --test-concurrency=1 ')[1]?.split('\n')[0] || '';
    assert.deepEqual([...command.matchAll(/tests\/l3\/([a-z0-9_]+)\.test\.js/g)].map(match => match[1]), tests, name);
    assert.match(text, /source \/tmp\/[^\s]+-supabase\.env/, name);
  }
});

test('M159 keeps both Chromium repetitions and its real L3 runner', () => {
  const text = workflow('m159-l3-reconstruction.yml');
  assert.equal(text.split('-- npm run test:l2').length - 1, 2);
  assert.match(text, /prototype-local\/m153-quiz-completion\/test\/\*\.test\.js/);
  assert.match(text, /-- npm run test:l3/);
  assert.match(text, /M159_SKIP_STATUS: '1'/);
  assert.match(text, /npx supabase stop --no-backup/);
});

test('M166, M167 and M168 preserve their integrated scenarios and aggregate failures', () => {
  const m166 = workflow('m166-e2e-integrated.yml');
  assert.equal(m166.split('test/integrated/m166.e2e.test.js').length - 1, 1);
  assert.equal(m166.includes('tests/l3/'), false);
  const m167 = workflow('m167-visual.yml');
  assert.equal(m167.split('test/integrated/m166.e2e.test.js').length - 1, 1);
  assert.equal(m167.includes('test/integrated/m168.e2e.test.js'), false);
  const m168 = workflow('m168-ai-reliability.yml');
  assert.equal(m168.split('test/integrated/m166.e2e.test.js').length - 1, 1);
  assert.equal(m168.split('test/integrated/m168.e2e.test.js').length - 1, 1);
  for (const text of [m166, m167, m168]) {
    const integrated = text.slice(text.indexOf('- name: Parcours E2E intégrés réels'), text.indexOf('- name: Nettoyage garanti'));
    assert.match(integrated, /status=0/);
    assert.match(integrated, /\|\| status=1/);
    assert.match(integrated, /exit "\$status"/);
  }
  assert.match(m168, /tests\/l3\/m168\.test\.js/);
  assert.match(m168, /AI_RUNTIME_PROVIDER: 'server'/);
});

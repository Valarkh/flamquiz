import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseTapSummary } from '../scripts/ci-command.mjs';
import { ciContext, sha256 } from '../scripts/ci-log-sanitizer.mjs';

const SCRIPT = fileURLToPath(new URL('../scripts/ci-command.mjs', import.meta.url));

function runCli(root, source, expectedStatus) {
  const raw = join(root, 'raw.log');
  const safe = join(root, 'safe.log');
  const metadata = join(root, 'metadata.json');
  const result = spawnSync(process.execPath, [
    SCRIPT,
    '--raw', raw,
    '--safe', safe,
    '--metadata', metadata,
    '--', process.execPath, '-e', source
  ], {
    encoding: 'utf8',
    env: {
      ...process.env,
      GITHUB_SHA: '5e98303e783e5ba8717c425a2fd782646b51a0ba',
      CI_HEAD_SHA: '',
      CI_MERGE_SHA: '',
      GITHUB_WORKFLOW: 'synthetic-ci',
      GITHUB_RUN_ID: '987654',
      GITHUB_RUN_ATTEMPT: '3'
    }
  });
  assert.equal(result.status, expectedStatus, result.stderr);
  return { result, raw, safe, metadata };
}

test('command runner preserves failure exit codes and publishes only sanitized output and SHA-bound metadata', () => {
  const root = mkdtempSync(join(tmpdir(), 'flamquiz-ci-command-'));
  const secret = 'command-$ecret-%^&*()-value';
  const { result, raw, safe, metadata } = runCli(root, `console.log('diagnostic readable'); console.error('TOKEN=${secret}'); process.exit(7)`, 7);
  assert.match(result.stdout, /diagnostic readable/);
  assert.equal(result.stdout.includes(secret), false);
  assert.equal(result.stderr.includes(secret), false);
  assert.equal(readFileSync(raw, 'utf8').includes(secret), true);
  const safeContent = readFileSync(safe, 'utf8');
  assert.equal(safeContent.includes(secret), false);
  assert.match(safeContent, /TOKEN=<redacted>/);
  assert.equal(statSync(raw).mode & 0o777, 0o600);
  assert.equal(statSync(safe).mode & 0o777, 0o600);
  const proof = JSON.parse(readFileSync(metadata, 'utf8'));
  assert.equal(proof.exitCode, 7);
  assert.equal(proof.sanitized, true);
  assert.equal(proof.ci.headSha, '5e98303e783e5ba8717c425a2fd782646b51a0ba');
  assert.equal(proof.ci.runId, '987654');
  assert.equal(proof.ci.runAttempt, '3');
  assert.equal(proof.output.sha256, sha256(safeContent));
  assert.equal(statSync(metadata).mode & 0o777, 0o600);
});

test('CI context distinguishes the pull request head SHA from the merge SHA', () => {
  const context = ciContext({
    GITHUB_SHA: 'merge-sha',
    CI_HEAD_SHA: 'head-sha',
    CI_MERGE_SHA: 'merge-sha',
    GITHUB_RUN_ID: '123',
    GITHUB_RUN_ATTEMPT: '2'
  });
  assert.equal(context.headSha, 'head-sha');
  assert.equal(context.mergeSha, 'merge-sha');
  assert.equal(context.runId, '123');
  assert.equal(context.runAttempt, '2');
  assert.equal(ciContext({ GITHUB_SHA: 'merge-sha', CI_HEAD_SHA: 'head-sha' }).mergeSha, 'merge-sha');
  assert.equal(ciContext({ GITHUB_SHA: 'push-sha' }).headSha, 'push-sha');
  assert.equal(ciContext({ GITHUB_SHA: 'push-sha' }).mergeSha, null);
});

test('command runner records TAP summaries and returns success only for a successful command', () => {
  const root = mkdtempSync(join(tmpdir(), 'flamquiz-ci-command-tap-'));
  const source = `console.log('ok 1 - synthetic test'); console.log('# tests 1'); console.log('# pass 1'); console.log('# fail 0'); console.log('# skipped 0')`;
  const { result, metadata } = runCli(root, source, 0);
  assert.match(result.stdout, /ok 1 - synthetic test/);
  const proof = JSON.parse(readFileSync(metadata, 'utf8'));
  assert.equal(proof.exitCode, 0);
  assert.deepEqual(proof.tap, { tests: 1, pass: 1, fail: 0, skipped: 0 });
});

test('TAP parser uses the final summary and ignores unrelated text', () => {
  assert.deepEqual(parseTapSummary('# tests 2\n# pass 1\n# fail 1\n# skipped 0\nnoise\n# tests 3\n# pass 3\n# fail 0\n# skipped 0'), {
    tests: 3,
    pass: 3,
    fail: 0,
    skipped: 0
  });
});

test('command runner fails closed for an unavailable executable without printing raw output', () => {
  const root = mkdtempSync(join(tmpdir(), 'flamquiz-ci-command-spawn-'));
  const raw = join(root, 'raw.log');
  const safe = join(root, 'safe.log');
  const result = spawnSync(process.execPath, [SCRIPT, '--raw', raw, '--safe', safe, '--', resolve(root, 'missing-executable')], {
    encoding: 'utf8'
  });
  assert.equal(result.status, 1);
  assert.equal(result.stdout.includes('missing-executable'), false);
  assert.doesNotMatch(result.stderr, /TOKEN=/);
});

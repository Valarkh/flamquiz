import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { mkdir, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = fileURLToPath(new URL('./', import.meta.url));
const originalRoot = fileURLToPath(new URL('../m153-quiz-completion/', import.meta.url));
const artifactsDirectory = join(projectRoot, 'artifacts');
const testDirectory = join(originalRoot, 'test');
const testFiles = (await readdir(testDirectory))
  .filter((name) => name.endsWith('.test.js'))
  .sort()
  .map((name) => join(testDirectory, name));

const result = spawnSync(process.execPath, ['--test', '--test-concurrency=1', ...testFiles], {
  cwd: originalRoot,
  encoding: 'utf8',
  maxBuffer: 16 * 1024 * 1024
});
if (result.error) throw result.error;
await mkdir(artifactsDirectory, { recursive: true });
const tapPath = join(artifactsDirectory, 'l1-results.tap');
await writeFile(tapPath, result.stdout, 'utf8');
if (result.stderr) process.stderr.write(result.stderr);
process.stdout.write(result.stdout);
const digest = createHash('sha256').update(result.stdout).digest('hex');
await writeFile(join(artifactsDirectory, 'l1-SHA256SUMS.txt'), `${digest}  l1-results.tap\n`, 'utf8');
if (result.status !== 0) process.exitCode = result.status ?? 1;
else console.log(`L1 TAP saved: ${tapPath}; SHA-256 ${digest}`);

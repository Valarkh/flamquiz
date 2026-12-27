import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const prototypeRoot = fileURLToPath(new URL('../', import.meta.url));
const repositoryRoot = fileURLToPath(new URL('../../../', import.meta.url));

async function sourceFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const target = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await sourceFiles(target));
    else if (entry.name.endsWith('.js')) files.push(target);
  }
  return files;
}

test('prototype has no runtime dependencies', async () => {
  const manifest = JSON.parse(await readFile(path.join(prototypeRoot, 'package.json'), 'utf8'));
  assert.deepEqual(manifest.dependencies, {});
  assert.deepEqual(manifest.devDependencies, {});
});

test('source implements no password storage, cryptographic primitive or OAuth client secret', async () => {
  const files = await sourceFiles(path.join(prototypeRoot, 'src'));
  const forbidden = /createHash|randomBytes|pbkdf2|scrypt|argon2|crypto\.subtle|passwordHash|client_secret/i;
  for (const file of files) {
    const content = await readFile(file, 'utf8');
    assert.equal(forbidden.test(content), false, file);
  }
});

test('OAuth configuration uses fictitious invalid endpoints only', async () => {
  const content = await readFile(path.join(prototypeRoot, 'src/google-oidc-adapter.js'), 'utf8');
  assert.equal(/accounts\.google\.com|oauth2\.googleapis\.com/.test(content), false);
  const endpoints = content.match(/https:\/\/[^']+/g) ?? [];
  assert.equal(endpoints.length > 0, true);
  for (const endpoint of endpoints) assert.equal(new URL(endpoint).hostname.endsWith('.invalid'), true);
});

test('link and unlink use only the server reauthentication port', async () => {
  const service = await readFile(path.join(prototypeRoot, 'src/identity-service.js'), 'utf8');
  const contracts = await readFile(path.join(prototypeRoot, 'src/contracts.js'), 'utf8');
  assert.equal(/currentProof|LINK_PROOF_REQUIRED/.test(service), false);
  assert.match(service, /reauthenticationProofId/);
  assert.match(service, /this\.reauthentication\.consume/);
  assert.match(contracts, /reauthentication: \['issue', 'consume'\]/);
});

test('existing application files retain their reference SHA-256', async () => {
  const expected = new Map([
    ['FlamQuiz-vivante.html', '1d307b26198b4d37a051655310cdbf035adbbe7ea12c4e475f493759f0b01da2'],
    ['index.html', '2d40e2d2dd7305b132b3267d2b079eec856cdbda97d9f031335db8543c072650'],
    ['sw.js', 'b19681fb48026efd07acbbeb396609bd6f6d39b51cc4f371d2fe4a6585f45c69'],
    ['_headers', '9beb987a862488deda774047fd492daca24fb70e6cd6f1fa5d9751d380404f66']
  ]);
  for (const [name, hash] of expected) {
    const content = await readFile(path.join(repositoryRoot, name));
    assert.equal(createHash('sha256').update(content).digest('hex'), hash, name);
  }
});

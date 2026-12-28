import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';

const sourceDirectory = new URL('../src/', import.meta.url);
const sourceFiles = readdirSync(sourceDirectory).filter((name) => name.endsWith('.js'));

test('HTML actif reste identique à la référence validée par le propriétaire', () => {
  const html = readFileSync(new URL('../../../FlamQuiz-vivante.html', import.meta.url));
  assert.equal(html.length, 227924);
  assert.equal(createHash('sha256').update(html).digest('hex'), '1d307b26198b4d37a051655310cdbf035adbbe7ea12c4e475f493759f0b01da2');
});

test('noyau sans appel réseau ni API de stockage navigateur', () => {
  for (const name of sourceFiles) {
    const source = readFileSync(new URL(name, sourceDirectory), 'utf8');
    assert.equal(/\bfetch\s*\(/.test(source), false, name);
    assert.equal(/localStorage|indexedDB|XMLHttpRequest|WebSocket/.test(source), false, name);
  }
});

test('aucune dépendance externe et aucune clé de réponse dans le noyau local', () => {
  for (const name of sourceFiles) {
    const source = readFileSync(new URL(name, sourceDirectory), 'utf8');
    for (const match of source.matchAll(/from\s+['"]([^'"]+)['"]/g)) {
      assert.equal(match[1].startsWith('.') || match[1] === 'node:crypto', true, `${name}: ${match[1]}`);
    }
  }
  const offline = readFileSync(new URL('offline-core.js', sourceDirectory), 'utf8');
  assert.equal(offline.includes('correctChoiceId'), false);
  assert.equal(offline.includes('starsTotal'), false);
});

test('aucun format de secret réel dans les sources et fixtures', () => {
  const directories = [new URL('../src/', import.meta.url), new URL('../test/', import.meta.url)];
  for (const directory of directories) {
    for (const name of readdirSync(directory)) {
      if (!/\.(?:js|mjs|ts)$/.test(name)) continue;
      const source = readFileSync(new URL(name, directory), 'utf8');
      assert.equal(/AIza[0-9A-Za-z_-]{20,}|ghp_[0-9A-Za-z]{20,}|github_pat_[0-9A-Za-z_]{20,}|-----BEGIN [A-Z ]*PRIVATE KEY-----|client_secret\s*[:=]/i.test(source), false, name);
    }
  }
});

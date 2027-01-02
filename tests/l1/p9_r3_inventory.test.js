import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { FLAMQUIZ_TABLES, TABLE_SCOPES, fingerprint, fingerprintRows } from '../p9-r3/schema.mjs';

async function migrationSql() {
  const directory = new URL('../../backend/supabase/migrations/', import.meta.url);
  const files = (await readdir(directory)).filter(name => name.endsWith('.sql')).sort();
  return (await Promise.all(files.map(name => readFile(new URL(name, directory), 'utf8')))).join('\n');
}

test('P9-R3 L1 — le manifeste couvre toutes les tables flamquiz créées par les migrations', async () => {
  const sql = await migrationSql();
  const created = [...sql.matchAll(/create table(?: if not exists)? flamquiz\.([a-z_]+)/gi)]
    .map(match => match[1])
    .filter((table, index, tables) => tables.indexOf(table) === index)
    .sort();
  assert.deepEqual(created, [...FLAMQUIZ_TABLES].sort());
  assert.equal(new Set(FLAMQUIZ_TABLES).size, FLAMQUIZ_TABLES.length, 'table manifest must not contain duplicates');
  for (const entry of TABLE_SCOPES.filter(candidate => candidate.schema === 'flamquiz')) {
    assert.ok(FLAMQUIZ_TABLES.includes(entry.table), `scoped table ${entry.table} must be in the migration manifest`);
  }
  assert.equal(new Set(TABLE_SCOPES.map(entry => `${entry.schema}.${entry.table}`)).size, TABLE_SCOPES.length);
  for (const entry of TABLE_SCOPES) {
    assert.ok(['account', 'family', 'profile'].includes(entry.scope));
    assert.ok(entry.columns.length > 0);
    assert.ok(entry.columns.every(column => /^[a-z_]+$/.test(column)));
  }
});

test('P9-R3 L1 — les empreintes sont canoniques et sensibles au contenu', () => {
  const left = [{ b: 2n, a: new Date('2026-01-01T00:00:00Z') }, { a: 1 }];
  const reordered = [{ a: 1 }, { a: new Date('2026-01-01T00:00:00Z'), b: 2n }];
  assert.equal(fingerprintRows(left), fingerprintRows(reordered));
  assert.equal(fingerprint({ b: 2, a: 1 }), fingerprint({ a: 1, b: 2 }));
  assert.notEqual(fingerprintRows(left), fingerprintRows([{ a: 2 }]));
  assert.notEqual(fingerprint({ value: 1 }), fingerprint({ value: 2 }));
});

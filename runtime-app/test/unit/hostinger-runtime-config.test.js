import test from 'node:test';
import assert from 'node:assert/strict';
import { assertHostingerHttpsUrl, assertNoServerSecrets } from '../../scripts/hostinger-runtime-config.js';

test('Hostinger public configuration accepts HTTPS API and Supabase origins', () => {
  assert.equal(assertHostingerHttpsUrl('https://api.example.fr/path', 'API_BASE_URL'), 'https://api.example.fr');
  assert.equal(assertHostingerHttpsUrl('https://project.supabase.co', 'SUPABASE_URL'), 'https://project.supabase.co');
});

test('Hostinger public configuration rejects HTTP, including loopback HTTP', () => {
  for (const value of ['http://api.example.fr', 'http://127.0.0.1:43229', 'ftp://example.fr']) {
    assert.throws(() => assertHostingerHttpsUrl(value, 'API_BASE_URL'), /must use HTTPS/);
  }
});

test('Hostinger public configuration rejects URL credentials, query and fragment', () => {
  for (const value of [
    'https://user:password@example.fr',
    'https://example.fr?token=secret',
    'https://example.fr#fragment'
  ]) {
    assert.throws(() => assertHostingerHttpsUrl(value, 'API_BASE_URL'), /must not contain credentials/);
  }
});

test('frontend build refuses server-only secrets in its environment', () => {
  for (const name of [
    'SUPABASE_SERVICE_ROLE_KEY',
    'DATABASE_URL',
    'AI_API_KEY',
    'GEMINI_API_KEY',
    'GOOGLE_API_KEY',
    'PIN_PEPPER',
    'REVISION_OFFLINE_PRIVATE_KEY',
    'REVISION_OFFLINE_KEYRING'
  ]) {
    assert.throws(() => assertNoServerSecrets({ [name]: 'not-a-real-secret' }), new RegExp(name));
  }
  assert.doesNotThrow(() => assertNoServerSecrets({ SUPABASE_ANON_KEY: 'public-key' }));
});

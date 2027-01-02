import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';

test('public health endpoint exposes availability only, never internal counters', async () => {
  const app = createApp({
    sql: {},
    supabaseUrl: 'https://example.supabase.co',
    serviceRoleKey: 'test-service-role-key'
  });
  await new Promise((resolve, reject) => {
    app.server.once('error', reject);
    app.server.listen(0, '127.0.0.1', resolve);
  });
  try {
    const { port } = app.server.address();
    const response = await fetch(`http://127.0.0.1:${port}/health`);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
      ok: true,
      service: 'flamquiz-m159-reconstruction'
    });
    assert.equal(app.metrics.requests, 1);
    assert.equal(app.metrics.completions, 0);
    assert.equal(app.metrics.errors, 0);
  } finally {
    await new Promise((resolve, reject) => app.server.close(error => error ? reject(error) : resolve()));
  }
});

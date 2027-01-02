import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createGracefulShutdown } from '../src/shutdown.js';

test('graceful shutdown closes HTTP server and database exactly once', async () => {
  const server = createServer();
  await new Promise((resolve, reject) => {
    server.listen(0, '127.0.0.1', error => error ? reject(error) : resolve());
  });
  let endCalls = 0;
  const shutdown = createGracefulShutdown({
    server,
    sql: { async end() { endCalls += 1; } }
  });
  const first = shutdown();
  const second = shutdown();
  assert.equal(first, second);
  await Promise.all([first, second]);
  assert.equal(server.listening, false);
  assert.equal(endCalls, 1);
});

test('graceful shutdown still closes database when HTTP close fails', async () => {
  let endCalls = 0;
  const shutdown = createGracefulShutdown({
    server: { close(callback) { callback(new Error('close failed')); } },
    sql: { async end() { endCalls += 1; } }
  });
  await assert.rejects(shutdown(), /close failed/);
  assert.equal(endCalls, 1);
});

test('graceful shutdown reports database close errors', async () => {
  const server = createServer();
  await new Promise((resolve, reject) => {
    server.listen(0, '127.0.0.1', error => error ? reject(error) : resolve());
  });
  const shutdown = createGracefulShutdown({
    server,
    sql: { async end() { throw new Error('database close failed'); } }
  });
  await assert.rejects(shutdown(), /database close failed/);
  assert.equal(server.listening, false);
});

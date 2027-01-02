import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { listenServer, resolveServerBinding } from '../src/server-config.js';

test('backend keeps a loopback-only default for local development', () => {
  assert.deepEqual(resolveServerBinding({}), { host: '127.0.0.1', port: 43229 });
});

test('backend binds to all interfaces when the hosting platform injects PORT', () => {
  assert.deepEqual(resolveServerBinding({ PORT: '8080' }), { host: '0.0.0.0', port: 8080 });
});

test('backend accepts the platform host and injected port', () => {
  assert.deepEqual(
    resolveServerBinding({ HOST: '0.0.0.0', PORT: '8080' }),
    { host: '0.0.0.0', port: 8080 }
  );
});

test('backend trims a configured host and accepts an ephemeral port', () => {
  assert.deepEqual(
    resolveServerBinding({ HOST: '  ::  ', PORT: '0' }),
    { host: '::', port: 0 }
  );
});

test('backend rejects invalid ports', () => {
  for (const PORT of ['NaN', '-1', '65536', '1.5', 'Infinity']) {
    assert.throws(() => resolveServerBinding({ PORT }), /PORT is invalid/);
  }
});

test('backend defaults to all interfaces when HOST is blank and PORT is supplied', () => {
  assert.deepEqual(
    resolveServerBinding({ HOST: '   ', PORT: '43230' }),
    { host: '0.0.0.0', port: 43230 }
  );
});

test('configured listener accepts an HTTP request on its actual bound port', async () => {
  const server = createServer((request, response) => {
    response.writeHead(200, { 'content-type': 'text/plain' });
    response.end('ready');
  });
  const binding = await listenServer(server, { HOST: '127.0.0.1', PORT: '0' });
  try {
    assert.equal(binding.host, '127.0.0.1');
    assert.ok(binding.port > 0);
    const response = await fetch(`http://127.0.0.1:${binding.port}/health`);
    assert.equal(response.status, 200);
    assert.equal(await response.text(), 'ready');
  } finally {
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
});

test('configured listener uses the requested network interface', async () => {
  const server = createServer();
  const binding = await listenServer(server, { HOST: '127.0.0.1', PORT: '0' });
  try {
    assert.equal(server.address().address, '127.0.0.1');
    assert.equal(binding.host, '127.0.0.1');
  } finally {
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
});

test('configured listener rejects an invalid port without opening a socket', async () => {
  const server = createServer();
  assert.throws(() => listenServer(server, { HOST: '127.0.0.1', PORT: '70000' }), /PORT is invalid/);
  assert.equal(server.listening, false);
});

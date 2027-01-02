import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveServerBinding } from '../src/server-config.js';

test('backend keeps a loopback-only default for local development', () => {
  assert.deepEqual(resolveServerBinding({}), { host: '127.0.0.1', port: 43229 });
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

test('backend falls back to local host when HOST is blank', () => {
  assert.deepEqual(
    resolveServerBinding({ HOST: '   ', PORT: '43230' }),
    { host: '127.0.0.1', port: 43230 }
  );
});

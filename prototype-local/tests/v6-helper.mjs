import { spawn, execFile } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { createRequire } from 'node:module';

const exec = promisify(execFile);
const require = createRequire(import.meta.url);
const { createRuntime, createParentClient } = require('../v6/browser-adapters.cjs');
const root = fileURLToPath(new URL('..', import.meta.url));
const repository = fileURLToPath(new URL('../..', import.meta.url));
const wrangler = join(root, 'node_modules', '.bin', 'wrangler');
const environment = {
  PATH: process.env.PATH ?? '',
  HOME: process.env.HOME ?? '',
  CI: '1',
  NO_COLOR: '1',
  WRANGLER_SEND_METRICS: 'false',
  npm_config_update_notifier: 'false'
};
const delay = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

async function run(args) {
  return await exec(wrangler, args, { cwd: root, env: environment, maxBuffer: 10 * 1024 * 1024 });
}

async function freePort() {
  const server = createServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const port = server.address().port;
  await new Promise((resolve) => server.close(resolve));
  return port;
}

async function launch(state) {
  const port = await freePort();
  const child = spawn(
    wrangler,
    [
      'dev', '--local', '--config', 'wrangler.v6.toml',
      '--ip', '127.0.0.1', '--port', String(port), '--persist-to', state,
      '--inspector-ip', '127.0.0.1', '--log-level', 'error'
    ],
    { cwd: root, env: environment, detached: true, stdio: ['ignore', 'pipe', 'pipe'] }
  );
  let logs = '';
  child.stdout.on('data', (chunk) => { logs += chunk.toString(); });
  child.stderr.on('data', (chunk) => { logs += chunk.toString(); });
  const exited = once(child, 'exit').catch(() => []);
  const server = {
    baseUrl: `http://127.0.0.1:${port}`,
    state,
    logs: () => logs,
    stopped: false,
    async stop() {
      if (server.stopped) return;
      server.stopped = true;
      if (child.exitCode === null && child.signalCode === null) {
        try { process.kill(-child.pid, 'SIGTERM'); } catch {}
        await Promise.race([exited, delay(3000)]);
      }
      if (child.exitCode === null && child.signalCode === null) {
        try { process.kill(-child.pid, 'SIGKILL'); } catch {}
        await Promise.race([exited, delay(1000)]);
      }
    },
    async cleanup() {
      await server.stop();
      await rm(state, { recursive: true, force: true });
    }
  };
  for (let attempt = 0; attempt < 100; attempt += 1) {
    if (child.exitCode !== null || child.signalCode !== null) {
      await server.cleanup();
      throw new Error(`V6 Worker stopped: ${logs}`);
    }
    try {
      const response = await fetch(`${server.baseUrl}/api/health`);
      if (response.ok) return server;
    } catch {}
    await delay(100);
  }
  await server.cleanup();
  throw new Error(`V6 Worker unavailable: ${logs}`);
}

export async function startV6({ seed = 'v6/seed.sql' } = {}) {
  const state = await mkdtemp(join(tmpdir(), 'flamquiz-v6-'));
  try {
    await run([
      'd1', 'migrations', 'apply', 'flamquiz-local-v6-test', '--local',
      '--config', 'wrangler.v6.toml', '--persist-to', state, '--force'
    ]);
    await run([
      'd1', 'execute', 'flamquiz-local-v6-test', '--local',
      '--config', 'wrangler.v6.toml', '--persist-to', state, '--file', seed, '--yes'
    ]);
    return await launch(state);
  } catch (error) {
    await rm(state, { recursive: true, force: true });
    throw error;
  }
}

export async function restartV6(server) {
  const state = server.state;
  await server.stop();
  return await launch(state);
}

export function runtime(baseUrl, options = {}) {
  return createRuntime({ baseUrl, ...options });
}

export function parentRuntime(baseUrl, options = {}) {
  return createParentClient({ baseUrl, ...options });
}

export async function login(baseUrl, login, pin, options = {}) {
  const instance = runtime(baseUrl, options);
  await instance.login(login, pin);
  return instance;
}

export async function collection(instance) {
  const id = await instance.user.id();
  return instance.db.collection(`data/users/${id}`);
}

export function snapshot(target) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('snapshot timeout')), 5000);
    let unsubscribe = () => {};
    unsubscribe = target.onSnapshot((value) => {
      clearTimeout(timer);
      unsubscribe();
      resolve(value);
    }, (error) => {
      clearTimeout(timer);
      reject(error);
    });
  });
}

export async function api(baseUrl, path, { cookie, method = 'GET', body, key, headers: extraHeaders = {} } = {}) {
  const headers = { ...extraHeaders };
  if (cookie) headers.cookie = cookie;
  if (body !== undefined) headers['content-type'] = 'application/json';
  if (key) headers['idempotency-key'] = key;
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const data = await response.json();
  return { status: response.status, data, headers: response.headers };
}

export async function apiLogin(baseUrl, pseudonym, secret) {
  const response = await api(baseUrl, '/api/v4/login', {
    method: 'POST', body: { pseudonym, secret }
  });
  if (response.status !== 200) throw new Error(JSON.stringify(response.data));
  return response.headers.get('set-cookie').split(';')[0];
}

export async function apiAdultLogin(baseUrl, login, password) {
  const response = await api(baseUrl, '/api/v5/adults/login', {
    method: 'POST', body: { login, password }
  });
  if (response.status !== 200) throw new Error(JSON.stringify(response.data));
  return response.headers.get('set-cookie').split(';')[0];
}

export function memoryStorage() {
  const values = new Map();
  return {
    getItem(key) {
      return values.has(key) ? values.get(key) : null;
    },
    setItem(key, value) {
      values.set(key, String(value));
    },
    removeItem(key) {
      values.delete(key);
    }
  };
}

export async function registerApiDevice(baseUrl, cookie, deviceKey) {
  const response = await api(baseUrl, '/api/v6/devices/register', {
    cookie, method: 'POST', body: { deviceKey }
  });
  if (response.status !== 201) throw new Error(JSON.stringify(response.data));
  return {
    cookie,
    device: response.data.device,
    token: response.data.token,
    headers: {
      'x-v6-device-id': response.data.device.id,
      'x-v6-device-token': response.data.token
    }
  };
}

export async function pullApiDevice(baseUrl, device) {
  return await api(baseUrl, '/api/v6/sync/pull', { cookie: device.cookie, headers: device.headers });
}

export function operationBody(device, key, kind, targetId, document, baseDocument, baseRevision) {
  return {
    id: `${device.device.id}:${key}`,
    key,
    kind,
    targetId,
    baseRevision,
    document,
    baseDocument: baseDocument ?? null,
    deviceCreatedAt: '2000-01-01T00:00:00.000Z'
  };
}

export async function sql(state, command) {
  return await run([
    'd1', 'execute', 'flamquiz-local-v6-test', '--local',
    '--config', 'wrangler.v6.toml', '--persist-to', state,
    '--command', command, '--yes'
  ]);
}

export async function routeHtml(page) {
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (!['127.0.0.1', 'localhost', '::1'].includes(url.hostname)) {
      await route.fulfill({ status: 403, body: '' });
      return;
    }
    if (url.pathname.startsWith('/api/')) {
      await route.continue();
      return;
    }
    const pathname = decodeURIComponent(url.pathname);
    let path;
    let contentType = 'application/octet-stream';
    if (pathname === '/' || pathname === '/FlamQuiz-vivante.html') {
      path = join(root, 'v1', 'FlamQuiz-vivante.html');
      contentType = 'text/html; charset=utf-8';
    } else if (pathname === '/browser-adapters.cjs') {
      path = join(root, 'v6', 'browser-adapters.cjs');
      contentType = 'text/javascript; charset=utf-8';
    } else if (pathname.startsWith('/illustrations/')) {
      path = resolve(repository, `.${pathname}`);
      if (!path.startsWith(`${resolve(repository, 'illustrations')}${sep}`)) {
        await route.fulfill({ status: 403, body: 'forbidden' });
        return;
      }
      contentType = 'image/webp';
    } else if (pathname === '/favicon.ico') {
      await route.fulfill({ status: 204, body: '' });
      return;
    } else {
      await route.fulfill({ status: 404, body: 'not found' });
      return;
    }
    await route.fulfill({ path, contentType });
  });
}

export { root, repository };

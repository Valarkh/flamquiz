import legacyWorker from '../v5/worker.js';
import {
  authenticateDevice,
  listDevices,
  registerDevice,
  revokeDevice
} from './auth.js';
import { applyOperation, pullProfile } from './sync.js';
import { PrototypeError, errorBody, errorStatus } from '../src/errors.js';
import { isRecord } from '../src/d1.js';

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store'
    }
  });
}

function requireLocal(request, env) {
  if (env.FLAMQUIZ_LOCAL_ONLY !== 'true') throw new PrototypeError('local_only', 403);
  const hostname = new URL(request.url).hostname;
  if (!['127.0.0.1', 'localhost', '::1'].includes(hostname)) {
    throw new PrototypeError('local_only', 403);
  }
}

async function bodyOf(request) {
  try {
    return await request.json();
  } catch {
    throw new PrototypeError('invalid_request', 422);
  }
}

function errorResponse(error) {
  const body = errorBody(error);
  if (error.retryAfter) body.retryAfter = error.retryAfter;
  return json(body, errorStatus(error));
}

export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    const method = request.method;
    try {
      requireLocal(request, env);
      if (!path.startsWith('/api/v6/')) return await legacyWorker.fetch(request, env);
      if (path === '/api/v6/devices/register' && method === 'POST') {
        const body = await bodyOf(request);
        if (!isRecord(body)) throw new PrototypeError('invalid_request', 422);
        const result = await registerDevice(env.DB, env, request, body.deviceKey || body.key);
        return json({ ok: true, ...result }, 201);
      }
      if (path === '/api/v6/devices' && method === 'GET') {
        return json({ ok: true, devices: await listDevices(env.DB, env, request) });
      }
      const revokeMatch = path.match(/^\/api\/v6\/devices\/([^/]+)\/revoke$/);
      if (revokeMatch && method === 'POST') {
        return json(await revokeDevice(env.DB, env, request, decodeURIComponent(revokeMatch[1])));
      }
      if (path === '/api/v6/sync/pull' && method === 'GET') {
        const auth = await authenticateDevice(env.DB, env, request);
        return json(await pullProfile(env.DB, auth.profileId));
      }
      if (path === '/api/v6/sync/operations' && method === 'POST') {
        const auth = await authenticateDevice(env.DB, env, request);
        const body = await bodyOf(request);
        const result = await applyOperation(env.DB, auth, body);
        return json(result.body, result.status);
      }
      throw new PrototypeError('not_found', 404);
    } catch (error) {
      return errorResponse(error);
    }
  }
};

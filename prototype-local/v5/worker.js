import legacyWorker from '../v4/worker.js';
import {
  createAdultAccount,
  createAdultAuthService
} from './adult-auth.js';
import {
  createFamily,
  createFamilyChild,
  getFamily,
  linkProfile,
  listFamilies,
  listFamilyMembers,
  unlinkProfile
} from './families.js';
import { recoverChildSecret } from './recovery.js';
import { exportFamilyData, restoreFamilyData } from './transfer.js';
import { PrototypeError, errorBody, errorStatus } from '../src/errors.js';
import { isRecord } from '../src/d1.js';

const PARENT_COOKIE = 'flamquiz_parent_session';

function json(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      ...headers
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

function tokenFromCookie(request, name) {
  const cookie = request.headers.get('cookie') ?? '';
  for (const part of cookie.split(';')) {
    const [key, ...value] = part.trim().split('=');
    if (key === name) return value.join('=');
  }
  return null;
}

function parentCookie(token, maxAge) {
  return `${PARENT_COOKIE}=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAge}`;
}

function clearedParentCookie() {
  return `${PARENT_COOKIE}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0`;
}

async function adultPrincipal(request, env) {
  const auth = createAdultAuthService(env.DB, env);
  return await auth.principal(tokenFromCookie(request, PARENT_COOKIE));
}

async function optionalAdult(request, env) {
  const token = tokenFromCookie(request, PARENT_COOKIE);
  if (!token) return null;
  try {
    return await adultPrincipal(request, env);
  } catch (error) {
    if (error instanceof PrototypeError && error.code === 'adult_required') return null;
    throw error;
  }
}

function familyView(family, members) {
  return {
    id: family.id,
    name: family.name,
    ownerAdultId: family.owner_adult_id,
    createdAt: family.created_at,
    updatedAt: family.updated_at,
    members
  };
}

async function familyDetails(env, adult, familyId) {
  const family = await getFamily(env.DB, familyId, adult.id);
  const members = await listFamilyMembers(env.DB, familyId, adult.id);
  return familyView(family, members);
}

export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    const method = request.method;
    try {
      requireLocal(request, env);
      if (path === '/api/health') return await legacyWorker.fetch(request, env);
      if (path === '/api/v5/adults' && method === 'POST') {
        const body = await bodyOf(request);
        const adult = await createAdultAccount(env.DB, env, body);
        return json({ ok: true, adult }, 201);
      }
      if (path === '/api/v5/adults/login' && method === 'POST') {
        const body = await bodyOf(request);
        if (!isRecord(body)) throw new PrototypeError('invalid_request', 422);
        const auth = createAdultAuthService(env.DB, env);
        const previousToken = tokenFromCookie(request, PARENT_COOKIE);
        const result = await auth.login(body.login, body.password);
        if (previousToken) await auth.revokeSession(previousToken);
        return json(
          { ok: true, adult: result.adult },
          200,
          { 'set-cookie': parentCookie(result.session.token, result.session.maxAge) }
        );
      }

      if (path === '/api/v5/adults' || path.startsWith('/api/v5/adults/') || path.startsWith('/api/v5/families')) {
        const adult = await adultPrincipal(request, env);
        const auth = createAdultAuthService(env.DB, env);
        if (path === '/api/v5/adults/session' && method === 'GET') {
          return json({ ok: true, adult });
        }
        if (path === '/api/v5/adults/logout' && method === 'POST') {
          await auth.revokeSession(tokenFromCookie(request, PARENT_COOKIE));
          return json({ ok: true }, 200, { 'set-cookie': clearedParentCookie() });
        }
        if (path === '/api/v5/adults/password' && method === 'POST') {
          const body = await bodyOf(request);
          if (!isRecord(body)) throw new PrototypeError('invalid_request', 422);
          await auth.changePassword(adult.id, body.currentPassword, body.newPassword);
          return json({ ok: true, revokedSessions: true }, 200, { 'set-cookie': clearedParentCookie() });
        }
        if (path === '/api/v5/families' && method === 'GET') {
          return json({ ok: true, families: await listFamilies(env.DB, adult.id) });
        }
        if (path === '/api/v5/families' && method === 'POST') {
          const body = await bodyOf(request);
          const family = await createFamily(env.DB, adult.id, body);
          return json({ ok: true, family }, 201);
        }
        const exportMatch = path.match(/^\/api\/v5\/families\/([^/]+)\/export$/);
        if (exportMatch && method === 'GET') {
          const data = await exportFamilyData(env.DB, decodeURIComponent(exportMatch[1]), adult.id);
          return json({ ok: true, data });
        }
        const restoreMatch = path.match(/^\/api\/v5\/families\/([^/]+)\/restore$/);
        if (restoreMatch && method === 'POST') {
          const body = await bodyOf(request);
          const restored = await restoreFamilyData(env.DB, adult.id, body?.data ?? body);
          return json({ ok: true, restored });
        }
        const recoverMatch = path.match(/^\/api\/v5\/families\/([^/]+)\/recover$/);
        if (recoverMatch && method === 'POST') {
          const body = await bodyOf(request);
          if (!isRecord(body)) throw new PrototypeError('invalid_request', 422);
          const result = await recoverChildSecret(env.DB, env, {
            familyId: decodeURIComponent(recoverMatch[1]),
            adultId: adult.id,
            profileId: body.profileId,
            operationKey: request.headers.get('idempotency-key') || body.operationKey,
            newSecret: body.newSecret
          });
          return json(result);
        }
        const childrenMatch = path.match(/^\/api\/v5\/families\/([^/]+)\/children$/);
        if (childrenMatch && method === 'POST') {
          const body = await bodyOf(request);
          const result = await createFamilyChild(
            env.DB,
            env,
            decodeURIComponent(childrenMatch[1]),
            adult.id,
            body
          );
          return json({ ok: true, ...result }, 201);
        }
        const membersMatch = path.match(/^\/api\/v5\/families\/([^/]+)\/members$/);
        if (membersMatch && method === 'GET') {
          const familyId = decodeURIComponent(membersMatch[1]);
          return json({ ok: true, family: await familyDetails(env, adult, familyId) });
        }
        if (membersMatch && method === 'POST') {
          const body = await bodyOf(request);
          if (!isRecord(body) || typeof body.profileId !== 'string') {
            throw new PrototypeError('invalid_profile', 422);
          }
          const result = await linkProfile(
            env.DB,
            decodeURIComponent(membersMatch[1]),
            adult.id,
            body.profileId
          );
          return json({ ok: true, ...result }, 201);
        }
        const memberMatch = path.match(/^\/api\/v5\/families\/([^/]+)\/members\/([^/]+)$/);
        if (memberMatch && method === 'DELETE') {
          const result = await unlinkProfile(
            env.DB,
            decodeURIComponent(memberMatch[1]),
            adult.id,
            decodeURIComponent(memberMatch[2])
          );
          return json(result);
        }
        const familyMatch = path.match(/^\/api\/v5\/families\/([^/]+)$/);
        if (familyMatch && method === 'GET') {
          return json({ ok: true, family: await familyDetails(env, adult, decodeURIComponent(familyMatch[1])) });
        }
        throw new PrototypeError('not_found', 404);
      }

      if (path.startsWith('/api/') && await optionalAdult(request, env)) {
        throw new PrototypeError('adult_session_active', 403);
      }
      return await legacyWorker.fetch(request, env);
    } catch (error) {
      return errorResponse(error);
    }
  }
};

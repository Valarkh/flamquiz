import legacyWorker from '../v3/worker.js';
import { createAuthService, publicProfile, validateNewSecret } from './auth.js';
import { createProfile, getProfile, updateProfile } from './profiles.js';
import { exportProfileData, restoreProfileData } from './transfer.js';
import { createUserAdapter, tokenFromRequest } from '../src/adapters.js';
import { PrototypeError, errorBody, errorStatus } from '../src/errors.js';
import { isRecord } from '../src/d1.js';
import { SESSION_COOKIE } from '../src/constants.js';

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

function sessionCookie(token, maxAge) {
  return `${SESSION_COOKIE}=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAge}`;
}

function clearedCookie() {
  return `${SESSION_COOKIE}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0`;
}

async function principalFor(request, env) {
  const base = await createUserAdapter(env.DB, tokenFromRequest(request)).principal();
  const row = await getProfile(env.DB, base.profileId);
  const profile = publicProfile(row);
  return {
    profileId: base.profileId,
    displayName: base.displayName,
    isAdmin: base.isAdmin,
    profile,
    legacyProfileId: profile.legacyProfileId
  };
}

function sessionBody(principal) {
  return {
    ok: true,
    profile: principal.profile,
    legacyProfileId: principal.legacyProfileId
  };
}

export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    const method = request.method;
    try {
      requireLocal(request, env);
      if (path === '/api/health') return await legacyWorker.fetch(request, env);
      if (path === '/api/local/login') throw new PrototypeError('legacy_login_disabled', 410);
      if (path === '/api/export' || path === '/api/restore') {
        throw new PrototypeError('global_export_disabled', 410);
      }
      if (path === '/api/v4/login' && method === 'POST') {
        const body = await bodyOf(request);
        if (!isRecord(body)) throw new PrototypeError('invalid_request', 422);
        const auth = createAuthService(env.DB, env);
        const previousToken = tokenFromRequest(request);
        const result = await auth.login(body.pseudonym, body.secret);
        if (previousToken) await auth.revokeSession(previousToken);
        return json(
          { ok: true, profile: result.profile, legacyProfileId: result.profile.legacyProfileId },
          200,
          { 'set-cookie': sessionCookie(result.session.token, result.session.maxAge) }
        );
      }
      if (path === '/api/v4/profiles' && method === 'POST') {
        const body = await bodyOf(request);
        const result = await createProfile(env.DB, env, body);
        return json({ ok: true, ...result }, 201);
      }

      const principal = await principalFor(request, env);
      const auth = createAuthService(env.DB, env);
      if ((path === '/api/v4/session' || path === '/api/session') && method === 'GET') {
        return json(sessionBody(principal));
      }
      if (path === '/api/v4/logout' && method === 'POST') {
        await auth.revokeSession(tokenFromRequest(request));
        return json({ ok: true }, 200, { 'set-cookie': clearedCookie() });
      }
      if (path === '/api/v4/switch' && method === 'POST') {
        const body = await bodyOf(request);
        if (!isRecord(body)) throw new PrototypeError('invalid_request', 422);
        const result = await auth.login(body.pseudonym, body.secret);
        await auth.revokeSession(tokenFromRequest(request));
        return json(
          { ok: true, profile: result.profile, legacyProfileId: result.profile.legacyProfileId },
          200,
          { 'set-cookie': sessionCookie(result.session.token, result.session.maxAge) }
        );
      }
      if (path === '/api/v4/secret/change' && method === 'POST') {
        const body = await bodyOf(request);
        if (!isRecord(body)) throw new PrototypeError('invalid_request', 422);
        const newSecret = validateNewSecret(body.newSecret ?? body.secret);
        await auth.verifyCurrentSecret(principal.profileId, body.currentSecret);
        await auth.replaceSecurity(principal.profileId, newSecret);
        return json({ ok: true, revokedSessions: true }, 200, { 'set-cookie': clearedCookie() });
      }
      if (path === '/api/v4/profiles/me' && method === 'PATCH') {
        const body = await bodyOf(request);
        const profile = await updateProfile(env.DB, principal.profileId, body);
        return json({ ok: true, profile });
      }
      if (path === '/api/v4/export' && method === 'GET') {
        const data = await exportProfileData(env.DB, principal.profileId, principal.profile);
        return json({ ok: true, data });
      }
      if (path === '/api/v4/restore' && method === 'POST') {
        const body = await bodyOf(request);
        const restored = await restoreProfileData(env.DB, principal.profileId, body?.data ?? body);
        return json({ ok: true, restored });
      }
      if (path.startsWith('/api/v4/')) throw new PrototypeError('not_found', 404);
      return await legacyWorker.fetch(request, env);
    } catch (error) {
      return errorResponse(error);
    }
  }
};

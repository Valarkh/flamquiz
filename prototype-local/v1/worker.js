import legacyWorker from '../src/index.js';
import { createRepository } from '../src/repository.js';
import { createUserAdapter, tokenFromRequest } from '../src/adapters.js';
import { PrototypeError, errorBody, errorStatus } from '../src/errors.js';
import { parseDocument } from '../src/validation.js';

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
  });
}

function requireLocal(request, env) {
  if (env.FLAMQUIZ_LOCAL_ONLY !== 'true') {
    throw new PrototypeError('local_only', 403);
  }
  const hostname = new URL(request.url).hostname;
  if (!['127.0.0.1', 'localhost', '::1'].includes(hostname)) {
    throw new PrototypeError('local_only', 403);
  }
}

async function bodyOf(request) {
  try {
    return await request.json();
  } catch {
    throw new PrototypeError('invalid_request');
  }
}

async function documents(request, env, principal) {
  const repository = createRepository(env.DB);
  const url = new URL(request.url);
  const path = url.pathname;
  if (path === '/api/documents' && request.method === 'GET') {
    return json({ ok: true, documents: await repository.listDocuments(principal.profileId), metadata: { fromCache: false } });
  }
  if (path === '/api/documents' && request.method === 'POST') {
    const body = await bodyOf(request);
    const document = await repository.saveDocument(principal.profileId, body?.document);
    return json({ ok: true, document }, 201);
  }
  const match = path.match(/^\/api\/documents\/([^/]+)$/);
  if (match && request.method === 'GET') {
    const document = await repository.getDocument(principal.profileId, decodeURIComponent(match[1]));
    if (!document) throw new PrototypeError('not_found', 404);
    return json({ ok: true, document });
  }
  if (match && request.method === 'PUT') {
    const body = await bodyOf(request);
    const document = parseDocument(body?.document);
    if (document.id !== decodeURIComponent(match[1])) {
      throw new PrototypeError('invalid_document');
    }
    await repository.saveDocument(principal.profileId, document);
    return json({ ok: true, document });
  }
  throw new PrototypeError('not_found', 404);
}

export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    if (path === '/api/session' || path.startsWith('/api/documents')) {
      try {
        requireLocal(request, env);
        const user = createUserAdapter(env.DB, tokenFromRequest(request));
        const principal = await user.principal();
        if (path === '/api/session' && request.method === 'GET') {
          return json({
            ok: true,
            profile: {
              id: principal.profileId,
              displayName: principal.displayName,
              isAdmin: principal.isAdmin
            },
            legacyProfileId: env.FLAMQUIZ_LEGACY_PROFILE || null
          });
        }
        return await documents(request, env, principal);
      } catch (error) {
        return json(errorBody(error), errorStatus(error));
      }
    }
    return await legacyWorker.fetch(request, env);
  }
};

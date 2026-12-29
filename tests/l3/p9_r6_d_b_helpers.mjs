import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createApp } from '../../backend/src/app.js';
import { createDecisionEngine } from '../../backend/src/p9-decision-engine.js';
import { createPostgresDecisionRepository } from '../../backend/src/p9-postgres-repository.js';
import { createP9AuthorizationService } from '../../backend/src/p9-authorization.js';
import {
  APP_ORIGIN,
  HOOK_SECRET,
  PUBLISHABLE_KEY,
  SERVICE_KEY,
  SUPABASE_URL,
  api,
  grant,
  provision
} from './p9_r6_d_a_helpers.mjs';

export {
  APP_ORIGIN,
  DATABASE_URL,
  HOOK_SECRET,
  PUBLISHABLE_KEY,
  SERVICE_KEY,
  SUPABASE_URL,
  admin,
  anonymous,
  adult,
  api,
  claims,
  enroll,
  grant,
  scope,
  seedProof,
  activateRule
} from './p9_r6_d_a_helpers.mjs';

export function jpegDataUrl(width = 32, height = 16) {
  const bytes = Buffer.alloc(24);
  bytes[0] = 0xff;
  bytes[1] = 0xd8;
  bytes[2] = 0xff;
  bytes[3] = 0xc0;
  bytes.writeUInt16BE(17, 4);
  bytes[6] = 8;
  bytes.writeUInt16BE(height, 7);
  bytes.writeUInt16BE(width, 9);
  bytes[11] = 3;
  return 'data:image/jpeg;base64,' + bytes.toString('base64');
}

export const PROMPT = 'Les images montrent une leçon. Crée 8 questions.';

export function providerQuiz() {
  return {
    title: 'Les fractions',
    subject: 'Maths',
    questions: Array.from({ length: 8 }, (_, index) => ({
      q: `Question ${index + 1} ?`,
      choices: ['choix A', 'choix B', 'choix C'],
      answer: 0,
      why: 'Explication courte',
      tip: 'Astuce courte'
    }))
  };
}

export function makeProvider() {
  const state = { calls: 0, behavior: 'ok', lastBody: null, hangReject: null, onCall: null };
  const fetchImpl = async (url, options) => {
    if (new URL(String(url)).port !== '9') return globalThis.fetch(url, options);
    state.calls += 1;
    state.lastBody = JSON.parse(options.body);
    if (state.onCall) await state.onCall(state);
    if (state.behavior === 'hang') {
      return await new Promise((resolve, reject) => {
        state.hangReject = reject;
        options.signal.addEventListener('abort', () => reject(new Error('aborted')), { once: true });
      });
    }
    if (state.behavior === '429') {
      return { ok: false, status: 429, headers: { get: name => name === 'retry-after' ? '120' : null } };
    }
    if (state.behavior === '500') {
      return { ok: false, status: 500, headers: { get: () => null } };
    }
    if (state.behavior === 'unusable') {
      return {
        ok: true,
        status: 200,
        headers: { get: () => null },
        json: async () => ({ choices: [{ message: { content: JSON.stringify({ title: 'Illisible', subject: 'Maths', questions: [] }) } }] })
      };
    }
    return {
      ok: true,
      status: 200,
      headers: { get: () => null },
      json: async () => ({
        choices: [{ message: { content: JSON.stringify(providerQuiz()) } }],
        usage: { prompt_tokens: 10, completion_tokens: 20 }
      })
    };
  };
  return { state, fetchImpl };
}

export async function startApp(t, sql, provider, { quotaLimit = null, maxConcurrent = 1, leaseMs = 30000, heartbeatMs = 5000 } = {}) {
  const repository = createPostgresDecisionRepository({ sql });
  const engine = createDecisionEngine({ repository });
  const service = createP9AuthorizationService({ engine, sql, repository });
  const app = createApp({
    sql,
    supabaseUrl: SUPABASE_URL,
    serviceRoleKey: SERVICE_KEY,
    fetchImpl: provider.fetchImpl,
    allowedOrigins: [APP_ORIGIN],
    p9Authorization: service,
    p9AuthHookSecrets: [HOOK_SECRET],
    aiConfig: {
      provider: 'openai',
      apiKey: 'p9r6db-synthetic-provider-key',
      model: 'p9r6db-synthetic-model',
      baseUrl: 'http://127.0.0.1:9/v1/chat/completions',
      timeoutMs: 1500,
      quotaLimit,
      maxConcurrent,
      leaseMs,
      heartbeatMs
    }
  });
  app.server.listen(0, '127.0.0.1');
  await once(app.server, 'listening');
  t.after(async () => {
    if (app.server.listening) {
      app.server.close();
      await once(app.server, 'close');
    }
  });
  return {
    app,
    service,
    engine,
    repository,
    base: `http://127.0.0.1:${app.server.address().port}`
  };
}

export async function createFamily(sql, user, deviceId, base, label) {
  const provisioned = await provision(sql, user, deviceId, base);
  assert.equal(provisioned.response.status, 200, JSON.stringify(provisioned.response.body));
  const familyOperation = await grant(sql, 'family.create', user.session.access_token, user.userId, { deviceId });
  const family = await api(base, '/family', {
    token: user.session.access_token,
    deviceId,
    method: 'POST',
    body: { name: `Famille ${label}` },
    operation: familyOperation
  });
  assert.equal(family.status, 201, JSON.stringify(family.body));
  const familyId = family.body.family.family_id;
  const profileOperation = await grant(sql, 'profile.create', user.session.access_token, user.userId, { deviceId, familyId });
  const profile = await api(base, '/profiles', {
    token: user.session.access_token,
    deviceId,
    method: 'POST',
    body: { displayName: `Profil ${label}`, baseRevision: 0 },
    operation: profileOperation
  });
  assert.equal(profile.status, 201, JSON.stringify(profile.body));
  return {
    familyId,
    profileId: profile.body.profile.profile_id,
    revision: profile.body.familySnapshot.revision
  };
}

export async function createProfile(sql, user, deviceId, familyId, baseRevision, base, label, version = 1) {
  const operation = await grant(sql, 'profile.create', user.session.access_token, user.userId, { deviceId, familyId }, { version });
  const response = await api(base, '/profiles', {
    token: user.session.access_token,
    deviceId,
    method: 'POST',
    body: { displayName: `Profil ${label}`, baseRevision },
    operation
  });
  assert.equal(response.status, 201, JSON.stringify(response.body));
  return { profileId: response.body.profile.profile_id, revision: response.body.familySnapshot.revision };
}

export function generationBody(generationId, overrides = {}) {
  return {
    generationId,
    prompt: PROMPT,
    images: [jpegDataUrl()],
    level: '6e',
    chapterId: 'fractions',
    ...overrides
  };
}

export async function generationRow(sql, familyId, profileId, generationId) {
  const rows = await sql`
    select status, quiz_id, quiz_version, document_id, quota_debited, quota_released, provider_code, retryable, request_hash,
      owner_id, owner_token, lease_expires_at, finished_at
    from flamquiz.ai_generations
    where family_id = ${familyId} and profile_id = ${profileId} and generation_id = ${generationId}
  `;
  return rows[0] || null;
}

export async function usageRow(sql, familyId, profileId) {
  const rows = await sql`
    select debited_units, reserved_units from flamquiz.profile_ai_usage
    where family_id = ${familyId} and profile_id = ${profileId}
  `;
  return rows[0] || { debited_units: 0, reserved_units: 0 };
}

export async function publicationCount(sql, familyId, profileId) {
  const rows = await sql`
    select count(*)::int as count from flamquiz.quiz_versions
    where family_id = ${familyId} and profile_id = ${profileId}
  `;
  return rows[0].count;
}

export async function p9OperationCount(sql, operationId) {
  const rows = await sql`
    select count(*)::int as count from flamquiz.p9_decision_operations where operation_id = ${operationId}
  `;
  return rows[0].count;
}

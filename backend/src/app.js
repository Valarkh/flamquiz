import { createServer } from 'node:http';
import { createAuthenticator, lockAccount, lockActiveSession } from './auth.js';
import { completeQuiz, completionOperationStatus, profileSnapshot, attemptResult } from './completions.js';
import { completionDecisionContent, createBeforeUserCreatedHook } from './p9-authorization.js';
import { revisionFromClient, revisionFromDatabase } from './db.js';
import { assert, errorResponse, readJson, sendJson } from './http.js';
import { buildFamilySnapshot } from './snapshots.js';
import { listProfileDocuments, putProfileDocument } from './documents.js';
import { createQuizGenerator } from './ai.js';
import { createAiGenerationService, GENERATION_ID_PATTERN } from './ai-generations.js';
import { publishQuizVersion, updateQuizMetadata } from './quizzes.js';
import { createPinService } from './pin.js';

// M165.1 — liste blanche des niveaux de profil (miroir de la contrainte SQL profiles.level).
const PROFILE_LEVELS = new Set(['6e', 'Seconde']);

export function createApp({ sql, supabaseUrl, serviceRoleKey, aiConfig = {}, fetchImpl, allowedOrigins = [], rewardTimeZone = 'Europe/Paris', generateQuiz: generateQuizOverride, pinPepper = '', reauthParent = null, p9Authorization = null, p9AuthHookSecrets = [], p9Now = () => Date.now() }) {
  const authenticator = createAuthenticator({
    sql,
    supabaseUrl,
    serviceRoleKey,
    fetchImpl: fetchImpl || globalThis.fetch,
    allowedOrigins,
    profileLevels: PROFILE_LEVELS
  });
  const generateQuiz = generateQuizOverride || createQuizGenerator({ ...aiConfig, fetchImpl });
  const aiGenerations = createAiGenerationService({
    sql,
    generateQuiz,
    providerConfig: aiConfig,
    quotaLimit: aiConfig.quotaLimit ?? null,
    quotaPeriod: aiConfig.quotaPeriod || 'all',
    maxConcurrent: aiConfig.maxConcurrent ?? 1
  });
  const pinService = createPinService({
    sql,
    pepper: pinPepper,
    reauthParent: reauthParent || (async (principal, password) => {
      if (typeof password !== 'string' || password.length === 0) return false;
      const { data, error } = await authenticator.admin.auth.admin.getUserById(principal.accountId);
      const email = data?.user?.email;
      if (error || !email) return false;
      const { error: signInError } = await authenticator.admin.auth.signInWithPassword({ email, password });
      return !signInError;
    })
  });
  const metrics = { requests: 0, completions: 0, errors: 0 };
  const p9AuthHook = p9Authorization
    ? createBeforeUserCreatedHook({ service: p9Authorization, secrets: p9AuthHookSecrets, now: p9Now })
    : null;
  if (p9Authorization) {
    assert(typeof p9Authorization.runAuthenticatedTransaction === 'function',
      500, 'P9_TRANSACTION_SERVICE_REQUIRED', 'transactional P9 service is required');
  }
  const p9Status = Object.freeze({
    active: p9Authorization !== null,
    hookConfigured: p9AuthHook?.configured === true,
    transactional: p9Authorization !== null
  });

  function p9Operation(req, body, operationType, content) {
    const headerOperationId = req.headers['x-p9-operation-id'];
    const operationId = headerOperationId || body?.operationId;
    const headerVersion = req.headers['x-p9-rule-version'];
    const ruleVersion = typeof headerVersion === 'string' && /^[0-9]+$/.test(headerVersion)
      ? Number(headerVersion)
      : null;
    assert(typeof operationId === 'string' && Number.isSafeInteger(ruleVersion) && ruleVersion > 0,
      403, 'P9_AUTHORIZATION_REQUIRED', 'P9 operation metadata is required');
    return {
      operation: { operationId, operationType, ruleVersion, content },
      expectedContentHash: req.headers['x-p9-content-hash'] ?? null
    };
  }

  async function runP9(req, principal, body, operationType, content, business, options = {}) {
    const { operation, expectedContentHash } = p9Operation(req, body, operationType, content);
    const outcome = await p9Authorization.runAuthenticatedTransaction(principal, operation, {
      deviceId: options.deviceId === undefined ? principal.deviceId ?? null : options.deviceId,
      profileId: options.profileId === undefined ? principal.profileId ?? null : options.profileId,
      expectedContentHash
    }, business);
    assert(outcome.decision.allowed === true, 403, 'P9_AUTHORIZATION_REFUSED', 'P9 authorization refused', {
      details: { state: outcome.decision.state, requiredRuleVersion: outcome.decision.requiredRuleVersion }
    });
    assert(outcome.contentHashMatches,
      403, 'P9_OPERATION_CONFLICT_CONTENT', 'P9 content fingerprint does not match');
    return outcome.result;
  }

  async function handle(req, res) {
    metrics.requests += 1;
    const url = new URL(req.url || '/', 'http://127.0.0.1');
    const path = url.pathname;
    const method = req.method || 'GET';
    const origin = req.headers.origin;
    const originAllowed = typeof origin === 'string' && allowedOrigins.includes(origin);
    if (origin && originAllowed) {
      res.setHeader('access-control-allow-origin', origin);
      res.setHeader('vary', 'Origin');
      res.setHeader('access-control-allow-methods', 'GET, POST, PUT, OPTIONS');
      res.setHeader('access-control-allow-headers', 'authorization, content-type, x-device-id, x-p9-operation-id, x-p9-operation-type, x-p9-rule-version, x-p9-content-hash');
      res.setHeader('access-control-max-age', '600');
    }
    if (method === 'OPTIONS') {
      if (!originAllowed) return sendJson(res, 403, { ok: false, code: 'ORIGIN_NOT_ALLOWED', message: 'origin is not allowed' });
      res.writeHead(204, { 'cache-control': 'no-store' });
      return res.end();
    }
    if (origin && !originAllowed) {
      return sendJson(res, 403, { ok: false, code: 'ORIGIN_NOT_ALLOWED', message: 'origin is not allowed' });
    }

    try {
      if (method === 'POST' && path === '/auth/hooks/before-user-created' && p9AuthHook) {
        return await p9AuthHook.handleNode(req, res);
      }

      if (method === 'POST' && path === '/p9/signup/preflight' && p9Authorization) {
        const body = await readJson(req);
        const decision = await p9Authorization.authorizeSignupIntent(body);
        return sendJson(res, 200, { ok: true, decision });
      }

      if (method === 'POST' && path === '/p9/preflight' && p9Authorization) {
        const body = await readJson(req);
        const identity = await authenticator.authenticate(req);
        const principal = await p9Authorization.resolvePrincipal(identity, {
          deviceId: req.headers['x-device-id'] || null,
          profileId: body.profileId || null
        });
        const decision = await p9Authorization.authorizeAuthenticated(principal, {
          operationId: body.operationId,
          operationType: body.operationType,
          ruleVersion: body.ruleVersion,
          content: body.content
        });
        return sendJson(res, 200, { ok: true, decision });
      }

      if (method === 'GET' && path === '/health') {
        return sendJson(res, 200, { ok: true, service: 'flamquiz-m159-reconstruction', metrics, p9: p9Status });
      }

      if (method === 'POST' && path === '/devices/enroll') {
        if (p9Authorization) {
          const identity = await authenticator.authenticate(req);
          const body = await readJson(req);
          const result = await runP9(req, identity, body, 'device.enroll', body, async ({ tx, principal }) =>
            authenticator.enrollInTransaction(tx, principal, body), { deviceId: null, profileId: null });
          return sendJson(res, 201, { ok: true, ...result });
        }
        const body = await readJson(req);
        const result = await authenticator.enroll(req, body);
        return sendJson(res, 201, { ok: true, ...result });
      }

      if (method === 'POST' && path === '/guest/bootstrap') {
        if (p9Authorization) {
          const principal = await authenticator.authorizeGuest(req, undefined, { familyRequired: false });
          const body = await readJson(req);
          const result = await runP9(req, principal, body, 'guest.bootstrap', body, async ({ tx, principal: verified }) =>
            authenticator.bootstrapInTransaction(tx, verified, body));
          return sendJson(res, result.duplicate ? 200 : 201, {
            ok: true,
            ...result,
            snapshot: await buildFamilySnapshot(sql, result.family.family_id)
          });
        }
        const body = await readJson(req);
        const result = await authenticator.bootstrap(req, body);
        return sendJson(res, result.duplicate ? 200 : 201, {
          ok: true,
          ...result,
          snapshot: await buildFamilySnapshot(sql, result.family.family_id)
        });
      }

      if (method === 'POST' && path === '/account/adult/provision') {
        await readJson(req);
        return sendJson(res, 200, { ok: true, ...await authenticator.provisionAdult(req) });
      }

      if (method === 'POST' && path === '/account/conversion/start') {
        const body = await readJson(req);
        return sendJson(res, 200, { ok: true, ...await authenticator.startConversion(req, body) });
      }

      if (method === 'GET' && path === '/account/conversion/status') {
        return sendJson(res, 200, { ok: true, ...await authenticator.conversionStatus(req, url.searchParams.get('intent') || '') });
      }

      if (method === 'POST' && path === '/account/complete-registration') {
        const body = await readJson(req);
        const result = await authenticator.completeConversion(req, body.intentId);
        return sendJson(res, 200, {
          ok: true,
          ...result,
          snapshot: await buildFamilySnapshot(sql, result.familyId)
        });
      }

      if (method === 'POST' && path === '/family') {
        const body = await readJson(req);
        const principal = await authenticator.authorize(req, undefined, { familyRequired: false });
        assert(principal.kind !== 'guest', 403, 'GUEST_MANAGEMENT_FORBIDDEN', 'guest identities cannot manage a parental family');
        assert(!principal.familyId, 409, 'FAMILY_ALREADY_EXISTS', 'authenticated account already owns a family');
        assert(typeof body.name === 'string' && body.name.trim().length >= 1 && body.name.trim().length <= 100, 400, 'INVALID_OPERATION', 'family name is invalid');
        const result = await sql.begin(async (tx) => {
          await lockAccount(tx, principal.accountId);
          await lockActiveSession(tx, principal);
          await authenticator.provisionAdultInTransaction(tx, principal);
          const existing = await tx`
            select family_id from flamquiz.families where owner_account_id = ${principal.accountId} for update
          `;
          assert(!existing[0], 409, 'FAMILY_ALREADY_EXISTS', 'authenticated account already owns a family');
          const families = await tx`
            insert into flamquiz.families(owner_account_id, name)
            values (${principal.accountId}, ${body.name.trim()})
            returning family_id, name, created_at
          `;
          const family = families[0];
          await tx`insert into flamquiz.family_aggregates(family_id, revision) values (${family.family_id}, 0)`;
          return family;
        });
        return sendJson(res, 201, { ok: true, family: result, snapshot: await buildFamilySnapshot(sql, result.family_id) });
      }

      if (method === 'GET' && path === '/family/snapshot') {
        const principal = await authenticator.authorize(req);
        if (p9Authorization) {
          const result = await runP9(req, principal, {}, 'family.read', { method: 'GET', path: '/family/snapshot' }, async ({ tx, principal: verified }) => ({
            snapshot: await buildFamilySnapshot(tx, verified.familyId),
            access: { kind: verified.kind, state: verified.state }
          }));
          return sendJson(res, 200, { ok: true, ...result });
        }
        return sendJson(res, 200, {
          ok: true,
          snapshot: await buildFamilySnapshot(sql, principal.familyId),
          access: { kind: principal.kind, state: principal.state }
        });
      }

      if (method === 'POST' && path === '/profiles') {
        const body = await readJson(req);
        const principal = await authenticator.authorizeAdult(req);
        assert(typeof body.displayName === 'string' && body.displayName.trim().length >= 1 && body.displayName.trim().length <= 80, 400, 'INVALID_OPERATION', 'profile displayName is invalid');
        // M165.1 — niveau choisi par le parent parmi la liste blanche serveur (jamais libre).
        const level = body.level === undefined ? '6e' : body.level;
        assert(PROFILE_LEVELS.has(level), 400, 'INVALID_OPERATION', 'profile level is invalid');
        const baseRevision = revisionFromClient(body.baseRevision);
        const profile = await sql.begin(async (tx) => {
          await lockActiveSession(tx, principal);
          const aggregateRows = await tx`
            select revision from flamquiz.family_aggregates
            where family_id = ${principal.familyId}
            for update
          `;
          assert(aggregateRows[0], 404, 'FAMILY_NOT_FOUND', 'family aggregate not found');
          const currentRevision = revisionFromDatabase(aggregateRows[0].revision);
          assert(baseRevision === currentRevision, 409, 'FAMILY_REVISION_CONFLICT', 'family snapshot is stale', {
            details: { baseRevision, currentRevision }
          });
          const nextRevision = currentRevision + 1;
          assert(Number.isSafeInteger(nextRevision), 507, 'REVISION_EXHAUSTED', 'family revision limit reached');
          const rows = await tx`
            insert into flamquiz.profiles(family_id, display_name, level)
            values (${principal.familyId}, ${body.displayName.trim()}, ${level})
            returning profile_id, family_id, display_name, status, level, created_at
          `;
          const created = rows[0];
          await tx`
            insert into flamquiz.profile_aggregates(family_id, profile_id, revision)
            values (${principal.familyId}, ${created.profile_id}, 0)
          `;
          const cas = await tx`
            update flamquiz.family_aggregates
            set revision = ${nextRevision}
            where family_id = ${principal.familyId} and revision = ${currentRevision}
            returning revision
          `;
          assert(cas.length === 1, 409, 'FAMILY_REVISION_CAS_FAILED', 'family revision changed during profile creation');
          return created;
        });
        return sendJson(res, 201, {
          ok: true,
          profile,
          familySnapshot: await buildFamilySnapshot(sql, principal.familyId)
        });
      }

      // M165.1 — changement de niveau du profil, contrôlé serveur et CAS (DEC-035).
      // Les compteurs de progression portent désormais sur le nouveau niveau ; l'historique
      // des anciens niveaux est conservé (history/rewardEvents inchangés).
      const profileLevelMatch = /^\/profiles\/([0-9a-f-]{36})\/level$/.exec(path);
      if (method === 'POST' && profileLevelMatch) {
        const body = await readJson(req);
        const principal = await authenticator.authorize(req, profileLevelMatch[1]);
        assert(PROFILE_LEVELS.has(body.level), 400, 'INVALID_OPERATION', 'profile level is invalid');
        const baseRevision = revisionFromClient(body.baseRevision);
        const result = await sql.begin(async (tx) => {
          await lockActiveSession(tx, principal);
          const aggregateRows = await tx`
            select revision from flamquiz.profile_aggregates
            where family_id = ${principal.familyId} and profile_id = ${principal.profileId}
            for update
          `;
          assert(aggregateRows[0], 404, 'PROFILE_NOT_FOUND', 'profile aggregate not found');
          const currentRevision = revisionFromDatabase(aggregateRows[0].revision);
          assert(baseRevision === currentRevision, 409, 'PROFILE_REVISION_CONFLICT', 'profile snapshot is stale', {
            details: { baseRevision, currentRevision }
          });
          // M165.1.1 — profiles.level appartient aux données canoniques du snapshot de famille :
          // la révision de famille est verrouillée puis incrémentée dans la MÊME transaction.
          const familyRows = await tx`
            select revision from flamquiz.family_aggregates
            where family_id = ${principal.familyId}
            for update
          `;
          assert(familyRows[0], 404, 'FAMILY_NOT_FOUND', 'family aggregate not found');
          const familyRevision = revisionFromDatabase(familyRows[0].revision);
          const currentRows = await tx`
            select level from flamquiz.profiles
            where family_id = ${principal.familyId} and profile_id = ${principal.profileId}
            for update
          `;
          assert(currentRows[0], 404, 'PROFILE_NOT_FOUND', 'profile not found');
          // Même niveau demandé : aucune mutation, aucune incrémentation (comportement défini,
          // cohérent DEC-035) ; le CAS profil ci-dessus reste obligatoire dans tous les cas.
          if (currentRows[0].level === body.level) {
            return { level: currentRows[0].level, revision: currentRevision, familyRevision, unchanged: true };
          }
          const nextRevision = currentRevision + 1;
          const nextFamilyRevision = familyRevision + 1;
          assert(Number.isSafeInteger(nextRevision) && Number.isSafeInteger(nextFamilyRevision), 507, 'REVISION_EXHAUSTED', 'revision limit reached');
          const updated = await tx`
            update flamquiz.profiles set level = ${body.level}
            where family_id = ${principal.familyId} and profile_id = ${principal.profileId}
            returning level
          `;
          assert(updated[0], 404, 'PROFILE_NOT_FOUND', 'profile not found');
          const cas = await tx`
            update flamquiz.profile_aggregates set revision = ${nextRevision}
            where family_id = ${principal.familyId} and profile_id = ${principal.profileId} and revision = ${currentRevision}
            returning revision
          `;
          assert(cas.length === 1, 409, 'REVISION_CAS_FAILED', 'profile revision changed during level change');
          const familyCas = await tx`
            update flamquiz.family_aggregates set revision = ${nextFamilyRevision}
            where family_id = ${principal.familyId} and revision = ${familyRevision}
            returning revision
          `;
          assert(familyCas.length === 1, 409, 'REVISION_CAS_FAILED', 'family revision changed during level change');
          return { level: updated[0].level, revision: nextRevision, familyRevision: nextFamilyRevision, unchanged: false };
        });
        return sendJson(res, 200, { ok: true, ...result, familySnapshot: await buildFamilySnapshot(sql, principal.familyId) });
      }

      const quizMetadataMatch = /^\/profiles\/([0-9a-f-]{36})\/quizzes\/([A-Za-z0-9._:-]{1,128})\/metadata$/.exec(path);
      if (method === 'POST' && quizMetadataMatch) {
        const body = await readJson(req);
        const principal = await authenticator.authorize(req, quizMetadataMatch[1]);
        const quiz = await updateQuizMetadata(sql, principal, decodeURIComponent(quizMetadataMatch[2]), body);
        return sendJson(res, 201, { ok: true, quiz });
      }

      const quizzesMatch = /^\/profiles\/([0-9a-f-]{36})\/quizzes$/.exec(path);
      if (method === 'POST' && quizzesMatch) {
        const body = await readJson(req);
        const principal = await authenticator.authorize(req, quizzesMatch[1]);
        assert(body.bonus === true || body.quizType === 'training' || body.quizType === 'bonus',
          403, 'QUIZ_PUBLICATION_FORBIDDEN', 'client publication is restricted to no-reward training or bonus quizzes');
        const quiz = await publishQuizVersion(sql, principal, body);
        return sendJson(res, 201, { ok: true, quiz });
      }

      const documentsMatch = /^\/profiles\/([0-9a-f-]{36})\/documents$/.exec(path);
      if (method === 'GET' && documentsMatch) {
        const principal = await authenticator.authorize(req, documentsMatch[1]);
        if (p9Authorization) {
          const documents = await runP9(req, principal, {}, 'documents.read', { method: 'GET', path }, async ({ tx, principal: verified }) =>
            listProfileDocuments(tx, verified));
          return sendJson(res, 200, { ok: true, documents });
        }
        return sendJson(res, 200, { ok: true, documents: await listProfileDocuments(sql, principal) });
      }

      const documentMatch = /^\/profiles\/([0-9a-f-]{36})\/documents\/([A-Za-z0-9_-]{1,128})$/.exec(path);
      if (method === 'PUT' && documentMatch) {
        if (p9Authorization) {
          const principal = await authenticator.authorize(req, documentMatch[1]);
          const body = await readJson(req);
          const operationType = documentMatch[2] === 'session-quiz' ? 'quiz.session.resume' : 'documents.write';
          const document = await runP9(req, principal, body, operationType, body, async ({ tx, principal: verified }) =>
            putProfileDocument(sql, verified, documentMatch[2], body, { tx }));
          return sendJson(res, 200, { ok: true, document });
        }
        const body = await readJson(req);
        const principal = await authenticator.authorize(req, documentMatch[1]);
        const document = await putProfileDocument(sql, principal, documentMatch[2], body);
        return sendJson(res, 200, { ok: true, document });
      }

      const pinSetMatch = /^\/profiles\/([0-9a-f-]{36})\/pin\/set$/.exec(path);
      if (method === 'POST' && pinSetMatch) {
        const body = await readJson(req);
        const principal = await authenticator.authorizeAdult(req, pinSetMatch[1]);
        return sendJson(res, 200, await pinService.setOwnPin(principal, body));
      }

      const pinVerifyMatch = /^\/profiles\/([0-9a-f-]{36})\/pin\/verify$/.exec(path);
      if (method === 'POST' && pinVerifyMatch) {
        const body = await readJson(req);
        const principal = await authenticator.authorizeAdult(req, pinVerifyMatch[1]);
        return sendJson(res, 200, await pinService.verifyOnline(principal, body));
      }

      const pinRemoveMatch = /^\/profiles\/([0-9a-f-]{36})\/pin\/remove$/.exec(path);
      if (method === 'POST' && pinRemoveMatch) {
        const body = await readJson(req);
        const principal = await authenticator.authorizeAdult(req, pinRemoveMatch[1]);
        return sendJson(res, 200, await pinService.removePin(principal, body));
      }

      const pinDeviceMatch = /^\/profiles\/([0-9a-f-]{36})\/pin\/device$/.exec(path);
      if (method === 'GET' && pinDeviceMatch) {
        const principal = await authenticator.authorizeAdult(req, pinDeviceMatch[1]);
        return sendJson(res, 200, await pinService.getDeviceVerifier(principal));
      }

      const aiMatch = /^\/profiles\/([0-9a-f-]{36})\/ai\/quiz$/.exec(path);
      if (method === 'POST' && aiMatch) {
        const body = await readJson(req, 18 * 1024 * 1024);
        const principal = await authenticator.authorize(req, aiMatch[1]);
        // M168 — l'annulation client est distinguée de l'arrêt réel du fournisseur : le signal
        // n'est transmis qu'à l'étape fournisseur. Une finalisation déjà engagée aboutit et
        // reste récupérable via GET même si la réponse HTTP est perdue.
        const clientAbort = new AbortController();
        const onAborted = () => clientAbort.abort();
        req.once('aborted', onAborted);
        res.once('close', () => { if (!res.writableFinished) onAborted(); });
        try {
          const result = await aiGenerations.generate(principal, body, { signal: clientAbort.signal });
          return sendJson(res, result.status, result.body);
        } finally {
          req.removeListener('aborted', onAborted);
        }
      }

      const aiQuotaMatch = /^\/profiles\/([0-9a-f-]{36})\/ai\/quota$/.exec(path);
      if (method === 'GET' && aiQuotaMatch) {
        const principal = await authenticator.authorize(req, aiQuotaMatch[1]);
        if (p9Authorization) {
          const quota = await runP9(req, principal, {}, 'ai.quota.read', { method: 'GET', path }, async ({ tx, principal: verified }) =>
            aiGenerations.getQuota(verified, { tx }));
          return sendJson(res, 200, { ok: true, quota });
        }
        return sendJson(res, 200, { ok: true, quota: await aiGenerations.getQuota(principal) });
      }

      const aiGenerationMatch = /^\/profiles\/([0-9a-f-]{36})\/ai\/quiz\/([A-Za-z0-9._:-]{1,128})$/.exec(path);
      if (method === 'GET' && aiGenerationMatch) {
        const principal = await authenticator.authorize(req, aiGenerationMatch[1]);
        assert(GENERATION_ID_PATTERN.test(aiGenerationMatch[2]), 400, 'AI_GENERATION_ID_INVALID', 'generation id is invalid');
        const result = await aiGenerations.getGeneration(principal, decodeURIComponent(aiGenerationMatch[2]));
        return sendJson(res, 200, { ok: true, generation: result.generation, ...(result.quiz ? { quiz: result.quiz } : {}) });
      }

      const snapshotMatch = /^\/profiles\/([0-9a-f-]{36})\/snapshot$/.exec(path);
      if (method === 'GET' && snapshotMatch) {
        const principal = await authenticator.authorize(req, snapshotMatch[1]);
        const format = url.searchParams.get('format') || 'dec035';
        const content = {
          method: 'GET',
          path: `/profiles/${snapshotMatch[1]}/snapshot`,
          format
        };
        if (p9Authorization) {
          const snapshot = await runP9(req, principal, {}, 'profile.read', content, async ({ tx, principal: verified }) =>
            profileSnapshot(tx, verified, format));
          return sendJson(res, 200, { ok: true, snapshot });
        }
        return sendJson(res, 200, { ok: true, snapshot: await profileSnapshot(sql, principal, format) });
      }

      const completionStatusMatch = /^\/profiles\/([0-9a-f-]{36})\/completions\/status$/.exec(path);
      if (method === 'POST' && completionStatusMatch) {
        if (p9Authorization) {
          const principal = await authenticator.authorize(req, completionStatusMatch[1]);
          const body = await readJson(req);
          const content = completionDecisionContent(principal, body);
          const result = await runP9(req, principal, body, 'quiz.completion.replay', content, async ({ tx, principal: verified }) =>
            completionOperationStatus(tx, verified, body));
          return sendJson(res, 200, { ok: true, ...result });
        }
        const body = await readJson(req);
        const principal = await authenticator.authorize(req, completionStatusMatch[1]);
        const result = await completionOperationStatus(sql, principal, body);
        return sendJson(res, 200, { ok: true, ...result });
      }

      const completionMatch = /^\/profiles\/([0-9a-f-]{36})\/completions$/.exec(path);
      if (method === 'POST' && completionMatch) {
        let result;
        if (p9Authorization) {
          const principal = await authenticator.authorize(req, completionMatch[1]);
          const body = await readJson(req);
          const content = completionDecisionContent(principal, body);
          result = await runP9(req, principal, body, 'quiz.completion.replay', content, async ({ tx, principal: verified }) =>
            completeQuiz(sql, verified, body, { rewardTimeZone, tx }));
        } else {
          const body = await readJson(req);
          const principal = await authenticator.authorize(req, completionMatch[1]);
          result = await completeQuiz(sql, principal, body, { rewardTimeZone });
        }
        if (result.status === 'conflict') {
          return sendJson(res, 409, {
            ok: false,
            code: result.code || result.conflict?.code || 'REVISION_CONFLICT',
            retryable: result.retryable === true,
            duplicate: result.duplicateOperation === true,
            conflictId: result.conflictId || result.conflict?.conflictId || null,
            ...(result.conflict ? { conflict: result.conflict } : {}),
            snapshot: result.snapshots.m153,
            snapshots: result.snapshots
          });
        }
        metrics.completions += 1;
        return sendJson(res, 200, {
          ok: true,
          status: 'applied',
          duplicate: result.duplicateOperation === true || result.duplicateAttempt === true,
          duplicateAttempt: result.duplicateAttempt === true,
          ...(result.outcome ? { outcome: result.outcome } : {}),
          ...(result.receipt ? { receipt: result.receipt } : {}),
          snapshot: result.snapshots.m153,
          snapshots: result.snapshots
        });
      }

      const attemptMatch = /^\/profiles\/([0-9a-f-]{36})\/attempts\/([^/]+)$/.exec(path);
      if (method === 'GET' && attemptMatch) {
        const principal = await authenticator.authorize(req, attemptMatch[1]);
        return sendJson(res, 200, { ok: true, attempt: await attemptResult(sql, principal, decodeURIComponent(attemptMatch[2])) });
      }

      if (method === 'POST' && path === '/sessions/logout') {
        await readJson(req);
        return sendJson(res, 200, { ok: true, ...(await authenticator.revokeSessions(req, false)) });
      }

      if (method === 'POST' && path === '/sessions/revoke-all') {
        await readJson(req);
        return sendJson(res, 200, { ok: true, ...(await authenticator.revokeSessions(req, true)) });
      }

      const revokeDeviceMatch = /^\/devices\/([0-9a-f-]{36})\/revoke$/.exec(path);
      if (method === 'POST' && revokeDeviceMatch) {
        await readJson(req);
        return sendJson(res, 200, { ok: true, ...(await authenticator.revokeDevice(req, revokeDeviceMatch[1])) });
      }

      return sendJson(res, 404, { ok: false, code: 'NOT_FOUND', message: 'route not found' });
    } catch (error) {
      metrics.errors += 1;
      const response = errorResponse(error);
      return sendJson(res, response.status, response.body);
    }
  }

  return { server: createServer(handle), metrics, authenticator, p9Status, reconcileAiGenerations: () => aiGenerations.reconcileOrphanedGenerations() };
}

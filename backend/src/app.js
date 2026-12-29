import { createServer } from 'node:http';
import { createAuthenticator, lockAccount, lockActiveSession } from './auth.js';
import { completeQuiz, completionOperationStatus, profileSnapshot, attemptResult } from './completions.js';
import { completionDecisionContent, createBeforeUserCreatedHook } from './p9-authorization.js';
import { createFamilyInTransaction, createProfileInTransaction, PROFILE_LEVELS, setProfileLevelInTransaction } from './family.js';
import { assert, deviceId as readDeviceId, errorResponse, readJson, sendJson } from './http.js';
import { buildFamilySnapshot } from './snapshots.js';
import { listProfileDocuments, putProfileDocument } from './documents.js';
import { createQuizGenerator } from './ai.js';
import {
  createAiGenerationService,
  GENERATION_ID_PATTERN,
  generationDecisionContent,
  generationReadDecisionContent,
  prepareGenerationRequest
} from './ai-generations.js';
import { publishQuizVersion, updateQuizMetadata } from './quizzes.js';
import { createPinService } from './pin.js';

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
    maxConcurrent: aiConfig.maxConcurrent ?? 1,
    leaseMs: aiConfig.leaseMs,
    heartbeatMs: aiConfig.heartbeatMs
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
        const body = await readJson(req);
        if (p9Authorization) {
          const principal = await authenticator.authorize(req, undefined, { familyRequired: false });
          const result = await runP9(req, principal, body, 'account.adult.provision', {}, async ({ tx, principal: verified }) => {
            await lockAccount(tx, verified.accountId);
            await lockActiveSession(tx, verified);
            return { access: await authenticator.provisionAdultInTransaction(tx, verified) };
          });
          return sendJson(res, 200, { ok: true, ...result });
        }
        return sendJson(res, 200, { ok: true, ...await authenticator.provisionAdult(req) });
      }

      if (method === 'POST' && path === '/account/conversion/start') {
        const body = await readJson(req);
        const result = await authenticator.startConversion(req, body, p9Authorization ? {
          runTransaction: (principal, operationType, content, business) =>
            runP9(req, principal, body, operationType, content, async ({ tx }) => business(tx))
        } : {});
        return sendJson(res, 200, { ok: true, ...result });
      }

      if (method === 'GET' && path === '/account/conversion/status') {
        const intentId = url.searchParams.get('intent') || '';
        if (p9Authorization) {
          const identity = await authenticator.authenticate(req);
          const result = await runP9(req, identity, {}, 'account.conversion.status', { intentId }, async ({ tx, principal }) =>
            authenticator.conversionStatusInTransaction(tx, principal, intentId), { deviceId: null, profileId: null });
          return sendJson(res, 200, { ok: true, ...result });
        }
        return sendJson(res, 200, { ok: true, ...await authenticator.conversionStatus(req, intentId) });
      }

      if (method === 'POST' && path === '/account/complete-registration') {
        const body = await readJson(req);
        if (p9Authorization) {
          const identity = await authenticator.authenticate(req);
          const currentDeviceId = readDeviceId(req);
          const content = { intentId: body.intentId, deviceId: currentDeviceId };
          const result = await runP9(req, identity, body, 'account.conversion.complete', content, async ({ tx, principal }) => {
            const completed = await authenticator.completeConversionInTransaction(tx, principal, currentDeviceId, body.intentId);
            return { ...completed, snapshot: await buildFamilySnapshot(tx, completed.familyId) };
          }, { deviceId: null, profileId: null });
          return sendJson(res, 200, { ok: true, ...result });
        }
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
        if (p9Authorization) {
          const result = await runP9(req, principal, body, 'family.create', { name: body.name }, async ({ tx, principal: verified }) => {
            const family = await createFamilyInTransaction(tx, verified, body, {
              provisionAdult: authenticator.provisionAdultInTransaction
            });
            return { family, snapshot: await buildFamilySnapshot(tx, family.family_id) };
          });
          return sendJson(res, 201, { ok: true, ...result });
        }
        const family = await sql.begin(tx => createFamilyInTransaction(tx, principal, body, {
          provisionAdult: authenticator.provisionAdultInTransaction
        }));
        return sendJson(res, 201, { ok: true, family, snapshot: await buildFamilySnapshot(sql, family.family_id) });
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
        if (p9Authorization) {
          const content = {
            displayName: body.displayName,
            level: body.level === undefined ? '6e' : body.level,
            baseRevision: body.baseRevision
          };
          const result = await runP9(req, principal, body, 'profile.create', content, async ({ tx, principal: verified }) => {
            const profile = await createProfileInTransaction(tx, verified, body);
            return { profile, familySnapshot: await buildFamilySnapshot(tx, verified.familyId) };
          });
          return sendJson(res, 201, { ok: true, ...result });
        }
        const profile = await sql.begin(tx => createProfileInTransaction(tx, principal, body));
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
        if (p9Authorization) {
          const content = { profileId: principal.profileId, level: body.level, baseRevision: body.baseRevision };
          const result = await runP9(req, principal, body, 'profile.level.change', content, async ({ tx, principal: verified }) => {
            const changed = await setProfileLevelInTransaction(tx, verified, body);
            return { ...changed, familySnapshot: await buildFamilySnapshot(tx, verified.familyId) };
          });
          return sendJson(res, 200, { ok: true, ...result });
        }
        const result = await sql.begin(tx => setProfileLevelInTransaction(tx, principal, body));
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
          const options = { signal: clientAbort.signal };
          if (p9Authorization) {
            const preparation = prepareGenerationRequest(body, aiConfig);
            const content = generationDecisionContent(body, preparation.images);
            options.preparation = preparation;
            options.levelHint = content.level;
            options.runTransaction = business => runP9(
              req, principal, body, 'ai.generation.start', content,
              async ({ tx }) => business(tx)
            );
          }
          const result = await aiGenerations.generate(principal, body, options);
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
        const generationId = decodeURIComponent(aiGenerationMatch[2]);
        if (p9Authorization) {
          const content = generationReadDecisionContent(generationId);
          const result = await runP9(req, principal, {}, 'ai.generation.read', content, async ({ tx }) =>
            aiGenerations.getGeneration(principal, generationId, { tx }));
          return sendJson(res, 200, { ok: true, generation: result.generation, ...(result.quiz ? { quiz: result.quiz } : {}) });
        }
        const result = await aiGenerations.getGeneration(principal, generationId);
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

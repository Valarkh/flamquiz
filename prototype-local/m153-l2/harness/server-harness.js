import { hashCanonical } from '../../m153-quiz-completion/src/canonical.js';
import { clone, fail, requireCondition } from '../../m153-quiz-completion/src/errors.js';
import { emptyProjection, emptyServerState, scopeKey } from '../../m153-quiz-completion/src/model.js';
import { QuizCompletionServer } from '../../m153-quiz-completion/src/server-service.js';

function createQueue() {
  const tails = new Map();
  return async function exclusive(key, callback) {
    const previous = tails.get(key) || Promise.resolve();
    let release;
    const current = new Promise((resolve) => { release = resolve; });
    tails.set(key, current);
    await previous;
    try {
      return await callback();
    } finally {
      release();
      if (tails.get(key) === current) tails.delete(key);
    }
  };
}

function createServerStore() {
  const states = new Map();
  const failPoints = new Set();
  const exclusive = createQueue();
  return {
    failPoints,
    async transaction(scope, callback) {
      const key = scopeKey(scope);
      return await exclusive(key, async () => {
        const draft = clone(states.get(key) ?? emptyServerState(scope));
        const tx = {
          state: draft,
          failPoint(name) {
            if (failPoints.has(name)) fail('INJECTED_FAILURE', `Injected failure at ${name}`, { retryable: true });
          }
        };
        const result = await callback(tx);
        if (failPoints.has('before-commit')) fail('INJECTED_FAILURE', 'Injected failure at before-commit', { retryable: true });
        states.set(key, draft);
        return result;
      });
    },
    async read(scope, callback) {
      const key = scopeKey(scope);
      return await exclusive(key, async () => await callback({ state: clone(states.get(key) ?? emptyServerState(scope)) }));
    },
    async inspect(scope) {
      const key = scopeKey(scope);
      return await exclusive(key, async () => clone(states.get(key) ?? emptyServerState(scope)));
    },
    async seed(scope, state) {
      const key = scopeKey(scope);
      return await exclusive(key, async () => {
        states.set(key, clone(state));
      });
    }
  };
}

function createHashPort() {
  return {
    async sha256(text) {
      const bytes = new TextEncoder().encode(text);
      const digest = await crypto.subtle.digest('SHA-256', bytes);
      return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
    }
  };
}

export async function makeSnapshot(hash, scope, revision, marker = 'snapshot') {
  const data = {
    familyId: scope.familyId,
    profileId: scope.profileId,
    history: [],
    rewardEvents: [],
    projection: emptyProjection(),
    conflicts: [],
    marker
  };
  const payloadHash = await hashCanonical(hash, {
    familyId: scope.familyId,
    profileId: scope.profileId,
    revision,
    data
  });
  return {
    source: 'server',
    familyId: scope.familyId,
    profileId: scope.profileId,
    revision,
    data,
    payloadHash
  };
}

export function createServerHarness({ quizzes, sessions }) {
  const hash = createHashPort();
  const store = createServerStore();
  const sessionRecords = new Map(sessions.map((record) => [record.sessionToken, clone(record)]));
  const catalog = new Map(quizzes.map((quiz) => [JSON.stringify([quiz.familyId, quiz.profileId, quiz.id]), clone(quiz)]));
  let currentTime = Date.parse('2026-12-28T00:00:00.000Z');
  const counters = new Map();
  const authorization = {
    async authorize({ sessionToken, profileId }) {
      const session = sessionRecords.get(sessionToken);
      requireCondition(session && session.status === 'active', 'SESSION_INVALID', 'Session is invalid');
      requireCondition(session.profileIds.includes(profileId), 'FORBIDDEN', 'Profile is not authorized');
      return {
        accountId: session.accountId,
        familyId: session.familyId,
        profileId,
        sessionId: session.sessionId,
        deviceId: session.deviceId
      };
    }
  };
  const catalogPort = {
    async getQuiz({ familyId, profileId, quizId }) {
      return clone(catalog.get(JSON.stringify([familyId, profileId, quizId])) ?? null);
    }
  };
  const clock = { now: () => new Date(currentTime++).toISOString() };
  const ids = {
    create(prefix) {
      const next = (counters.get(prefix) || 0) + 1;
      counters.set(prefix, next);
      return `${prefix}-${next}`;
    }
  };
  const service = new QuizCompletionServer({ authorization, catalog: catalogPort, store, hash, clock, ids });
  const calls = [];
  let mode = { type: 'default' };
  const gateway = {
    calls,
    setMode(next) {
      mode = clone(next);
    },
    async restore(input) {
      calls.push({ type: 'restore' });
      if (mode.type === 'custom-restore') {
        return await makeSnapshot(hash, mode.scope, mode.revision, mode.marker);
      }
      return await service.restore(input);
    },
    async send(input) {
      calls.push({ type: 'send', operationId: input.operationId, baseRevision: input.baseRevision });
      if (mode.type === 'advance-next-send') {
        const script = clone(mode);
        mode = { type: 'default' };
        await service.apply(script.input);
      } else if (mode.type === 'lose-next-response') {
        mode = { type: 'default' };
        await service.apply(input);
        throw new Error('response lost');
      }
      return await service.apply(input);
    }
  };
  return { hash, store, service, gateway, calls };
}

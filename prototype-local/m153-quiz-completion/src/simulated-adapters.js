import { createHash } from 'node:crypto';
import { clone, fail, requireCondition } from './errors.js';
import { emptyLocalState, emptyServerState, localScopeKey, scopeKey } from './model.js';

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

function failurePoint(failPoints, name) {
  if (failPoints.has(name)) {
    fail('INJECTED_FAILURE', `Injected failure at ${name}`, { retryable: true });
  }
}

export function createHashPort() {
  return {
    async sha256(text) {
      return createHash('sha256').update(text, 'utf8').digest('hex');
    }
  };
}

export function createClock(initial = '2026-12-27T00:00:00.000Z') {
  let current = new Date(initial);
  requireCondition(Number.isFinite(current.getTime()), 'INVALID_OPERATION', 'Clock initial value is invalid');
  return {
    now() {
      return current.toISOString();
    },
    setNow(value) {
      const next = new Date(value);
      requireCondition(Number.isFinite(next.getTime()), 'INVALID_OPERATION', 'Clock value is invalid');
      current = next;
    }
  };
}

export function createIdPort() {
  const counters = new Map();
  return {
    create(prefix) {
      requireCondition(typeof prefix === 'string' && /^[a-z][a-z0-9-]{0,40}$/.test(prefix), 'INVALID_OPERATION', 'ID prefix is invalid');
      const next = (counters.get(prefix) || 0) + 1;
      counters.set(prefix, next);
      return `${prefix}-${next}`;
    }
  };
}

export function createAuthorizationPort(records) {
  const sessions = new Map(records.map((record) => [record.sessionToken, clone(record)]));
  return {
    async authorize({ sessionToken, profileId }) {
      const session = sessions.get(sessionToken);
      requireCondition(session && session.status === 'active', 'SESSION_INVALID', 'Session is invalid');
      requireCondition(Array.isArray(session.profileIds) && session.profileIds.includes(profileId), 'FORBIDDEN', 'Profile is not authorized');
      return {
        accountId: session.accountId,
        familyId: session.familyId,
        profileId,
        sessionId: session.sessionId,
        deviceId: session.deviceId
      };
    }
  };
}

export function createQuizCatalog(quizzes) {
  const values = new Map(quizzes.map((quiz) => [JSON.stringify([quiz.familyId, quiz.profileId, quiz.id]), clone(quiz)]));
  return {
    async getQuiz({ familyId, profileId, quizId }) {
      return clone(values.get(JSON.stringify([familyId, profileId, quizId])) ?? null);
    }
  };
}

export function createServerStore() {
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
            failurePoint(failPoints, name);
          }
        };
        const result = await callback(tx);
        failurePoint(failPoints, 'before-commit');
        states.set(key, draft);
        return result;
      });
    },
    async read(scope, callback) {
      const key = scopeKey(scope);
      return await exclusive(key, async () => {
        const tx = { state: clone(states.get(key) ?? emptyServerState(scope)) };
        return await callback(tx);
      });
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

export function createLocalStore() {
  const states = new Map();
  const failPoints = new Set();
  const exclusive = createQueue();

  return {
    atomic: true,
    failPoints,
    async transaction(scope, callback) {
      const key = localScopeKey(scope);
      return await exclusive(key, async () => {
        const draft = clone(states.get(key) ?? emptyLocalState());
        const tx = {
          state: draft,
          failPoint(name) {
            failurePoint(failPoints, name);
          }
        };
        const result = await callback(tx);
        failurePoint(failPoints, 'before-commit');
        states.set(key, draft);
        return result;
      });
    },
    async read(scope, callback) {
      const key = localScopeKey(scope);
      return await exclusive(key, async () => {
        const tx = { state: clone(states.get(key) ?? emptyLocalState()) };
        return await callback(tx);
      });
    },
    async inspect(scope) {
      const key = localScopeKey(scope);
      return await exclusive(key, async () => clone(states.get(key) ?? emptyLocalState()));
    },
    async seed(scope, state) {
      const key = localScopeKey(scope);
      return await exclusive(key, async () => {
        states.set(key, clone(state));
      });
    }
  };
}

export function createServerGateway(service) {
  return {
    async restore(input) {
      return await service.restore(input);
    },
    async send(input) {
      return await service.apply(input);
    }
  };
}

import { hashCanonical } from '../src/canonical.js';
import { emptyProjection } from '../src/model.js';
import { OfflineQuizCompletionCore } from '../src/offline-core.js';
import { QuizCompletionServer } from '../src/server-service.js';
import {
  createAuthorizationPort,
  createClock,
  createHashPort,
  createIdPort,
  createLocalStore,
  createQuizCatalog,
  createServerGateway,
  createServerStore
} from '../src/simulated-adapters.js';

export const FAMILY = 'family-a';
export const PROFILE = 'profile-alice';
export const OTHER_PROFILE = 'profile-bob';
export const OTHER_FAMILY = 'family-b';

export function makeQuiz({
  id = 'quiz-1',
  version = 'v1',
  familyId = FAMILY,
  profileId = PROFILE,
  chapterId = 'chapter-1',
  questions = undefined,
  thresholds = [{ minPercent: 100, stars: 2 }, { minPercent: 50, stars: 1 }]
} = {}) {
  return {
    id,
    version,
    familyId,
    profileId,
    chapterId,
    questions: questions ?? [
      {
        id: 'q1',
        points: 1,
        choices: [{ id: 'a' }, { id: 'b' }],
        correctChoiceId: 'a'
      },
      {
        id: 'q2',
        points: 1,
        choices: [{ id: 'x' }, { id: 'y' }],
        correctChoiceId: 'x'
      }
    ],
    reward: { thresholds }
  };
}

export function correctAnswers() {
  return [
    { questionId: 'q1', choiceId: 'a' },
    { questionId: 'q2', choiceId: 'x' }
  ];
}

export function mixedAnswers() {
  return [
    { questionId: 'q1', choiceId: 'a' },
    { questionId: 'q2', choiceId: 'y' }
  ];
}

export function wrongAnswers() {
  return [
    { questionId: 'q1', choiceId: 'b' },
    { questionId: 'q2', choiceId: 'y' }
  ];
}

export function defaultSessions() {
  return [
    {
      sessionToken: 'session-alice',
      sessionId: 'session-1',
      accountId: 'account-a',
      familyId: FAMILY,
      profileIds: [PROFILE, OTHER_PROFILE],
      deviceId: 'device-a',
      status: 'active'
    },
    {
      sessionToken: 'session-alice-2',
      sessionId: 'session-2',
      accountId: 'account-a',
      familyId: FAMILY,
      profileIds: [PROFILE],
      deviceId: 'device-b',
      status: 'active'
    },
    {
      sessionToken: 'session-bob',
      sessionId: 'session-3',
      accountId: 'account-a',
      familyId: FAMILY,
      profileIds: [OTHER_PROFILE],
      deviceId: 'device-c',
      status: 'active'
    },
    {
      sessionToken: 'session-other',
      sessionId: 'session-4',
      accountId: 'account-b',
      familyId: OTHER_FAMILY,
      profileIds: ['profile-other'],
      deviceId: 'device-d',
      status: 'active'
    },
    {
      sessionToken: 'session-revoked',
      sessionId: 'session-5',
      accountId: 'account-a',
      familyId: FAMILY,
      profileIds: [PROFILE],
      deviceId: 'device-e',
      status: 'revoked'
    }
  ];
}

export function createHarness({ quizzes = [makeQuiz()], sessions = defaultSessions() } = {}) {
  const hash = createHashPort();
  const store = createServerStore();
  const clock = createClock();
  const ids = createIdPort();
  const authorization = createAuthorizationPort(sessions);
  const catalog = createQuizCatalog(quizzes);
  const service = new QuizCompletionServer({ authorization, catalog, store, hash, clock, ids });
  const gateway = createServerGateway(service);
  return { hash, store, clock, ids, authorization, catalog, service, gateway };
}

export function serverInput(overrides = {}) {
  return {
    operationId: 'op-1',
    attemptId: 'attempt-1',
    quizId: 'quiz-1',
    quizVersion: 'v1',
    answers: correctAnswers(),
    profileId: PROFILE,
    familyId: FAMILY,
    sessionToken: 'session-alice',
    baseRevision: 0,
    ...overrides
  };
}

export function offlineInput(overrides = {}) {
  return {
    operationId: 'op-local-1',
    attemptId: 'attempt-local-1',
    quizId: 'quiz-1',
    quizVersion: 'v1',
    answers: correctAnswers(),
    profileId: PROFILE,
    familyId: FAMILY,
    ...overrides
  };
}

export function localScope(overrides = {}) {
  return {
    installationId: 'installation-a',
    familyId: FAMILY,
    profileId: PROFILE,
    ...overrides
  };
}

export function createLocalHarness(harness, scope = localScope(), store = createLocalStore()) {
  const core = new OfflineQuizCompletionCore({
    store,
    server: harness.gateway,
    hash: harness.hash,
    scope
  });
  return { core, store, scope };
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

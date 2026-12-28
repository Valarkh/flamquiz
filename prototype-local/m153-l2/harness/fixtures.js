export const FAMILY = 'family-a';
export const PROFILE = 'profile-alice';
export const OTHER_PROFILE = 'profile-bob';

export function makeQuiz({
  id = 'quiz-1',
  version = 'v1',
  familyId = FAMILY,
  profileId = PROFILE,
  chapterId = 'chapter-1'
} = {}) {
  return {
    id,
    version,
    familyId,
    profileId,
    chapterId,
    questions: [
      { id: 'q1', points: 1, choices: [{ id: 'a' }, { id: 'b' }], correctChoiceId: 'a' },
      { id: 'q2', points: 1, choices: [{ id: 'x' }, { id: 'y' }], correctChoiceId: 'x' }
    ],
    reward: { thresholds: [{ minPercent: 100, stars: 2 }, { minPercent: 50, stars: 1 }] }
  };
}

export function correctAnswers() {
  return [{ questionId: 'q1', choiceId: 'a' }, { questionId: 'q2', choiceId: 'x' }];
}

export function mixedAnswers() {
  return [{ questionId: 'q1', choiceId: 'a' }, { questionId: 'q2', choiceId: 'y' }];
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
      sessionToken: 'session-bob',
      sessionId: 'session-2',
      accountId: 'account-a',
      familyId: FAMILY,
      profileIds: [OTHER_PROFILE],
      deviceId: 'device-b',
      status: 'active'
    }
  ];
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

export function serverInput(overrides = {}) {
  return {
    operationId: 'op-server-1',
    attemptId: 'attempt-server-1',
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

export function localScope(overrides = {}) {
  return {
    installationId: 'installation-a',
    familyId: FAMILY,
    profileId: PROFILE,
    ...overrides
  };
}

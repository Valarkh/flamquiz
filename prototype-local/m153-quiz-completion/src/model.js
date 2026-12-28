import { hashCanonical } from './canonical.js';
import { clone, fail, isRecord, requireCondition } from './errors.js';

const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const DIGEST = /^[a-f0-9]{64}$/;
const FORBIDDEN_CLIENT_FIELDS = new Set([
  'score', 'correctCount', 'earnedPoints', 'maxScore', 'percent', 'stars',
  'starsAwarded', 'starsTotal', 'progress', 'progression', 'total', 'revision'
]);

export function identifier(value, label) {
  requireCondition(typeof value === 'string' && IDENTIFIER.test(value), 'INVALID_OPERATION', `${label} is invalid`);
  return value;
}

export function scopeKey(scope) {
  return JSON.stringify([scope.familyId, scope.profileId]);
}

export function localScopeKey(scope) {
  return JSON.stringify([scope.installationId, scope.familyId, scope.profileId]);
}

export function emptyProjection() {
  return {
    completedQuizIds: [],
    bestPercentByQuiz: {},
    chapterAverages: {},
    starsTotal: 0
  };
}

export function emptyServerState(scope) {
  return {
    familyId: scope.familyId,
    profileId: scope.profileId,
    revision: 0,
    operations: {},
    attempts: {},
    receipts: {},
    conflicts: [],
    history: [],
    rewardEvents: [],
    projection: emptyProjection()
  };
}

export function emptyLocalState() {
  return {
    outbox: [],
    receipts: {},
    cache: null,
    conflicts: [],
    quarantine: [],
    nextSequence: 1
  };
}

export function normalizeAnswers(value) {
  requireCondition(Array.isArray(value) && value.length <= 1000, 'INVALID_ANSWERS', 'Answers must be an array of at most 1000 entries');
  const seen = new Set();
  const answers = value.map((entry) => {
    requireCondition(isRecord(entry), 'INVALID_ANSWERS', 'Answer entry is invalid');
    const keys = Object.keys(entry).sort();
    requireCondition(keys.length === 2 && keys[0] === 'choiceId' && keys[1] === 'questionId', 'INVALID_ANSWERS', 'Answer fields are invalid');
    const questionId = identifier(entry.questionId, 'questionId');
    const choiceId = identifier(entry.choiceId, 'choiceId');
    requireCondition(!seen.has(questionId), 'INVALID_ANSWERS', 'Duplicate question answer');
    seen.add(questionId);
    return { questionId, choiceId };
  });
  return answers.sort((left, right) => left.questionId.localeCompare(right.questionId));
}

export function normalizeCompletion(input, principal, { server = false } = {}) {
  requireCondition(isRecord(input), 'INVALID_OPERATION', 'Operation input is required');
  for (const key of Object.keys(input)) {
    requireCondition(!FORBIDDEN_CLIENT_FIELDS.has(key), 'CLIENT_REWARD_FORBIDDEN', `Client field ${key} is forbidden`);
    requireCondition([
      'operationId', 'attemptId', 'quizId', 'quizVersion', 'answers',
      'profileId', 'familyId', 'sessionToken', 'baseRevision'
    ].includes(key), 'INVALID_OPERATION', `Unknown operation field ${key}`);
  }
  if (!server) {
    requireCondition(!Object.hasOwn(input, 'sessionToken') && !Object.hasOwn(input, 'baseRevision'), 'INVALID_OPERATION', 'Session and base revision are not accepted by completeOffline');
  }
  if (input.profileId !== undefined) {
    requireCondition(input.profileId === principal.profileId, server ? 'FORBIDDEN' : 'LOCAL_ID_CONFLICT', 'Profile scope mismatch');
  }
  if (input.familyId !== undefined) {
    requireCondition(input.familyId === principal.familyId, server ? 'FORBIDDEN' : 'LOCAL_ID_CONFLICT', 'Family scope mismatch');
  }
  const operationId = identifier(input.operationId, 'operationId');
  const attemptId = identifier(input.attemptId, 'attemptId');
  const quizId = identifier(input.quizId, 'quizId');
  const quizVersion = identifier(input.quizVersion, 'quizVersion');
  const answers = normalizeAnswers(input.answers);
  let baseRevision;
  if (server) {
    requireCondition(Number.isSafeInteger(input.baseRevision) && input.baseRevision >= 0, 'INVALID_OPERATION', 'baseRevision must be a non-negative integer');
    requireCondition(typeof input.sessionToken === 'string' && input.sessionToken.length >= 1 && input.sessionToken.length <= 512, 'SESSION_INVALID', 'sessionToken is invalid');
    baseRevision = input.baseRevision;
  }
  const business = {
    familyId: principal.familyId,
    profileId: principal.profileId,
    attemptId,
    quizId,
    quizVersion,
    answers
  };
  return {
    operationId,
    attemptId,
    quizId,
    quizVersion,
    answers,
    business,
    baseRevision,
    sessionToken: input.sessionToken
  };
}

function round6(value) {
  return Number(value.toFixed(6));
}

export function computeQuizOutcome(quiz, business) {
  requireCondition(isRecord(quiz), 'QUIZ_NOT_FOUND', 'Quiz was not found');
  requireCondition(quiz.id === business.quizId && quiz.familyId === business.familyId && quiz.profileId === business.profileId, 'QUIZ_NOT_FOUND', 'Quiz scope mismatch');
  requireCondition(quiz.version === business.quizVersion, 'QUIZ_VERSION_CONFLICT', 'Quiz version mismatch');
  requireCondition(typeof quiz.chapterId === 'string' && quiz.chapterId.length > 0 && quiz.chapterId.length <= 128, 'INVALID_OPERATION', 'Quiz chapter is invalid');
  requireCondition(Array.isArray(quiz.questions) && quiz.questions.length > 0 && quiz.questions.length <= 1000, 'INVALID_OPERATION', 'Quiz questions are invalid');
  const questions = new Map();
  let maxScore = 0;
  for (const question of quiz.questions) {
    requireCondition(isRecord(question), 'INVALID_OPERATION', 'Question is invalid');
    const questionId = identifier(question.id, 'question id');
    requireCondition(!questions.has(questionId), 'INVALID_OPERATION', 'Duplicate quiz question');
    requireCondition(Number.isSafeInteger(question.points) && question.points > 0, 'INVALID_OPERATION', 'Question points are invalid');
    requireCondition(Array.isArray(question.choices) && question.choices.length >= 2 && question.choices.length <= 100, 'INVALID_OPERATION', 'Question choices are invalid');
    const choices = new Set();
    for (const choice of question.choices) {
      requireCondition(isRecord(choice), 'INVALID_OPERATION', 'Choice is invalid');
      const choiceId = identifier(choice.id, 'choice id');
      requireCondition(!choices.has(choiceId), 'INVALID_OPERATION', 'Duplicate question choice');
      choices.add(choiceId);
    }
    requireCondition(choices.has(question.correctChoiceId), 'INVALID_OPERATION', 'Correct choice is invalid');
    questions.set(questionId, { points: question.points, choices, correctChoiceId: question.correctChoiceId });
    maxScore += question.points;
  }
  requireCondition(Number.isSafeInteger(maxScore) && maxScore > 0, 'INVALID_OPERATION', 'Quiz maximum score is invalid');
  requireCondition(business.answers.length === questions.size, 'INVALID_ANSWERS', 'Every quiz question requires exactly one answer');
  let earnedPoints = 0;
  for (const answer of business.answers) {
    const question = questions.get(answer.questionId);
    requireCondition(question && question.choices.has(answer.choiceId), 'INVALID_ANSWERS', 'Unknown question or choice');
    if (answer.choiceId === question.correctChoiceId) earnedPoints += question.points;
  }
  const percent = round6((earnedPoints / maxScore) * 100);
  const thresholds = quiz.reward?.thresholds ?? [];
  requireCondition(Array.isArray(thresholds), 'INVALID_OPERATION', 'Reward policy is invalid');
  let stars = 0;
  for (const threshold of thresholds) {
    requireCondition(isRecord(threshold) && Number.isFinite(threshold.minPercent) && threshold.minPercent >= 0 && threshold.minPercent <= 100 && Number.isSafeInteger(threshold.stars) && threshold.stars >= 0 && threshold.stars <= 100, 'INVALID_OPERATION', 'Reward threshold is invalid');
    if (percent >= threshold.minPercent) stars = Math.max(stars, threshold.stars);
  }
  return {
    chapterId: quiz.chapterId,
    earnedPoints,
    maxScore,
    percent,
    stars
  };
}

export function rebuildProjection(state) {
  const best = new Map();
  const chapters = new Map();
  for (const entry of state.history) {
    requireCondition(isRecord(entry) && typeof entry.quizId === 'string' && typeof entry.chapterId === 'string', 'PROJECTION_CONFLICT', 'History entry is invalid');
    if (entry.status !== 'completed') continue;
    requireCondition(Number.isFinite(entry.percent) && entry.percent >= 0 && entry.percent <= 100, 'PROJECTION_CONFLICT', 'Completed result percent is invalid');
    if (chapters.has(entry.quizId) && chapters.get(entry.quizId) !== entry.chapterId) {
      fail('PROJECTION_CONFLICT', 'Quiz chapter changed within the same quiz identity');
    }
    chapters.set(entry.quizId, entry.chapterId);
    const current = best.get(entry.quizId);
    if (!current || entry.percent > current.percent) best.set(entry.quizId, entry);
  }
  const chapterValues = new Map();
  const bestPercentByQuiz = {};
  for (const quizId of [...best.keys()].sort()) {
    const entry = best.get(quizId);
    bestPercentByQuiz[quizId] = entry.percent;
    const chapterId = chapters.get(quizId);
    if (!chapterValues.has(chapterId)) chapterValues.set(chapterId, []);
    chapterValues.get(chapterId).push(entry.percent);
  }
  const chapterAverages = {};
  for (const chapterId of [...chapterValues.keys()].sort()) {
    const values = chapterValues.get(chapterId);
    chapterAverages[chapterId] = round6(values.reduce((sum, value) => sum + value, 0) / values.length);
  }
  let starsTotal = 0;
  for (const event of state.rewardEvents) {
    requireCondition(isRecord(event) && Number.isFinite(event.stars) && event.stars >= 0, 'PROJECTION_CONFLICT', 'Reward event is invalid');
    starsTotal += event.stars;
  }
  state.projection = {
    completedQuizIds: [...best.keys()].sort(),
    bestPercentByQuiz,
    chapterAverages,
    starsTotal: round6(starsTotal)
  };
  return state.projection;
}

export async function createSnapshot(hashPort, state, scope) {
  requireCondition(state.familyId === scope.familyId && state.profileId === scope.profileId, 'SERVER_RESPONSE_INVALID', 'Snapshot scope mismatch');
  requireCondition(Number.isSafeInteger(state.revision) && state.revision >= 0, 'SERVER_RESPONSE_INVALID', 'Snapshot revision is invalid');
  const data = {
    familyId: scope.familyId,
    profileId: scope.profileId,
    history: clone(state.history),
    rewardEvents: clone(state.rewardEvents),
    projection: clone(state.projection),
    conflicts: clone(state.conflicts),
    // M165 — projection pédagogique certifiée serveur (badges, leçons, flamme).
    // Additive : absente des snapshots produits sans elle, les 4 champs historiques sont inchangés.
    ...(state.progression !== undefined ? { progression: clone(state.progression) } : {})
  };
  const payloadHash = await hashCanonical(hashPort, {
    familyId: scope.familyId,
    profileId: scope.profileId,
    revision: state.revision,
    data
  });
  return {
    source: 'server',
    familyId: scope.familyId,
    profileId: scope.profileId,
    revision: state.revision,
    data,
    payloadHash
  };
}

export async function validateSnapshot(snapshot, scope, hashPort) {
  requireCondition(isRecord(snapshot), 'SERVER_RESPONSE_INVALID', 'Snapshot is required');
  const keys = Object.keys(snapshot).sort();
  requireCondition(keys.join(',') === 'data,familyId,payloadHash,profileId,revision,source', 'SERVER_RESPONSE_INVALID', 'Snapshot fields are invalid');
  requireCondition(snapshot.source === 'server' && snapshot.familyId === scope.familyId && snapshot.profileId === scope.profileId, 'SERVER_RESPONSE_INVALID', 'Snapshot source or scope is invalid');
  requireCondition(Number.isSafeInteger(snapshot.revision) && snapshot.revision >= 0, 'SERVER_RESPONSE_INVALID', 'Snapshot revision is invalid');
  requireCondition(isRecord(snapshot.data) && Array.isArray(snapshot.data.history) && Array.isArray(snapshot.data.rewardEvents) && Array.isArray(snapshot.data.conflicts) && isRecord(snapshot.data.projection), 'SERVER_RESPONSE_INVALID', 'Snapshot data is invalid');
  requireCondition(snapshot.data.familyId === scope.familyId && snapshot.data.profileId === scope.profileId, 'SERVER_RESPONSE_INVALID', 'Snapshot data scope is invalid');
  requireCondition(typeof snapshot.payloadHash === 'string' && DIGEST.test(snapshot.payloadHash), 'SERVER_RESPONSE_INVALID', 'Snapshot digest is invalid');
  const expected = await hashCanonical(hashPort, {
    familyId: snapshot.familyId,
    profileId: snapshot.profileId,
    revision: snapshot.revision,
    data: snapshot.data
  });
  requireCondition(expected === snapshot.payloadHash, 'SERVER_RESPONSE_INVALID', 'Snapshot digest mismatch');
  return clone(snapshot);
}

export function applySnapshotToLocal(state, snapshot) {
  const current = state.cache;
  if (current && snapshot.revision < current.revision) return 'stale';
  if (current && snapshot.revision === current.revision) {
    if (snapshot.payloadHash === current.payloadHash) return 'unchanged';
    state.quarantine.push({
      reason: 'SNAPSHOT_CONFLICT',
      preserved: clone(current),
      rejected: clone(snapshot)
    });
    return 'conflict';
  }
  state.cache = clone(snapshot);
  return 'applied';
}

export function validateReceipt(receipt, operation, scope, { duplicateAttempt = false, snapshot } = {}) {
  requireCondition(isRecord(receipt) && receipt.status === 'applied', 'RECEIPT_MISMATCH', 'Receipt is invalid');
  requireCondition(receipt.familyId === scope.familyId && receipt.profileId === scope.profileId, 'RECEIPT_MISMATCH', 'Receipt scope mismatch');
  requireCondition(receipt.attemptId === operation.attemptId && receipt.payloadHash === operation.payloadHash, 'RECEIPT_MISMATCH', 'Receipt attempt mismatch');
  requireCondition(Number.isSafeInteger(receipt.revision) && receipt.revision > 0, 'RECEIPT_MISMATCH', 'Receipt revision is invalid');
  requireCondition(typeof receipt.payloadHash === 'string' && DIGEST.test(receipt.payloadHash) && typeof receipt.operationFingerprint === 'string' && DIGEST.test(receipt.operationFingerprint), 'RECEIPT_MISMATCH', 'Receipt digest is invalid');
  if (!duplicateAttempt) {
    requireCondition(receipt.operationId === operation.operationId && receipt.operationFingerprint === operation.operationFingerprint, 'RECEIPT_MISMATCH', 'Receipt operation mismatch');
  } else {
    requireCondition(isRecord(snapshot) && Array.isArray(snapshot.data?.history), 'RECEIPT_MISMATCH', 'Duplicate attempt requires a restored snapshot');
    requireCondition(snapshot.data.history.some((entry) => entry.attemptId === operation.attemptId && entry.payloadHash === operation.payloadHash), 'RECEIPT_MISMATCH', 'Duplicate attempt is absent from server history');
  }
  requireCondition(isRecord(snapshot) && Number.isSafeInteger(snapshot.revision) && snapshot.revision >= receipt.revision, 'RECEIPT_MISMATCH', 'Receipt is newer than its snapshot');
  return true;
}

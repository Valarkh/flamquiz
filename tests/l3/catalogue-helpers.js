import { createRequire } from 'node:module';
import { parseRuntimeConfig, createFlamQuizRuntime } from '../../runtime/src/index.js';

const require = createRequire(new URL('../../backend/package.json', import.meta.url));
const { createClient } = require('@supabase/supabase-js');

export const PASSWORD = 'parent-pass-123';
export const LESSON_ID = '6e.maths.nombres-et-calculs.calcul';

export function envValue(...names) {
  for (const name of names) {
    const raw = process.env[name];
    if (raw) return raw.trim().replace(/^['"]|['"]$/g, '');
  }
  return '';
}

export async function createParent(supabaseUrl, serviceKey, email) {
  const response = await fetch(supabaseUrl + '/auth/v1/admin/users', {
    method: 'POST',
    headers: { apikey: serviceKey, authorization: `Bearer ${serviceKey}`, 'content-type': 'application/json' },
    body: JSON.stringify({ email, password: PASSWORD, email_confirm: true })
  });
  const payload = await response.json().catch(() => ({}));
  assertStatus([200, 201].includes(response.status), `création ${email}: ${JSON.stringify(payload)}`);
}

function assertStatus(value, message) {
  if (!value) throw new Error(message);
}

function memoryStorage() {
  const map = new Map();
  return {
    getItem: key => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => { map.set(key, String(value)); },
    removeItem: key => { map.delete(key); }
  };
}

function memoryDeviceStorage() {
  let deviceId = null;
  return { get: async () => deviceId, set: async value => { deviceId = value ?? null; } };
}

export function makeRuntime({ baseUrl, supabaseUrl, anonKey, ai = null, revisionResources = null }) {
  const config = parseRuntimeConfig({
    schemaVersion: 1,
    api: { baseUrl },
    supabase: { url: supabaseUrl, anonKey },
    ...(ai ? { ai } : {}),
    ...(revisionResources ? { revisionResources } : {})
  });
  const storage = memoryStorage();
  return createFlamQuizRuntime({
    config,
    deviceStorage: memoryDeviceStorage(),
    fetchImpl: globalThis.fetch,
    createSupabaseClient: (url, key, options) => createClient(url, key, {
      ...options,
      auth: { ...options.auth, storage, autoRefreshToken: false, detectSessionInUrl: false }
    })
  });
}

export async function requestHeaders(runtime) {
  const session = await runtime.getSession();
  const deviceId = await runtime.getDeviceId();
  return { authorization: `Bearer ${session.access_token}`, 'x-device-id': deviceId, 'content-type': 'application/json' };
}

export function technicalQuestions(count) {
  return Array.from({ length: count }, (_, index) => ({
    id: `q${index + 1}`,
    choices: [{ id: `q${index + 1}-c1` }, { id: `q${index + 1}-c2` }],
    correctChoiceId: `q${index + 1}-c1`
  }));
}

export async function publishPersonalQuiz(runtime, profileId, quizId, count = 2) {
  const published = await runtime.publishQuizVersion(profileId, {
    quizId,
    chapterId: 'nombres-et-calculs',
    title: 'Calcul',
    subject: 'Maths',
    level: '6e',
    lessonId: LESSON_ID,
    quizType: 'training',
    questions: technicalQuestions(count)
  });
  const quizVersion = published.quiz.quizVersion;
  const payload = {
    id: quizId,
    quizId,
    quizVersion,
    title: 'Calcul',
    subject: 'Maths',
    subjectId: 'Maths',
    level: '6e',
    levelId: '6e',
    chapterId: 'nombres-et-calculs',
    chapitre: 'Nombres et calculs',
    lessonId: LESSON_ID,
    quizType: 'training',
    train: true,
    questions: Array.from({ length: count }, (_, index) => ({
      q: `Combien font ${index + 2} + ${index + 2} ?`,
      choices: [String((index + 2) * 2), String(index + 20)],
      answer: 0,
      why: `Le résultat est ${(index + 2) * 2}.`,
      tip: 'Calculer étape par étape.',
      choiceIds: [`q${index + 1}-c1`, `q${index + 1}-c2`]
    })),
    best: null
  };
  await runtime.putProfileDocument(profileId, quizId, payload, 0);
  return { payload, quizVersion };
}

export function iso(offsetMs) {
  return new Date(Date.now() + offsetMs).toISOString();
}

export function automatedEvidence(consultedOffset = -3 * 60 * 60 * 1000) {
  return {
    answerCorroborated: true,
    explanationCorroborated: true,
    contextChecked: true,
    contradictionsChecked: true,
    factClass: 'simple',
    sensitivity: 'none',
    complexity: 'simple',
    ambiguity: 'none',
    contradictions: 'none',
    sources: [
      {
        url: 'https://education.example.fr/arithmetique',
        title: 'Référentiel de mathématiques',
        publisher: 'Ministère exemple',
        consultedAt: iso(consultedOffset),
        independent: true,
        role: 'domain',
        independenceGroup: 'ministry',
        conclusion: 'concordant',
        supportsAnswer: true,
        supportsExplanation: true
      },
      {
        url: 'https://university.example.org/arithmetique',
        title: 'Notes de cours universitaires',
        publisher: 'Université exemple',
        consultedAt: iso(consultedOffset),
        independent: true,
        role: 'domain',
        independenceGroup: 'university',
        conclusion: 'concordant',
        supportsAnswer: true,
        supportsExplanation: true
      }
    ]
  };
}

export function humanEvidence() {
  return {
    answerCorroborated: true,
    explanationCorroborated: true,
    contextChecked: true,
    contradictionsChecked: true,
    factClass: 'simple',
    sensitivity: 'none',
    complexity: 'simple',
    ambiguity: 'none',
    contradictions: 'none',
    reviewNote: 'Réponse et explication relues par un valideur humain identifié.',
    sources: []
  };
}

export function approved(method, registrarId, overrides = {}) {
  return {
    status: 'approved',
    method,
    validatorId: registrarId,
    evidence: method === 'human' ? humanEvidence() : automatedEvidence(),
    approvedAt: iso(-60 * 60 * 1000),
    ...overrides
  };
}

export function registrationInput(source, registrarId, editorialKey, validations) {
  return {
    payload: source.payload,
    validations,
    registrarId,
    editorialKey,
    contribution: {
      rightsBasis: 'original',
      rightsNote: 'Contribution originale avec droits de publication confirmés par le contributeur.',
      rightsConfirmed: true
    }
  };
}

export async function authorisedQuizzes(runtime, profileId) {
  const response = await runtime.getProfileCatalogueQuizzes(profileId);
  if (response.catalogueQuizzes.contentScope !== 'official-shared') throw new Error('catalogue scope is not official-shared');
  return response.catalogueQuizzes.quizzes;
}

let completionCounter = 0;
export async function completeVariant(runtime, profileId, variant, prefix = 'm173') {
  const snapshot = await runtime.getProfileSnapshot(profileId, 'm153');
  completionCounter += 1;
  const result = await runtime.completeQuiz(profileId, {
    operationId: `op-${prefix}-${completionCounter}`,
    attemptId: `attempt-${prefix}-${completionCounter}`,
    quizId: variant.quizId,
    quizVersion: variant.quizVersion,
    baseRevision: snapshot.snapshot.revision,
    answers: variant.questions.map((question, index) => ({
      questionId: `q${index + 1}`,
      choiceId: question.choiceIds[question.answer]
    }))
  });
  if (result.status !== 'applied') throw new Error(JSON.stringify(result));
  if (result.outcome.earnedPoints !== variant.questions.length) throw new Error('unexpected official quiz score');
  return result;
}

export async function seedRootRegistrar(sql, principal, registrarId = 'root-admin') {
  await sql`
    insert into flamquiz.catalogue_registrars(registrar_id, account_id, display_name, created_by)
    values (${registrarId}, ${principal.accountId}, 'Administrateur editorial de test', ${registrarId})
  `;
  for (const permission of ['contribute', 'validate_human', 'validate_automated', 'revoke', 'administer']) {
    await sql`
      insert into flamquiz.catalogue_registrar_permissions(registrar_id, permission, granted_by)
      values (${registrarId}, ${permission}, ${registrarId})
    `;
  }
}

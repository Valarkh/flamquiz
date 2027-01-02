import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright';
import { createDatabase } from '../../../backend/src/db.js';
import { assertNoAiGeneration } from './ai-request-contract.js';
import {
  createParent, makeRuntime, seedRootRegistrar, authorisedQuizzes, PASSWORD
} from '../../../tests/l3/catalogue-helpers.js';
import {
  M175_LESSON_ID, M175_SYNTHETIC_MARKER,
  createM175SyntheticSubmission, createM175SyntheticEvidence
} from '../../../tests/fixtures/m175/synthetic-quiz.js';

const SUPABASE_URL = (process.env.SUPABASE_URL || process.env.API_URL || '').replace(/\/$/, '');
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SERVICE_ROLE_KEY || process.env.SECRET_KEY || '';
const ANON_KEY = process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_PUBLISHABLE_KEY || process.env.ANON_KEY || '';
const DATABASE_URL = process.env.DATABASE_URL || process.env.DB_URL || '';
const API_BASE_URL = (process.env.API_BASE_URL || 'http://127.0.0.1:43229').replace(/\/$/, '');
const APP_ORIGIN = (process.env.APP_ORIGIN || 'http://127.0.0.1:4173').replace(/\/$/, '');
const REPOSITORY = resolve(new URL('.', import.meta.url).pathname, '../../..');
const CAPTURE_DIR = process.env.HOME_NATIVE_ARTIFACT_DIR
  ? resolve(process.env.HOME_NATIVE_ARTIFACT_DIR, 'm175-captures')
  : '/tmp/flamquiz-m175-captures';
const PUBLIC_FONT_HOSTS = new Set(['fonts.googleapis.com', 'fonts.gstatic.com']);
const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '::1']);

assert.ok(SUPABASE_URL && SERVICE_KEY && ANON_KEY && DATABASE_URL, 'environnement E2E M175 incomplet');
for (const [name, value] of Object.entries({ SUPABASE_URL, DATABASE_URL, API_BASE_URL, APP_ORIGIN })) {
  assert.ok(/127\.0\.0\.1|localhost|::1/.test(value), `${name} doit être loopback`);
}
mkdirSync(CAPTURE_DIR, { recursive: true });

const state = {
  sql: null,
  browser: null,
  suffix: 0,
  familyA: null,
  familyB: null,
  submissionId: null,
  variant: null,
  editorialKey: '',
  aiBaseline: 0,
  contexts: []
};

function nodeRuntime() {
  return makeRuntime({ baseUrl: API_BASE_URL, supabaseUrl: SUPABASE_URL, anonKey: ANON_KEY });
}

async function createAccount(label) {
  const email = `m175-e2e-${label}-${state.suffix}@example.test`;
  await createParent(SUPABASE_URL, SERVICE_KEY, email);
  const currentRuntime = nodeRuntime();
  await currentRuntime.signIn(email, PASSWORD);
  await currentRuntime.enrollDevice(`m175-e2e-${label}-${state.suffix}`);
  const family = await currentRuntime.createFamily(`Famille synthèse M175 E2E ${label}`);
  const profile = await currentRuntime.createProfile(`Profil synthèse ${label}`, family.snapshot.revision, '6e');
  const profileId = profile.profile.profile_id;
  const session = await currentRuntime.getSession();
  return {
    runtime: currentRuntime,
    email,
    familyId: family.family.family_id,
    profileId,
    principal: { accountId: session.user.id, familyId: family.family.family_id, profileId }
  };
}

async function newContext(label) {
  const context = await state.browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  page.setDefaultTimeout(30000);
  const entry = { label, context, page, pageErrors: [], externalRequests: [], aiRequests: [] };
  page.on('pageerror', error => entry.pageErrors.push(error.message));
  page.on('request', request => {
    try {
      const url = new URL(request.url());
      if (!LOOPBACK_HOSTS.has(url.hostname) && !PUBLIC_FONT_HOSTS.has(url.hostname)) entry.externalRequests.push(request.url());
      if (/\/ai(?:\/|$)/i.test(url.pathname) || /ai-generation|generate/i.test(url.pathname)) entry.aiRequests.push({ method: request.method(), url: request.url() });
    } catch {}
  });
  await page.route(url => PUBLIC_FONT_HOSTS.has(new URL(url).hostname), route => route.abort());
  state.contexts.push(entry);
  return entry;
}

async function login(entry) {
  await entry.page.goto(APP_ORIGIN + '/', { waitUntil: 'domcontentloaded' });
  await entry.page.locator('#auth-form').waitFor();
  await entry.page.locator('#auth-form input[name=email]').fill(entry.email);
  await entry.page.locator('#auth-form input[name=password]').fill(PASSWORD);
  await entry.page.locator('#auth-submit').click();
  await entry.page.locator('#profile-form').waitFor({ timeout: 40000 });
}

async function openChildSpace(page, profileId) {
  const picker = page.locator('#child-picker');
  if (await picker.count()) await picker.first().click();
  await page.locator(`[data-profile-choice="${profileId}"]`).click();
  await page.locator('[data-screen=child-space]').waitFor({ timeout: 30000 });
  await page.locator('.native-hero').waitFor({ timeout: 40000 });
}

async function openCatalogueLesson(page) {
  await page.locator('[data-native-nav=catalogue]').click();
  const lesson = page.locator(`[data-catalogue-lesson="${M175_LESSON_ID}"]`);
  await lesson.waitFor({ timeout: 40000 });
  await lesson.click();
  await page.locator('[data-catalogue-lesson-detail]').waitFor();
}

async function capture(page, name) {
  await page.screenshot({ path: resolve(CAPTURE_DIR, name), fullPage: true });
}

async function answerQuestion(frame, questionFragment, choiceLabel, last = false) {
  await frame.locator(`canvas[aria-label*="${questionFragment}"]`).waitFor({ timeout: 30000 });
  await frame.locator(`button.hit[aria-label="${choiceLabel}"]`).dispatchEvent('click');
  await frame.locator(`canvas[aria-label*="${questionFragment}"][aria-label*="Bravo"]`).waitFor({ timeout: 30000 });
  await frame.locator(`button.hit[aria-label="${last ? 'Voir le score' : 'Question suivante'}"]`).dispatchEvent('click');
}

async function waitForSql(description, query, predicate, timeoutMs = 40000) {
  const deadline = Date.now() + timeoutMs;
  let last = null;
  while (Date.now() < deadline) {
    last = await query();
    if (predicate(last)) return last;
    await new Promise(resolvePromise => setTimeout(resolvePromise, 500));
  }
  throw new Error(`SQL timeout: ${description} — dernier état: ${JSON.stringify(last)}`);
}

async function attemptsFor(profileId, quizId) {
  return await state.sql`
    select attempt_id, operation_id, family_id, profile_id, quiz_id, quiz_version, outcome, status
    from flamquiz.attempts
    where profile_id = ${profileId} and quiz_id = ${quizId}`;
}

async function localOfficialOperations(page, quizId) {
  return await page.evaluate(async identifier => {
    const databases = await indexedDB.databases();
    const matches = [];
    for (const description of databases) {
      if (!description.name?.startsWith('flamquiz-sync-')) continue;
      const db = await new Promise((resolve, reject) => {
        const request = indexedDB.open(description.name);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      if (!db.objectStoreNames.contains('operations')) {
        db.close();
        continue;
      }
      const records = await new Promise((resolve, reject) => {
        const request = db.transaction('operations', 'readonly').objectStore('operations').getAll();
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      db.close();
      for (const record of records) {
        const copiesQuiz = record.documentId === identifier
          || (Array.isArray(record.value?.questions) && JSON.stringify(record.value).includes(identifier));
        if (copiesQuiz) {
          matches.push({ database: description.name, documentId: record.documentId, status: record.status });
        }
      }
    }
    return matches;
  }, quizId);
}

async function snapshotState(current) {
  const response = await current.runtime.getProfileSnapshot(current.profileId, 'm153');
  const snapshot = response.snapshot;
  return {
    revision: snapshot.revision,
    data: snapshot.data,
    history: snapshot.data.history.filter(entry => entry.quizId === state.variant.quizId),
    lesson: snapshot.data.progression.lessons.find(entry => entry.lessonId === M175_LESSON_ID)
  };
}

async function officialFor(current) {
  const quizzes = await authorisedQuizzes(current.runtime, current.profileId);
  return quizzes.find(quiz => quiz.quizId === state.variant.quizId && quiz.quizVersion === state.variant.quizVersion);
}

test.before(async () => {
  state.sql = createDatabase(DATABASE_URL);
  state.browser = await chromium.launch({ headless: true });
  state.suffix = Date.now();
  state.editorialKey = `m175-e2e-synthetic-do-not-publish-${state.suffix}`;
  state.aiBaseline = (await state.sql`select count(*)::int as count from flamquiz.ai_generations`)[0].count;
  state.familyA = await createAccount('a');
  state.familyB = await createAccount('b');
  const rootRegistrarId = `root-m175-e2e-${state.suffix}`;
  await seedRootRegistrar(state.sql, state.familyA.principal, rootRegistrarId);
  await state.familyA.runtime.registerCuratorRegistrar({
    email: state.familyB.email,
    displayName: 'Validateur technique synthétique M175 E2E B',
    permissions: ['validate_human', 'revoke', 'administer'],
    reason: 'Revue indépendante de la fixture synthétique dans la stack jetable M175 E2E.'
  });
  const submitted = await state.familyA.runtime.submitCuratorContribution(createM175SyntheticSubmission(state.editorialKey));
  state.submissionId = submitted.contribution.submissionId;
  assert.equal(submitted.contribution.status, 'pending');
  for (const sourceQuestionId of ['q1', 'q2']) {
    await state.familyB.runtime.reviewCuratorQuestion(state.submissionId, {
      sourceQuestionId,
      decision: 'approved',
      method: 'human',
      evidence: createM175SyntheticEvidence(),
      pedagogicalNote: 'Revue technique de la fixture synthétique uniquement ; aucune validation du dossier réel.'
    });
  }
  const published = await state.familyB.runtime.publishCuratorContribution(state.submissionId, 'PUBLIER');
  state.variant = published.quiz;
  assert.ok(state.variant.title.startsWith(M175_SYNTHETIC_MARKER));
  assert.equal(JSON.stringify(state.variant).includes('m175-solides-q'), false);
});

test.after(async () => {
  for (const entry of state.contexts) await entry.context.close().catch(() => {});
  await state.browser?.close().catch(() => {});
  await state.sql?.end().catch(() => {});
});

test('M175 — parcours enfant réel avec fixture synthétique et politique hors ligne préservée', async t => {
  let entry;
  let bBefore;

  await t.test('les deux familles recoivent la même version sans contenu réel ni copie privée', async () => {
    const officialA = await officialFor(state.familyA);
    const officialB = await officialFor(state.familyB);
    assert.ok(officialA && officialB);
    assert.deepEqual(officialA, officialB);
    assert.equal(officialA.quizId, state.variant.quizId);
    assert.equal(officialA.quizVersion, state.variant.quizVersion);
    assert.ok(officialA.title.startsWith(M175_SYNTHETIC_MARKER));
    const copies = await state.sql`select 1 from flamquiz.quiz_versions where quiz_id = ${state.variant.quizId}`;
    assert.equal(copies.length, 0);
    bBefore = await snapshotState(state.familyB);
    assert.equal(bBefore.history.length, 0);
  });

  await t.test('un enfant ouvre le catalogue, joue dans la vraie iframe et obtient un résultat persisté', async () => {
    entry = await newContext('famille-a');
    entry.email = state.familyA.email;
    await login(entry);
    const page = entry.page;
    await openChildSpace(page, state.familyA.profileId);
    await capture(page, '01-home.png');
    await openCatalogueLesson(page);
    const quizButton = page.locator(`[data-catalogue-quiz][data-quiz-id="${state.variant.quizId}"]`);
    await quizButton.waitFor({ timeout: 40000 });
    assert.equal(await page.locator('[data-catalogue-quiz]').count(), 1);
    assert.ok((await quizButton.innerText()).includes(M175_SYNTHETIC_MARKER));
    assert.match(await page.locator('[data-catalogue-lesson-detail]').innerText(), /Aucune génération de quiz n’est lancée et aucun quota n’est utilisé/);
    await capture(page, '02-catalogue-synthetic.png');
    await quizButton.click();
    const frame = page.frameLocator('iframe.game-frame');
    await answerQuestion(frame, 'Combien de cubes', '4');
    await answerQuestion(frame, 'Combien font 1', '2', true);
    await frame.getByText('Tu as obtenu :').waitFor({ timeout: 60000 });
    await frame.getByText('2 / 2').waitFor({ timeout: 30000 });
    await capture(page, '03-result.png');
    await frame.getByRole('button', { name: 'Retour à l’accueil' }).dispatchEvent('click');
    await page.locator('.native-hero').waitFor({ timeout: 40000 });
    await page.locator('[data-progression-certified][data-source="fresh"]').waitFor({ timeout: 40000 });
    await page.waitForFunction(() => /étoile/.test(document.querySelector('[data-progression-stars]')?.textContent || ''));

    const attempts = await waitForSql('tentative M175 A',
      () => attemptsFor(state.familyA.profileId, state.variant.quizId), rows => rows.length === 1);
    assert.equal(attempts[0].status, 'completed');
    assert.equal(attempts[0].family_id, state.familyA.familyId);
    assert.equal(attempts[0].quiz_version, state.variant.quizVersion);
    assert.equal(Number(attempts[0].outcome.earnedPoints), 2);
    assert.equal(Number(attempts[0].outcome.maxScore), 2);
    assert.equal(Number(attempts[0].outcome.percent), 100);
    const aAfter = await snapshotState(state.familyA);
    assert.equal(aAfter.history.length, 1);
    assert.equal(aAfter.history[0].attemptId, attempts[0].attempt_id);
    assert.equal(aAfter.lesson.attempts, 1);
    const bAfter = await snapshotState(state.familyB);
    assert.equal(bAfter.revision, bBefore.revision);
    assert.deepEqual(bAfter.data, bBefore.data);
    assert.equal(bAfter.history.length, 0);
    assert.equal((await attemptsFor(state.familyB.profileId, state.variant.quizId)).length, 0);
    const privateCopies = await state.sql`
      select 1 from flamquiz.profile_documents
      where profile_id = ${state.familyA.profileId} and document_id = ${state.variant.quizId}
    `;
    assert.equal(privateCopies.length, 0);
    assert.deepEqual(await localOfficialOperations(page, state.variant.quizId), [],
      'le quiz officiel ne doit pas être copié dans les opérations locales privées');
  });

  await t.test('hors ligne le catalogue reste lisible mais aucun nouveau quiz officiel ne démarre', async () => {
    const page = entry.page;
    await openCatalogueLesson(page);
    const staleButton = await page.locator(`[data-catalogue-quiz][data-quiz-id="${state.variant.quizId}"]`).elementHandle();
    assert.ok(staleButton);
    await entry.context.setOffline(true);
    await page.locator('[data-native-nav=home]').click();
    await page.locator('.native-hero').waitFor();
    await openCatalogueLesson(page);
    await page.locator('[data-catalogue-source]').filter({ hasText: 'Hors ligne' }).waitFor({ timeout: 40000 });
    assert.equal(await page.locator(`[data-catalogue-lesson="${M175_LESSON_ID}"]`).count(), 1);
    assert.match(await page.locator('[data-catalogue-lesson-detail]').innerText(), /Les autorisations pédagogiques ne peuvent pas être revalidées/);
    assert.match(await page.locator('[data-catalogue-lesson-detail]').innerText(), /Aucun quiz n’est affiché sans preuve serveur fraîche/);
    assert.equal(await page.locator('[data-catalogue-quiz]').count(), 0);
    await staleButton.evaluate(button => button.click());
    await page.waitForTimeout(150);
    assert.equal(await page.locator('iframe.game-frame').count(), 0);
    await capture(page, '04-offline-catalogue-no-authorization.png');
  });

  await t.test('la révocation est globale et conserve le résultat historique de la famille A', async () => {
    const page = entry.page;
    await entry.context.setOffline(false);
    const revoked = await state.familyB.runtime.reviewCuratorQuestion(state.submissionId, {
      sourceQuestionId: 'q1',
      decision: 'revoked',
      reason: 'Révocation technique de la fixture synthétique M175 E2E.',
      pedagogicalNote: 'Une question révoquée masque toute la variante selon M173.'
    });
    assert.equal(revoked.contribution.status, 'revoked');
    assert.equal(await officialFor(state.familyA), undefined);
    assert.equal(await officialFor(state.familyB), undefined);
    await page.locator('[data-native-nav=home]').click();
    await openCatalogueLesson(page);
    await page.locator('[data-catalogue-source]').filter({ hasText: 'Catalogue officiel commun, à jour depuis le serveur' }).waitFor({ timeout: 40000 });
    assert.match(await page.locator('[data-catalogue-lesson-detail]').innerText(), /Aucun contenu pédagogique autorisé n’est disponible pour cette leçon/);
    assert.equal(await page.locator('[data-catalogue-quiz]').count(), 0);
    assert.equal(await page.locator('iframe.game-frame').count(), 0);
    const attempts = await attemptsFor(state.familyA.profileId, state.variant.quizId);
    assert.equal(attempts.length, 1);
    assert.equal(attempts[0].status, 'completed');
    const aAfter = await snapshotState(state.familyA);
    assert.equal(aAfter.history.length, 1);
    assert.equal(aAfter.lesson.attempts, 1);
    const bAfter = await snapshotState(state.familyB);
    assert.equal(bAfter.history.length, 0);
    assert.equal((await attemptsFor(state.familyB.profileId, state.variant.quizId)).length, 0);
    await capture(page, '05-revoked-global.png');
  });

  await t.test('aucune génération IA, aucune requête externe et aucune erreur applicative', async () => {
    const aiFinal = (await state.sql`select count(*)::int as count from flamquiz.ai_generations`)[0].count;
    assert.equal(aiFinal, state.aiBaseline);
    for (const current of state.contexts) {
      assertNoAiGeneration(current.aiRequests);
      assert.deepEqual(current.externalRequests, []);
      assert.deepEqual(current.pageErrors, []);
    }
  });
});

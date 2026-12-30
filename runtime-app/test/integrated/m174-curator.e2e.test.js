import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright';
import { createDatabase } from '../../../backend/src/db.js';
import {
  createParent, makeRuntime, seedRootRegistrar, authorisedQuizzes,
  humanEvidence, PASSWORD, LESSON_ID
} from '../../../tests/l3/catalogue-helpers.js';

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.API_URL || '';
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SERVICE_ROLE_KEY || process.env.SECRET_KEY || '';
const ANON_KEY = process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_PUBLISHABLE_KEY || process.env.ANON_KEY || '';
const DATABASE_URL = process.env.DATABASE_URL || process.env.DB_URL || '';
const API_BASE_URL = (process.env.API_BASE_URL || 'http://127.0.0.1:43229').replace(/\/$/, '');
const APP_ORIGIN = (process.env.APP_ORIGIN || 'http://127.0.0.1:4173').replace(/\/$/, '');
const REPOSITORY = resolve(new URL('.', import.meta.url).pathname, '../../..');
const CAPTURE_DIR = process.env.HOME_NATIVE_ARTIFACT_DIR
  ? resolve(process.env.HOME_NATIVE_ARTIFACT_DIR, 'm174-captures')
  : resolve(REPOSITORY, 'reports/m174/captures');
const ROOT = 'root-m174-e2e';
const PUBLIC_FONT_HOSTS = new Set(['fonts.googleapis.com', 'fonts.gstatic.com']);
const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '::1']);

assert.ok(SUPABASE_URL && SERVICE_KEY && ANON_KEY && DATABASE_URL, 'environnement E2E M174 incomplet');
for (const [name, value] of Object.entries({ SUPABASE_URL, DATABASE_URL, API_BASE_URL, APP_ORIGIN })) {
  assert.ok(/127\.0\.0\.1|localhost|::1/.test(value), `${name} doit être loopback`);
}
mkdirSync(CAPTURE_DIR, { recursive: true });

const state = {
  sql: null,
  browser: null,
  suffix: 0,
  root: null,
  contributor: null,
  validator: null,
  ordinary: null,
  contexts: [],
  submissionId: null,
  variant: null,
  editorialKey: '',
  aiBaseline: 0
};

function nodeRuntime() {
  return makeRuntime({ baseUrl: API_BASE_URL, supabaseUrl: SUPABASE_URL, anonKey: ANON_KEY });
}

async function createAccount(label) {
  const email = `m174-e2e-${label}-${state.suffix}@example.test`;
  await createParent(SUPABASE_URL, SERVICE_KEY, email);
  const currentRuntime = nodeRuntime();
  await currentRuntime.signIn(email, PASSWORD);
  await currentRuntime.enrollDevice(`m174-e2e-${label}`);
  const family = await currentRuntime.createFamily(`Famille ${label} M174 E2E`);
  const profile = await currentRuntime.createProfile(`Profil ${label}`, family.snapshot.revision, '6e');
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
  const entry = { label, context, page, pageErrors: [], externalRequests: [] };
  page.on('pageerror', error => entry.pageErrors.push(error.message));
  page.on('request', request => {
    try {
      const host = new URL(request.url()).hostname;
      if (!LOOPBACK_HOSTS.has(host) && !PUBLIC_FONT_HOSTS.has(host)) entry.externalRequests.push(request.url());
    } catch {}
  });
  await page.route(url => PUBLIC_FONT_HOSTS.has(new URL(url).hostname), route => route.abort());
  state.contexts.push(entry);
  return entry;
}

async function login(entry, email) {
  await entry.page.goto(APP_ORIGIN + '/', { waitUntil: 'domcontentloaded' });
  await entry.page.locator('#auth-form').waitFor();
  await entry.page.locator('#auth-form input[name=email]').fill(email);
  await entry.page.locator('#auth-form input[name=password]').fill(PASSWORD);
  await entry.page.locator('#auth-submit').click();
  await entry.page.locator('#profile-form').waitFor({ timeout: 40000 });
}

async function openCurator(page) {
  await page.locator('#open-curator').click();
  await page.locator('[data-screen=curator]').waitFor();
}

async function capture(page, name) {
  await page.screenshot({ path: resolve(CAPTURE_DIR, name), fullPage: true });
}

async function responseFor(page, path, method, action) {
  const pending = page.waitForResponse(response => {
    try {
      const url = new URL(response.url());
      return url.pathname === path && response.request().method() === method;
    } catch {
      return false;
    }
  });
  await action();
  const response = await pending;
  return response;
}

const QUESTIONS = [
  {
    q: 'Combien font 2 + 2 ?', choices: ['3', '4'], answer: 1,
    why: 'Deux ajoutée à deux donne quatre.', tip: 'Compte deux objets puis deux autres.',
    choiceIds: ['q1-c1', 'q1-c2']
  },
  {
    q: 'Combien font 3 + 3 ?', choices: ['5', '6'], answer: 1,
    why: 'Trois ajoutée à trois donne six.', tip: 'Pense au double de trois.',
    choiceIds: ['q2-c1', 'q2-c2']
  }
];

test.before(async () => {
  state.sql = createDatabase(DATABASE_URL);
  state.aiBaseline = (await state.sql`select count(*)::int as count from flamquiz.ai_generations`)[0].count;
  state.browser = await chromium.launch({ headless: true });
  state.suffix = Date.now();
  state.editorialKey = `ui-catalogue-m174-${state.suffix}`;
  state.root = await createAccount('root');
  state.contributor = await createAccount('contributor');
  state.validator = await createAccount('validator');
  state.ordinary = await createAccount('ordinary');
  await seedRootRegistrar(state.sql, state.root.principal, ROOT);
  const rootRegistration = await state.root.runtime.registerCuratorRegistrar({
    email: state.contributor.email,
    displayName: 'Contributeur Chromium M174',
    permissions: ['contribute'],
    reason: 'Contribution au scénario Chromium jetable.'
  });
  await state.root.runtime.registerCuratorRegistrar({
    email: state.validator.email,
    displayName: 'Validateur Chromium M174',
    permissions: ['validate_human', 'validate_automated', 'revoke', 'administer'],
    reason: 'Revue indépendante du scénario Chromium jetable.'
  });
  assert.ok(rootRegistration.registrar.registrarId);
});

test.after(async () => {
  await state.browser?.close().catch(() => {});
  await state.sql?.end().catch(() => {});
});

test('M174 — parcours curateur Chromium réel, publication et administration', async t => {
  await t.test('un utilisateur ordinaire voit un refus explicite sans données', async () => {
    const entry = await newContext('ordinary');
    await login(entry, state.ordinary.email);
    await openCurator(entry.page);
    await entry.page.locator('[data-curator-denied]').waitFor();
    assert.match(await entry.page.locator('[data-curator-denied]').innerText(), /n’est pas un registrateur actif/);
    assert.equal(await entry.page.locator('[data-curator-action=detail]').count(), 0);
    await capture(entry.page, '01-ordinary-denied.png');
    await entry.page.locator('[data-curator-action=exit]').click();
    await entry.page.locator('#profile-form').waitFor();
    await entry.context.close();
  });

  await t.test('le contributeur soumet sans publication automatique ni formulaire de revue', async () => {
    const entry = await newContext('contributor');
    await login(entry, state.contributor.email);
    await openCurator(entry.page);
    await entry.page.locator('[data-curator-empty]').waitFor();
    await capture(entry.page, '02-contributor-empty.png');
    await entry.page.locator('[data-curator-action=tab][data-tab=new]').click();
    const form = entry.page.locator('form[data-curator-form=new-contribution]');
    await form.locator('select[name=lessonId]').selectOption(LESSON_ID);
    await form.locator('input[name=editorialKey]').fill(state.editorialKey);
    await form.locator('input[name=title]').fill('Quiz curateur Chromium M174');
    await form.locator('textarea[name=pedagogicalNote]').fill('Contenu synthetic de test à relire independently.');
    await form.locator('textarea[name=rightsNote]').fill('Contenu original synthetic créé pour ce test jetable.');
    await form.locator('input[name=rightsConfirmed]').check();
    await form.locator('textarea[name=questions]').fill(JSON.stringify(QUESTIONS, null, 2));
    const response = await responseFor(entry.page, '/curator/contributions', 'POST', () => form.locator('button[type=submit]').click());
    assert.equal(response.status(), 201);
    const payload = await response.json();
    state.submissionId = payload.contribution.submissionId;
    await entry.page.locator('[data-curator-detail]').waitFor();
    await entry.page.waitForFunction(() => document.querySelector('[data-curator-detail]')?.textContent.includes('En attente'));
    assert.equal(await entry.page.locator('form[data-curator-form=review]').count(), 0);
    assert.equal(await entry.page.locator('form[data-curator-form=publish]').count(), 0);
    const authorizations = await state.sql`
      select 1 from flamquiz.catalogue_quiz_authorizations where editorial_key = ${state.editorialKey}
    `;
    assert.equal(authorizations.length, 0);
    await capture(entry.page, '03-contribution-pending.png');
  });

  await t.test('le validateur indépendant relit, publie partiellement, partage puis révoque', async () => {
    const entry = await newContext('validator');
    await login(entry, state.validator.email);
    await openCurator(entry.page);
    const detailButton = entry.page.locator(`[data-curator-action=detail][data-submission-id="${state.submissionId}"]`);
    await detailButton.waitFor();
    await detailButton.click();
    await entry.page.locator('[data-curator-detail]').waitFor();
    await capture(entry.page, '04-review-evidence.png');
    const reviewForm = entry.page.locator('form[data-curator-form=review][data-source-question-id=q1]');
    await reviewForm.locator('select[name=decision]').selectOption('approved');
    await reviewForm.locator('select[name=method]').selectOption('human');
    await reviewForm.locator('textarea[name=pedagogicalNote]').fill('Réponse et explication relues dans Chromium.');
    await reviewForm.locator('textarea[name=evidence]').fill(JSON.stringify({
      ...humanEvidence(), reviewNote: 'Revue humaine indépendante du scénario Chromium M174.'
    }, null, 2));
    const reviewResponse = await responseFor(entry.page, `/curator/contributions/${state.submissionId}/reviews`, 'POST', () => reviewForm.locator('button[type=submit]').click());
    assert.equal(reviewResponse.status(), 201);
    await entry.page.waitForFunction(() => document.querySelector('[data-question-id=q1]')?.textContent.includes('Historique des décisions (2)'));
    await capture(entry.page, '05-partial-review.png');
    const publishForm = entry.page.locator('form[data-curator-form=publish]');
    await publishForm.locator('input[name=confirmation]').fill('PUBLIER');
    const publishResponse = await responseFor(entry.page, `/curator/contributions/${state.submissionId}/publish`, 'POST', () => publishForm.locator('button[type=submit]').click());
    assert.equal(publishResponse.status(), 200);
    const published = await publishResponse.json();
    assert.equal(published.duplicate, false);
    assert.equal(published.quiz.questions.length, 1);
    state.variant = published.quiz;
    await entry.page.waitForFunction(() => document.querySelector('[data-curator-detail]')?.textContent.includes('Version officielle'));
    for (const current of [state.root, state.contributor]) {
      const quizzes = await authorisedQuizzes(current.runtime, current.profileId);
      const official = quizzes.find(quiz => quiz.quizId === state.variant.quizId && quiz.quizVersion === state.variant.quizVersion);
      assert.ok(official);
      assert.deepEqual(official, state.variant);
    }
    await capture(entry.page, '06-published-partial.png');
    const revokeForm = entry.page.locator('form[data-curator-form=revoke-authorization]');
    await revokeForm.locator('input[name=confirmation]').fill('REVOQUER');
    await revokeForm.locator('textarea[name=reason]').fill('Révocation globale vérifiée dans Chromium.');
    const revokeResponse = await responseFor(entry.page,
      `/curator/authorizations/${state.variant.quizId}/${state.variant.quizVersion}/revoke`, 'POST',
      () => revokeForm.locator('button[type=submit]').click());
    assert.equal(revokeResponse.status(), 200);
    await entry.page.waitForFunction(() => document.querySelector('[data-curator-detail]')?.textContent.includes('Révoquée'));
    for (const current of [state.root, state.contributor]) {
      const quizzes = await authorisedQuizzes(current.runtime, current.profileId);
      assert.equal(quizzes.some(quiz => quiz.quizId === state.variant.quizId && quiz.quizVersion === state.variant.quizVersion), false);
    }
    await capture(entry.page, '07-revoked-global.png');
  });

  await t.test('une erreur réseau est affichée sans présenter de contenu comme officiel', async () => {
    const entry = state.contexts.find(item => item.label === 'contributor');
    await entry.context.setOffline(true);
    await entry.page.locator('[data-curator-action=tab][data-tab=contributions]').first().click();
    await entry.page.waitForFunction(() => document.querySelector('[data-curator-status]')?.textContent.includes('Connexion impossible'));
    assert.equal(await entry.page.locator('[data-curator-detail]').count(), 0);
    await capture(entry.page, '08-network-error.png');
    await entry.context.setOffline(false);
    await entry.page.locator('[data-curator-action=tab][data-tab=contributions]').first().click();
    await entry.page.locator('[data-curator-action=detail]').first().waitFor();
  });

  await t.test('l’administrateur gère les habilitations et consulte l’audit réel', async () => {
    const entry = await newContext('root');
    await login(entry, state.root.email);
    await openCurator(entry.page);
    await entry.page.locator('[data-curator-action=tab][data-tab=contributions]').waitFor();
    const registrarsResponse = entry.page.waitForResponse(response => new URL(response.url()).pathname === '/curator/registrars' && response.request().method() === 'GET');
    await entry.page.locator('[data-curator-action=tab][data-tab=registrars]').click();
    assert.equal((await registrarsResponse).status(), 200);
    await entry.page.locator('[data-curator-registrars]').waitFor();
    await entry.page.waitForFunction(() => document.querySelectorAll('[data-registrar-id]').length >= 3);
    await capture(entry.page, '09-registrars.png');
    const form = entry.page.locator('form[data-curator-form=register-registrar]');
    await form.locator('input[name=email]').fill(state.ordinary.email);
    await form.locator('input[name=displayName]').fill('Ordinaire habilité M174');
    await form.locator('input[name=permissions][value=contribute]').check();
    await form.locator('textarea[name=reason]').fill('Attribution contrôlée dans le parcours Chromium.');
    const registerResponse = await responseFor(entry.page, '/curator/registrars', 'POST', () => form.locator('button[type=submit]').click());
    assert.equal(registerResponse.status(), 201);
    await entry.page.waitForFunction(() => document.querySelector('[data-curator-registrars]')?.textContent.includes('Ordinaire habilité M174'));
    const card = entry.page.locator('article[data-registrar-id]', { hasText: 'Ordinaire habilité M174' });
    const registrarId = await card.getAttribute('data-registrar-id');
    const permissionForm = card.locator('form[data-curator-form=registrar-permission]');
    await permissionForm.locator('select[name=permission]').selectOption('contribute');
    await permissionForm.locator('select[name=status]').selectOption('revoked');
    await permissionForm.locator('input[name=reason]').fill('Retrait vérifié dans Chromium.');
    const permissionResponse = await responseFor(entry.page, `/curator/registrars/${registrarId}/permissions`, 'POST', () => permissionForm.locator('button[type=submit]').click());
    assert.equal(permissionResponse.status(), 200);
    await entry.page.waitForFunction(id => document.querySelector(`article[data-registrar-id="${id}"]`)?.textContent.includes('revoked'), registrarId);
    const stored = await state.sql`
      select status from flamquiz.catalogue_registrar_permissions
      where registrar_id = ${registrarId} and permission = 'contribute'
    `;
    assert.equal(stored[0].status, 'revoked');
    const auditResponse = entry.page.waitForResponse(response => new URL(response.url()).pathname === '/curator/audit' && response.request().method() === 'GET');
    await entry.page.locator('[data-curator-action=tab][data-tab=audit]').click();
    const auditHttp = await auditResponse;
    assert.equal(auditHttp.status(), 200);
    const audit = await auditHttp.json();
    const serialized = JSON.stringify(audit);
    assert.match(serialized, /catalogue\.submission\.submitted/);
    assert.match(serialized, /catalogue\.submission\.published/);
    assert.match(serialized, /catalogue\.authorization\.revoked/);
    assert.match(serialized, /catalogue\.permission\.revoked/);
    for (const current of [state.root, state.contributor, state.validator, state.ordinary]) {
      assert.equal(serialized.includes(current.principal.accountId), false);
      assert.equal(serialized.includes(current.familyId), false);
      assert.equal(serialized.includes(current.profileId), false);
    }
    await entry.page.locator('[data-curator-audit]').waitFor();
    await capture(entry.page, '10-audit.png');
  });

  await t.test('aucun appel IA, aucune erreur de page et aucune requête externe', async () => {
    const generations = await state.sql`select count(*)::int as count from flamquiz.ai_generations`;
    assert.equal(generations[0].count, state.aiBaseline);
    for (const entry of state.contexts) {
      assert.deepEqual(entry.pageErrors, [], `${entry.label}: ${entry.pageErrors.join('\n')}`);
      assert.deepEqual(entry.externalRequests, [], `${entry.label}: requêtes externes`);
    }
  });
});

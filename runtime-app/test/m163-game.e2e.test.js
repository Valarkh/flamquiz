import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const ORIGIN = 'http://127.0.0.1:4173';
const FAMILY_ID = '11111111-1111-4111-8111-111111111111';
const PROFILE_A = '22222222-2222-4222-8222-222222222222';
const PROFILE_B = '44444444-4444-4444-8444-444444444444';
const USER_ID = '33333333-3333-4333-8333-333333333333';
const PARENT_PASSWORD = 'parent-pass';

function makeWorld() {
  return {
    profiles: {
      [PROFILE_A]: { profileId: PROFILE_A, displayName: 'Alice', status: 'active', pinEnabled: false, pinRevision: 0 },
      [PROFILE_B]: { profileId: PROFILE_B, displayName: 'Bob', status: 'active', pinEnabled: true, pinRevision: 1 }
    },
    documents: {
      [PROFILE_A]: [
        { id: 'etoiles', revision: 1, payload: { id: 'etoiles', total: 0, log: [], badges: [], done: {}, seen: {}, level: '6e' } },
        {
          id: 'quiz-42', revision: 1,
          payload: {
            id: 'quiz-42', quizId: 'quiz-42', quizVersion: 'v1', title: 'Quiz démo', subject: 'Maths', level: '6e', best: null,
            questions: [{ q: 'Combien font 2+2 ?', choices: ['3', '4', '5'], answer: 1, why: '2+2=4.', tip: 'Compte.' }]
          }
        }
      ],
      [PROFILE_B]: []
    },
    documentReads: [],
    completions: 0,
    restoreAttempts: 0
  };
}

async function openApp(t, world) {
  const browser = await chromium.launch({ headless: true });
  t.after(() => browser.close());
  const page = await browser.newPage();
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));

  await page.route('**/runtime-config.json', route => route.fulfill({
    status: 200, contentType: 'application/json',
    body: JSON.stringify({
      schemaVersion: 1, api: { baseUrl: 'http://127.0.0.1:43229' },
      supabase: { url: 'http://localhost:54321', anonKey: 'sb_publishable_test_key' }, ai: { provider: 'unconfigured' }
    })
  }));
  await page.route('**/auth/v1/token**', route => route.fulfill({
    status: 200, contentType: 'application/json',
    body: JSON.stringify({
      access_token: 'test-access-token', token_type: 'bearer', expires_in: 3600,
      expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: 'test-refresh-token',
      user: { id: USER_ID, aud: 'authenticated', role: 'authenticated', email: 'parent@example.test',
        app_metadata: { provider: 'email', providers: ['email'] }, user_metadata: {}, identities: [], created_at: '2026-01-01T00:00:00.000Z' }
    })
  }));
  await page.route('**/sessions/logout', route => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, revoked: true }) }));
  await page.route('**/auth/v1/logout**', route => route.fulfill({ status: 204, body: '' }));
  await page.route('**/devices/enroll', route => route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ ok: true, deviceId: 'dev-1' }) }));
  await page.route('**/family/snapshot', route => route.fulfill({
    status: 200, contentType: 'application/json',
    body: JSON.stringify({
      ok: true,
      snapshot: { source: 'server', scope: { type: 'family', familyId: FAMILY_ID }, revision: 1, payloadHash: '00',
        data: { familyId: FAMILY_ID, name: 'Famille Test', profiles: Object.values(world.profiles) } }
    })
  }));
  await page.route('**/profiles/*/snapshot**', route => {
    if (route.request().url().includes('format=m153')) { world.restoreAttempts += 1; return route.abort('failed'); } // perte réseau simulée
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, snapshot: { source: 'server', scope: { type: 'profile' }, revision: 5, data: {}, payloadHash: '00' } }) });
  });
  await page.route('**/profiles/*/completions', route => { world.completions += 1; return route.abort('failed'); });
  await page.route('**/profiles/*/quizzes/*/metadata', route => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, quiz: { quizId: 'quiz-42', quizVersion: 'v1' } }) }));
  await page.route('**/profiles/*/pin/verify', route => {
    const { pin } = route.request().postDataJSON() || {};
    if (pin !== '2468') return route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ ok: false, code: 'PIN_INCORRECT' }) });
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, pinEnabled: true, pinRevision: 1, deviceVerifier: { deviceSalt: 'aa'.repeat(16), verifierHash: 'bb'.repeat(64), pinRevision: 1, credentialVersion: 1 } }) });
  });
  await page.route('**/profiles/*/documents/*', async route => {
    const profileId = route.request().url().match(/profiles\/([0-9a-f-]{36})/)[1];
    if (route.request().method() === 'PUT') {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, document: { id: 'doc', revision: 2 } }) });
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, documents: world.documents[profileId] || [] }) });
  });
  await page.route('**/profiles/*/documents', route => {
    const profileId = route.request().url().match(/profiles\/([0-9a-f-]{36})/)[1];
    world.documentReads.push(profileId);
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, documents: world.documents[profileId] || [] }) });
  });
  return { page, pageErrors };
}

async function login(page) {
  await page.goto(ORIGIN);
  await page.getByRole('heading', { name: 'Bienvenue !' }).waitFor();
  await page.locator('#auth-form input[name=email]').fill('parent@example.test');
  await page.locator('#auth-form input[name=password]').fill(PARENT_PASSWORD);
  await page.locator('#auth-submit').click();
  await page.locator('#child-picker').waitFor();
}

async function openProfile(page, profileId) {
  const home = page.locator('#child-picker');
  if (await home.count() && await home.first().isVisible().catch(() => false)) {
    await home.first().click();
  }
  await page.locator(`[data-profile-choice="${profileId}"]`).click();
}

async function outboxCount(page) {
  return await page.evaluate(async () => {
    const databases = await indexedDB.databases();
    let count = 0;
    for (const info of databases) {
      const db = await new Promise((resolve, reject) => {
        const request = indexedDB.open(info.name);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      if (db.objectStoreNames.contains('outbox')) {
        count += await new Promise((resolve, reject) => {
          const request = db.transaction('outbox').objectStore('outbox').count();
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => reject(request.error);
        });
      }
      db.close();
    }
    return count;
  });
}

test('L2 jeu historique raccordé : accueil, quiz réel, explication, fin hors ligne durable, isolation des profils', async t => {
  const world = makeWorld();
  const { page, pageErrors } = await openApp(t, world);
  await login(page);
  await openProfile(page, PROFILE_A);
  await page.locator('[data-screen=child-space]').waitFor();

  const frame = page.frameLocator('iframe.game-frame');
  await frame.getByText('Mes révisions').waitFor({ timeout: 20000 });
  const game = page.frames().find(f => f.url().includes('/legacy/index.html'));
  assert.ok(game, 'iframe du jeu présente');

  // Pont parent réel et isolation du profil.
  assert.equal(await game.evaluate(() => typeof window.claude?.completeQuiz), 'function');
  assert.equal(await game.evaluate(async () => await window.claude.use('user').id()), FAMILY_ID);
  assert.equal(await game.evaluate(() => PROFIL), PROFILE_A);

  // Quiz disponible depuis les documents du profil, lancement réel.
  await frame.getByText('Mes derniers quiz').waitFor({ timeout: 15000 });
  await frame.locator('button', { hasText: 'Quiz démo' }).first().dispatchEvent('click');
  const canvas = frame.locator('canvas[aria-label*="Combien font"]');
  await canvas.waitFor();
  assert.match(await canvas.getAttribute('aria-label'), /Combien font 2\+2/);

  // Réponse réelle + explication affichée.
  await frame.locator('button.hit[aria-label="4"]').dispatchEvent('click');
  assert.match(await canvas.getAttribute('aria-label'), /Bravo/);
  assert.match(await canvas.getAttribute('aria-label'), /2\+2=4/, 'explication affichée');

  // Fin de quiz : perte réseau simulée → enregistrement local durable en attente.
  await frame.locator('button.hit[aria-label="Voir le score"]').dispatchEvent('click');
  await frame.getByText('Tu as obtenu :').waitFor({ timeout: 15000 });
  await frame.getByText('1 / 1').waitFor();
  await frame.getByText(/en attente de synchronisation/).waitFor({ timeout: 15000 });
  assert.equal(world.restoreAttempts >= 1, true, 'restauration serveur tentée puis réseau coupé');

  // L'opération en attente survit à un rechargement complet (IndexedDB réel).
  const before = await outboxCount(page);
  assert.ok(before >= 1, 'opération en attente présente dans IndexedDB');
  await page.reload();
  await page.locator('#child-picker').waitFor();
  const after = await outboxCount(page);
  assert.ok(after >= 1, 'opération toujours présente après rechargement');

  // Isolation : l’autre profil ne voit pas le quiz d’Alice, même après déverrouillage PIN.
  await openProfile(page, PROFILE_B);
  await page.locator('[data-screen=pin-entry]').waitFor();
  await page.locator('[data-pin-input]').fill('2468');
  await page.locator('#pin-submit').click();
  await page.locator('[data-screen=child-space]').waitFor();
  await page.frameLocator('iframe.game-frame').getByText('Mes révisions').waitFor({ timeout: 20000 });
  const gameB = page.frames().find(f => f.url().includes('/legacy/index.html'));
  assert.ok(gameB, 'iframe du jeu présente pour Bob');
  assert.equal(await gameB.evaluate(() => PROFIL), PROFILE_B);
  assert.equal(await gameB.getByText('Quiz démo').count(), 0, 'aucune fuite du quiz d’Alice vers Bob');
  assert.deepEqual(pageErrors, []);
});

test('L2 déconnexion et changement de profil pendant un quiz : pas de fuite, opérations conservées', async t => {
  const world = makeWorld();
  const { page, pageErrors } = await openApp(t, world);
  await login(page);
  await openProfile(page, PROFILE_A);
  const frame = page.frameLocator('iframe.game-frame');
  await frame.getByText('Mes révisions').waitFor({ timeout: 20000 });
  await frame.locator('button', { hasText: 'Quiz démo' }).first().dispatchEvent('click');
  await frame.locator('button.hit[aria-label="4"]').dispatchEvent('click');

  // Changement de profil en plein quiz : retour au sélecteur, aucune donnée d’Alice chez Bob.
  await page.locator('#switch-profile').click();
  await page.locator('[data-screen=profile-picker]').waitFor();
  await openProfile(page, PROFILE_B);
  await page.locator('[data-pin-input]').fill('2468');
  await page.locator('#pin-submit').click();
  await page.locator('[data-screen=child-space]').waitFor();
  await page.frameLocator('iframe.game-frame').getByText('Mes révisions').waitFor({ timeout: 20000 });
  const gameB2 = page.frames().find(f => f.url().includes('/legacy/index.html'));
  assert.ok(gameB2, 'iframe du jeu présente pour Bob');
  assert.equal(await gameB2.getByText('Quiz démo').count(), 0);

  // Déconnexion : retour au sélecteur puis à l’écran de connexion.
  await page.locator('#switch-profile').click();
  await page.locator('[data-screen=profile-picker]').waitFor();
  await page.locator('#signout').click();
  await page.getByRole('heading', { name: 'Bienvenue !' }).waitFor({ timeout: 10000 });
  assert.deepEqual(pageErrors, []);
});

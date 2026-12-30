// M167 — L2 Chromium réel : harmonisation visuelle et responsive du shell indépendant.
// Assertions de PROPRIÉTÉS (pas de comparaison de captures au pixel, pour éviter tout test
// fragile aux différences mineures de rendu) : absence de débordement horizontal, continuité
// de fond nuit entre shell et jeu, contraste WCAG des contrôles de session, focus visible,
// chargement des illustrations historiques, respect de prefers-reduced-motion.
// Le backend est simulé par mocks réseau (niveau L2) ; le rendu Chromium est réel.
import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ORIGIN = 'http://127.0.0.1:4173';
const FAMILY_ID = '11111111-1111-4111-8111-111111111111';
const PROFILE_A = '22222222-2222-4222-8222-222222222222';
const PROFILE_B = '44444444-4444-4444-8444-444444444444';
const USER_ID = '33333333-3333-4333-8333-333333333333';

function makeWorld() {
  return {
    profiles: {
      [PROFILE_A]: { profileId: PROFILE_A, displayName: 'Alice', status: 'active', pinEnabled: false, pinRevision: 0, level: '6e' },
      [PROFILE_B]: { profileId: PROFILE_B, displayName: 'Bob', status: 'active', pinEnabled: true, pinRevision: 1, level: '6e' }
    },
    documents: {
      [PROFILE_A]: [
        { id: 'etoiles', revision: 1, payload: { id: 'etoiles', total: 12, log: [], badges: ['q1'], done: {}, seen: {}, level: '6e' } },
        {
          id: 'quiz-42', revision: 1,
          payload: {
            id: 'quiz-42', quizId: 'quiz-42', quizVersion: 'v1', title: 'Quiz démo', subject: 'Maths', level: '6e', best: null,
            questions: [{ q: 'Combien font 2+2 ?', choices: ['3', '4', '5'], answer: 1, why: '2+2=4.', tip: 'Compte.' }]
          }
        }
      ],
      [PROFILE_B]: []
    }
  };
}

async function openApp(t, world, { viewport = { width: 360, height: 640 }, reducedMotion = 'no-preference' } = {}) {
  const browser = await chromium.launch({ headless: true });
  t.after(() => browser.close());
  const context = await browser.newContext({ viewport, reducedMotion });
  const page = await context.newPage();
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
  await page.route('**/auth/v1/logout**', route => route.fulfill({ status: 204, body: '' }));
  await page.route('**/sessions/logout', route => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, revoked: true }) }));
  await page.route('**/devices/enroll', route => route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ ok: true, deviceId: 'dev-1' }) }));
  await page.route('**/family/snapshot', route => route.fulfill({
    status: 200, contentType: 'application/json',
    body: JSON.stringify({
      ok: true,
      snapshot: { source: 'server', scope: { type: 'family', familyId: FAMILY_ID }, revision: 3, payloadHash: '00',
        data: { familyId: FAMILY_ID, name: 'Famille Martin', profiles: Object.values(world.profiles) } }
    })
  }));
  await page.route('**/profiles/*/snapshot**', route => route.fulfill({
    status: 200, contentType: 'application/json',
    body: JSON.stringify({ ok: true, snapshot: { source: 'server', scope: { type: 'profile' }, revision: 5, data: {}, payloadHash: '00' } })
  }));
  await page.route('**/profiles/*/pin/verify', route => {
    const { pin } = route.request().postDataJSON() || {};
    if (pin !== '2468') return route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ ok: false, code: 'PIN_INCORRECT' }) });
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, pinEnabled: true, pinRevision: 1, deviceVerifier: { deviceSalt: 'aa'.repeat(16), verifierHash: 'bb'.repeat(64), pinRevision: 1, credentialVersion: 1 } }) });
  });
  await page.route('**/profiles/*/documents/*', route => route.fulfill({
    status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, document: { id: 'doc', revision: 2 } })
  }));
  await page.route('**/profiles/*/documents', route => {
    const profileId = route.request().url().match(/profiles\/([0-9a-f-]{36})/)[1];
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, documents: world.documents[profileId] || [] }) });
  });
  return { page, pageErrors };
}

async function login(page) {
  await page.goto(ORIGIN);
  await page.locator('#auth-form').waitFor({ timeout: 20000 });
  await page.locator('#auth-form input[name=email]').fill('parent@example.test');
  await page.locator('#auth-form input[name=password]').fill('parent-pass');
  await page.locator('#auth-submit').click();
  await page.locator('#profile-form').waitFor({ timeout: 20000 });
}

async function noHorizontalOverflow(page, label) {
  const metrics = await page.evaluate(() => ({
    innerWidth: window.innerWidth,
    scrollWidth: document.documentElement.scrollWidth
  }));
  assert.ok(metrics.scrollWidth <= metrics.innerWidth + 1,
    `${label} : aucun débordement horizontal (${metrics.scrollWidth} > ${metrics.innerWidth})`);
}

// Luminance relative WCAG d'une couleur CSS "rgb(r, g, b)".
function luminance(rgb) {
  const channels = rgb.match(/[\d.]+/g).slice(0, 3).map(Number).map(value => {
    const c = value / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrastRatio(foreground, background) {
  const l1 = luminance(foreground);
  const l2 = luminance(background);
  const [lighter, darker] = l1 > l2 ? [l1, l2] : [l2, l1];
  return (lighter + 0.05) / (darker + 0.05);
}

test('M167 L2 : aucun débordement horizontal sur téléphone étroit et large (écrans parent et enfant)', async t => {
  const world = makeWorld();
  for (const viewport of [{ width: 360, height: 640 }, { width: 412, height: 800 }]) {
    const { page, pageErrors } = await openApp(t, world, { viewport });
    const tag = `${viewport.width}x${viewport.height}`;

    await page.goto(ORIGIN);
    await page.locator('#auth-form').waitFor({ timeout: 20000 });
    await noHorizontalOverflow(page, `${tag} connexion`);

    await login(page);
    await noHorizontalOverflow(page, `${tag} espace familial`);

    await page.locator('#child-picker').click();
    await page.locator('[data-screen=profile-picker]').waitFor();
    await noHorizontalOverflow(page, `${tag} sélecteur de profils`);

    await page.locator(`[data-profile-choice="${PROFILE_B}"]`).click();
    await page.locator('[data-screen=pin-entry]').waitFor();
    await noHorizontalOverflow(page, `${tag} saisie PIN`);
    await page.locator('#pin-cancel').click();
    await page.locator('[data-screen=profile-picker]').waitFor();

    await page.locator('#parent-gate').click();
    await page.locator('[data-screen=parent-gate]').waitFor();
    await noHorizontalOverflow(page, `${tag} barrière parentale`);
    await page.locator('#back-picker').click();
    await page.locator('[data-screen=profile-picker]').waitFor();

    await page.locator(`[data-profile-choice="${PROFILE_A}"]`).click();
    await page.locator('[data-screen=child-space]').waitFor({ timeout: 20000 });
    await page.locator('.native-hero').waitFor({ timeout: 30000 });
    await noHorizontalOverflow(page, `${tag} espace enfant`);

    assert.deepEqual(pageErrors, [], `${tag} : aucune erreur de page`);
    await page.context().close();
  }
});

test('M167 L2 : continuité nuit entre shell et jeu, contraste des contrôles de session, focus visible', async t => {
  const world = makeWorld();
  const { page, pageErrors } = await openApp(t, world, { viewport: { width: 412, height: 800 } });
  await login(page);
  await page.locator('#child-picker').click();
  await page.locator('[data-screen=profile-picker]').waitFor();
  await page.locator(`[data-profile-choice="${PROFILE_A}"]`).click();
  await page.locator('[data-screen=child-space]').waitFor({ timeout: 20000 });
  await page.locator('.native-hero').waitFor();
  await page.locator('[data-quiz-id=quiz-42]').dispatchEvent('click');
  await page.frameLocator('iframe.game-frame').locator('canvas[aria-label*="Combien font"]').waitFor({ timeout: 30000 });

  const styles = await page.evaluate(() => {
    const backgroundOf = selector => getComputedStyle(document.querySelector(selector)).backgroundColor;
    const switchButton = document.querySelector('#switch-profile');
    const switchStyle = getComputedStyle(switchButton);
    return {
      shellBackground: getComputedStyle(document.querySelector('.game-shell')).backgroundColor,
      toolbarBackground: backgroundOf('.game-toolbar'),
      frameBackground: backgroundOf('.game-frame'),
      switchColor: switchStyle.color,
      switchBackground: switchStyle.backgroundColor,
      switchBorder: switchStyle.borderBottomWidth
    };
  });

  // Continuité : shell, toolbar et iframe partagent un fond NUIT (luminance faible),
  // plus de toolbar blanche cassant l'univers du jeu historique.
  for (const [name, value] of [['game-shell', styles.shellBackground], ['toolbar', styles.toolbarBackground], ['iframe', styles.frameBackground]]) {
    assert.ok(luminance(value) < 0.15, `${name} : fond nuit attendu (luminance ${luminance(value).toFixed(3)} pour ${value})`);
  }

  // Contraste WCAG AA du contrôle de session « Changer de profil » (texte sur son fond).
  const ratio = contrastRatio(styles.switchColor, styles.switchBackground);
  assert.ok(ratio >= 4.5, `bouton Changer de profil : contraste ${ratio.toFixed(2)}:1 >= 4.5:1`);

  // Focus visible en navigation clavier RÉELLE (Tab) : :focus-visible ne se déclenche pas
  // sur un focus programmatique, on navigue donc au clavier jusqu'au contrôle de session.
  await page.evaluate(() => document.activeElement?.blur?.());
  let focused = '';
  for (let attempt = 0; attempt < 10 && focused !== 'switch-profile'; attempt += 1) {
    await page.keyboard.press('Tab');
    focused = await page.evaluate(() => document.activeElement?.id || '');
  }
  assert.equal(focused, 'switch-profile', 'navigation clavier jusqu au bouton de session');
  const outline = await page.evaluate(() => {
    const style = getComputedStyle(document.querySelector('#switch-profile'));
    return { width: style.outlineWidth, style: style.outlineStyle };
  });
  assert.ok(parseFloat(outline.width) >= 2 && outline.style !== 'none',
    `focus visible sur les contrôles (outline ${outline.width} ${outline.style})`);

  assert.deepEqual(pageErrors, []);
});

test('M167 L2 : les 74 illustrations historiques sont présentes et les principales se chargent', async t => {
  const illustrationsDir = fileURLToPath(new URL('../public/illustrations/', import.meta.url));
  const legacyIllustrationsDir = fileURLToPath(new URL('../public/legacy/illustrations/', import.meta.url));
  const shellFiles = readdirSync(illustrationsDir).filter(name => name.endsWith('.webp')).sort();
  const legacyFiles = readdirSync(legacyIllustrationsDir).filter(name => name.endsWith('.webp')).sort();
  assert.equal(shellFiles.length, 74, '74 illustrations WebP dans public/illustrations');
  assert.deepEqual(shellFiles, legacyFiles, 'illustrations identiques entre shell et jeu legacy');

  const world = makeWorld();
  const { page } = await openApp(t, world, { viewport: { width: 412, height: 800 } });
  const failed = [];
  page.on('response', response => {
    if (response.url().includes('/illustrations/') && response.status() >= 400) failed.push(response.url());
  });
  await login(page);
  await page.locator('#child-picker').click();
  await page.locator('[data-screen=profile-picker]').waitFor();
  await page.locator(`[data-profile-choice="${PROFILE_A}"]`).click();
  await page.locator('[data-screen=child-space]').waitFor({ timeout: 20000 });
  await page.locator('.native-hero').waitFor();
  await page.locator('[data-quiz-id=quiz-42]').dispatchEvent('click');
  const frame = page.frameLocator('iframe.game-frame');
  await frame.locator('canvas[aria-label*="Combien font"]').waitFor({ timeout: 30000 });
  await page.waitForTimeout(1500);

  for (const name of ['logo.webp', 'mascotte-emotion-joy.webp', 'matiere-maths.webp', 'nav-accueil.webp', 'accueil-hero.webp']) {
    const response = await page.request.get(`${ORIGIN}/illustrations/${name}`);
    assert.equal(response.status(), 200, `illustration ${name} servie par le shell`);
    const legacyResponse = await page.request.get(`${ORIGIN}/legacy/illustrations/${name}`);
    assert.equal(legacyResponse.status(), 200, `illustration ${name} servie pour le jeu`);
  }
  assert.deepEqual(failed, [], 'aucune illustration en échec de chargement pendant le parcours');
});

test('M167 L2 : prefers-reduced-motion respecté (aucune animation décorative persistante)', async t => {
  const world = makeWorld();
  const { page } = await openApp(t, world, { viewport: { width: 360, height: 640 }, reducedMotion: 'reduce' });
  await page.goto(ORIGIN);
  await page.locator('#auth-form').waitFor({ timeout: 20000 });
  const durations = await page.evaluate(() => {
    const read = selector => {
      const style = getComputedStyle(document.querySelector(selector));
      return { animation: style.animationDuration, transition: style.transitionDuration };
    };
    return { body: read('body'), panel: read('.panel'), primary: read('.primary') };
  });
  for (const [name, value] of Object.entries(durations)) {
    for (const [kind, duration] of Object.entries(value)) {
      const seconds = parseFloat(duration);
      assert.ok(seconds <= 0.01, `${name} ${kind} : durée ${duration} <= 0.01s en mouvement réduit`);
    }
  }
});

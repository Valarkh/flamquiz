import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { chromium } from "playwright";

const ORIGIN = "http://127.0.0.1:4173";
const FAMILY_ID = "11111111-1111-4111-8111-111111111111";
const PROFILE_A = "22222222-2222-4222-8222-222222222222";
const PROFILE_B = "44444444-4444-4444-8444-444444444444";
const USER_ID = "33333333-3333-4333-8333-333333333333";
const PARENT_PASSWORD = "parent-pass";
const CHILD_PIN = "2468";

function makeWorld() {
  const world = {
    pinFailures: 0,
    pinLocked: false,
    profiles: {
      [PROFILE_A]: { profileId: PROFILE_A, displayName: "Alice", status: "active", pinEnabled: false, pinRevision: 0 },
      [PROFILE_B]: { profileId: PROFILE_B, displayName: "Bob", status: "active", pinEnabled: true, pinRevision: 1 }
    },
    sessionDocs: {},
    putCalls: [],
    deviceVerifier: {
      deviceSalt: "aa".repeat(16),
      verifierHash: "bb".repeat(64),
      pinRevision: 1,
      credentialVersion: 1
    }
  };
  return world;
}

async function openApp(t, world) {
  const browser = await chromium.launch({ headless: true });
  t.after(() => browser.close());
  const page = await browser.newPage();
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));

  await page.route("**/runtime-config.json", route => route.fulfill({
    status: 200, contentType: "application/json",
    body: JSON.stringify({
      schemaVersion: 1,
      api: { baseUrl: "http://127.0.0.1:43229" },
      supabase: { url: "http://localhost:54321", anonKey: "sb_publishable_test_key" },
      ai: { provider: "unconfigured" }
    })
  }));
  await page.route("**/auth/v1/token**", route => {
    const body = route.request().postDataJSON() || {};
    if (body.password && body.password !== PARENT_PASSWORD) {
      return route.fulfill({ status: 400, contentType: "application/json", body: JSON.stringify({ error: "invalid_grant" }) });
    }
    return route.fulfill({
      status: 200, contentType: "application/json",
      body: JSON.stringify({
        access_token: "test-access-token", token_type: "bearer", expires_in: 3600,
        expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: "test-refresh-token",
        user: { id: USER_ID, aud: "authenticated", role: "authenticated", email: "parent@example.test",
          app_metadata: { provider: "email", providers: ["email"] }, user_metadata: {}, identities: [], created_at: "2026-01-01T00:00:00.000Z" }
      })
    });
  });
  await page.route("**/devices/enroll", route => route.fulfill({
    status: 201, contentType: "application/json", body: JSON.stringify({ ok: true, deviceId: "dev-1", duplicate: false })
  }));
  // M165.1.1 — mock fidèle à DEC-035 : payloadHash calculé sur le contenu et révision
  // monotone à chaque changement (un hash constant avec contenu changeant est invalide).
  let familyRevision = 1;
  let lastFamilyHash = "";
  await page.route("**/family/snapshot", route => {
    const data = { familyId: FAMILY_ID, name: "Famille Test", profiles: Object.values(world.profiles) };
    const payloadHash = createHash("sha256").update(JSON.stringify(data)).digest("hex");
    if (lastFamilyHash && payloadHash !== lastFamilyHash) familyRevision += 1;
    lastFamilyHash = payloadHash;
    return route.fulfill({
      status: 200, contentType: "application/json",
      body: JSON.stringify({
        ok: true,
        snapshot: {
          source: "server", scope: { type: "family", familyId: FAMILY_ID }, revision: familyRevision, payloadHash,
          data
        }
      })
    });
  });
  await page.route("**/profiles/*/snapshot**", route => route.fulfill({
    status: 200, contentType: "application/json",
    body: JSON.stringify({ ok: true, snapshot: { source: "server", scope: { type: "profile" }, revision: 5, data: {}, payloadHash: "00" } })
  }));
  await page.route("**/profiles/*/pin/verify", async route => {
    const { pin } = route.request().postDataJSON() || {};
    if (world.pinLocked) {
      return route.fulfill({ status: 423, contentType: "application/json", body: JSON.stringify({ ok: false, code: "PIN_LOCKED", details: { retryAfter: 30 } }) });
    }
    if (pin !== CHILD_PIN) {
      world.pinFailures += 1;
      if (world.pinFailures >= 5) {
        world.pinLocked = true;
        return route.fulfill({ status: 423, contentType: "application/json", body: JSON.stringify({ ok: false, code: "PIN_LOCKED", details: { retryAfter: 30 } }) });
      }
      return route.fulfill({ status: 401, contentType: "application/json", body: JSON.stringify({ ok: false, code: "PIN_INCORRECT" }) });
    }
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, pinEnabled: true, pinRevision: 1, deviceVerifier: world.deviceVerifier }) });
  });
  await page.route("**/profiles/*/pin/set", async route => {
    const profileId = route.request().url().match(/profiles\/([0-9a-f-]{36})/)[1];
    const body = route.request().postDataJSON() || {};
    world.profiles[profileId] = { ...world.profiles[profileId], pinEnabled: true, pinRevision: 2 };
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, pinEnabled: true, pinRevision: 2, deviceVerifier: { ...world.deviceVerifier, pinRevision: 2 } }) });
  });
  await page.route("**/profiles/*/pin/remove", async route => {
    const profileId = route.request().url().match(/profiles\/([0-9a-f-]{36})/)[1];
    const body = route.request().postDataJSON() || {};
    if (body.mode === "parent" && body.reauthPassword !== PARENT_PASSWORD) {
      return route.fulfill({ status: 403, contentType: "application/json", body: JSON.stringify({ ok: false, code: "REAUTH_FAILED" }) });
    }
    world.profiles[profileId] = { ...world.profiles[profileId], pinEnabled: false, pinRevision: 3 };
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, pinEnabled: false, pinRevision: 3 }) });
  });
  await page.route("**/profiles/*/documents/session-quiz", async route => {
    const profileId = route.request().url().match(/profiles\/([0-9a-f-]{36})/)[1];
    if (route.request().method() === "PUT") {
      const body = route.request().postDataJSON() || {};
      world.putCalls.push({ profileId, data: body.data });
      world.sessionDocs[profileId] = [{ id: "session-quiz", revision: 2, payload: body.data }];
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, document: { id: "session-quiz", revision: 2 } }) });
    }
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, documents: world.sessionDocs[profileId] || [] }) });
  });
  await page.route("**/profiles/*/documents", route => {
    const profileId = route.request().url().match(/profiles\/([0-9a-f-]{36})/)[1];
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, documents: world.sessionDocs[profileId] || [] }) });
  });
  await page.route("**/profiles/*/completions", route => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, status: "applied" }) }));
  return { page, pageErrors };
}

async function login(page) {
  await page.goto(ORIGIN);
  await page.getByRole("heading", { name: "Bienvenue !" }).waitFor();
  await page.locator("#auth-form input[name=email]").fill("parent@example.test");
  await page.locator("#auth-form input[name=password]").fill(PARENT_PASSWORD);
  await page.locator("#auth-submit").click();
  await page.locator("#child-picker").waitFor();
}

test("L2 sélecteur : sans PIN ouverture directe, avec PIN écran code, annulation sans fuite", async t => {
  const world = makeWorld();
  const { page, pageErrors } = await openApp(t, world);
  await login(page);
  await page.locator("#child-picker").click();
  await page.locator("[data-screen=profile-picker]").waitFor();

  await page.locator(`[data-profile-choice="${PROFILE_A}"]`).click();
  await page.locator("[data-screen=child-space]").waitFor();
  assert.equal(await page.locator("[data-screen=child-space]").getAttribute("data-active-profile"), PROFILE_A);

  await page.locator("#switch-profile").click();
  await page.locator("[data-screen=profile-picker]").waitFor();
  await page.locator(`[data-profile-choice="${PROFILE_B}"]`).click();
  await page.locator("[data-screen=pin-entry]").waitFor();
  await page.locator("#pin-cancel").click();
  await page.locator("[data-screen=profile-picker]").waitFor();
  assert.equal(await page.locator("[data-active-profile]").count(), 0);
  assert.deepEqual(pageErrors, []);
});

test("L2 verrouillage après 5 erreurs, persistant après rechargement", async t => {
  const world = makeWorld();
  const { page } = await openApp(t, world);
  await login(page);
  await page.locator("#child-picker").click();
  await page.locator(`[data-profile-choice="${PROFILE_B}"]`).click();
  await page.locator("[data-screen=pin-entry]").waitFor();
  for (let i = 0; i < 5; i += 1) {
    await page.locator("[data-pin-input]").fill("0000");
    await page.locator("#pin-submit").click();
    await page.waitForTimeout(80);
  }
  await page.getByText(/Trop d’essais/).first().waitFor();

  await page.reload();
  await page.locator("#child-picker").waitFor();
  await page.locator("#child-picker").click();
  await page.locator(`[data-profile-choice="${PROFILE_B}"]`).click();
  await page.locator("[data-screen=pin-entry]").waitFor();
  await page.getByText(/Trop d’essais\. Réessaie dans/).waitFor();
  assert.equal(await page.locator("#pin-submit").isDisabled(), true);
});

test("L2 changement de profil : pause durable, reprise après rechargement, attribution au profil d'origine", async t => {
  const world = makeWorld();
  world.sessionDocs[PROFILE_A] = [{
    id: "session-quiz", revision: 1,
    payload: {
      id: "session-quiz", sessionVersion: 1, status: "active", profileId: PROFILE_A,
      quizId: "quiz-42", title: "Quiz démo", questionIndex: 0, score: 0, answers: [null],
      updatedAt: "2026-12-28T00:00:00.000Z", pausedAt: "2026-12-28T00:00:00.000Z",
      quiz: { id: "quiz-42", quizId: "quiz-42", quizVersion: "v1", title: "Quiz démo", questions: [
        { q: "Combien font 2+2 ?", choices: ["3", "4", "5"], answer: 1, why: "2+2=4.", tip: "Compte." }
      ] }
    }
  }];
  const { page, pageErrors } = await openApp(t, world);
  await login(page);
  await page.locator("#child-picker").click();
  await page.locator(`[data-profile-choice="${PROFILE_A}"]`).click();
  await page.locator("[data-paused-quiz=quiz-42]").waitFor();
  await page.locator("#resume-quiz").click();
  await page.frameLocator("iframe.game-frame").locator("canvas[aria-label*=\"2+2\"]").waitFor({ timeout: 20000 });

  // L'espace enfant n'expose aucune fonction parentale.
  assert.equal(await page.locator("[data-parental-remove]").count(), 0);
  assert.equal(await page.locator("#profile-form").count(), 0);

  await page.locator("#switch-profile").click();
  await page.locator("[data-screen=profile-picker]").waitFor();
  const pauseCalls = world.putCalls.filter(call => call.data?.quizId === "quiz-42");
  assert.equal(pauseCalls.length >= 1, true);
  assert.equal(pauseCalls.every(call => call.profileId === PROFILE_A && call.data.profileId === PROFILE_A), true);

  await page.reload();
  await page.locator("#child-picker").waitFor();
  await page.locator("#child-picker").click();
  await page.locator(`[data-profile-choice="${PROFILE_A}"]`).click();
  await page.locator("[data-paused-quiz=quiz-42]").waitFor();
  assert.equal(world.putCalls.some(call => call.profileId === PROFILE_B && call.data?.quizId === "quiz-42"), false);
  assert.deepEqual(pageErrors, []);
});

test("L2 gestion PIN enfant puis suppression parentale avec réauthentification", async t => {
  const world = makeWorld();
  const { page } = await openApp(t, world);
  await login(page);

  // Activation par l'enfant depuis son espace.
  await page.locator("#child-picker").click();
  await page.locator(`[data-profile-choice="${PROFILE_A}"]`).click();
  await page.locator("[data-screen=child-space]").waitFor();
  await page.locator("#pin-settings").click();
  await page.locator("#pin-activate-form input[name=newPin]").fill("1234");
  await page.locator("#pin-activate-form input[name=confirmNewPin]").fill("1234");
  await page.locator("#pin-activate-form button[type=submit]").click();
  await page.getByText("Code PIN activé.").waitFor();
  assert.equal(world.profiles[PROFILE_A].pinEnabled, true);

  // Retour à l'espace parental via le parcours distinct avec confirmation.
  await page.locator("#back-child").click();
  await page.locator("#switch-profile").click();
  await page.locator("#parent-gate").click();
  await page.locator("#parent-gate-form input[name=password]").fill(PARENT_PASSWORD);
  await page.locator("#parent-gate-form button[type=submit]").click();
  await page.locator("#profile-form").waitFor();
  await page.locator(`[data-parental-remove="${PROFILE_A}"]`).waitFor();

  // Mauvaise réauthentification refusée.
  await page.locator(`[data-parental-remove="${PROFILE_A}"]`).click();
  await page.locator("#parental-remove-form input[name=confirmation]").fill("CONFIRM-SUPPRESSION-PIN");
  await page.locator("#parental-remove-form input[name=reauthPassword]").fill("wrong-pass");
  await page.locator("#parental-remove-form button[type=submit]").click();
  await page.getByText("Mot de passe parental incorrect.").waitFor();
  assert.equal(world.profiles[PROFILE_A].pinEnabled, true);

  // Bonne réauthentification : suppression effective, badge mis à jour.
  await page.locator("#parental-remove-form input[name=reauthPassword]").fill(PARENT_PASSWORD);
  await page.locator("#parental-remove-form button[type=submit]").click();
  await page.getByText(/PIN supprimé/).waitFor();
  assert.equal(world.profiles[PROFILE_A].pinEnabled, false);
});

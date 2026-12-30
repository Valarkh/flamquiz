import test from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";

const ORIGIN = "http://127.0.0.1:4173";
const FAMILY_ID = "11111111-1111-4111-8111-111111111111";
const PROFILE_A = "22222222-2222-4222-8222-222222222222";
const PROFILE_B = "44444444-4444-4444-8444-444444444444";
const USER_ID = "33333333-3333-4333-8333-333333333333";
const PASSWORD = "parent-pass";
const ARTIFACT_DIR = process.env.HOME_NATIVE_ARTIFACT_DIR || "/tmp/home-native-v1-artifacts";

function makeQuiz(id = "quiz-42", count = 4, title = "Quiz démo") {
  return {
    id,
    quizId: id,
    quizVersion: "v1",
    title,
    subject: "Maths",
    level: "6e",
    best: null,
    questions: Array.from({ length: count }, (_, index) => ({
      q: `Combien font ${index + 2} + ${index + 2} ?`,
      choices: [`${index + 1}`, `${(index + 2) * 2}`, `${index + 8}`],
      answer: 1,
      why: `La réponse est ${(index + 2) * 2}.`,
      tip: "Compte tranquillement.",
      choiceIds: [`q${index + 1}-a`, `q${index + 1}-b`, `q${index + 1}-c`]
    }))
  };
}

function makeWorld() {
  return {
    profiles: {
      [PROFILE_A]: { profileId: PROFILE_A, displayName: "Alice", status: "active", level: "6e", pinEnabled: false, pinRevision: 0 },
      [PROFILE_B]: { profileId: PROFILE_B, displayName: "Bob", status: "active", level: "Seconde", pinEnabled: false, pinRevision: 0 }
    },
    documents: {
      [PROFILE_A]: [
        { id: "etoiles", revision: 1, payload: { id: "etoiles", total: 999, log: [], badges: ["forged"], done: {}, seen: {}, level: "6e" } },
        { id: "quiz-42", revision: 1, payload: makeQuiz() }
      ],
      [PROFILE_B]: [
        { id: "quiz-bob", revision: 1, payload: makeQuiz("quiz-bob", 1, "Quiz de Bob") }
      ]
    },
    sessionDocs: {},
    putCalls: [],
    aiCalls: 0,
    aiQuotaCalls: 0,
    aiRecoveryCalls: 0,
    generationRequests: [],
    generations: new Map(),
    generationHandler: null,
    quotas: {
      [PROFILE_A]: { kind: "guest_total", grantedUnits: 3, debitedUnits: 0, reservedUnits: 0, availableUnits: 3, generationInProgress: false, transfer: { state: "active" } },
      [PROFILE_B]: { kind: "guest_total", grantedUnits: 3, debitedUnits: 0, reservedUnits: 0, availableUnits: 3, generationInProgress: false, transfer: { state: "active" } }
    },
    completionCalls: 0
  };
}

function progression(profileId) {
  const bob = profileId === PROFILE_B;
  return {
    schemaVersion: 1,
    metrics: { quiz: bob ? 1 : 3, days: bob ? 1 : 2, stars: bob ? 3 : 7 },
    badges: bob ? ["q1"] : ["q1", "p1"],
    flame: { currentStreak: bob ? 1 : 4, lostDays: 0, activeToday: true, lastActivityDay: "2026-12-29" },
    currentProgress: { explored: bob ? 1 : 2, mastered: bob ? 0 : 1 }
  };
}

function allDocs(world, profileId) {
  return [...(world.documents[profileId] || []), ...(world.sessionDocs[profileId] || [])];
}

async function openApp(t, world, viewport = { width: 360, height: 640 }) {
  const browser = await chromium.launch({ headless: true });
  t.after(() => browser.close());
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  const json = (route, body, status = 200) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
  await page.route("**/runtime-config.json", route => json(route, {
    schemaVersion: 1,
    api: { baseUrl: "http://127.0.0.1:43229" },
    supabase: { url: "http://localhost:54321", anonKey: "sb_publishable_test_key" },
    ai: { provider: "server" }
  }));
  await page.route("**/auth/v1/token**", route => json(route, {
    access_token: "test-access-token", token_type: "bearer", expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: "test-refresh-token",
    user: { id: USER_ID, aud: "authenticated", role: "authenticated", email: "parent@example.test", app_metadata: { provider: "email", providers: ["email"] }, user_metadata: {}, identities: [], created_at: "2026-01-01T00:00:00.000Z" }
  }));
  await page.route("**/devices/enroll", route => json(route, { ok: true, deviceId: "dev-1" }, 201));
  await page.route("**/family/snapshot", route => json(route, {
    ok: true,
    snapshot: { source: "server", scope: { type: "family", familyId: FAMILY_ID }, revision: 1, payloadHash: "family-v1", data: { familyId: FAMILY_ID, name: "Famille Test", profiles: Object.values(world.profiles) } }
  }));
  await page.route("**/profiles/*/snapshot**", route => {
    const profileId = route.request().url().match(/profiles\/([0-9a-f-]{36})/)[1];
    if (route.request().url().includes("format=m153")) {
      return json(route, { ok: true, snapshot: { source: "server", familyId: FAMILY_ID, profileId, revision: 5, payloadHash: `progression-${profileId}-v5`, data: { familyId: FAMILY_ID, profileId, history: [], rewardEvents: [], conflicts: [], progression: progression(profileId) } } });
    }
    return json(route, { ok: true, snapshot: { source: "server", scope: { type: "profile" }, revision: 5, data: {}, payloadHash: "profile-v5" } });
  });
  await page.route("**/profiles/*/documents/*", async route => {
    const profileId = route.request().url().match(/profiles\/([0-9a-f-]{36})/)[1];
    if (route.request().method() === "PUT" && route.request().url().includes("/documents/session-quiz")) {
      const body = route.request().postDataJSON() || {};
      world.putCalls.push({ profileId, data: body.data, baseRevision: body.baseRevision });
      const existing = (world.sessionDocs[profileId] || []).find(document => document.id === "session-quiz");
      if (existing && existing.revision !== body.baseRevision) return json(route, { ok: false, code: "DOCUMENT_REVISION_CONFLICT" }, 409);
      const revision = (existing?.revision || 0) + 1;
      world.sessionDocs[profileId] = [{ id: "session-quiz", revision, payload: body.data }];
      return json(route, { ok: true, document: { id: "session-quiz", revision } });
    }
    if (route.request().method() === "PUT") return json(route, { ok: true, document: { id: "doc", revision: 2 } });
    return json(route, { ok: true, documents: allDocs(world, profileId) });
  });
  await page.route("**/profiles/*/documents", route => {
    const profileId = route.request().url().match(/profiles\/([0-9a-f-]{36})/)[1];
    return json(route, { ok: true, documents: allDocs(world, profileId) });
  });
  await page.route("**/profiles/*/completions", route => {
    world.completionCalls += 1;
    return route.abort("failed");
  });
  await page.route("**/profiles/*/quizzes/*/metadata", route => json(route, { ok: true, quiz: { quizId: "quiz-42", quizVersion: "v1" } }));
  await page.route("**/profiles/*/ai/**", async route => {
    const request = route.request();
    const url = new URL(request.url());
    const profileId = url.pathname.match(/profiles\/([0-9a-f-]{36})/)[1];
    if (request.method() === "GET" && url.pathname.endsWith("/ai/quota")) {
      world.aiQuotaCalls += 1;
      return json(route, { ok: true, quota: world.quotas[profileId] });
    }
    const recovery = /\/ai\/quiz\/([A-Za-z0-9._:-]{1,128})$/.exec(url.pathname);
    if (request.method() === "GET" && recovery) {
      world.aiRecoveryCalls += 1;
      const entry = world.generations.get(`${profileId}:${recovery[1]}`);
      if (!entry) return json(route, { ok: false, code: "AI_GENERATION_NOT_FOUND" }, 404);
      return json(route, { ok: true, generation: entry.generation, ...(entry.quiz ? { quiz: entry.quiz } : {}) });
    }
    if (request.method() === "POST" && url.pathname.endsWith("/ai/quiz")) {
      world.aiCalls += 1;
      const body = request.postDataJSON();
      world.generationRequests.push({ profileId, body });
      if (world.generationHandler) return world.generationHandler({ route, world, profileId, body, json });
      return json(route, { ok: false, code: "AI_NOT_EXPECTED" }, 500);
    }
    return json(route, { ok: false, code: "AI_NOT_EXPECTED" }, 500);
  });
  return { page, context, pageErrors };
}

async function login(page) {
  await page.goto(ORIGIN);
  await page.locator("#auth-form").waitFor();
  await page.locator("#auth-form input[name=email]").fill("parent@example.test");
  await page.locator("#auth-form input[name=password]").fill(PASSWORD);
  await page.locator("#auth-submit").click();
  await page.locator("#child-picker").waitFor();
}

async function openProfile(page, profileId) {
  const picker = page.locator("#child-picker");
  if (await picker.count() && await picker.first().isVisible().catch(() => false)) await picker.first().click();
  await page.locator(`[data-profile-choice="${profileId}"]`).click();
  await page.locator("[data-screen=child-space]").waitFor();
}

async function openNativeHome(page, profileId = PROFILE_A, source = "fresh") {
  await openProfile(page, profileId);
  await page.locator(".native-hero").waitFor();
  await page.locator(`[data-progression-certified][data-source="${source}"]`).waitFor({ timeout: 15000 });
}

async function answerAndNext(frame, choice, last = false) {
  await frame.locator(`button.hit[aria-label="${choice}"]`).dispatchEvent("click");
  await frame.locator(`button.hit[aria-label="${last ? "Voir le score" : "Question suivante"}"]`).dispatchEvent("click");
}

async function waitForCondition(condition, timeoutMs = 10000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await condition()) return;
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  throw new Error("Condition not reached");
}

async function makePng(page) {
  const dataUrl = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 640;
    canvas.height = 400;
    const context = canvas.getContext("2d");
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = "#000000";
    context.font = "28px sans-serif";
    context.fillText("Leçon native synthétique", 40, 80);
    context.fillText("1/2 + 1/4 = 3/4", 40, 140);
    return canvas.toDataURL("image/png");
  });
  return Buffer.from(dataUrl.split(",")[1], "base64");
}

function photoQuiz(id = "ai-photo-1") {
  return makeQuiz(id, 2, "Quiz photo natif");
}

function publishPhotoQuiz(world, profileId, generationId, quiz = photoQuiz()) {
  const generation = { generationId, status: "completed", retryable: false };
  world.generations.set(`${profileId}:${generationId}`, { generation, quiz });
  world.documents[profileId] = [
    ...(world.documents[profileId] || []).filter(document => document.id !== quiz.quizId),
    { id: quiz.quizId, revision: 2, payload: quiz }
  ];
  const current = world.quotas[profileId];
  const debitedUnits = current.debitedUnits + 1;
  const reservedUnits = Math.max(0, current.reservedUnits - 1);
  world.quotas[profileId] = {
    ...current,
    debitedUnits,
    reservedUnits,
    availableUnits: Math.max(0, current.grantedUnits - debitedUnits - reservedUnits),
    generationInProgress: false
  };
  return { generation, quiz, quota: world.quotas[profileId] };
}

function completePhotoRequest({ route, world, profileId, body, json }) {
  const result = publishPhotoQuiz(world, profileId, body.generationId);
  return json(route, {
    ok: true,
    quiz: result.quiz,
    generation: result.generation,
    documentRevision: 2,
    duplicate: false,
    quota: result.quota
  });
}

async function pendingGeneration(page, profileId) {
  return page.evaluate(profileId => {
    const raw = localStorage.getItem(`flamquiz.ai-pending.${profileId}`);
    return raw ? JSON.parse(raw) : null;
  }, profileId);
}

test("HOME-NATIVE-V1 L2 : accueil réel, profil, progression certifiée, quiz et captures", async t => {
  const world = makeWorld();
  const { page, pageErrors } = await openApp(t, world);
  await login(page);
  await openNativeHome(page);
  assert.equal(await page.locator("iframe.game-frame").count(), 0, "aucune iframe sur l’accueil natif");
  assert.match(await page.locator("[data-native-profile]").textContent(), /Alice · Niveau 6e/);
  assert.equal(await page.locator("[data-progression-badges]").textContent(), "2 / 19 badges");
  assert.equal(await page.locator("[data-progression-stars]").textContent(), "7 étoiles");
  assert.equal(await page.locator("[data-progression-flame]").textContent(), "flamme 4");
  assert.doesNotMatch(await page.locator("[data-native-content]").textContent(), /999|forged/);
  await page.locator("[data-native-nav=quizzes]").click();
  await page.locator("[data-quiz-id=quiz-42]").waitFor();
  assert.match(await page.locator(".native-quiz-group").textContent(), /Maths/);
  await page.locator("[data-native-nav=home]").click();
  await page.locator("[data-native-photo-creation]").waitFor();
  await page.getByText("3 / 3 générations disponibles", { exact: true }).waitFor();
  assert.equal(world.aiCalls, 0);
  assert.equal(world.generationRequests.length, 0);
  const dimensions = await page.evaluate(() => ({ width: innerWidth, scroll: document.documentElement.scrollWidth }));
  assert.ok(dimensions.scroll <= dimensions.width + 1, `débordement horizontal ${dimensions.scroll}>${dimensions.width}`);
  mkdirSync(ARTIFACT_DIR, { recursive: true });
  await page.screenshot({ path: resolve(ARTIFACT_DIR, "mobile-360x640.png"), fullPage: true });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.screenshot({ path: resolve(ARTIFACT_DIR, "desktop-1280x800.png"), fullPage: true });
  assert.deepEqual(pageErrors, []);
});

test("HOME-NATIVE-V1 L2 : lancement, sauvegarde, reprise, fin et retour à l’accueil", async t => {
  const world = makeWorld();
  const { page, pageErrors } = await openApp(t, world);
  await login(page);
  await openNativeHome(page);
  await page.locator("[data-quiz-id=quiz-42]").click();
  let frame = page.frameLocator("iframe.game-frame");
  await frame.locator("canvas[aria-label*=\"2 + 2\"]").waitFor({ timeout: 20000 });
  await answerAndNext(frame, "4");
  await frame.locator("canvas[aria-label*=\"3 + 3\"]").waitFor();
  await waitForCondition(() => world.putCalls.some(call => call.data?.questionIndex === 1));
  await page.locator("#native-game-home").click();
  await page.locator("[data-paused-quiz=quiz-42]").waitFor();
  assert.equal(await page.locator("iframe.game-frame").count(), 0);
  await page.locator("#resume-quiz").click();
  frame = page.frameLocator("iframe.game-frame");
  await frame.locator("canvas[aria-label*=\"3 + 3\"]").waitFor({ timeout: 20000 });
  assert.equal(await frame.locator("canvas[aria-label*=\"2 + 2\"]").count(), 0);
  await answerAndNext(frame, "6");
  await frame.locator("canvas[aria-label*=\"4 + 4\"]").waitFor();
  await answerAndNext(frame, "8");
  await frame.locator("canvas[aria-label*=\"5 + 5\"]").waitFor();
  await answerAndNext(frame, "10", true);
  await frame.getByText("Tu as obtenu :").waitFor({ timeout: 20000 });
  await frame.getByRole("button", { name: "Retour à l’accueil" }).dispatchEvent("click");
  await page.locator(".native-hero").waitFor({ timeout: 20000 });
  assert.equal(await page.locator("iframe.game-frame").count(), 0);
  await waitForCondition(() => world.sessionDocs[PROFILE_A]?.[0]?.payload?.status === "cleared");
  assert.equal(world.aiCalls, 0);
  assert.deepEqual(pageErrors, []);
});

test("HOME-NATIVE-V1 L2 : rechargement avec API indisponible, cache certifié et aucune valeur forgée", async t => {
  const world = makeWorld();
  const { page, pageErrors } = await openApp(t, world);
  await login(page);
  await openNativeHome(page);
  await page.route("**/profiles/*/snapshot**", route => route.abort("failed"));
  await page.route("**/profiles/*/documents**", route => route.abort("failed"));
  await page.reload();
  await page.locator("#child-picker").waitFor();
  await openNativeHome(page, PROFILE_A, "cache");
  assert.equal(await page.locator("[data-progression-stars]").textContent(), "7 étoiles");
  assert.match(await page.locator("[data-projection-state]").textContent(), /dernière projection certifiée synchronisée/);
  assert.doesNotMatch(await page.locator("[data-native-content]").textContent(), /999|forged/);
  await page.locator("[data-native-nav=quizzes]").click();
  await page.locator("[data-quiz-id=quiz-42]").waitFor();
  assert.match(await page.locator("[data-quiz-source]").textContent(), /derniers quiz synchronisés/);
  assert.deepEqual(pageErrors, []);
});

test("HOME-NATIVE-V1 L2 : changement de profil sans fuite de quiz ou de progression", async t => {
  const world = makeWorld();
  const { page, pageErrors } = await openApp(t, world);
  await login(page);
  await openNativeHome(page, PROFILE_A);
  await page.locator("#switch-profile").click();
  await page.locator("[data-screen=profile-picker]").waitFor();
  await openNativeHome(page, PROFILE_B);
  assert.match(await page.locator("[data-native-profile]").textContent(), /Bob · Niveau Seconde/);
  assert.equal(await page.locator("[data-progression-stars]").textContent(), "3 étoiles");
  assert.equal(await page.locator("[data-quiz-id=quiz-42]").count(), 0);
  await page.locator("[data-native-nav=quizzes]").click();
  await page.locator("[data-quiz-id=quiz-bob]").waitFor();
  assert.equal(await page.locator("[data-quiz-id=quiz-42]").count(), 0);
  assert.equal(world.aiCalls, 0);
  assert.deepEqual(pageErrors, []);
});

test("HOME-NATIVE-V1 L2 : le lecteur refuse un START mal formé puis accepte un START valide", async t => {
  const world = makeWorld();
  const { page, pageErrors } = await openApp(t, world);
  await login(page);
  await openNativeHome(page);
  await page.evaluate(profileId => {
    const host = document.querySelector("[data-game-host]");
    const iframe = document.createElement("iframe");
    iframe.className = "game-frame native-protocol-probe";
    iframe.src = `/legacy/index.html?profileId=${encodeURIComponent(profileId)}&native=1`;
    host.replaceChildren(iframe);
    host.hidden = false;
  }, PROFILE_A);
  const frame = page.frameLocator("iframe.native-protocol-probe");
  await frame.getByText(/Lecteur prêt/).waitFor({ timeout: 20000 });
  const game = page.frames().find(candidate => candidate.url().includes("/legacy/index.html") && candidate.url().includes("native=1"));
  assert.ok(game, "iframe native présente");
  const malformed = makeQuiz("quiz-malformed", 1, "Quiz mal formé");
  malformed.questions[0].choices = [3, 4, 5];
  await page.evaluate(({ profileId, quiz }) => {
    const iframe = document.querySelector("iframe.native-protocol-probe");
    iframe.contentWindow.postMessage({ v: 1, type: "flamquiz:session:start", profileId, startVersion: 1, startId: "start-malformed", quiz }, location.origin);
  }, { profileId: PROFILE_A, quiz: malformed });
  await page.waitForTimeout(300);
  assert.equal(await game.evaluate(() => nativeQuizActive), false);
  assert.equal(await frame.locator("canvas[role=img]").count(), 0);
  const valid = makeQuiz("quiz-valid", 1, "Quiz valide");
  await page.evaluate(({ profileId, quiz }) => {
    const iframe = document.querySelector("iframe.native-protocol-probe");
    iframe.contentWindow.postMessage({ v: 1, type: "flamquiz:session:start", profileId, startVersion: 1, startId: "start-valid", quiz }, location.origin);
  }, { profileId: PROFILE_A, quiz: valid });
  await frame.locator("canvas[aria-label*=\"2 + 2\"]").waitFor({ timeout: 20000 });
  assert.equal(await game.evaluate(() => nativeQuizActive), true);
  assert.equal(world.aiCalls, 0);
  assert.deepEqual(pageErrors, []);
});

test("HOME-NATIVE-P9 L2 : une photo assainie crée un quiz serveur, une activité et un quota actualisé", { timeout: 60000 }, async t => {
  const world = makeWorld();
  world.generationHandler = completePhotoRequest;
  const { page, pageErrors } = await openApp(t, world);
  await login(page);
  await openNativeHome(page);
  const png = await makePng(page);
  await page.locator("[data-native-photo-input]").setInputFiles({ name: "private-lesson.png", mimeType: "image/png", buffer: png });
  await page.locator("[data-native-photo-submit]").click();
  await page.locator("[data-quiz-id=\"ai-photo-1\"]").waitFor({ timeout: 20000 });
  assert.equal(world.aiCalls, 1);
  assert.equal(world.generationRequests.length, 1);
  const request = world.generationRequests[0];
  assert.equal(request.profileId, PROFILE_A);
  assert.match(request.body.generationId, /^gen-[A-Za-z0-9-]+$/);
  assert.equal(request.body.level, "6e");
  assert.match(request.body.prompt, /Crée 8 questions/);
  assert.equal(request.body.images.length, 1);
  assert.match(request.body.images[0], /^data:image\/jpeg;base64,/);
  assert.equal(request.body.availableUnits, undefined);
  assert.equal(request.body.debitedUnits, undefined);
  await page.getByText("2 / 3 générations disponibles", { exact: true }).waitFor();
  assert.equal(await pendingGeneration(page, PROFILE_A), null);
  assert.equal(await page.locator("iframe.game-frame").count(), 0);
  const stored = await page.evaluate(() => Object.keys(localStorage).map(key => localStorage.getItem(key) || ""));
  assert.ok(stored.every(value => !value.includes("data:image") && !value.includes("private-lesson.png")));
  assert.deepEqual(pageErrors, []);
});

test("HOME-NATIVE-P9 L2 : nombre excessif et image corrompue ne provoquent aucun envoi", { timeout: 60000 }, async t => {
  const world = makeWorld();
  const { page, pageErrors } = await openApp(t, world);
  await login(page);
  await openNativeHome(page);
  const png = await makePng(page);
  await page.locator("[data-native-photo-input]").setInputFiles(Array.from({ length: 4 }, (_, index) => ({
    name: `private-${index}.png`, mimeType: "image/png", buffer: png
  })));
  await page.getByText(/Choisis 1 à 3 photos JPEG, PNG ou WebP/).waitFor();
  assert.equal(await page.locator("[data-native-photo-submit]").isDisabled(), true);
  assert.equal(world.aiCalls, 0);
  assert.equal(await pendingGeneration(page, PROFILE_A), null);
  await page.locator("[data-native-photo-input]").setInputFiles({ name: "corrupted-private.png", mimeType: "image/png", buffer: Buffer.from("not an image") });
  await page.locator("[data-native-photo-submit]").click();
  await page.getByText(/Une photo n’a pas pu être lue/).waitFor();
  assert.equal(world.aiCalls, 0);
  assert.equal(world.generationRequests.length, 0);
  assert.equal(await pendingGeneration(page, PROFILE_A), null);
  const body = await page.locator("body").innerText();
  assert.ok(!body.includes("corrupted-private.png"));
  assert.ok(!body.includes("createImageBitmap"));
  assert.deepEqual(pageErrors, []);
});

test("HOME-NATIVE-P9 L2 : une reprise failed_retryable conserve le generationId et ne débite qu’une publication", { timeout: 60000 }, async t => {
  const world = makeWorld();
  let attempts = 0;
  world.generationHandler = context => {
    attempts += 1;
    if (attempts > 1) return completePhotoRequest(context);
    const { route, world: current, profileId, body, json } = context;
    const generation = { generationId: body.generationId, status: "failed_retryable", retryable: true };
    current.generations.set(`${profileId}:${body.generationId}`, { generation, quiz: null });
    current.quotas[profileId] = { ...current.quotas[profileId], reservedUnits: 0, availableUnits: 3, generationInProgress: false };
    return json(route, { ok: false, code: "AI_PROVIDER_TIMEOUT", retryable: true }, 504);
  };
  const { page, pageErrors } = await openApp(t, world);
  await login(page);
  await openNativeHome(page);
  const png = await makePng(page);
  await page.locator("[data-native-photo-input]").setInputFiles({ name: "retry.png", mimeType: "image/png", buffer: png });
  await page.locator("[data-native-photo-submit]").click();
  await page.getByText(/La tentative précédente est terminée sans publication/).waitFor({ timeout: 20000 });
  const pending = await pendingGeneration(page, PROFILE_A);
  assert.ok(pending?.generationId);
  await page.locator("[data-native-photo-submit]:not([disabled])").waitFor();
  await page.locator("[data-native-photo-submit]").click();
  await page.locator("[data-quiz-id=\"ai-photo-1\"]").waitFor({ timeout: 20000 });
  assert.equal(world.generationRequests.length, 2);
  assert.equal(world.generationRequests[0].body.generationId, pending.generationId);
  assert.equal(world.generationRequests[1].body.generationId, pending.generationId);
  assert.equal(world.quotas[PROFILE_A].debitedUnits, 1);
  assert.equal(world.quotas[PROFILE_A].availableUnits, 2);
  assert.equal(await pendingGeneration(page, PROFILE_A), null);
  assert.deepEqual(pageErrors, []);
});

test("HOME-NATIVE-P9 L2 : outcome_unknown survit au rechargement et au changement de profil sans second POST", { timeout: 90000 }, async t => {
  const world = makeWorld();
  world.generationHandler = ({ route, world: current, profileId, body }) => {
    const generation = { generationId: body.generationId, status: "outcome_unknown", retryable: false };
    current.generations.set(`${profileId}:${body.generationId}`, { generation, quiz: null });
    current.quotas[profileId] = { ...current.quotas[profileId], reservedUnits: 1, availableUnits: 2, generationInProgress: true };
    return route.abort("failed");
  };
  const { page, pageErrors } = await openApp(t, world);
  await login(page);
  await openNativeHome(page);
  const png = await makePng(page);
  await page.locator("[data-native-photo-input]").setInputFiles({ name: "uncertain.png", mimeType: "image/png", buffer: png });
  await page.locator("[data-native-photo-submit]").click();
  await page.getByText(/Le résultat de la dernière création est incertain/).waitFor({ timeout: 20000 });
  const pending = await pendingGeneration(page, PROFILE_A);
  assert.ok(pending?.generationId);
  assert.equal(await page.locator("[data-native-photo-submit]").isDisabled(), true);
  assert.equal(world.aiCalls, 1);
  await page.reload();
  await page.locator("#child-picker").waitFor();
  await openNativeHome(page);
  await page.getByText(/Le résultat de la dernière création est incertain/).waitFor({ timeout: 20000 });
  assert.equal((await pendingGeneration(page, PROFILE_A)).generationId, pending.generationId);
  assert.equal(await page.locator("[data-native-photo-submit]").isDisabled(), true);
  await page.locator("#switch-profile").click();
  await openNativeHome(page, PROFILE_B);
  await page.getByText("3 / 3 générations disponibles", { exact: true }).waitFor();
  assert.equal(await page.locator("[data-ai-recovery]").isHidden(), true);
  assert.equal(await page.locator("[data-native-photo-input]").isEnabled(), true);
  assert.equal(await page.locator("[data-quiz-id=\"ai-photo-1\"]").count(), 0);
  await page.locator("#switch-profile").click();
  await openNativeHome(page, PROFILE_A);
  await page.getByText(/Le résultat de la dernière création est incertain/).waitFor({ timeout: 20000 });
  publishPhotoQuiz(world, PROFILE_A, pending.generationId);
  await page.locator("[data-native-photo-recovery]").click();
  await page.locator("[data-quiz-id=\"ai-photo-1\"]").waitFor({ timeout: 20000 });
  await page.getByText("2 / 3 générations disponibles", { exact: true }).waitFor();
  assert.equal(world.aiCalls, 1);
  assert.equal(world.generationRequests.length, 1);
  assert.equal(world.quotas[PROFILE_A].debitedUnits, 1);
  assert.equal(await pendingGeneration(page, PROFILE_A), null);
  assert.deepEqual(pageErrors, []);
});

import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { canonicalize } from "../../prototype-local/m153-quiz-completion/src/canonical.js";
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { LESSON_CATALOGUE } from "../../backend/src/lesson-catalogue.js";

const ORIGIN = "http://127.0.0.1:4173";
const FAMILY_ID = "11111111-1111-4111-8111-111111111111";
const PROFILE_A = "22222222-2222-4222-8222-222222222222";
const PROFILE_B = "44444444-4444-4444-8444-444444444444";
const USER_ID = "33333333-3333-4333-8333-333333333333";
const PASSWORD = "parent-pass";
const ARTIFACT_DIR = process.env.HOME_NATIVE_ARTIFACT_DIR || "/tmp/home-native-v1-artifacts";

async function waitForChildPickerWithDiagnostics(page, label) {
  try {
    await page.locator("#child-picker").waitFor({ timeout: 30000 });
  } catch (error) {
    const state = await page.evaluate(() => ({
      url: location.pathname,
      readyState: document.readyState,
      title: document.title,
      screens: [...document.querySelectorAll("[data-screen]")].map(node => node.getAttribute("data-screen")),
      targets: ["#child-picker", "#auth-form", "#login-form", "[data-screen=profile-picker]"]
        .map(selector => ({ selector, count: document.querySelectorAll(selector).length })),
      localStorageKeys: Object.keys(localStorage)
    })).catch(e => ({ diagnosticError: String(e) }));
    console.error("CHILD_PICKER_DIAGNOSTIC", JSON.stringify({ label, state, originalError: String(error) }));
    throw error;
  }
}
async function reloadAndWaitForChildPickerWithDiagnostics(page, label) {
  const failedRequests = [];
  const onRequestFailed = request => failedRequests.push({
    method: request.method(),
    url: request.url().replace(ORIGIN, "<origin>"),
    failure: request.failure()?.errorText || "unknown"
  });
  page.on("requestfailed", onRequestFailed);
  try {
    await page.reload();
    await page.locator("#child-picker").waitFor({ timeout: 30000 });
  } catch (error) {
    const state = await page.evaluate(() => ({
      url: location.pathname,
      readyState: document.readyState,
      title: document.title,
      screens: [...document.querySelectorAll("[data-screen]")].map(node => node.getAttribute("data-screen")),
      targets: ["#child-picker", "#auth-form", "#login-form", "[data-screen=profile-picker]"]
        .map(selector => ({ selector, count: document.querySelectorAll(selector).length })),
      localStorageKeys: Object.keys(localStorage)
    })).catch(e => ({ diagnosticError: String(e) }));
    console.error("CHILD_PICKER_DIAGNOSTIC", JSON.stringify({
      label, state, failedRequests: failedRequests.slice(-40), originalError: String(error)
    }));
    throw error;
  } finally {
    page.off("requestfailed", onRequestFailed);
  }
}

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

function makeAuthorisedQuiz(id, count, title, lesson, overrides = {}) {
  return {
    ...makeQuiz(id, count, title),
    lessonId: lesson.lessonId,
    subject: lesson.subjectId,
    subjectId: lesson.subjectId,
    level: lesson.level,
    levelId: lesson.level,
    chapterId: lesson.chapterId,
    chapitre: lesson.chapterId,
    quizType: "training",
    train: true,
    ...overrides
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
    catalogueQuizzes: {
      [PROFILE_A]: [],
      [PROFILE_B]: []
    },
    sessionDocs: {},
    putCalls: [],
    aiCalls: 0,
    completionCalls: 0,
    pinSetCalls: 0,
    catalogueCalls: [],
    catalogueQuizCalls: [],
    catalogueError: null,
    catalogueQuizError: null,
    catalogueEmpty: null,
    offline: false
  };
}

function progression(profileId) {
  const bob = profileId === PROFILE_B;
  const level = bob ? "Seconde" : "6e";
  const catalogue = LESSON_CATALOGUE.filter(lesson => lesson.level === level);
  const selected = new Map();
  const maths = catalogue.find(lesson => lesson.subjectId === "Maths");
  const french = catalogue.find(lesson => lesson.subjectId === "Français");
  if (maths) selected.set(maths.lessonId, { score: bob ? 4 : 6, lastAttemptAt: "2026-12-29T10:00:00.000Z" });
  if (!bob && french) selected.set(french.lessonId, { score: 4, lastAttemptAt: "2026-12-28T10:00:00.000Z" });
  const lessons = catalogue.map(lesson => {
    const attempt = selected.get(lesson.lessonId);
    const score = attempt?.score ?? 0;
    return {
      lessonId: lesson.lessonId,
      subjectId: lesson.subjectId,
      chapterId: lesson.chapterId,
      title: lesson.title,
      currentBest: score,
      everBest: score,
      attempts: attempt ? 1 : 0,
      lastAttemptAt: attempt?.lastAttemptAt ?? null,
      explored: score >= 4,
      mastered: score >= 6
    };
  });
  const explored = lessons.filter(lesson => lesson.explored);
  const mastered = lessons.filter(lesson => lesson.mastered);
  return {
    schemaVersion: 1,
    timeZone: "Europe/Paris",
    asOfDay: "2026-12-29",
    badgeBasis: "current",
    metrics: {
      quiz: bob ? 1 : 3,
      days: bob ? 1 : 2,
      perfect: bob ? 0 : 1,
      up: 0,
      stars: bob ? 3 : 7,
      rev: 0,
      explored: explored.length,
      maths: explored.filter(lesson => lesson.subjectId === "Maths").length,
      fr: explored.filter(lesson => lesson.subjectId === "Français").length,
      mastered: mastered.length
    },
    eligibleBadges: [],
    acquiredBadges: bob ? ["q1"] : ["q1", "p1"],
    badges: bob ? ["q1"] : ["q1", "p1"],
    flame: { currentStreak: 0, lostDays: 0, activeToday: true, lastActivityDay: "2026-12-29" },
    currentProgress: {
      explored: lessons.filter(lesson => lesson.currentBest >= 4).length,
      maths: lessons.filter(lesson => lesson.currentBest >= 4 && lesson.subjectId === "Maths").length,
      fr: lessons.filter(lesson => lesson.currentBest >= 4 && lesson.subjectId === "Français").length,
      mastered: lessons.filter(lesson => lesson.currentBest >= 6).length
    },
    revisionDays: [],
    personalization: { avatarRevisionTier: 0, colorRevisionTier: 0 },
    lessons
  };
}

function m153Snapshot(profileId) {
  const revision = 5;
  const data = {
    familyId: FAMILY_ID,
    profileId,
    history: [],
    rewardEvents: [],
    conflicts: [],
    projection: { completedQuizIds: [], bestPercentByQuiz: {}, chapterAverages: {}, starsTotal: profileId === PROFILE_B ? 3 : 7 },
    progression: progression(profileId)
  };
  const payloadHash = createHash("sha256").update(canonicalize({
    familyId: FAMILY_ID, profileId, revision, data
  }), "utf8").digest("hex");
  return { source: "server", familyId: FAMILY_ID, profileId, revision, data, payloadHash };
}

function allDocs(world, profileId) {
  return [...(world.documents[profileId] || []), ...(world.sessionDocs[profileId] || [])];
}

async function openApp(t, world, viewport = { width: 360, height: 640 }, aiProvider = "unconfigured") {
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
    ai: { provider: aiProvider }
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
      return json(route, { ok: true, snapshot: m153Snapshot(profileId) });
    }
    return json(route, { ok: true, snapshot: { source: "server", scope: { type: "profile" }, revision: 5, data: {}, payloadHash: "profile-v5" } });
  });
  await page.route("**/profiles/*/catalogue", route => {
    if (world.offline) return route.abort("failed");
    const profileId = route.request().url().match(/profiles\/([0-9a-f-]{36})/)[1];
    world.catalogueCalls.push(profileId);
    if (world.catalogueError === profileId) return route.abort("failed");
    const level = world.profiles[profileId]?.level || "6e";
    const lessons = world.catalogueEmpty === profileId ? [] : LESSON_CATALOGUE.filter(lesson => lesson.level === level);
    return json(route, { ok: true, catalogue: { profileId, level, contentAvailability: "referenced", lessons } });
  });
  await page.route("**/profiles/*/catalogue/quizzes", route => {
    if (world.offline) return route.abort("failed");
    const profileId = route.request().url().match(/profiles\/([0-9a-f-]{36})/)[1];
    world.catalogueQuizCalls.push(profileId);
    if (world.catalogueQuizError === profileId) return route.abort("failed");
    const level = world.profiles[profileId]?.level || "6e";
    return json(route, {
      ok: true,
      catalogueQuizzes: {
        profileId,
        level,
        contentAvailability: "authorized",
        contentScope: "official-shared",
        quizzes: (world.catalogueQuizzes[profileId] || []).map(quiz => ({ ...quiz, contentScope: "official" }))
      }
    });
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
  await page.route("**/profiles/*/ai/**", route => {
    world.aiCalls += 1;
    return json(route, { ok: false, code: "AI_NOT_EXPECTED" }, 500);
  });
  await page.route("**/profiles/*/ai/quota", route => json(route, { ok: true, quota: { kind: "profile_period" } }));
  return { page, context, pageErrors };
}

async function login(page) {
  await page.goto(ORIGIN);
  await page.locator("#auth-form").waitFor();
  await page.locator("#auth-form input[name=email]").fill("parent@example.test");
  await page.locator("#auth-form input[name=password]").fill(PASSWORD);
  await page.locator("#auth-submit").click();
  await waitForChildPickerWithDiagnostics(page, "offline reload");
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

async function makeLessonPng(page) {
  const dataUrl = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 640;
    canvas.height = 400;
    const context = canvas.getContext("2d");
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, 640, 400);
    context.fillStyle = "#000000";
    context.font = "28px sans-serif";
    context.fillText("Leçon synthétique profil tardif", 40, 80);
    return canvas.toDataURL("image/png");
  });
  return Buffer.from(dataUrl.split(",")[1], "base64");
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

async function waitForCatalogueCount(page, count) {
  await page.waitForFunction(expected => document.querySelector("[data-catalogue-count]")?.textContent === `${expected} leçon(s)`, count);
}

async function selectCatalogueLesson(page, lesson) {
  await page.locator(`[data-catalogue-subject="${lesson.subjectId}"]`).click();
  await page.locator(`[data-catalogue-chapter="${lesson.chapterId}"]`).click();
  await page.locator(`[data-catalogue-lesson="${lesson.lessonId}"]`).click();
  await page.locator("[data-catalogue-lesson-detail] > strong").waitFor();
}

test("HOME-NATIVE-V1 L2 : accueil réel, profil, progression certifiée, quiz et captures", async t => {
  const world = makeWorld();
  const { page, pageErrors } = await openApp(t, world);
  await login(page);
  await openNativeHome(page);
  assert.equal(await page.locator("iframe.game-frame").count(), 0, "aucune iframe sur l’accueil natif");
  assert.match(await page.locator("[data-native-profile]").textContent(), /Alice · Niveau 6e/);
  assert.equal(await page.locator("[data-progression-badges]").textContent(), "2 / 19 badges acquis");
  assert.equal(await page.locator("[data-progression-stars]").textContent(), "7 étoiles historiques");
  assert.equal(await page.locator("[data-progression-flame]").count(), 0);
  assert.doesNotMatch(await page.locator("[data-native-content]").textContent(), /Série quotidienne|flamme 4/);
  assert.doesNotMatch(await page.locator("[data-native-content]").textContent(), /999|forged/);
  await page.locator("[data-native-nav=quizzes]").click();
  await page.locator("[data-quiz-id=quiz-42]").waitFor();
  assert.match(await page.locator(".native-quiz-group").textContent(), /Maths/);
  await page.locator("[data-native-nav=home]").click();
  await page.locator("[data-photo-creation]").waitFor();
  assert.equal(await page.locator("[data-photo-input]").count(), 1);
  assert.equal(await page.locator("[data-photo-generate]").isDisabled(), true);
  assert.match(await page.locator("[data-photo-creation]").textContent(), /1 à 3 photos/);
  assert.doesNotMatch(await page.locator("[data-photo-creation]").textContent(), /P9-R6-D-B/);
  assert.equal(world.aiCalls, 0);
  const dimensions = await page.evaluate(() => ({ width: innerWidth, scroll: document.documentElement.scrollWidth }));
  assert.ok(dimensions.scroll <= dimensions.width + 1, `débordement horizontal ${dimensions.scroll}>${dimensions.width}`);
  mkdirSync(ARTIFACT_DIR, { recursive: true });
  await page.screenshot({ path: resolve(ARTIFACT_DIR, "mobile-360x640.png"), fullPage: true });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.screenshot({ path: resolve(ARTIFACT_DIR, "desktop-1280x800.png"), fullPage: true });
  assert.deepEqual(pageErrors, []);
});

test("HOME-NATIVE-V1 L2 : changement de profil pendant une génération bloque la réponse tardive", async t => {
  const world = makeWorld();
  const { page, pageErrors } = await openApp(t, world, { width: 360, height: 640 }, "server");
  let releaseGeneration;
  let markGenerationStarted;
  const generationStarted = new Promise(resolve => { markGenerationStarted = resolve; });
  const generationReleased = new Promise(resolve => { releaseGeneration = resolve; });
  t.after(() => releaseGeneration());
  let generationId = null;
  await page.route("**/profiles/*/ai/quiz", async route => {
    world.aiCalls += 1;
    generationId = route.request().postDataJSON().generationId;
    markGenerationStarted();
    await generationReleased;
    const quiz = { ...makeQuiz("quiz-late-a", 8, "Quiz tardif A"), generationId };
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        ok: true,
        quiz,
        generation: { generationId, status: "completed", quizId: "quiz-late-a", quizVersion: "v1", documentRevision: 1 },
        documentRevision: 1,
        quota: { kind: "profile_period" }
      })
    }).catch(() => {});
  });
  await login(page);
  await openNativeHome(page, PROFILE_A);
  await page.locator("[data-photo-input]").setInputFiles({ name: "lecon-a.png", mimeType: "image/png", buffer: await makeLessonPng(page) });
  await page.locator("[data-photo-state=ready]").waitFor();
  await page.locator("[data-photo-generate]").click();
  let startupTimer;
  try {
    await Promise.race([
      generationStarted,
      new Promise((_, reject) => { startupTimer = setTimeout(() => reject(new Error("génération API non démarrée")), 30000); })
    ]);
  } finally {
    clearTimeout(startupTimer);
  }
  await page.locator("#switch-profile").click();
  await openNativeHome(page, PROFILE_B);
  releaseGeneration();
  await page.waitForTimeout(300);
  assert.equal(await page.locator("[data-screen=child-space]").getAttribute("data-active-profile"), PROFILE_B);
  assert.equal(await page.getByText("Quiz tardif A").count(), 0);
  assert.equal(await page.locator("[data-photo-result]").count(), 0);
  assert.equal(await page.evaluate(profileId => localStorage.getItem(`flamquiz.ai-pending.${profileId}`), PROFILE_B), null);
  assert.equal(world.aiCalls, 1);
  assert.deepEqual(pageErrors, []);
});

test("HOME-NATIVE-V1 L2 : catalogue natif, navigation hiérarchique, recherche et leçon référencée", async t => {
  const world = makeWorld();
  const { page, pageErrors } = await openApp(t, world);
  await login(page);
  await openNativeHome(page);
  await page.locator("[data-native-nav=catalogue]").click();
  await waitForCatalogueCount(page, 34);
  assert.equal(await page.locator("[data-catalogue-level=Seconde]").count(), 0);
  assert.equal(await page.locator("[data-native-catalogue-root]").getAttribute("data-catalogue-progression"), "unavailable");
  const sixth = LESSON_CATALOGUE.filter(lesson => lesson.level === "6e");
  await page.locator("[data-catalogue-subject=Maths]").click();
  await waitForCatalogueCount(page, sixth.filter(lesson => lesson.subjectId === "Maths").length);
  await page.locator("[data-catalogue-chapter=\"Nombres et calculs\"]").click();
  await waitForCatalogueCount(page, sixth.filter(lesson => lesson.subjectId === "Maths" && lesson.chapterId === "Nombres et calculs").length);
  await page.locator("[data-catalogue-lesson=\"6e.maths.nombres-et-calculs.calcul\"]").click();
  assert.match(await page.locator("[data-catalogue-lesson-detail]").textContent(), /6e → Maths → Nombres et calculs/);
  assert.match(await page.locator("[data-catalogue-lesson-detail]").textContent(), /Aucun contenu pédagogique autorisé/);
  assert.match(await page.locator("[data-catalogue-lesson-detail]").textContent(), /Aucune génération de quiz/);
  await page.locator("[data-catalogue-clear]").click();
  await page.locator("[data-catalogue-search]").fill("nombres   decimaux");
  await waitForCatalogueCount(page, 1);
  assert.equal(await page.locator("[data-catalogue-lesson=\"6e.maths.nombres-et-calculs.nombres-decimaux\"]").count(), 1);
  assert.equal(await page.locator("[data-catalogue-search]").evaluate(input => document.activeElement === input), true);
  assert.equal(await page.locator("iframe.game-frame").count(), 0);
  assert.equal(world.aiCalls, 0);
  assert.ok(world.catalogueCalls.length > 0 && world.catalogueCalls.every(profileId => profileId === PROFILE_A));
  const dimensions = await page.evaluate(() => ({ width: innerWidth, scroll: document.documentElement.scrollWidth }));
  assert.ok(dimensions.scroll <= dimensions.width + 1, `débordement horizontal ${dimensions.scroll}>${dimensions.width}`);
  await page.locator("[data-native-nav=home]").click();
  await page.locator(".native-hero").waitFor();
  assert.equal(world.aiCalls, 0);
  assert.deepEqual(pageErrors, []);
});

test("HOME-NATIVE-V1 L2 : catalogue isolé par profil et cache disponible hors ligne", async t => {
  const world = makeWorld();
  const { page, context, pageErrors } = await openApp(t, world);
  await login(page);
  await openNativeHome(page, PROFILE_A);
  await page.locator("[data-native-nav=catalogue]").click();
  await waitForCatalogueCount(page, 34);
  await page.locator("#switch-profile").click();
  await openNativeHome(page, PROFILE_B);
  await page.locator("[data-native-nav=catalogue]").click();
  await waitForCatalogueCount(page, 23);
  assert.equal(await page.locator("[data-catalogue-lesson^=\"6e.\"]").count(), 0);
  await page.locator("#switch-profile").click();
  await openNativeHome(page, PROFILE_A);
  world.offline = true;
  await context.setOffline(true);
  await page.locator("[data-native-nav=catalogue]").click();
  await waitForCatalogueCount(page, 34);
  await page.locator("[data-catalogue-source]").filter({ hasText: "Hors ligne" }).waitFor();
  assert.equal(await page.locator("[data-catalogue-lesson^=\"seconde.\"]").count(), 0);
  assert.ok(world.catalogueCalls.includes(PROFILE_A) && world.catalogueCalls.includes(PROFILE_B));
  assert.equal(world.aiCalls, 0);
  assert.deepEqual(pageErrors, []);
});

test("HOME-NATIVE-V1 L2 : catalogue vide et erreur sans cache restent honnêtes", async t => {
  const world = makeWorld();
  world.catalogueEmpty = PROFILE_A;
  const { page, pageErrors } = await openApp(t, world);
  await login(page);
  await openNativeHome(page, PROFILE_A);
  await page.locator("[data-native-nav=catalogue]").click();
  await page.locator("[data-native-catalogue-root]").filter({ hasText: "Aucun catalogue n’est disponible pour ce niveau." }).waitFor();
  assert.equal(await page.locator("[data-catalogue-lesson]").count(), 0);
  world.catalogueError = PROFILE_B;
  await page.locator("#switch-profile").click();
  await openNativeHome(page, PROFILE_B);
  await page.locator("[data-native-nav=catalogue]").click();
  await page.locator("[data-native-catalogue-root]").filter({ hasText: "Catalogue indisponible" }).waitFor();
  assert.match(await page.locator("[data-native-catalogue-root]").textContent(), /Aucune leçon locale n’est inventée/);
  assert.equal(await page.locator("[data-catalogue-lesson]").count(), 0);
  assert.equal(world.aiCalls, 0);
  assert.deepEqual(pageErrors, []);
});

test("HOME-NATIVE-V1 L2 : une leçon affiche et lance ses contenus autorisés exacts", async t => {
  const world = makeWorld();
  const lesson = LESSON_CATALOGUE.find(entry => entry.lessonId === "6e.maths.nombres-et-calculs.calcul");
  world.catalogueQuizzes[PROFILE_A] = [
    makeAuthorisedQuiz("catalogue-calcul-a", 2, "Calcul A", lesson),
    makeAuthorisedQuiz("catalogue-calcul-b", 1, "Calcul B", lesson)
  ];
  const { page, pageErrors } = await openApp(t, world);
  await login(page);
  await openNativeHome(page);
  await page.locator("[data-native-nav=catalogue]").click();
  await waitForCatalogueCount(page, 34);
  await selectCatalogueLesson(page, lesson);
  assert.match(await page.locator("[data-catalogue-lesson-detail]").textContent(), /2 contenus pédagogiques autorisés/);
  assert.deepEqual(await page.locator("[data-catalogue-quiz]").evaluateAll(buttons => buttons.map(button => button.dataset.quizId)), ["catalogue-calcul-a", "catalogue-calcul-b"]);
  await page.locator("[data-catalogue-quiz][data-quiz-id=catalogue-calcul-a]").click();
  const frame = page.frameLocator("iframe.game-frame");
  await frame.locator("canvas[aria-label*=\"2 + 2\"]").waitFor({ timeout: 20000 });
  assert.equal(world.aiCalls, 0);
  assert.deepEqual(pageErrors, []);
});

test("HOME-NATIVE-V1 L2 : un quiz personnel avec lessonId reste hors catalogue mais jouable dans Mes quiz", async t => {
  const world = makeWorld();
  const lesson = LESSON_CATALOGUE.find(entry => entry.lessonId === "6e.maths.nombres-et-calculs.calcul");
  const personal = makeAuthorisedQuiz("quiz-personal", 1, "Quiz personnel", lesson, { quizVersion: "v-personal" });
  world.documents[PROFILE_A].push({ id: personal.id, revision: 1, payload: personal });
  const { page, pageErrors } = await openApp(t, world);
  await login(page);
  await openNativeHome(page);
  await page.locator("[data-native-nav=catalogue]").click();
  await waitForCatalogueCount(page, 34);
  await selectCatalogueLesson(page, lesson);
  assert.match(await page.locator("[data-catalogue-lesson-detail]").textContent(), /Aucun contenu pédagogique autorisé/);
  assert.equal(await page.locator("[data-catalogue-quiz]").count(), 0);
  await page.locator("[data-native-nav=quizzes]").click();
  await page.locator("[data-native-quiz][data-quiz-id=quiz-personal]").click();
  const frame = page.frameLocator("iframe.game-frame");
  await frame.locator("canvas[aria-label*=\"2 + 2\"]").waitFor({ timeout: 20000 });
  assert.equal(world.aiCalls, 0);
  assert.deepEqual(pageErrors, []);
});

test("HOME-NATIVE-V1 L2 : le catalogue refuse les associations autorisées contradictoires", async t => {
  const world = makeWorld();
  const lesson = LESSON_CATALOGUE.find(entry => entry.lessonId === "6e.maths.nombres-et-calculs.calcul");
  const other = LESSON_CATALOGUE.find(entry => entry.lessonId === "6e.maths.nombres-et-calculs.nombres-decimaux");
  world.catalogueQuizzes[PROFILE_A] = [
    makeAuthorisedQuiz("catalogue-wrong-lesson", 1, lesson.title, other),
    makeAuthorisedQuiz("catalogue-contradictory", 1, "Contradictoire", lesson, { chapterId: "Autre chapitre" })
  ];
  const { page, pageErrors } = await openApp(t, world);
  await login(page);
  await openNativeHome(page);
  await page.locator("[data-native-nav=catalogue]").click();
  await waitForCatalogueCount(page, 34);
  await selectCatalogueLesson(page, lesson);
  assert.match(await page.locator("[data-catalogue-lesson-detail]").textContent(), /Aucun contenu pédagogique autorisé/);
  assert.equal(await page.locator("[data-catalogue-quiz]").count(), 0);
  await page.locator(`[data-catalogue-lesson="${other.lessonId}"]`).click();
  await page.locator("[data-catalogue-quiz][data-quiz-id=catalogue-wrong-lesson]").waitFor();
  assert.equal(await page.locator("[data-catalogue-quiz]").count(), 1, "le titre identique ne doit pas changer l’association par lessonId");
  assert.equal(await page.locator("iframe.game-frame").count(), 0);
  assert.equal(world.aiCalls, 0);
  assert.deepEqual(pageErrors, []);
});

test("HOME-NATIVE-V1 L2 : une réponse autorisation falsifiée invalide tout le lot sans repli personnel", async t => {
  const world = makeWorld();
  const lesson = LESSON_CATALOGUE.find(entry => entry.lessonId === "6e.maths.nombres-et-calculs.calcul");
  const valid = makeAuthorisedQuiz("catalogue-valid", 1, "Valide", lesson);
  world.catalogueQuizzes[PROFILE_A] = [valid, makeAuthorisedQuiz("catalogue-foreign", 1, "Étranger", lesson, { profileId: PROFILE_B })];
  world.documents[PROFILE_A].push({ id: valid.id, revision: 1, payload: valid });
  const { page, pageErrors } = await openApp(t, world);
  await login(page);
  await openNativeHome(page);
  await page.locator("[data-native-nav=catalogue]").click();
  await waitForCatalogueCount(page, 34);
  await selectCatalogueLesson(page, lesson);
  assert.match(await page.locator("[data-catalogue-lesson-detail]").textContent(), /sans preuve serveur fraîche/);
  assert.equal(await page.locator("[data-catalogue-quiz]").count(), 0);
  assert.equal(await page.locator("iframe.game-frame").count(), 0);
  assert.equal(world.aiCalls, 0);
  assert.deepEqual(pageErrors, []);
});

test("HOME-NATIVE-V1 L2 : un quiz de catalogue obsolète ne se lance pas après un changement de profil", async t => {
  const world = makeWorld();
  const lesson = LESSON_CATALOGUE.find(entry => entry.lessonId === "6e.maths.nombres-et-calculs.calcul");
  world.catalogueQuizzes[PROFILE_A] = [makeAuthorisedQuiz("quiz-calcul", 1, "Calcul autorisé", lesson)];
  const { page, pageErrors } = await openApp(t, world);
  await login(page);
  await openNativeHome(page, PROFILE_A);
  await page.locator("[data-native-nav=catalogue]").click();
  await waitForCatalogueCount(page, 34);
  await selectCatalogueLesson(page, lesson);
  const staleButton = await page.locator("[data-catalogue-quiz][data-quiz-id=quiz-calcul]").elementHandle();
  await page.locator("#switch-profile").click();
  await openNativeHome(page, PROFILE_B);
  await staleButton.evaluate(button => button.click());
  await page.waitForTimeout(100);
  assert.match(await page.locator("[data-native-profile]").textContent(), /Bob · Niveau Seconde/);
  assert.equal(await page.locator("iframe.game-frame").count(), 0);
  assert.equal((await page.locator("[data-native-content] [data-status]").textContent()).trim(), "");
  assert.equal(world.aiCalls, 0);
  assert.deepEqual(pageErrors, []);
});

test("HOME-NATIVE-V1 L2 : autorisations non cachées hors ligne et quiz personnel caché préservé", async t => {
  const world = makeWorld();
  const lesson = LESSON_CATALOGUE.find(entry => entry.lessonId === "6e.maths.nombres-et-calculs.calcul");
  const personal = makeAuthorisedQuiz("quiz-offline", 2, "Personnel hors ligne", lesson, { quizVersion: "v-personal" });
  world.documents[PROFILE_A].push({ id: personal.id, revision: 1, payload: personal });
  world.catalogueQuizzes[PROFILE_A] = [makeAuthorisedQuiz("catalogue-offline", 1, "Officiel en ligne", lesson)];
  const { page, pageErrors } = await openApp(t, world);
  await login(page);
  await openNativeHome(page);
  await page.locator("[data-native-nav=catalogue]").click();
  await waitForCatalogueCount(page, 34);
  await selectCatalogueLesson(page, lesson);
  await page.locator("[data-catalogue-quiz][data-quiz-id=catalogue-offline]").waitFor();
  await page.evaluate(({ profileId, quiz }) => {
    const key = `flamquiz.native-catalogue.${profileId}.6e`;
    const envelope = JSON.parse(localStorage.getItem(key));
    envelope.quizzes = [quiz];
    localStorage.setItem(key, JSON.stringify(envelope));
  }, { profileId: PROFILE_A, quiz: world.catalogueQuizzes[PROFILE_A][0] });
  await page.route("**/profiles/*/snapshot**", route => route.abort("failed"));
  await page.route("**/profiles/*/documents**", route => route.abort("failed"));
  await page.reload();
  await waitForChildPickerWithDiagnostics(page, "offline reload");
  await openNativeHome(page, PROFILE_A, "cache");
  world.offline = true;
  await page.locator("[data-native-nav=catalogue]").click();
  await waitForCatalogueCount(page, 34);
  await page.locator("[data-catalogue-source]").filter({ hasText: "Actualisation impossible" }).waitFor();
  await selectCatalogueLesson(page, lesson);
  assert.match(await page.locator("[data-catalogue-lesson-detail]").textContent(), /sans preuve serveur fraîche/);
  assert.equal(await page.locator("[data-catalogue-quiz]").count(), 0, "une falsification du cache ne doit pas créer d’autorisation");
  await page.locator("[data-native-nav=quizzes]").click();
  await page.locator("[data-native-quiz][data-quiz-id=quiz-offline]").click();
  let frame = page.frameLocator("iframe.game-frame");
  await frame.locator("canvas[aria-label*=\"2 + 2\"]").waitFor({ timeout: 20000 });
  await answerAndNext(frame, "4");
  await frame.locator("canvas[aria-label*=\"3 + 3\"]").waitFor();
  await page.locator("#native-game-home").click();
  await page.locator("[data-paused-quiz=quiz-offline]").waitFor();
  await page.locator("#resume-quiz").click();
  frame = page.frameLocator("iframe.game-frame");
  await frame.locator("canvas[aria-label*=\"3 + 3\"]").waitFor({ timeout: 20000 });
  assert.equal(await frame.locator("canvas[aria-label*=\"2 + 2\"]").count(), 0);
  assert.equal(world.aiCalls, 0);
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
  await page.locator("[data-native-nav=catalogue]").click();
  await waitForCatalogueCount(page, 34);
  await page.locator("[data-paused-quiz=quiz-42]").waitFor();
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

test("HOME-NATIVE-V1 L2 : rechargement avec API indisponible, copie locale explicitement non revalidée", async t => {
  const world = makeWorld();
  const { page, pageErrors } = await openApp(t, world);
  await login(page);
  await openNativeHome(page);
  await page.route("**/profiles/*/snapshot**", route => route.abort("failed"));
  await page.route("**/profiles/*/documents**", route => route.abort("failed"));
  await reloadAndWaitForChildPickerWithDiagnostics(page, "offline reload / API indisponible");
  await openNativeHome(page, PROFILE_A, "cache");
  assert.equal(await page.locator("[data-progression-stars]").textContent(), "7 étoiles historiques");
  assert.match(await page.locator("[data-projection-state]").textContent(), /copie locale.*pas revalidée hors ligne/);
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
  assert.equal(await page.locator("[data-progression-stars]").textContent(), "3 étoiles historiques");
  assert.equal(await page.locator("[data-quiz-id=quiz-42]").count(), 0);
  await page.locator("[data-native-nav=quizzes]").click();
  await page.locator("[data-quiz-id=quiz-bob]").waitFor();
  assert.equal(await page.locator("[data-quiz-id=quiz-42]").count(), 0);
  assert.equal(world.aiCalls, 0);
  assert.deepEqual(pageErrors, []);
});

test("HOME-NATIVE-V1 L2 : refreshFamily ignore une réponse obsolète après un second changement de profil", async t => {
  const world = makeWorld();
  const { page, pageErrors } = await openApp(t, world);
  await login(page);
  await openNativeHome(page, PROFILE_A);

  let releaseFirst;
  let markFirstStarted;
  let markFirstFinished;
  const firstGate = new Promise(resolve => { releaseFirst = resolve; });
  const firstStarted = new Promise(resolve => { markFirstStarted = resolve; });
  const firstFinished = new Promise(resolve => { markFirstFinished = resolve; });
  let calls = 0;
  t.after(() => releaseFirst());
  await page.route("**/family/snapshot", async route => {
    const requestIndex = ++calls;
    const isFirstCall = requestIndex === 1;
    const access = isFirstCall
      ? { kind: "guest", state: "guest" }
      : { kind: "adult", state: "adult_finalized" };
    if (isFirstCall) {
      markFirstStarted();
      await firstGate;
    }
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        ok: true,
        access,
        snapshot: {
          source: "server",
          scope: { type: "family", familyId: FAMILY_ID },
          revision: 1,
          payloadHash: "family-v1",
          data: { familyId: FAMILY_ID, name: "Famille Test", profiles: Object.values(world.profiles) }
        }
      })
    });
    if (isFirstCall) markFirstFinished();
  });

  await page.locator("#switch-profile").click();
  await firstStarted;
  // Le premier refresh est suspendu : le second changement invalide son contexte.
  await page.locator("#switch-profile").click();
  await page.locator("[data-screen=profile-picker]").waitFor();
  releaseFirst();
  await firstFinished;

  await openNativeHome(page, PROFILE_A);
  assert.equal((await page.locator("#switch-profile").textContent()).trim(), "← Changer de profil",
    "l'accès adulte du refresh courant ne doit pas être remplacé par l'ancien accès invité");
  assert.deepEqual(pageErrors, []);
});

test("HOME-NATIVE-V1 L2 : END différé n'efface pas la session après invalidation par changement de profil", async t => {
  const world = makeWorld();
  const { page, pageErrors } = await openApp(t, world);
  await login(page);
  await openNativeHome(page, PROFILE_A);

  let releaseFirstSave;
  let markFirstSaveStarted;
  const firstSaveGate = new Promise(resolve => { releaseFirstSave = resolve; });
  const firstSaveStarted = new Promise(resolve => { markFirstSaveStarted = resolve; });
  let putCount = 0;
  let clearWrites = 0;
  t.after(() => releaseFirstSave());
  await page.route(`**/profiles/${PROFILE_A}/documents/session-quiz`, async route => {
    if (route.request().method() !== "PUT") return route.continue();
    putCount += 1;
    const body = route.request().postDataJSON() || {};
    if (body.data?.status === "cleared") clearWrites += 1;
    const existing = (world.sessionDocs[PROFILE_A] || []).find(document => document.id === "session-quiz");
    const revision = (existing?.revision || 0) + 1;
    world.sessionDocs[PROFILE_A] = [{ id: "session-quiz", revision, payload: body.data }];
    if (putCount === 1) {
      markFirstSaveStarted();
      await firstSaveGate;
    }
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ ok: true, document: { id: "session-quiz", revision } })
    });
  });

  await page.locator("[data-quiz-id=quiz-42]").click();
  const frame = page.frameLocator("iframe.game-frame");
  await frame.locator("canvas[aria-label*=\"2 + 2\"]").waitFor({ timeout: 20000 });
  await answerAndNext(frame, "4");
  await firstSaveStarted;

  const game = page.frames().find(candidate => candidate.url().includes("/legacy/index.html") && candidate.url().includes("native=1"));
  assert.ok(game, "iframe du jeu présente");
  await game.evaluate(profileId => {
    window.parent.postMessage({
      v: 1,
      type: "flamquiz:session:end",
      profileId,
      outcome: "finished"
    }, location.origin);
  }, PROFILE_A);
  await page.waitForTimeout(50);

  // Le changement de profil invalide le END en attente avant que saveChain ne se libère.
  await page.locator("#switch-profile").click();
  releaseFirstSave();
  await page.locator("[data-screen=profile-picker]").waitFor({ timeout: 20000 });

  assert.ok(putCount >= 1);
  assert.equal(clearWrites, 0, "session.clear ne doit pas partir après invalidation du profil");
  assert.notEqual(world.sessionDocs[PROFILE_A]?.[0]?.payload?.status, "cleared");
  assert.deepEqual(pageErrors, []);
});

test("HOME-NATIVE-V1 L2 : une déconnexion tardive ne remplace pas un profil ouvert ensuite", async t => {
  const world = makeWorld();
  const { page, pageErrors } = await openApp(t, world);
  await login(page);

  let releaseLogout;
  let markLogoutStarted;
  let markLogoutFinished;
  const logoutGate = new Promise(resolve => { releaseLogout = resolve; });
  const logoutStarted = new Promise(resolve => { markLogoutStarted = resolve; });
  const logoutFinished = new Promise(resolve => { markLogoutFinished = resolve; });
  t.after(() => releaseLogout());
  await page.route("**/sessions/logout", async route => {
    markLogoutStarted();
    await logoutGate;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ ok: true, revoked: true })
    });
    markLogoutFinished();
  });

  await page.locator("#signout").click();
  await logoutStarted;
  // Le sélecteur familial doit être ouvert explicitement pendant que la déconnexion attend.
  await page.locator("#child-picker").click();
  await page.locator(`[data-profile-choice="${PROFILE_A}"]`).click();
  await page.locator("[data-native-profile]").waitFor({ timeout: 20000 });
  releaseLogout();
  await logoutFinished;
  await page.waitForTimeout(50);

  assert.match(await page.locator("[data-native-profile]").textContent(), /Alice/);
  assert.equal(await page.locator("#auth-form").count(), 0);
  assert.deepEqual(pageErrors, []);
});

test("HOME-NATIVE-V1 L2 : une ouverture de profil lente ne remplace pas le profil choisi ensuite", async t => {
  const world = makeWorld();
  const { page, pageErrors } = await openApp(t, world);
  await login(page);

  let releaseAlice;
  let markAliceStarted;
  const aliceGate = new Promise(resolve => { releaseAlice = resolve; });
  const aliceStarted = new Promise(resolve => { markAliceStarted = resolve; });
  t.after(() => releaseAlice());
  await page.route(`**/profiles/${PROFILE_A}/documents`, async route => {
    markAliceStarted();
    await aliceGate;
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ ok: true, documents: allDocs(world, PROFILE_A) })
    });
  });

  await page.locator("#child-picker").click();
  await page.locator(`[data-profile-choice="${PROFILE_A}"]`).click();
  // Alice a engagé session.resume(), mais sa lecture distante reste suspendue.
  // Le sélecteur demeure disponible : Bob est choisi avant la réponse d'Alice.
  await aliceStarted;
  await page.locator(`[data-profile-choice="${PROFILE_B}"]`).click();

  await page.waitForFunction(() => document.querySelector("[data-native-profile]")?.textContent.includes("Bob"));
  releaseAlice();
  await page.waitForTimeout(100);

  assert.match(await page.locator("[data-native-profile]").textContent(), /Bob · Niveau Seconde/);
  assert.equal(await page.locator("[data-progression-stars]").textContent(), "3 étoiles historiques");
  assert.deepEqual(pageErrors, []);
});

test("HOME-NATIVE-V1 L2 : une action PIN en attente ne réouvre pas les réglages après retour à l’espace enfant", async t => {
  const world = makeWorld();
  const { page, pageErrors } = await openApp(t, world);
  await login(page);
  await openNativeHome(page);

  await page.route(`**/profiles/${PROFILE_A}/pin/set`, route => {
    world.pinSetCalls += 1;
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ ok: true, pinEnabled: true, pinRevision: 1, deviceVerifier: { pinRevision: 1, deviceSalt: "test-salt", verifierHash: "test-hash" } })
    });
  });
  let releaseRevision;
  let markStarted;
  const revisionGate = new Promise(resolve => { releaseRevision = resolve; });
  const revisionStarted = new Promise(resolve => { markStarted = resolve; });
  t.after(() => releaseRevision());
  // Suspend la lecture de révision DEC-035 effectuée avant setOwnPin ; la lecture M153 reste inchangée.
  await page.route(`**/profiles/${PROFILE_A}/snapshot**`, async route => {
    if (!route.request().url().includes("format=dec035")) return route.fallback();
    markStarted();
    await revisionGate;
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ ok: true, snapshot: { source: "server", scope: { type: "profile", profileId: PROFILE_A }, revision: 5, data: {}, payloadHash: "profile-v5" } })
    });
  });

  await page.locator("#pin-settings").click();
  await page.locator("#pin-activate-form").waitFor();
  await page.locator('#pin-activate-form input[name="newPin"]').fill("1234");
  await page.locator('#pin-activate-form input[name="confirmNewPin"]').fill("1234");
  await page.locator('#pin-activate-form button[type="submit"]').click();
  await revisionStarted;
  await page.locator("#back-child").click();
  await page.locator("[data-screen=child-space]").waitFor();
  releaseRevision();
  await page.waitForTimeout(100);

  assert.equal(world.pinSetCalls, 0, "une action PIN devenue obsolète ne doit pas être envoyée");
  assert.equal(await page.locator("[data-screen=pin-settings]").count(), 0);
  assert.match(await page.locator("[data-native-profile]").textContent(), /Alice · Niveau 6e/);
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


test("HOME-NATIVE-V1 L2 : une suppression PIN parentale tardive ne remplace pas le profil ouvert", async t => {
  const world = makeWorld();
  world.profiles[PROFILE_A].pinEnabled = true;
  const { page, pageErrors } = await openApp(t, world);
  await login(page);

  let releaseRemoval;
  let markRemovalStarted;
  let markRemovalFinished;
  const removalGate = new Promise(resolve => { releaseRemoval = resolve; });
  const removalStarted = new Promise(resolve => { markRemovalStarted = resolve; });
  const removalFinished = new Promise(resolve => { markRemovalFinished = resolve; });
  t.after(() => releaseRemoval());
  await page.route(`**/profiles/${PROFILE_A}/pin/remove`, async route => {
    markRemovalStarted();
    await removalGate;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ ok: true, pinEnabled: false, pinRevision: 1 })
    });
    markRemovalFinished();
  });

  await page.locator(`[data-parental-remove="${PROFILE_A}"]`).click();
  await page.locator("#parental-remove-form").waitFor();
  await page.locator('#parental-remove-form input[name="confirmation"]').fill("CONFIRM-SUPPRESSION-PIN");
  await page.locator('#parental-remove-form input[name="reauthPassword"]').fill(PASSWORD);
  await page.locator('#parental-remove-form button[type="submit"]').click();
  await removalStarted;

  await page.locator("#back-family").click();
  await page.locator("#child-picker").click();
  await page.locator(`[data-profile-choice="${PROFILE_B}"]`).click();
  await page.locator("[data-native-profile]").waitFor();
  assert.match(await page.locator("[data-native-profile]").textContent(), /Bob · Niveau Seconde/);

  releaseRemoval();
  await removalFinished;
  await page.waitForTimeout(50);
  assert.match(await page.locator("[data-native-profile]").textContent(), /Bob · Niveau Seconde/);
  assert.equal(await page.locator("[data-screen=parental-remove]").count(), 0);
  assert.deepEqual(pageErrors, []);
});

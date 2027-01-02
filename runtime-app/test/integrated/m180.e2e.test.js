import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { mkdirSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { createPrivateKey, createPublicKey, webcrypto } from "node:crypto";
import { chromium } from "playwright";
import { createDatabase } from "../../../backend/src/db.js";
import { assertNoAiGeneration } from "./ai-request-contract.js";
import { verifyRevisionResolution } from "../../../runtime/src/revision-offline.js";
import {
  createParent, makeRuntime, seedRootRegistrar, PASSWORD, envValue
} from "../../../tests/l3/catalogue-helpers.js";
import {
  M180_LESSON_ID, M180_QUESTION_VERSION, M180_SOURCE_QUESTION_ID, M180_SYNTHETIC_MARKER,
  createM180ResourcePayload, createM180SourcePayload, createM180Submission, createM180Evidence
} from "../../../tests/fixtures/m180/synthetic-quiz.js";

const SUPABASE_URL = envValue("SUPABASE_URL", "API_URL").replace(/\/$/, "");
const SERVICE_KEY = envValue("SUPABASE_SERVICE_ROLE_KEY", "SERVICE_ROLE_KEY", "SECRET_KEY");
const ANON_KEY = envValue("SUPABASE_PUBLISHABLE_KEY", "SUPABASE_ANON_KEY", "ANON_KEY", "PUBLISHABLE_KEY");
const DATABASE_URL = envValue("DATABASE_URL", "DB_URL");
const API_BASE_URL = (envValue("API_BASE_URL") || "http://127.0.0.1:43229").replace(/\/$/, "");
const APP_ORIGIN = (envValue("APP_ORIGIN") || "http://127.0.0.1:4173").replace(/\/$/, "");
const PROVIDER_PORT = Number(envValue("AI_PROVIDER_SIM_PORT") || 43330);
const PRIVATE_KEY = envValue("REVISION_OFFLINE_PRIVATE_KEY");
const PUBLIC_KEY = envValue("REVISION_OFFLINE_PUBLIC_KEY");
const PUBLIC_KEYRING_RAW = envValue("REVISION_OFFLINE_PUBLIC_KEYRING");
const CAPTURE_DIR = process.env.HOME_NATIVE_ARTIFACT_DIR
  ? resolve(process.env.HOME_NATIVE_ARTIFACT_DIR, "m180-captures")
  : "/tmp/flamquiz-m180-captures";
const LOOPBACK_HOSTS = new Set(["127.0.0.1", "localhost", "::1"]);
const PUBLIC_FONT_HOSTS = new Set(["fonts.googleapis.com", "fonts.gstatic.com"]);

assert.ok(SUPABASE_URL && SERVICE_KEY && ANON_KEY && DATABASE_URL && (PRIVATE_KEY || PUBLIC_KEY || PUBLIC_KEYRING_RAW), "environnement E2E M180 incomplet");
for (const [name, value] of Object.entries({ SUPABASE_URL, DATABASE_URL, API_BASE_URL, APP_ORIGIN })) {
  assert.ok(/127\.0\.0\.1|localhost|::1/.test(value), `${name} doit être loopback`);
}
const publicKeyring = PUBLIC_KEYRING_RAW ? JSON.parse(PUBLIC_KEYRING_RAW) : null;
const publicKey = PUBLIC_KEY || (publicKeyring
  ? publicKeyring.keys.find(entry => entry.keyId === publicKeyring.activeKeyId).publicKey
  : Buffer.from(createPublicKey(
      createPrivateKey({ key: Buffer.from(PRIVATE_KEY, "base64url"), format: "der", type: "pkcs8" })
    ).export({ format: "der", type: "spki" })).toString("base64url"));
mkdirSync(CAPTURE_DIR, { recursive: true });

const state = {
  sql: null,
  browser: null,
  providerServer: null,
  providerCalls: 0,
  suffix: 0,
  familyA: null,
  familyB: null,
  profileA2: "",
  resourcePublication: null,
  sourcePublication: null,
  otherSourcePublication: null,
  revision: null,
  aiBaseline: null,
  sourceSnapshot: null,
  contexts: []
};

function nodeRuntime() {
  return makeRuntime({
    baseUrl: API_BASE_URL,
    supabaseUrl: SUPABASE_URL,
    anonKey: ANON_KEY,
    revisionResources: { publicKey }
  });
}

async function aiState() {
  const generations = await state.sql`select count(*)::int as count from flamquiz.ai_generations`;
  const usage = await state.sql`select coalesce(sum(debited_units), 0)::int as debited from flamquiz.profile_ai_usage`;
  return { generations: generations[0].count, debited: usage[0].debited, providerCalls: state.providerCalls };
}

async function assertNoAi() {
  assert.deepEqual(await aiState(), state.aiBaseline);
}

async function createAccount(label) {
  const email = `m180-e2e-${label}-${state.suffix}@example.test`;
  await createParent(SUPABASE_URL, SERVICE_KEY, email);
  const runtime = nodeRuntime();
  await runtime.signIn(email, PASSWORD);
  await runtime.enrollDevice(`m180-e2e-${label}-${state.suffix}`);
  const family = await runtime.createFamily(`Famille fixture M180 E2E ${label}`);
  const profile = await runtime.createProfile(`Profil fixture ${label}`, family.snapshot.revision, "6e");
  const profileId = profile.profile.profile_id;
  const session = await runtime.getSession();
  return {
    runtime,
    email,
    familyId: family.family.family_id,
    profileId,
    principal: { accountId: session.user.id, familyId: family.family.family_id, profileId }
  };
}

async function reviewAndPublish(contributor, validator, payload, editorialKey, questionCount) {
  const submitted = await contributor.runtime.submitCuratorContribution(createM180Submission(
    payload, editorialKey, "Fixture synthétique M180 E2E uniquement."
  ));
  const submissionId = submitted.contribution.submissionId;
  for (let index = 1; index <= questionCount; index += 1) {
    await validator.runtime.reviewCuratorQuestion(submissionId, {
      sourceQuestionId: `q${index}`,
      decision: "approved",
      method: "human",
      evidence: createM180Evidence(),
      pedagogicalNote: "Fixture technique M180 E2E, sans validation du contenu réel."
    });
  }
  const published = await validator.runtime.publishCuratorContribution(submissionId, "PUBLIER");
  return { quiz: published.quiz, submissionId };
}

async function newContext(label) {
  const context = await state.browser.newContext({ viewport: { width: 1280, height: 900 } });
  await context.addInitScript(() => {
    if (location.pathname.includes("/legacy/")) {
      window.__m180Messages = [];
      window.addEventListener("message", event => {
        if (typeof event.data?.type === "string" && event.data.type.startsWith("flamquiz:session:")) {
          window.__m180Messages.push(JSON.parse(JSON.stringify(event.data)));
        }
      });
    }
  });
  const page = await context.newPage();
  page.setDefaultTimeout(30000);
  const entry = { label, context, page, email: "", pageErrors: [], externalRequests: [], aiRequests: [], resolutionRequests: [] };
  page.on("pageerror", error => entry.pageErrors.push(error.message));
  page.on("request", request => {
    try {
      const url = new URL(request.url());
      if (["http:", "https:"].includes(url.protocol) && !LOOPBACK_HOSTS.has(url.hostname) && !PUBLIC_FONT_HOSTS.has(url.hostname)) {
        entry.externalRequests.push(request.url());
      }
      if (url.port === String(PROVIDER_PORT) || /\/ai(?:\/|$)/i.test(url.pathname)) {
        entry.aiRequests.push({ method: request.method(), url: request.url() });
      }
      if (url.pathname.endsWith("/revision-resources/resolve")) {
        entry.resolutionRequests.push({ method: request.method(), url: request.url() });
      }
    } catch {}
  });
  await page.route(url => PUBLIC_FONT_HOSTS.has(new URL(url).hostname), route => route.abort());
  state.contexts.push(entry);
  return entry;
}

async function login(entry) {
  await entry.page.goto(APP_ORIGIN + "/", { waitUntil: "domcontentloaded" });
  await entry.page.locator("#auth-form").waitFor();
  await entry.page.locator("#auth-form input[name=email]").fill(entry.email);
  await entry.page.locator("#auth-form input[name=password]").fill(PASSWORD);
  await entry.page.locator("#auth-submit").click();
  await entry.page.locator("#profile-form").waitFor({ timeout: 40000 });
  assert.equal(await entry.page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).filter(registration => new URL(registration.scope).pathname === "/legacy/").length), 0);
}

async function openChildSpace(page, profileId) {
  const picker = page.locator("#child-picker");
  if (await picker.count()) await picker.first().click();
  await page.locator(`[data-profile-choice="${profileId}"]`).click();
  await page.locator("[data-screen=child-space]").waitFor({ timeout: 40000 });
  await page.locator(".native-hero").waitFor({ timeout: 40000 });
  await page.waitForFunction(async () => {
    const registrations = await navigator.serviceWorker.getRegistrations();
    return registrations.some(registration => new URL(registration.scope).pathname === "/legacy/" && registration.active);
  });
  const scope = await page.evaluate(async () => {
    const registrations = await navigator.serviceWorker.getRegistrations();
    const registration = registrations.find(candidate => new URL(candidate.scope).pathname === "/legacy/");
    const cache = await caches.open("flamquiz-legacy-m180-v1");
    if (!await cache.match("/legacy/index.html")) throw new Error("legacy offline cache missing");
    return registration.scope;
  });
  assert.equal(new URL(scope).pathname, "/legacy/");
}

async function openOfficialQuiz(page, source) {
  await page.locator("[data-native-nav=catalogue]").click();
  const lesson = page.locator(`[data-catalogue-lesson="${M180_LESSON_ID}"]`);
  await lesson.waitFor({ timeout: 40000 });
  await lesson.click();
  const button = page.locator(`[data-catalogue-quiz][data-quiz-id="${source.quizId}"]`);
  await button.waitFor({ timeout: 40000 });
  await button.click();
  return page.frameLocator("iframe.game-frame");
}

async function playOfficialAndReturn(page, source, secondCorrect = true) {
  const frame = await openOfficialQuiz(page, source);
  let canvas = frame.locator("canvas[aria-label*=\"2 + 2\"]");
  await canvas.waitFor({ timeout: 30000 });
  await frame.locator("button.hit[aria-label=\"3\"]").dispatchEvent("click");
  await frame.locator("canvas[aria-label*=\"2 + 2\"][aria-label*=\"Pas tout à fait\"]").waitFor();
  await frame.locator("button.hit[aria-label=\"Question suivante\"]").dispatchEvent("click");
  canvas = frame.locator("canvas[aria-label*=\"3 + 3\"]");
  await canvas.waitFor();
  await frame.locator(`button.hit[aria-label=\"${secondCorrect ? "6" : "5"}\"]`).dispatchEvent("click");
  await frame.locator("button.hit[aria-label=\"Voir le score\"]").dispatchEvent("click");
  await frame.getByText("Tu as obtenu :").waitFor({ timeout: 60000 });
  await frame.getByText(secondCorrect ? "1 / 2" : "0 / 2").waitFor({ timeout: 30000 });
  await frame.getByRole("button", { name: "Retour à l’accueil" }).dispatchEvent("click");
  await page.locator(".native-hero").waitFor({ timeout: 40000 });
  await page.locator("[data-revision-proposal][data-revision-status=offered]").waitFor({ timeout: 40000 });
}

async function legacyMessages(page) {
  const frame = page.frames().find(candidate => candidate.url().includes("/legacy/index.html"));
  assert.ok(frame, "iframe legacy présente");
  return await frame.evaluate(() => window.__m180Messages || []);
}

async function capture(page, name) {
  await page.screenshot({ path: resolve(CAPTURE_DIR, name), fullPage: true });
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
    select attempt_id, outcome, status from flamquiz.attempts
    where profile_id = ${profileId} and quiz_id = ${quizId}
    order by created_at, attempt_id
  `;
}

async function revisionDocuments(profileId, sourceQuizId) {
  return await state.sql`
    select document_id, payload from flamquiz.profile_documents
    where profile_id = ${profileId} and payload->'revisionOf'->>'quizId' = ${sourceQuizId}
  `;
}

function requestFor(source) {
  return {
    source: { quizId: source.quizId, quizVersion: source.quizVersion },
    questionId: M180_SOURCE_QUESTION_ID,
    questionVersion: M180_QUESTION_VERSION
  };
}

async function cachedResolution(page, profileId, sourceQuizId) {
  return await page.evaluate(({ profileId, sourceQuizId }) => {
    const raw = localStorage.getItem(`flamquiz.revision-resources.${profileId}`);
    if (!raw) return null;
    const envelope = JSON.parse(raw);
    return Object.values(envelope.entries).map(entry => entry.resolution)
      .find(resolution => resolution.source.quizId === sourceQuizId) || null;
  }, { profileId, sourceQuizId });
}

async function startProviderTrap() {
  state.providerServer = http.createServer(async (req, res) => {
    for await (const _chunk of req) void _chunk;
    state.providerCalls += 1;
    res.writeHead(500, { "content-type": "application/json" });
    res.end(JSON.stringify({ error: "AI provider trap M180" }));
  });
  await new Promise((resolvePromise, reject) => {
    state.providerServer.once("error", reject);
    state.providerServer.listen(PROVIDER_PORT, "127.0.0.1", resolvePromise);
  });
}

test.before(async () => {
  state.sql = createDatabase(DATABASE_URL);
  state.browser = await chromium.launch({ headless: true });
  state.suffix = Date.now();
  await startProviderTrap();
  state.aiBaseline = await aiState();
  state.familyA = await createAccount("a");
  state.familyB = await createAccount("b");
  const family = await state.familyA.runtime.getFamilySnapshot();
  const second = await state.familyA.runtime.createProfile("Profil A2 fixture M180 E2E", family.snapshot.revision, "6e");
  state.profileA2 = second.profile.profile_id;
  await seedRootRegistrar(state.sql, state.familyA.principal, `root-m180-e2e-${state.suffix}`);
  await state.familyA.runtime.registerCuratorRegistrar({
    email: state.familyB.email,
    displayName: "Curateur technique synthétique M180 E2E B",
    permissions: ["contribute", "validate_human", "revoke", "administer"],
    reason: "Revue technique de la fixture synthétique M180 E2E dans la stack jetable."
  });
  state.resourcePublication = await reviewAndPublish(
    state.familyA, state.familyB, createM180ResourcePayload(), `m180-e2e-resource-${state.suffix}`, 1
  );
  state.sourcePublication = await reviewAndPublish(
    state.familyA, state.familyB, createM180SourcePayload(state.resourcePublication.quiz), `m180-e2e-source-${state.suffix}`, 2
  );
  state.otherSourcePublication = await reviewAndPublish(
    state.familyA, state.familyB, createM180SourcePayload(state.resourcePublication.quiz), `m180-e2e-source-bis-${state.suffix}`, 2
  );
  assert.ok(state.sourcePublication.quiz.title.startsWith(M180_SYNTHETIC_MARKER));
});

test.after(async () => {
  for (const entry of state.contexts) await entry.context.close().catch(() => {});
  await state.browser?.close().catch(() => {});
  if (state.providerServer) await new Promise(resolvePromise => state.providerServer.close(resolvePromise));
  await state.sql?.end().catch(() => {});
});

test("M180 — révision préproduite réelle sans IA dans le parcours enfant", async t => {
  const entry = await newContext("famille-a");
  entry.email = state.familyA.email;
  await login(entry);
  await openChildSpace(entry.page, state.familyA.profileId);
  const page = entry.page;
  const source = state.sourcePublication.quiz;
  const otherSource = state.otherSourcePublication.quiz;

  await t.test("ignorer la proposition ne résout rien et ne change aucune tentative", async () => {
    await playOfficialAndReturn(page, source);
    assert.equal(entry.resolutionRequests.length, 0);
    await page.locator("[data-revision-dismiss]").click();
    await page.locator("[data-revision-proposal]").waitFor({ state: "detached" });
    assert.equal((await attemptsFor(state.familyA.profileId, source.quizId)).length, 1);
    assert.equal(await page.evaluate(profileId => localStorage.getItem(`flamquiz.revision-pending.${profileId}`), state.familyA.profileId), null);
    await assertNoAi();
    await capture(page, "01-proposition-preparee-ignoree.png");
  });

  await t.test("une question sans ressource reste unavailable sans fallback ni faux succès", async () => {
    await playOfficialAndReturn(page, source, false);
    await page.locator("[data-revision-question]").selectOption("1");
    await page.locator("[data-revision-accept]").click();
    await page.locator("[data-revision-proposal][data-revision-status=unavailable]").waitFor({ timeout: 40000 });
    assert.match(await page.locator("[data-revision-message]").innerText(), /Aucune ressource préparée/);
    assert.match(await page.locator("[data-revision-message]").innerText(), /Aucune génération IA/);
    assert.equal((await attemptsFor(state.familyA.profileId, source.quizId)).length, 2);
    assert.equal((await revisionDocuments(state.familyA.profileId, source.quizId)).length, 0);
    await assertNoAi();
    await page.locator("[data-revision-dismiss]").click();
    await capture(page, "02-ressource-absente.png");
  });

  await t.test("une acceptation en ligne affiche l'explication et une autorisation signée sans exposer le quiz dans Mes quiz", async () => {
    await playOfficialAndReturn(page, source);
    await page.locator("[data-revision-accept]").click();
    await page.locator("[data-revision-proposal][data-revision-status=ready]").waitFor({ timeout: 40000 });
    assert.match(await page.locator("[data-revision-explanation]").innerText(), /Explication préparée M180/);
    const resolution = await cachedResolution(page, state.familyA.profileId, source.quizId);
    assert.ok(resolution);
    assert.equal(resolution.offlineAuthorization.algorithm, "Ed25519");
    const verified = await verifyRevisionResolution(resolution, {
      profileId: state.familyA.profileId,
      publicKey,
      cryptoPort: webcrypto,
      requireAuthorization: true
    });
    assert.equal(verified.status, "valid", JSON.stringify(verified));
    state.revision = resolution.revisionQuiz;
    assert.equal(state.revision.quizType, "revision");
    assert.equal(state.revision.profileId, state.familyA.profileId);
    assert.ok(state.revision.questions[0].feedbackByChoice);
    assert.ok(state.revision.questions[0].transferCheck);
    await page.locator("[data-native-nav=quizzes]").click();
    assert.equal(await page.locator(`[data-native-quiz][data-quiz-id="${state.revision.quizId}"]`).count(), 0);
    await page.locator("[data-native-nav=home]").click();
    await page.locator("[data-revision-proposal][data-revision-status=ready]").waitFor();
    assert.equal(await page.evaluate(profileId => localStorage.getItem(`flamquiz.revision-pending.${profileId}`), state.familyA.profileId), null);
    await assertNoAi();
    await capture(page, "03-revision-preproduite-prete.png");
  });

  await t.test("une autorisation valide ouvre le legacy hors ligne et préserve feedback, transfert, première erreur et absence de récompense", async () => {
    state.sourceSnapshot = await state.familyA.runtime.getProfileSnapshot(state.familyA.profileId, "m153");
    await entry.context.setOffline(true);
    await page.locator("[data-revision-open]").click();
    const frame = page.frameLocator("iframe.game-frame");
    const canvas = frame.locator("canvas[aria-label*=\"5 + 5\"]");
    await canvas.waitFor({ timeout: 40000 });
    assert.match(await page.locator("[data-game-notice]").innerText(), /non revalidée/);
    const messages = await legacyMessages(page);
    const start = messages.find(message => message.type === "flamquiz:session:start" && message.quiz?.quizId === state.revision.quizId);
    assert.ok(start);
    assert.equal(start.quiz.quizType, "revision");
    assert.equal(start.quiz.profileId, state.familyA.profileId);
    assert.equal(start.quiz.questions.some(question => Object.hasOwn(question, "transferCheck")), false);
    assert.equal(JSON.stringify(start.quiz).includes("Dans le transfert préparé"), false);
    assert.equal(JSON.stringify(start.quiz).includes("2 × 3 = 6"), false);
    await frame.locator("button.hit[aria-label=\"9\"]").dispatchEvent("click");
    const incorrect = frame.locator("canvas[aria-label*=\"5 + 5\"][aria-label*=\"Pas tout à fait\"]");
    await incorrect.waitFor();
    assert.match(await incorrect.getAttribute("aria-label"), /Bonne réponse : 10/);
    assert.match(await incorrect.getAttribute("aria-label"), /inférieur/);
    await frame.locator("button.hit[aria-label=\"Question de transfert\"]").dispatchEvent("click");
    const host = page.locator("[data-transfer-host]");
    await host.waitFor({ state: "visible" });
    assert.match(await host.innerText(), /2 × 3/);
    assert.doesNotMatch(await host.innerText(), /bonne réponse/i);
    assert.doesNotMatch(await host.innerText(), /2 × 3 = 6/);
    await page.locator("[data-transfer-choice=\"0\"]").click();
    const feedback = page.locator("[data-transfer-feedback]");
    await feedback.waitFor({ state: "visible" });
    assert.match(await feedback.innerText(), /La bonne réponse est : 6/);
    assert.match(await feedback.innerText(), /supérieur à 5/);
    assert.match(await incorrect.getAttribute("aria-label"), /Pas tout à fait/);
    await page.locator("[data-transfer-continue]").click();
    await frame.getByText("Tu as obtenu :").waitFor({ timeout: 60000 });
    await frame.getByText("0 / 1").waitFor({ timeout: 30000 });
    assert.equal((await attemptsFor(state.familyA.profileId, state.revision.quizId)).length, 0);
    await capture(page, "04-revision-hors-ligne-feedback-transfert.png");
    await entry.context.setOffline(false);
    const attempts = await waitForSql("tentative M180 hors ligne synchronisée",
      () => attemptsFor(state.familyA.profileId, state.revision.quizId), rows => rows.length === 1);
    assert.equal(Number(attempts[0].outcome.earnedPoints), 0);
    assert.equal(Number(attempts[0].outcome.maxScore), 1);
    assert.equal(Number(attempts[0].outcome.stars), 0);
    assert.equal(attempts[0].outcome.newRecord, false);
    await frame.getByRole("button", { name: "Retour à l’accueil" }).dispatchEvent("click");
    await page.locator(".native-hero").waitFor({ timeout: 40000 });
    assert.equal(await page.locator("[data-revision-proposal]").count(), 0);
    const after = await state.familyA.runtime.getProfileSnapshot(state.familyA.profileId, "m153");
    assert.deepEqual(
      after.snapshot.data.history.filter(item => item.quizId === source.quizId),
      state.sourceSnapshot.snapshot.data.history.filter(item => item.quizId === source.quizId)
    );
    const beforeLesson = state.sourceSnapshot.snapshot.data.progression.lessons.find(lesson => lesson.lessonId === M180_LESSON_ID);
    const afterLesson = after.snapshot.data.progression.lessons.find(lesson => lesson.lessonId === M180_LESSON_ID);
    assert.equal(afterLesson.attempts, beforeLesson.attempts);
    assert.equal(afterLesson.currentBest, beforeLesson.currentBest);
    assert.equal(afterLesson.everBest, beforeLesson.everBest);
    assert.equal(after.snapshot.data.progression.metrics.stars, state.sourceSnapshot.snapshot.data.progression.metrics.stars);
    assert.deepEqual(after.snapshot.data.progression.badges, state.sourceSnapshot.snapshot.data.progression.badges);
    await assertNoAi();
  });

  await t.test("un cache sans autorisation est refusé hors ligne", async () => {
    await playOfficialAndReturn(page, source);
    await page.locator("[data-revision-accept]").click();
    await page.locator("[data-revision-proposal][data-revision-status=ready]").waitFor({ timeout: 40000 });
    const raw = await page.evaluate(profileId => localStorage.getItem(`flamquiz.revision-resources.${profileId}`), state.familyA.profileId);
    assert.ok(raw);
    await entry.context.setOffline(true);
    await page.evaluate(({ profileId, sourceQuizId }) => {
      const key = `flamquiz.revision-resources.${profileId}`;
      const envelope = JSON.parse(localStorage.getItem(key));
      for (const entry of Object.values(envelope.entries)) {
        if (entry.resolution.source.quizId === sourceQuizId) entry.resolution.offlineAuthorization = null;
      }
      localStorage.setItem(key, JSON.stringify(envelope));
    }, { profileId: state.familyA.profileId, sourceQuizId: source.quizId });
    await page.locator("[data-revision-open]").click();
    await page.getByText(/autorisation signée valide/).waitFor({ timeout: 40000 });
    assert.equal(await page.locator("iframe.game-frame").count(), 0);
    await page.evaluate(({ profileId, raw }) => localStorage.setItem(`flamquiz.revision-resources.${profileId}`, raw), {
      profileId: state.familyA.profileId,
      raw
    });
    await entry.context.setOffline(false);
    await assertNoAi();
    await capture(page, "05-cache-sans-autorisation-refuse.png");
  });

  await t.test("une acceptation interrompue reprend sans AI pending et sans double matérialisation", async () => {
    await playOfficialAndReturn(page, otherSource);
    await entry.context.setOffline(true);
    await page.locator("[data-revision-accept]").click();
    await page.locator("[data-revision-proposal][data-revision-status=offline]").waitFor({ timeout: 40000 });
    const pending = await page.evaluate(profileId => JSON.parse(localStorage.getItem(`flamquiz.revision-pending.${profileId}`)), state.familyA.profileId);
    assert.equal(pending.request.source.quizId, otherSource.quizId);
    assert.equal(await page.evaluate(profileId => localStorage.getItem(`flamquiz.ai-pending.${profileId}`), state.familyA.profileId), null);
    assert.equal(await cachedResolution(page, state.familyA.profileId, otherSource.quizId), null);
    assert.equal((await revisionDocuments(state.familyA.profileId, otherSource.quizId)).length, 0);
    await entry.context.setOffline(false);
    await page.locator("[data-revision-proposal][data-revision-status=ready]").waitFor({ timeout: 40000 });
    await waitForSql("matérialisation M180 unique après reprise",
      () => revisionDocuments(state.familyA.profileId, otherSource.quizId), rows => rows.length === 1);
    await page.waitForTimeout(750);
    assert.equal((await revisionDocuments(state.familyA.profileId, otherSource.quizId)).length, 1);
    assert.equal(await page.evaluate(profileId => localStorage.getItem(`flamquiz.revision-pending.${profileId}`), state.familyA.profileId), null);
    await assertNoAi();
    await capture(page, "06-reprise-pending-sans-ia.png");
  });

  await t.test("le catalogue officiel est partagé mais chaque matérialisation et autorisation reste privée au profil", async () => {
    const otherFamily = await state.familyB.runtime.resolveRevisionResource(state.familyB.profileId, requestFor(source));
    assert.equal(otherFamily.resolution.status, "available");
    assert.notEqual(otherFamily.resolution.revisionQuiz.quizId, state.revision.quizId);
    assert.equal(otherFamily.resolution.revisionQuiz.profileId, state.familyB.profileId);
    const verifiedB = await verifyRevisionResolution(otherFamily.resolution, {
      profileId: state.familyB.profileId,
      publicKey,
      cryptoPort: webcrypto,
      requireAuthorization: true
    });
    assert.equal(verifiedB.status, "valid");
    const verifiedForeign = await verifyRevisionResolution(otherFamily.resolution, {
      profileId: state.profileA2,
      publicKey,
      cryptoPort: webcrypto,
      requireAuthorization: true
    });
    assert.equal(verifiedForeign.status, "invalid");
    assert.ok(!(await state.familyA.runtime.getProfileDocuments(state.familyA.profileId)).documents
      .some(document => document.id === otherFamily.resolution.revisionQuiz.quizId));
    assert.ok(!(await state.familyB.runtime.getProfileDocuments(state.familyB.profileId)).documents
      .some(document => document.id === state.revision.quizId));
    const otherEntry = await newContext("famille-b");
    otherEntry.email = state.familyB.email;
    await login(otherEntry);
    await openChildSpace(otherEntry.page, state.familyB.profileId);
    await otherEntry.page.locator("[data-native-nav=quizzes]").click();
    assert.equal(await otherEntry.page.locator(`[data-native-quiz][data-quiz-id="${state.revision.quizId}"]`).count(), 0);
    await assertNoAi();
  });

  await t.test("la révocation reçue bloque la ressource et purge sa copie sans effacer l'historique", async () => {
    await state.familyB.runtime.reviewCuratorQuestion(state.resourcePublication.submissionId, {
      sourceQuestionId: "q1",
      decision: "revoked",
      reason: "Révocation technique de la ressource synthétique M180 E2E.",
      pedagogicalNote: "La résolution doit être refusée et le cache invalidé."
    });
    await page.locator("[data-revision-open]").click();
    await page.getByText(/plus disponible ou autorisée/).waitFor({ timeout: 40000 });
    assert.equal(await page.locator("iframe.game-frame").count(), 0);
    assert.equal(await cachedResolution(page, state.familyA.profileId, otherSource.quizId), null);
    assert.equal((await attemptsFor(state.familyA.profileId, state.revision.quizId)).length, 1);
    await entry.context.setOffline(true);
    await page.locator("[data-revision-open]").click();
    await page.getByText(/autorisation signée valide/).waitFor({ timeout: 40000 });
    assert.equal(await page.locator("iframe.game-frame").count(), 0);
    await entry.context.setOffline(false);
    await assertNoAi();
    await capture(page, "07-revocation-historique-conserve.png");
  });

  await t.test("la configuration Chromium est sans génération IA et aucun contenu réel ni appel externe n'a été utilisé", async () => {
    const config = await (await fetch(APP_ORIGIN + "/runtime-config.json")).json();
    assert.equal(config.ai.provider, "unconfigured");
    if (publicKeyring) assert.deepEqual(config.revisionResources, { keyring: publicKeyring });
    else assert.equal(config.revisionResources.publicKey, publicKey);
    if (PRIVATE_KEY) assert.equal(JSON.stringify(config).includes(PRIVATE_KEY), false);
    const candidate = JSON.parse(await readFile(new URL("../../../reports/m177/solides-volumes.m177.candidate.json", import.meta.url), "utf8"));
    assert.equal((await state.sql`select 1 from flamquiz.catalogue_submissions where editorial_key = ${candidate.editorialKey}`).length, 0);
    for (const current of state.contexts) {
      assertNoAiGeneration(current.aiRequests);
      assert.deepEqual(current.externalRequests, []);
      assert.deepEqual(current.pageErrors, []);
      assert.ok(current.resolutionRequests.every(request => request.method === "POST"));
    }
    await assertNoAi();
  });

  await t.test("les sources synthétiques sont révoquées en fin de stack sans effacer les preuves", async () => {
    for (const publication of [state.sourcePublication, state.otherSourcePublication]) {
      await state.familyB.runtime.reviewCuratorQuestion(publication.submissionId, {
        sourceQuestionId: "q1",
        decision: "revoked",
        reason: "Nettoyage des sources synthétiques M180 E2E en fin de stack.",
        pedagogicalNote: "Le catalogue jetable ne doit conserver aucune source M180 active."
      });
    }
    assert.equal((await attemptsFor(state.familyA.profileId, state.revision.quizId)).length, 1);
    await assertNoAi();
  });
});

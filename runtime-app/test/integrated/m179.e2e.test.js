import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { mkdirSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "playwright";
import { createDatabase } from "../../../backend/src/db.js";
import {
  createParent, makeRuntime, seedRootRegistrar, PASSWORD
} from "../../../tests/l3/catalogue-helpers.js";
import {
  M179_LESSON_ID, M179_SYNTHETIC_MARKER,
  createM179SyntheticSubmission, createM179SyntheticEvidence,
  createM179ProviderPayload
} from "../../../tests/fixtures/m179/synthetic-quiz.js";

const SUPABASE_URL = (process.env.SUPABASE_URL || process.env.API_URL || "").replace(/\/$/, "");
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SERVICE_ROLE_KEY || process.env.SECRET_KEY || "";
const ANON_KEY = process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_PUBLISHABLE_KEY || process.env.ANON_KEY || "";
const DATABASE_URL = process.env.DATABASE_URL || process.env.DB_URL || "";
const API_BASE_URL = (process.env.API_BASE_URL || "http://127.0.0.1:43229").replace(/\/$/, "");
const APP_ORIGIN = (process.env.APP_ORIGIN || "http://127.0.0.1:4173").replace(/\/$/, "");
const PROVIDER_PORT = Number(process.env.AI_PROVIDER_SIM_PORT || 43330);
const CAPTURE_DIR = process.env.HOME_NATIVE_ARTIFACT_DIR
  ? resolve(process.env.HOME_NATIVE_ARTIFACT_DIR, "m179-captures")
  : "/tmp/flamquiz-m179-captures";
const LOOPBACK_HOSTS = new Set(["127.0.0.1", "localhost", "::1"]);
const PUBLIC_FONT_HOSTS = new Set(["fonts.googleapis.com", "fonts.gstatic.com"]);

assert.ok(SUPABASE_URL && SERVICE_KEY && ANON_KEY && DATABASE_URL, "environnement E2E M179 incomplet");
for (const [name, value] of Object.entries({ SUPABASE_URL, DATABASE_URL, API_BASE_URL, APP_ORIGIN })) {
  assert.ok(/127\.0\.0\.1|localhost|::1/.test(value), `${name} doit être loopback`);
}
assert.ok(Number.isInteger(PROVIDER_PORT) && PROVIDER_PORT > 0 && PROVIDER_PORT < 65536);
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
  submissionId: "",
  official: null,
  revision: null,
  aiBaseline: 0,
  sourceSnapshot: null,
  contexts: []
};

function nodeRuntime() {
  return makeRuntime({ baseUrl: API_BASE_URL, supabaseUrl: SUPABASE_URL, anonKey: ANON_KEY, ai: { provider: "server" } });
}

async function createAccount(label) {
  const email = `m179-e2e-${label}-${state.suffix}@example.test`;
  await createParent(SUPABASE_URL, SERVICE_KEY, email);
  const runtime = nodeRuntime();
  await runtime.signIn(email, PASSWORD);
  await runtime.enrollDevice(`m179-e2e-${label}-${state.suffix}`);
  const family = await runtime.createFamily(`Famille fixture M179 E2E ${label}`);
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

async function newContext(label) {
  const context = await state.browser.newContext({ viewport: { width: 1280, height: 900 } });
  await context.addInitScript(() => {
    if (location.pathname.includes("/legacy/")) {
      window.__m179Messages = [];
      window.addEventListener("message", event => {
        if (typeof event.data?.type === "string" && event.data.type.startsWith("flamquiz:session:")) {
          window.__m179Messages.push(JSON.parse(JSON.stringify(event.data)));
        }
      });
    }
  });
  const page = await context.newPage();
  page.setDefaultTimeout(30000);
  const entry = { label, context, page, email: "", pageErrors: [], externalRequests: [], aiRequests: [] };
  page.on("pageerror", error => entry.pageErrors.push(error.message));
  page.on("request", request => {
    try {
      const url = new URL(request.url());
      if (["http:", "https:"].includes(url.protocol) && !LOOPBACK_HOSTS.has(url.hostname) && !PUBLIC_FONT_HOSTS.has(url.hostname)) {
        entry.externalRequests.push(request.url());
      }
      if (/\/ai(?:\/|$)/i.test(url.pathname)) entry.aiRequests.push({ method: request.method(), url: request.url() });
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
}

async function openChildSpace(page, profileId) {
  const picker = page.locator("#child-picker");
  if (await picker.count()) await picker.first().click();
  await page.locator(`[data-profile-choice="${profileId}"]`).click();
  await page.locator("[data-screen=child-space]").waitFor({ timeout: 40000 });
  await page.locator(".native-hero").waitFor({ timeout: 40000 });
}

async function openOfficialQuiz(page) {
  await page.locator("[data-native-nav=catalogue]").click();
  const lesson = page.locator(`[data-catalogue-lesson="${M179_LESSON_ID}"]`);
  await lesson.waitFor({ timeout: 40000 });
  await lesson.click();
  const button = page.locator(`[data-catalogue-quiz][data-quiz-id="${state.official.quizId}"]`);
  await button.waitFor({ timeout: 40000 });
  await button.click();
  return page.frameLocator("iframe.game-frame");
}

async function playOfficialAndReturn(page) {
  const frame = await openOfficialQuiz(page);
  let canvas = frame.locator("canvas[aria-label*=\"2 + 2\"]");
  await canvas.waitFor({ timeout: 30000 });
  await frame.locator("button.hit[aria-label=\"3\"]").dispatchEvent("click");
  await frame.locator("canvas[aria-label*=\"2 + 2\"][aria-label*=\"Pas tout à fait\"]").waitFor();
  assert.match(await frame.locator("canvas[aria-label*=\"2 + 2\"]").getAttribute("aria-label"), /2 \+ 2 = 4/);
  await frame.locator("button.hit[aria-label=\"Question suivante\"]").dispatchEvent("click");
  canvas = frame.locator("canvas[aria-label*=\"3 + 3\"]");
  await canvas.waitFor();
  await frame.locator("button.hit[aria-label=\"6\"]").dispatchEvent("click");
  await frame.locator("canvas[aria-label*=\"3 + 3\"][aria-label*=\"Bravo\"]").waitFor();
  await frame.locator("button.hit[aria-label=\"Voir le score\"]").dispatchEvent("click");
  await frame.getByText("Tu as obtenu :").waitFor({ timeout: 60000 });
  await frame.getByText("1 / 2").waitFor({ timeout: 30000 });
  await frame.getByRole("button", { name: "Retour à l’accueil" }).dispatchEvent("click");
  await page.locator(".native-hero").waitFor({ timeout: 40000 });
  await page.locator("[data-revision-proposal][data-revision-status=offered]").waitFor({ timeout: 40000 });
}

async function legacyMessages(page) {
  const frame = page.frames().find(candidate => candidate.url().includes("/legacy/index.html"));
  assert.ok(frame, "iframe legacy présente");
  return await frame.evaluate(() => window.__m179Messages || []);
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

async function officialAttempts() {
  return await state.sql`
    select attempt_id, outcome, status from flamquiz.attempts
    where profile_id = ${state.familyA.profileId} and quiz_id = ${state.official.quizId}
    order by created_at, attempt_id
  `;
}

async function revisionAttempts() {
  if (!state.revision) return [];
  return await state.sql`
    select attempt_id, outcome, status from flamquiz.attempts
    where profile_id = ${state.familyA.profileId} and quiz_id = ${state.revision.quizId}
    order by created_at, attempt_id
  `;
}

async function startProvider() {
  state.providerServer = http.createServer(async (req, res) => {
    for await (const _chunk of req) void _chunk;
    state.providerCalls += 1;
    const payload = createM179ProviderPayload();
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({
      choices: [{ message: { content: JSON.stringify(payload) } }],
      usage: { prompt_tokens: 10, completion_tokens: 20 }
    }));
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
  await startProvider();
  state.aiBaseline = (await state.sql`select count(*)::int as count from flamquiz.ai_generations`)[0].count;
  state.familyA = await createAccount("a");
  state.familyB = await createAccount("b");
  const family = await state.familyA.runtime.getFamilySnapshot();
  const second = await state.familyA.runtime.createProfile("Profil A2 fixture M179 E2E", family.snapshot.revision, "6e");
  state.profileA2 = second.profile.profile_id;
  await seedRootRegistrar(state.sql, state.familyA.principal, `root-m179-e2e-${state.suffix}`);
  await state.familyA.runtime.registerCuratorRegistrar({
    email: state.familyB.email,
    displayName: "Curateur technique synthétique M179 E2E B",
    permissions: ["contribute", "validate_human", "revoke", "administer"],
    reason: "Revue technique de la fixture synthétique M179 E2E dans la stack jetable."
  });
  const editorialKey = `m179-e2e-synthetic-do-not-publish-${state.suffix}`;
  const submitted = await state.familyA.runtime.submitCuratorContribution(createM179SyntheticSubmission(editorialKey));
  state.submissionId = submitted.contribution.submissionId;
  for (const sourceQuestionId of ["q1", "q2"]) {
    await state.familyB.runtime.reviewCuratorQuestion(state.submissionId, {
      sourceQuestionId,
      decision: "approved",
      method: "human",
      evidence: createM179SyntheticEvidence(),
      pedagogicalNote: "Fixture technique M179 E2E uniquement, sans validation du contenu réel."
    });
  }
  const published = await state.familyB.runtime.publishCuratorContribution(state.submissionId, "PUBLIER");
  state.official = published.quiz;
  assert.ok(state.official.title.startsWith(M179_SYNTHETIC_MARKER));
});

test.after(async () => {
  for (const entry of state.contexts) await entry.context.close().catch(() => {});
  await state.browser?.close().catch(() => {});
  if (state.providerServer) await new Promise(resolvePromise => state.providerServer.close(resolvePromise));
  await state.sql?.end().catch(() => {});
});

test("M179 — proposition, génération acceptée et révision réelle dans le parcours enfant", async t => {
  let entry;

  await t.test("ignorer la proposition ne lance aucun appel et ne change aucune tentative", async () => {
    entry = await newContext("famille-a");
    entry.email = state.familyA.email;
    await login(entry);
    await openChildSpace(entry.page, state.familyA.profileId);
    await playOfficialAndReturn(entry.page);
    assert.equal(state.providerCalls, 0);
    await capture(entry.page, "01-proposition-explicite.png");
    await entry.page.locator("[data-revision-dismiss]").click();
    await entry.page.locator("[data-revision-proposal]").waitFor({ state: "detached" });
    assert.equal(state.providerCalls, 0);
    assert.equal((await state.sql`select count(*)::int as count from flamquiz.ai_generations`)[0].count, state.aiBaseline);
    assert.equal((await officialAttempts()).length, 1);
  });

  await t.test("une acceptation hors ligne conserve la même intention puis reprend sans génération fantôme", async () => {
    const page = entry.page;
    await playOfficialAndReturn(page);
    await waitForSql("deux tentatives source", officialAttempts, rows => rows.length === 2);
    state.sourceSnapshot = await state.familyA.runtime.getProfileSnapshot(state.familyA.profileId, "m153");
    await entry.context.setOffline(true);
    await page.locator("[data-revision-accept]").click();
    await page.locator("[data-revision-proposal][data-revision-status=offline]").waitFor({ timeout: 40000 });
    assert.equal(state.providerCalls, 0);
    assert.equal((await state.sql`select count(*)::int as count from flamquiz.ai_generations`)[0].count, state.aiBaseline);
    const pending = await page.evaluate(profileId => JSON.parse(localStorage.getItem(`flamquiz.ai-pending.${profileId}`)), state.familyA.profileId);
    assert.equal(pending.request.revisionOf.quizId, state.official.quizId);
    assert.equal(pending.request.revisionOf.quizVersion, state.official.quizVersion);
    assert.ok(pending.generationId);
    await capture(page, "02-acceptation-hors-ligne.png");
    await entry.context.setOffline(false);
    await page.locator("[data-revision-proposal][data-revision-status=error] [data-revision-accept]").waitFor({ timeout: 40000 });
    assert.equal(state.providerCalls, 0, "le retour réseau ne relance pas silencieusement la génération");
    await page.locator("[data-revision-accept]").click();
    await page.locator("[data-revision-proposal][data-revision-status=ready]").waitFor({ timeout: 40000 });
    assert.equal(state.providerCalls, 1);
    const cleared = await page.evaluate(profileId => localStorage.getItem(`flamquiz.ai-pending.${profileId}`), state.familyA.profileId);
    assert.equal(cleared, null);
    const rows = await state.sql`
      select generation_id, status, quiz_id, quiz_version, provider_call_count from flamquiz.ai_generations
      where family_id = ${state.familyA.familyId} and profile_id = ${state.familyA.profileId}
    `;
    assert.equal(rows.length, 1);
    assert.equal(rows[0].generation_id, pending.generationId);
    assert.equal(rows[0].status, "completed");
    assert.equal(Number(rows[0].provider_call_count), 1);
    const documents = await state.familyA.runtime.getProfileDocuments(state.familyA.profileId);
    state.revision = documents.documents.find(document => document.id === rows[0].quiz_id)?.payload;
    assert.ok(state.revision);
    assert.deepEqual(state.revision.revisionOf, {
      quizId: state.official.quizId,
      quizVersion: state.official.quizVersion,
      sourceScope: "official"
    });
    assert.ok(state.revision.questions.every(question => question.contentClassification.level === "SIMPLE"
      && question.media === undefined && question.interaction === undefined));
    await capture(page, "03-revision-prete.png");
  });

  await t.test("la révision acceptée traverse le vrai moteur, conserve le premier résultat et ne crée aucune maîtrise", async () => {
    const page = entry.page;
    await page.locator("[data-revision-open]").click();
    const frame = page.frameLocator("iframe.game-frame");
    await frame.locator("canvas[aria-label*=\"5 + 5\"]").waitFor({ timeout: 30000 });
    const messages = await legacyMessages(page);
    const start = messages.find(message => message.type === "flamquiz:session:start");
    assert.ok(start);
    assert.equal(start.quiz.quizId, state.revision.quizId);
    assert.equal(start.quiz.quizType, "revision");
    assert.deepEqual(start.quiz.revisionOf, state.revision.revisionOf);
    assert.ok(start.quiz.questions.every(question => question.contentClassification.level === "SIMPLE"
      && question.media === undefined && question.interaction === undefined));
    await frame.locator("button.hit[aria-label=\"9\"]").dispatchEvent("click");
    const incorrect = frame.locator("canvas[aria-label*=\"5 + 5\"][aria-label*=\"Pas tout à fait\"]");
    await incorrect.waitFor();
    assert.match(await incorrect.getAttribute("aria-label"), /5 \+ 5 = 10/);
    await frame.locator("button.hit[aria-label=\"Question suivante\"]").dispatchEvent("click");
    await frame.locator("canvas[aria-label*=\"2 × 3\"]").waitFor();
    await frame.locator("button.hit[aria-label=\"6\"]").dispatchEvent("click");
    await frame.locator("canvas[aria-label*=\"2 × 3\"][aria-label*=\"Bravo\"]").waitFor();
    await frame.locator("button.hit[aria-label=\"Voir le score\"]").dispatchEvent("click");
    await frame.getByText("1 / 2").waitFor({ timeout: 60000 });
    const attempts = await waitForSql("première tentative de révision", revisionAttempts, rows => rows.length === 1);
    assert.equal(Number(attempts[0].outcome.earnedPoints), 1);
    assert.equal(Number(attempts[0].outcome.maxScore), 2);
    assert.equal(Number(attempts[0].outcome.stars), 0);
    assert.equal(attempts[0].outcome.newRecord, false);
    await capture(page, "04-revision-dans-moteur.png");
    await frame.getByRole("button", { name: "Retour à l’accueil" }).dispatchEvent("click");
    await page.locator(".native-hero").waitFor({ timeout: 40000 });
    await page.waitForTimeout(500);
    assert.equal(await page.locator("[data-revision-proposal]").count(), 0, "une révision ne propose pas une révision de révision");
    const after = await state.familyA.runtime.getProfileSnapshot(state.familyA.profileId, "m153");
    const beforeHistory = state.sourceSnapshot.snapshot.data.history.filter(item => item.quizId === state.official.quizId);
    const afterHistory = after.snapshot.data.history.filter(item => item.quizId === state.official.quizId);
    assert.deepEqual(afterHistory, beforeHistory);
    const beforeLesson = state.sourceSnapshot.snapshot.data.progression.lessons.find(lesson => lesson.lessonId === M179_LESSON_ID);
    const afterLesson = after.snapshot.data.progression.lessons.find(lesson => lesson.lessonId === M179_LESSON_ID);
    assert.equal(afterLesson.attempts, beforeLesson.attempts);
    assert.equal(afterLesson.currentBest, beforeLesson.currentBest);
    assert.equal(afterLesson.everBest, beforeLesson.everBest);
    assert.equal(afterLesson.mastered, false);
    assert.equal(after.snapshot.data.progression.metrics.stars, state.sourceSnapshot.snapshot.data.progression.metrics.stars);
    assert.deepEqual(after.snapshot.data.progression.badges, state.sourceSnapshot.snapshot.data.progression.badges);
    assert.equal(state.providerCalls, 1);
  });

  await t.test("la révision privée ne fuit ni vers une autre famille ni vers un autre profil", async () => {
    const otherFamily = await newContext("famille-b");
    otherFamily.email = state.familyB.email;
    await login(otherFamily);
    await openChildSpace(otherFamily.page, state.familyB.profileId);
    await otherFamily.page.locator("[data-native-nav=quizzes]").click();
    assert.equal(await otherFamily.page.locator(`[data-native-quiz][data-quiz-id="${state.revision.quizId}"]`).count(), 0);
    const otherProfile = await newContext("profil-a2");
    otherProfile.email = state.familyA.email;
    await login(otherProfile);
    await openChildSpace(otherProfile.page, state.profileA2);
    await otherProfile.page.locator("[data-native-nav=quizzes]").click();
    assert.equal(await otherProfile.page.locator(`[data-native-quiz][data-quiz-id="${state.revision.quizId}"]`).count(), 0);
    assert.equal(state.providerCalls, 1);
  });

  await t.test("la révocation retire la source officielle sans effacer les tentatives et sans publier le contenu réel", async () => {
    await state.familyB.runtime.reviewCuratorQuestion(state.submissionId, {
      sourceQuestionId: "q1",
      decision: "revoked",
      reason: "Révocation technique de la fixture M179 E2E en fin de parcours.",
      pedagogicalNote: "La source synthétique entière doit devenir indisponible."
    });
    const page = entry.page;
    await page.locator("[data-native-nav=catalogue]").click();
    const lesson = page.locator(`[data-catalogue-lesson="${M179_LESSON_ID}"]`);
    await lesson.waitFor({ timeout: 40000 });
    await lesson.click();
    await page.locator("[data-catalogue-lesson-detail]").waitFor();
    assert.equal(await page.locator(`[data-catalogue-quiz][data-quiz-id="${state.official.quizId}"]`).count(), 0);
    assert.equal((await officialAttempts()).length, 2);
    assert.equal((await revisionAttempts()).length, 1);
    const candidate = JSON.parse(await readFile(new URL("../../../reports/m177/solides-volumes.m177.candidate.json", import.meta.url), "utf8"));
    assert.equal((await state.sql`select 1 from flamquiz.catalogue_submissions where editorial_key = ${candidate.editorialKey}`).length, 0);
    assert.equal((await state.sql`select count(*)::int as count from flamquiz.ai_generations`)[0].count, state.aiBaseline + 1);
    assert.equal(state.providerCalls, 1);
    for (const current of state.contexts) {
      assert.deepEqual(current.externalRequests, []);
      assert.deepEqual(current.pageErrors, []);
    }
    await capture(page, "05-source-revoquee-historique-conserve.png");
  });
});

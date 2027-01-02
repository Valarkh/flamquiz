import test from "node:test";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "playwright";
import { assertNoAiGeneration } from "./ai-request-contract.js";
import { createDatabase } from "../../../backend/src/db.js";
import {
  createParent, makeRuntime, seedRootRegistrar, authorisedQuizzes, PASSWORD
} from "../../../tests/l3/catalogue-helpers.js";
import {
  M177_LESSON_ID, M177_SYNTHETIC_MARKER,
  createM177SyntheticSubmission, createM177SyntheticEvidence
} from "../../../tests/fixtures/m177/synthetic-quiz.js";

const SUPABASE_URL = (process.env.SUPABASE_URL || process.env.API_URL || "").replace(/\/$/, "");
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SERVICE_ROLE_KEY || process.env.SECRET_KEY || "";
const ANON_KEY = process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_PUBLISHABLE_KEY || process.env.ANON_KEY || "";
const DATABASE_URL = process.env.DATABASE_URL || process.env.DB_URL || "";
const API_BASE_URL = (process.env.API_BASE_URL || "http://127.0.0.1:43229").replace(/\/$/, "");
const APP_ORIGIN = (process.env.APP_ORIGIN || "http://127.0.0.1:4173").replace(/\/$/, "");
const CAPTURE_DIR = process.env.HOME_NATIVE_ARTIFACT_DIR
  ? resolve(process.env.HOME_NATIVE_ARTIFACT_DIR, "m177-captures")
  : "/tmp/flamquiz-m177-captures";
const LOOPBACK_HOSTS = new Set(["127.0.0.1", "localhost", "::1"]);
const PUBLIC_FONT_HOSTS = new Set(["fonts.googleapis.com", "fonts.gstatic.com"]);

assert.ok(SUPABASE_URL && SERVICE_KEY && ANON_KEY && DATABASE_URL, "environnement E2E M177 incomplet");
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
  aiBaseline: 0,
  contexts: []
};

function nodeRuntime() {
  return makeRuntime({ baseUrl: API_BASE_URL, supabaseUrl: SUPABASE_URL, anonKey: ANON_KEY });
}

async function createAccount(label) {
  const email = `m177-e2e-${label}-${state.suffix}@example.test`;
  await createParent(SUPABASE_URL, SERVICE_KEY, email);
  const runtime = nodeRuntime();
  await runtime.signIn(email, PASSWORD);
  await runtime.enrollDevice(`m177-e2e-${label}-${state.suffix}`);
  const family = await runtime.createFamily(`Famille fixture M177 E2E ${label}`);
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
    if (!location.pathname.includes("/legacy/")) {
      if (window.parent === window) {
        window.__m177Outgoing = [];
        window.addEventListener("message", event => {
          if (typeof event.data?.type === "string" && event.data.type.startsWith("flamquiz:session:")) {
            window.__m177Outgoing.push(JSON.parse(JSON.stringify(event.data)));
          }
        });
      }
      return;
    }
    window.__m177Messages = [];
    window.addEventListener("message", event => {
      if (typeof event.data?.type === "string" && event.data.type.startsWith("flamquiz:session:")) {
        window.__m177Messages.push(JSON.parse(JSON.stringify(event.data)));
      }
    });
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
      if (/\/ai(?:\/|$)/i.test(url.pathname) || /ai-generation|generate/i.test(url.pathname)) entry.aiRequests.push({ method: request.method(), url: request.url() });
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

async function openCatalogueLesson(page) {
  await page.locator("[data-native-nav=catalogue]").click();
  const lesson = page.locator(`[data-catalogue-lesson="${M177_LESSON_ID}"]`);
  await lesson.waitFor({ timeout: 40000 });
  await lesson.click();
  await page.locator("[data-catalogue-lesson-detail]").waitFor();
}

async function openOfficialQuiz(page) {
  await openCatalogueLesson(page);
  const button = page.locator(`[data-catalogue-quiz][data-quiz-id="${state.variant.quizId}"]`);
  await button.waitFor({ timeout: 40000 });
  await button.click();
  return page.frameLocator("iframe.game-frame");
}

async function legacyMessages(page) {
  const frame = page.frames().find(candidate => candidate.url().includes("/legacy/index.html"));
  assert.ok(frame, "iframe legacy présente");
  return await frame.evaluate(() => window.__m177Messages || []);
}

async function outgoingMessages(page) {
  return await page.evaluate(() => window.__m177Outgoing || []);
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
  throw new Error(`SQL timeout: ${description} — ${JSON.stringify(last)}`);
}

async function attempts() {
  return await state.sql`select attempt_id, operation_id, family_id, profile_id, quiz_id, quiz_version, outcome, status, created_at
    from flamquiz.attempts where profile_id = ${state.familyA.profileId} and quiz_id = ${state.variant.quizId}
    order by created_at, attempt_id`;
}

async function snapshotState(current) {
  const response = await current.runtime.getProfileSnapshot(current.profileId, "m153");
  const snapshot = response.snapshot;
  return {
    revision: snapshot.revision,
    data: snapshot.data,
    history: snapshot.data.history.filter(entry => entry.quizId === state.variant.quizId),
    lesson: snapshot.data.progression.lessons.find(entry => entry.lessonId === M177_LESSON_ID)
  };
}

async function officialFor(current) {
  const quizzes = await authorisedQuizzes(current.runtime, current.profileId);
  return quizzes.find(quiz => quiz.quizId === state.variant.quizId && quiz.quizVersion === state.variant.quizVersion);
}

async function finishAndReturn(frame, page, score) {
  await frame.getByText("Tu as obtenu :").waitFor({ timeout: 60000 });
  await frame.getByText(score).waitFor({ timeout: 30000 });
  await frame.getByRole("button", { name: "Retour à l’accueil" }).dispatchEvent("click");
  await page.locator(".native-hero").waitFor({ timeout: 40000 });
}

test.before(async () => {
  state.sql = createDatabase(DATABASE_URL);
  state.browser = await chromium.launch({ headless: true });
  state.suffix = Date.now();
  state.aiBaseline = (await state.sql`select count(*)::int as count from flamquiz.ai_generations`)[0].count;
  state.familyA = await createAccount("a");
  state.familyB = await createAccount("b");
  await seedRootRegistrar(state.sql, state.familyA.principal, `root-m177-e2e-${state.suffix}`);
  await state.familyA.runtime.registerCuratorRegistrar({
    email: state.familyB.email,
    displayName: "Validateur technique synthétique M177 E2E B",
    permissions: ["validate_human", "revoke", "administer"],
    reason: "Revue indépendante de la fixture synthétique M177 E2E dans la stack jetable."
  });
  const editorialKey = `m177-e2e-synthetic-do-not-publish-${state.suffix}`;
  const submitted = await state.familyA.runtime.submitCuratorContribution(createM177SyntheticSubmission(editorialKey));
  state.submissionId = submitted.contribution.submissionId;
  assert.equal(submitted.contribution.status, "pending");
  for (const sourceQuestionId of ["q1", "q2"]) {
    await state.familyB.runtime.reviewCuratorQuestion(state.submissionId, {
      sourceQuestionId,
      decision: "approved",
      method: "human",
      evidence: createM177SyntheticEvidence(),
      pedagogicalNote: "Fixture technique M177 E2E uniquement, sans validation du candidat réel."
    });
  }
  const published = await state.familyB.runtime.publishCuratorContribution(state.submissionId, "PUBLIER");
  state.variant = published.quiz;
  assert.ok(state.variant.title.startsWith(M177_SYNTHETIC_MARKER));
  assert.equal(JSON.stringify(state.variant).includes("m177-solides-q"), false);
});

test.after(async () => {
  for (const entry of state.contexts) await entry.context.close().catch(() => {});
  await state.browser?.close().catch(() => {});
  await state.sql?.end().catch(() => {});
});

test("M177 — média, feedback et transfert dans le vrai parcours enfant synthétique", async t => {
  let entry;
  let bBefore;
  let firstAttemptId;

  await t.test("le START et le média sont intègres, sans corrigé de transfert dans l’iframe", async () => {
    bBefore = await snapshotState(state.familyB);
    entry = await newContext("famille-a");
    entry.email = state.familyA.email;
    await login(entry);
    const page = entry.page;
    await openChildSpace(page, state.familyA.profileId);
    const frame = await openOfficialQuiz(page);
    await frame.locator("canvas[aria-label*=\"Combien de carrés\"]").waitFor({ timeout: 30000 });
    const image = frame.locator("img[data-media-id=m177-synthetic-media-q1]");
    await image.waitFor();
    await page.waitForFunction(() => {
      const frame = document.querySelector("iframe.game-frame");
      const image = frame?.contentDocument?.querySelector("img[data-media-id=m177-synthetic-media-q1]");
      return image?.complete && image.naturalWidth === 320 && image.naturalHeight === 180;
    });
    assert.ok((await image.getAttribute("src")).startsWith("data:image/svg+xml;base64,"));
    assert.equal(await image.getAttribute("data-question-version"), "2026-12-31-m177-synthetic-1");
    const messages = await legacyMessages(page);
    const start = messages.find(message => message.type === "flamquiz:session:start");
    assert.ok(start);
    assert.equal(start.startVersion, 2);
    const serialized = JSON.stringify(start.quiz);
    assert.equal(start.quiz.questions.some(question => Object.hasOwn(question, "transferCheck")), false);
    assert.equal(serialized.includes("Si un troisième carré"), false);
    assert.equal(serialized.includes("deux carrés initiaux plus un"), false);
    await capture(page, "01-media-start-sans-correction.png");
  });

  await t.test("une erreur garde la première réponse, cible le feedback et révèle la bonne réponse", async () => {
    const page = entry.page;
    const frame = page.frameLocator("iframe.game-frame");
    await frame.locator("button.hit[aria-label=\"1\"]").dispatchEvent("click");
    const canvas = frame.locator("canvas[aria-label*=\"Combien de carrés\"][aria-label*=\"Bonne réponse : 2\"]");
    await canvas.waitFor();
    const label = await canvas.getAttribute("aria-label");
    assert.match(label, /un seul carré/);
    assert.match(label, /Pas tout à fait/);
    await frame.locator("button.hit[aria-label=\"Question de transfert\"]").dispatchEvent("click");
    const host = page.locator("[data-transfer-host]");
    await host.waitFor({ state: "visible" });
    const before = await host.innerText();
    assert.match(before, /Si un troisième carré/);
    assert.doesNotMatch(before, /bonne réponse/i);
    assert.doesNotMatch(before, /deux carrés initiaux plus un/);
    const messages = await outgoingMessages(page);
    const request = messages.find(message => message.type === "flamquiz:session:transfer-request");
    assert.ok(request);
    assert.equal(JSON.stringify(request).includes("deux carrés initiaux plus un"), false);
    await capture(page, "02-transfer-prompt-sans-correction.png");
  });

  await t.test("une interruption puis une reprise ne fuient pas le corrigé et ne changent pas la réponse initiale", async () => {
    const page = entry.page;
    await page.locator("#native-game-home").dispatchEvent("click");
    await page.locator(`[data-paused-quiz="${state.variant.quizId}"]`).waitFor({ timeout: 40000 });
    assert.equal(await page.locator("[data-transfer-host]").isVisible(), false);
    await page.locator("#resume-quiz").click();
    const frame = page.frameLocator("iframe.game-frame");
    const canvas = frame.locator("canvas[aria-label*=\"Combien de carrés\"][aria-label*=\"Bonne réponse : 2\"]");
    await canvas.waitFor({ timeout: 40000 });
    assert.match(await canvas.getAttribute("aria-label"), /un seul carré/);
    const messages = await legacyMessages(page);
    const resume = messages.filter(message => message.type === "flamquiz:session:resume").at(-1);
    assert.ok(resume);
    assert.equal(resume.startVersion, 2);
    const serialized = JSON.stringify(resume.state.quiz);
    assert.equal(resume.state.quiz.questions.some(question => Object.hasOwn(question, "transferCheck")), false);
    assert.equal(serialized.includes("Si un troisième carré"), false);
    assert.equal(serialized.includes("deux carrés initiaux plus un"), false);
    await frame.locator("button.hit[aria-label=\"Question de transfert\"]").dispatchEvent("click");
    await page.locator("[data-transfer-host]").waitFor({ state: "visible" });
    await page.locator("[data-transfer-choice=\"0\"]").click();
    const feedback = page.locator("[data-transfer-feedback]");
    await feedback.waitFor({ state: "visible" });
    assert.match(await feedback.innerText(), /La bonne réponse est : 3/);
    assert.match(await feedback.innerText(), /le carré ajouté doit être compté/);
    assert.match(await canvas.getAttribute("aria-label"), /Bonne réponse : 2/);
    assert.match(await canvas.getAttribute("aria-label"), /un seul carré/);
    await capture(page, "03-transfer-feedback-apres-reponse.png");
    await page.locator("[data-transfer-continue]").click();
    await frame.locator("canvas[aria-label*=\"Combien font 1 + 1\"]").waitFor({ timeout: 30000 });
    assert.equal(await frame.locator("canvas[aria-label*=\"Combien de carrés\"]").count(), 0);
  });

  await t.test("le transfert n’est pas noté et le premier résultat est persisté sans mutation de l’autre famille", async () => {
    const page = entry.page;
    const frame = page.frameLocator("iframe.game-frame");
    await frame.locator("button.hit[aria-label=\"2\"]").dispatchEvent("click");
    await frame.locator("button.hit[aria-label=\"Voir le score\"]").dispatchEvent("click");
    await finishAndReturn(frame, page, "1 / 2");
    const rows = await waitForSql("première tentative M177", attempts, value => value.length === 1);
    firstAttemptId = rows[0].attempt_id;
    assert.equal(rows[0].status, "completed");
    assert.equal(Number(rows[0].outcome.earnedPoints), 1);
    assert.equal(Number(rows[0].outcome.maxScore), 2);
    assert.equal(JSON.stringify(rows[0].outcome).includes("transfer"), false);
    const aAfter = await snapshotState(state.familyA);
    assert.equal(aAfter.history.length, 1);
    assert.equal(aAfter.history[0].attemptId, firstAttemptId);
    assert.equal(Number(aAfter.history[0].earnedPoints), 1);
    assert.equal(aAfter.lesson.attempts, 1);
    const bAfter = await snapshotState(state.familyB);
    assert.equal(bAfter.revision, bBefore.revision);
    assert.deepEqual(bAfter.data, bBefore.data);
    await capture(page, "04-resultat-sans-transfert-note.png");
  });

  await t.test("une seconde réussite ne réécrit pas le premier résultat", async () => {
    const page = entry.page;
    let frame = await openOfficialQuiz(page);
    await frame.locator("canvas[aria-label*=\"Combien de carrés\"]").waitFor();
    await frame.locator("button.hit[aria-label=\"2\"]").dispatchEvent("click");
    await frame.locator("button.hit[aria-label=\"Question de transfert\"]").dispatchEvent("click");
    await page.locator("[data-transfer-choice=\"1\"]").click();
    assert.match(await page.locator("[data-transfer-feedback]").innerText(), /Bravo/);
    await page.locator("[data-transfer-continue]").click();
    frame = page.frameLocator("iframe.game-frame");
    await frame.locator("canvas[aria-label*=\"Combien font 1 + 1\"]").waitFor();
    await frame.locator("button.hit[aria-label=\"2\"]").dispatchEvent("click");
    await frame.locator("button.hit[aria-label=\"Voir le score\"]").dispatchEvent("click");
    await finishAndReturn(frame, page, "2 / 2");
    const rows = await waitForSql("deuxième tentative M177", attempts, value => value.length === 2);
    assert.deepEqual(rows.map(row => Number(row.outcome.earnedPoints)), [1, 2]);
    assert.ok(rows.every(row => Number(row.outcome.maxScore) === 2));
    const snapshot = await snapshotState(state.familyA);
    assert.equal(snapshot.lesson.attempts, 2);
    assert.equal(Number(snapshot.history.find(entry => entry.attemptId === firstAttemptId).earnedPoints), 1);
  });

  await t.test("hors ligne aucun nouveau quiz officiel ni média n’est affiché sans autorisation fraîche", async () => {
    const page = entry.page;
    await openCatalogueLesson(page);
    await page.locator(`[data-catalogue-quiz][data-quiz-id="${state.variant.quizId}"]`).waitFor();
    await entry.context.setOffline(true);
    await page.locator("[data-native-nav=home]").click();
    await page.locator(".native-hero").waitFor();
    await openCatalogueLesson(page);
    await page.locator("[data-catalogue-source]").filter({ hasText: "Hors ligne" }).waitFor({ timeout: 40000 });
    assert.match(await page.locator("[data-catalogue-lesson-detail]").innerText(), /sans preuve serveur fraîche/);
    assert.equal(await page.locator("[data-catalogue-quiz]").count(), 0);
    assert.equal(await page.locator("iframe.game-frame").count(), 0);
    assert.equal(await page.locator("img[data-media-id=m177-synthetic-media-q1]").count(), 0);
    await capture(page, "05-offline-autorisation-requise.png");
    await entry.context.setOffline(false);
  });

  await t.test("la révocation retire le média et le quiz mais conserve les deux tentatives", async () => {
    const page = entry.page;
    const revoked = await state.familyB.runtime.reviewCuratorQuestion(state.submissionId, {
      sourceQuestionId: "q1",
      decision: "revoked",
      reason: "Révocation technique de la fixture synthétique M177 E2E.",
      pedagogicalNote: "La variante synthétique entière est retirée selon M173."
    });
    assert.equal(revoked.contribution.status, "revoked");
    assert.equal(await officialFor(state.familyA), undefined);
    assert.equal(await officialFor(state.familyB), undefined);
    await openCatalogueLesson(page);
    await page.locator("[data-catalogue-source]").filter({ hasText: "à jour depuis le serveur" }).waitFor({ timeout: 40000 });
    assert.equal(await page.locator(`[data-catalogue-quiz][data-quiz-id="${state.variant.quizId}"]`).count(), 0);
    assert.equal(await page.locator("img[data-media-id=m177-synthetic-media-q1]").count(), 0);
    assert.equal((await attempts()).length, 2);
    const snapshot = await snapshotState(state.familyA);
    assert.equal(Number(snapshot.history.find(entry => entry.attemptId === firstAttemptId).earnedPoints), 1);
    assert.equal(snapshot.lesson.attempts, 2);
    await capture(page, "06-revocation-medias-et-quiz.png");
  });

  await t.test("aucune génération IA, aucune requête externe et aucune erreur applicative", async () => {
    assert.equal((await state.sql`select count(*)::int as count from flamquiz.ai_generations`)[0].count, state.aiBaseline);
    for (const current of state.contexts) {
      assertNoAiGeneration(current.aiRequests);
      assert.deepEqual(current.externalRequests, []);
      assert.deepEqual(current.pageErrors, []);
    }
  });
});

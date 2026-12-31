import test from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../../backend/src/app.js";
import { createDatabase } from "../../backend/src/db.js";
import {
  envValue, createParent, makeRuntime, publishPersonalQuiz, seedRootRegistrar,
  authorisedQuizzes, completeVariant, PASSWORD
} from "./catalogue-helpers.js";
import {
  M179_LESSON_ID, M179_SYNTHETIC_MARKER,
  createM179SyntheticPayload, createM179SyntheticSubmission,
  createM179SyntheticEvidence, createM179ProviderPayload
} from "../fixtures/m179/synthetic-quiz.js";

const SUPABASE_URL = envValue("SUPABASE_URL", "API_URL").replace(/\/$/, "");
const SERVICE_KEY = envValue("SUPABASE_SERVICE_ROLE_KEY", "SERVICE_ROLE_KEY", "SECRET_KEY");
const ANON_KEY = envValue("SUPABASE_ANON_KEY", "SUPABASE_PUBLISHABLE_KEY", "ANON_KEY");
const DATABASE_URL = envValue("DATABASE_URL", "DB_URL");
const PEPPER = process.env.PIN_PEPPER || "m179-local-test-pepper-0123456789";

assert.ok(SUPABASE_URL && SERVICE_KEY && ANON_KEY && DATABASE_URL, "environnement L3 M179 incomplet");
for (const [name, value] of [["SUPABASE_URL", SUPABASE_URL], ["DATABASE_URL", DATABASE_URL]]) {
  assert.ok(/127\.0\.0\.1|localhost|::1/.test(value), `${name} doit être loopback`);
}

const provider = {
  calls: 0,
  mode: "ok",
  lastBody: null,
  async fetchImpl(_url, options) {
    provider.calls += 1;
    provider.lastBody = JSON.parse(options.body);
    if (provider.mode === "hang") {
      return await new Promise((_resolve, reject) => {
        const abort = () => {
          const error = new Error("synthetic abort");
          error.name = "AbortError";
          reject(error);
        };
        if (options.signal?.aborted) abort();
        else options.signal?.addEventListener("abort", abort, { once: true });
      });
    }
    if (provider.mode === "http500") {
      return { ok: false, status: 500, headers: { get: () => null } };
    }
    const payload = createM179ProviderPayload();
    if (provider.mode === "duplicate") {
      payload.questions[0].q = createM179SyntheticPayload().questions[0].q;
    }
    if (provider.mode === "interactive") {
      payload.questions[0].contentClassification = {
        level: "INTERACTIF",
        justification: "Manipulation volontairement interdite dans une révision M179."
      };
      payload.questions[0].interaction = {
        kind: "physical-manipulation",
        instruction: "Manipuler un objet de fixture.",
        benefit: "Vérifier le refus du contrat SIMPLE."
      };
    }
    return {
      ok: true,
      status: 200,
      headers: { get: () => null },
      json: async () => ({
        choices: [{ message: { content: JSON.stringify(payload) } }],
        usage: { prompt_tokens: 10, completion_tokens: 20 }
      })
    };
  }
};

const sql = createDatabase(DATABASE_URL);
let app;
let baseUrl;

test.before(async () => {
  app = createApp({
    sql,
    supabaseUrl: SUPABASE_URL,
    serviceRoleKey: SERVICE_KEY,
    pinPepper: PEPPER,
    allowedOrigins: [],
    fetchImpl: provider.fetchImpl,
    aiConfig: {
      provider: "openai",
      apiKey: "m179-synthetic-provider-key",
      model: "m179-synthetic-model",
      baseUrl: "http://127.0.0.1:9/v1/chat/completions",
      timeoutMs: 1500
    }
  });
  await new Promise(resolve => app.server.listen(0, "127.0.0.1", resolve));
  baseUrl = `http://127.0.0.1:${app.server.address().port}`;
});

test.after(async () => {
  await new Promise(resolve => app.server.close(resolve));
  await sql.end();
});

async function createFamily(label, suffix) {
  const email = `m179-${label}-${suffix}@example.test`;
  await createParent(SUPABASE_URL, SERVICE_KEY, email);
  const runtime = makeRuntime({
    baseUrl,
    supabaseUrl: SUPABASE_URL,
    anonKey: ANON_KEY,
    ai: { provider: "server" }
  });
  await runtime.signIn(email, PASSWORD);
  await runtime.enrollDevice(`l3-m179-${label}-${suffix}`);
  const family = await runtime.createFamily(`Famille fixture M179 ${label}`);
  const profile = await runtime.createProfile(`Profil fixture ${label}`, family.snapshot.revision, "6e");
  const session = await runtime.getSession();
  return {
    runtime,
    email,
    familyId: family.family.family_id,
    profileId: profile.profile.profile_id,
    principal: { accountId: session.user.id, familyId: family.family.family_id, profileId: profile.profile.profile_id }
  };
}

async function addProfile(current, label) {
  const family = await current.runtime.getFamilySnapshot();
  const profile = await current.runtime.createProfile(label, family.snapshot.revision, "6e");
  return profile.profile.profile_id;
}

async function reviewFixture(current, submissionId) {
  for (const sourceQuestionId of ["q1", "q2"]) {
    await current.runtime.reviewCuratorQuestion(submissionId, {
      sourceQuestionId,
      decision: "approved",
      method: "human",
      evidence: createM179SyntheticEvidence(),
      pedagogicalNote: "Revue technique de la fixture synthétique M179 uniquement ; aucun contenu réel validé."
    });
  }
}

async function generate(current, source, generationId, prompt = "Créer deux questions SIMPLE indépendantes pour la fixture M179.") {
  return await current.runtime.generateQuiz({
    profileId: current.profileId,
    prompt,
    revisionOf: { quizId: source.quizId, quizVersion: source.quizVersion },
    generationId
  });
}

async function completeGenerated(current, quiz, prefix, correct) {
  const snapshot = await current.runtime.getProfileSnapshot(current.profileId, "m153");
  const result = await current.runtime.completeQuiz(current.profileId, {
    operationId: `op-${prefix}`,
    attemptId: `attempt-${prefix}`,
    quizId: quiz.quizId,
    quizVersion: quiz.quizVersion,
    baseRevision: snapshot.snapshot.revision,
    answers: quiz.questions.map((question, index) => ({
      questionId: `q${index + 1}`,
      choiceId: question.choiceIds[correct ? question.answer : (question.answer + 1) % question.choices.length]
    }))
  });
  assert.equal(result.status, "applied", JSON.stringify(result));
  return result;
}

async function generationRow(current, generationId) {
  const rows = await sql`
    select status, quiz_id, quiz_version, attempt_count, provider_call_count, provider_code
    from flamquiz.ai_generations
    where family_id = ${current.familyId} and profile_id = ${current.profileId}
      and generation_id = ${generationId}
  `;
  return rows[0] || null;
}

async function waitForGenerationStatus(current, generationId, expected) {
  const deadline = Date.now() + 10000;
  let row = null;
  while (Date.now() < deadline) {
    row = await generationRow(current, generationId);
    if (row?.status === expected) return row;
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  throw new Error(`statut ${expected} absent pour ${generationId}: ${JSON.stringify(row)}`);
}

test("M179 — sources, parcours de génération et séparation pédagogique réels", async t => {
  const suffix = Date.now();
  const familyA = await createFamily("a", suffix);
  const familyB = await createFamily("b", suffix);
  const profileA2 = await addProfile(familyA, "Profil A2 fixture M179");
  const otherProfileA = { ...familyA, profileId: profileA2 };
  const editorialKey = `m179-synthetic-do-not-publish-${suffix}`;
  let submissionId;
  let official;
  let officialRevision;
  let officialInput;
  let personalSource;
  let personalRevision;
  let personalInput;

  await t.test("la source officielle synthétique traverse M174 sans publier le candidat réel", async () => {
    await seedRootRegistrar(sql, familyA.principal, `root-m179-${suffix}`);
    await familyA.runtime.registerCuratorRegistrar({
      email: familyB.email,
      displayName: "Curateur technique synthétique M179 B",
      permissions: ["contribute", "validate_human", "revoke", "administer"],
      reason: "Revue technique de la fixture synthétique M179 dans la stack jetable."
    });
    const submitted = await familyA.runtime.submitCuratorContribution(createM179SyntheticSubmission(editorialKey));
    submissionId = submitted.contribution.submissionId;
    assert.equal(submitted.contribution.status, "pending");
    assert.equal((await sql`select 1 from flamquiz.catalogue_quiz_authorizations where editorial_key = ${editorialKey}`).length, 0);
    await reviewFixture(familyB, submissionId);
    const published = await familyB.runtime.publishCuratorContribution(submissionId, "PUBLIER");
    official = published.quiz;
    assert.ok(official.title.startsWith(M179_SYNTHETIC_MARKER));
    assert.equal(official.lessonId, M179_LESSON_ID);
    assert.ok((await authorisedQuizzes(familyA.runtime, familyA.profileId)).some(quiz => quiz.quizId === official.quizId));
    assert.ok((await authorisedQuizzes(familyB.runtime, familyB.profileId)).some(quiz => quiz.quizId === official.quizId));
  });

  await t.test("une source personnelle étrangère à la famille ou au profil est refusée avant tout appel", async () => {
    personalSource = await publishPersonalQuiz(familyA.runtime, familyA.profileId, `m179-personal-${suffix}`, 2);
    const source = { quizId: `m179-personal-${suffix}`, quizVersion: personalSource.quizVersion };
    const calls = provider.calls;
    await assert.rejects(() => generate(familyB, source, `m179-foreign-family-${suffix}`),
      error => error.status === 404 && error.code === "AI_REVISION_SOURCE_NOT_FOUND");
    await assert.rejects(() => generate(otherProfileA, source, `m179-foreign-profile-${suffix}`),
      error => error.status === 404 && error.code === "AI_REVISION_SOURCE_NOT_FOUND");
    assert.equal(provider.calls, calls);
  });

  await t.test("la révision personnelle reste SIMPLE, traçable, privée et récupérable après suppression", async () => {
    const source = { quizId: `m179-personal-${suffix}`, quizVersion: personalSource.quizVersion };
    personalInput = { source, generationId: `m179-personal-revision-${suffix}` };
    const calls = provider.calls;
    personalRevision = await generate(familyA, source, personalInput.generationId);
    assert.equal(provider.calls, calls + 1);
    assert.equal(personalRevision.quiz.quizType, "revision");
    assert.deepEqual(personalRevision.quiz.revisionOf, { ...source, sourceScope: "personal" });
    assert.ok(personalRevision.quiz.questions.every(question => question.contentClassification.level === "SIMPLE"
      && question.media === undefined && question.interaction === undefined));
    const documents = await familyA.runtime.getProfileDocuments(familyA.profileId);
    assert.ok(documents.documents.some(document => document.id === personalRevision.quiz.quizId));
    assert.ok(!(await familyB.runtime.getProfileDocuments(familyB.profileId)).documents.some(document => document.id === personalRevision.quiz.quizId));
    assert.ok(!(await familyA.runtime.getProfileDocuments(profileA2)).documents.some(document => document.id === personalRevision.quiz.quizId));
    await sql`delete from flamquiz.profile_documents where family_id = ${familyA.familyId} and profile_id = ${familyA.profileId} and document_id = ${source.quizId}`;
    const completedCalls = provider.calls;
    const duplicate = await generate(familyA, source, personalInput.generationId);
    assert.equal(duplicate.duplicate, true);
    assert.equal(duplicate.quiz.quizId, personalRevision.quiz.quizId);
    assert.deepEqual(duplicate.quiz.revisionOf, personalRevision.quiz.revisionOf);
    assert.equal(provider.calls, completedCalls);
  });

  await t.test("l’altération d’une source personnelle et les doublons exacts sont refusés", async () => {
    const intactSource = await publishPersonalQuiz(familyA.runtime, familyA.profileId, `m179-integrity-${suffix}`, 2);
    await sql`
      update flamquiz.profile_documents set payload = jsonb_set(payload, '{title}', '"Fixture altérée"')
      where family_id = ${familyA.familyId} and profile_id = ${familyA.profileId}
        and document_id = ${`m179-integrity-${suffix}`}
    `;
    const calls = provider.calls;
    await assert.rejects(() => generate(familyA,
      { quizId: `m179-integrity-${suffix}`, quizVersion: intactSource.quizVersion },
      `m179-integrity-revision-${suffix}`),
    error => error.status === 409 && error.code === "AI_REVISION_SOURCE_INVALID");
    assert.equal(provider.calls, calls);
    provider.mode = "duplicate";
    await assert.rejects(() => generate(familyA,
      { quizId: official.quizId, quizVersion: official.quizVersion },
      `m179-duplicate-${suffix}`),
    error => error.code === "AI_QUIZ_INVALID");
    assert.equal(provider.calls, calls + 1);
    provider.mode = "ok";
  });

  await t.test("une sortie interactive est refusée et une source officielle produit une révision privée traçable", async () => {
    provider.mode = "interactive";
    await assert.rejects(() => generate(familyA, official, `m179-interactive-${suffix}`),
      error => error.code === "AI_QUIZ_INVALID");
    provider.mode = "ok";
    officialInput = { source: official, generationId: `m179-official-revision-${suffix}` };
    const calls = provider.calls;
    officialRevision = await generate(familyA, official, officialInput.generationId);
    assert.equal(provider.calls, calls + 1);
    assert.notEqual(officialRevision.quiz.quizId, official.quizId);
    assert.equal(officialRevision.quiz.quizType, "revision");
    assert.equal(officialRevision.quiz.lessonId, M179_LESSON_ID);
    assert.deepEqual(officialRevision.quiz.revisionOf, {
      quizId: official.quizId,
      quizVersion: official.quizVersion,
      sourceScope: "official"
    });
    assert.ok(officialRevision.quiz.questions.every(question => question.contentClassification.level === "SIMPLE"
      && question.media === undefined && question.interaction === undefined));
    const content = provider.lastBody.messages[1].content;
    assert.equal(content.length, 1);
    assert.equal(content[0].type, "text");
    assert.match(content[0].text, /TEST SYNTHÉTIQUE M179/);
    assert.doesNotMatch(content[0].text, /data:image/);
    const rows = await sql`
      select family_id, profile_id, quiz_type, lesson_id from flamquiz.quiz_versions
      where quiz_id = ${officialRevision.quiz.quizId}
    `;
    assert.equal(rows.length, 1);
    assert.equal(rows[0].family_id, familyA.familyId);
    assert.equal(rows[0].profile_id, familyA.profileId);
    assert.equal(rows[0].quiz_type, "revision");
    assert.equal(rows[0].lesson_id, M179_LESSON_ID);
  });

  await t.test("les tentatives de révision ne changent ni l’historique source, ni la maîtrise, ni les récompenses", async () => {
    await completeVariant(familyA.runtime, familyA.profileId, official, `m179-source-${suffix}`);
    const before = await familyA.runtime.getProfileSnapshot(familyA.profileId, "m153");
    const sourceHistory = before.snapshot.data.history.find(entry => entry.quizId === official.quizId);
    const sourceLesson = before.snapshot.data.progression.lessons.find(lesson => lesson.lessonId === M179_LESSON_ID);
    assert.equal(sourceLesson.attempts, 1);
    const first = await completeGenerated(familyA, officialRevision.quiz, `m179-revision-fail-${suffix}`, false);
    assert.equal(first.outcome.stars, 0);
    assert.equal(first.outcome.newRecord, false);
    const second = await completeGenerated(familyA, officialRevision.quiz, `m179-revision-success-${suffix}`, true);
    assert.equal(second.outcome.stars, 0);
    assert.equal(second.outcome.newRecord, false, "une révision ne crée pas un record de récompense");
    const after = await familyA.runtime.getProfileSnapshot(familyA.profileId, "m153");
    assert.deepEqual(after.snapshot.data.history.find(entry => entry.attemptId === sourceHistory.attemptId), sourceHistory);
    const lesson = after.snapshot.data.progression.lessons.find(entry => entry.lessonId === M179_LESSON_ID);
    assert.equal(lesson.attempts, sourceLesson.attempts);
    assert.equal(lesson.currentBest, sourceLesson.currentBest);
    assert.equal(lesson.everBest, sourceLesson.everBest);
    assert.equal(lesson.mastered, false);
    assert.equal(after.snapshot.data.progression.metrics.stars, before.snapshot.data.progression.metrics.stars);
    assert.deepEqual(after.snapshot.data.progression.badges, before.snapshot.data.progression.badges);
    assert.deepEqual(after.snapshot.data.progression.eligibleBadges, before.snapshot.data.progression.eligibleBadges);
    assert.equal(after.snapshot.data.projection.starsTotal, before.snapshot.data.projection.starsTotal);
    const revisionRewards = after.snapshot.data.rewardEvents.filter(event => event.quizId === officialRevision.quiz.quizId);
    assert.equal(revisionRewards.length, 2);
    assert.ok(revisionRewards.every(event => event.stars === 0 && event.newRecord === false && event.recordBonus === false));
  });

  await t.test("la révocation interdit une nouvelle génération mais pas la restitution idempotente ni l’historique", async () => {
    const before = await familyA.runtime.getProfileSnapshot(familyA.profileId, "m153");
    await familyB.runtime.reviewCuratorQuestion(submissionId, {
      sourceQuestionId: "q1",
      decision: "revoked",
      reason: "Révocation technique de la fixture M179 après génération.",
      pedagogicalNote: "La variante synthétique entière doit être retirée."
    });
    assert.ok(!(await authorisedQuizzes(familyA.runtime, familyA.profileId)).some(quiz => quiz.quizId === official.quizId));
    const calls = provider.calls;
    await assert.rejects(() => generate(familyA, official, `m179-after-revocation-${suffix}`),
      error => error.status === 404 && error.code === "AI_REVISION_SOURCE_NOT_FOUND");
    assert.equal(provider.calls, calls);
    const duplicate = await generate(familyA, official, officialInput.generationId);
    assert.equal(duplicate.duplicate, true);
    assert.equal(duplicate.quiz.quizId, officialRevision.quiz.quizId);
    assert.equal(provider.calls, calls);
    const after = await familyA.runtime.getProfileSnapshot(familyA.profileId, "m153");
    assert.deepEqual(after.snapshot.data, before.snapshot.data);
  });

  await t.test("une interruption est réconciliée puis reprise avec la même clé, sans double appel à la restitution", async () => {
    const retrySource = await publishPersonalQuiz(familyA.runtime, familyA.profileId, `m179-retry-${suffix}`, 2);
    const source = { quizId: `m179-retry-${suffix}`, quizVersion: retrySource.quizVersion };
    const generationId = `m179-interrupted-${suffix}`;
    const input = {
      profileId: familyA.profileId,
      prompt: "Reprise interruptible de la fixture M179.",
      revisionOf: source,
      generationId
    };
    provider.mode = "hang";
    const controller = new AbortController();
    const pending = familyA.runtime.generateQuiz({ ...input, signal: controller.signal });
    const deadline = Date.now() + 5000;
    while (provider.mode === "hang" && Date.now() < deadline) {
      const row = await generationRow(familyA, generationId);
      if (row?.status === "running") break;
      await new Promise(resolve => setTimeout(resolve, 25));
    }
    controller.abort();
    await assert.rejects(() => pending);
    await waitForGenerationStatus(familyA, generationId, "outcome_unknown");
    const interruptedCalls = provider.calls;
    await app.reconcileAiGenerations();
    await waitForGenerationStatus(familyA, generationId, "failed_retryable");
    provider.mode = "ok";
    const retried = await familyA.runtime.generateQuiz(input);
    assert.equal(retried.generation.status, "completed");
    assert.equal(retried.generation.attemptCount, 2);
    assert.equal(provider.calls, interruptedCalls + 1);
    const completedCalls = provider.calls;
    const duplicate = await familyA.runtime.generateQuiz(input);
    assert.equal(duplicate.duplicate, true);
    assert.equal(duplicate.quiz.quizId, retried.quiz.quizId);
    assert.equal(provider.calls, completedCalls);
  });
});

import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createApp } from "../../backend/src/app.js";
import { createDatabase } from "../../backend/src/db.js";
import {
  envValue, createParent, makeRuntime, requestHeaders,
  authorisedQuizzes, completeVariant, seedRootRegistrar, PASSWORD
} from "./catalogue-helpers.js";
import {
  M177_LESSON_ID, M177_SYNTHETIC_MARKER,
  createM177SyntheticSubmission, createM177SyntheticEvidence
} from "../fixtures/m177/synthetic-quiz.js";

const SUPABASE_URL = envValue("SUPABASE_URL", "API_URL").replace(/\/$/, "");
const SERVICE_KEY = envValue("SUPABASE_SERVICE_ROLE_KEY", "SERVICE_ROLE_KEY", "SECRET_KEY");
const ANON_KEY = envValue("SUPABASE_ANON_KEY", "SUPABASE_PUBLISHABLE_KEY", "ANON_KEY");
const DATABASE_URL = envValue("DATABASE_URL", "DB_URL");
const PEPPER = process.env.PIN_PEPPER || "m177-local-test-pepper-0123456789";

assert.ok(SUPABASE_URL && SERVICE_KEY && ANON_KEY && DATABASE_URL, "environnement L3 M177 incomplet");
for (const [name, value] of [["SUPABASE_URL", SUPABASE_URL], ["DATABASE_URL", DATABASE_URL]]) {
  assert.ok(/127\.0\.0\.1|localhost|::1/.test(value), `${name} doit être loopback`);
}

const sql = createDatabase(DATABASE_URL);
let app;
let baseUrl;

test.before(async () => {
  app = createApp({ sql, supabaseUrl: SUPABASE_URL, serviceRoleKey: SERVICE_KEY, pinPepper: PEPPER, allowedOrigins: [] });
  await new Promise(resolve => app.server.listen(0, "127.0.0.1", resolve));
  baseUrl = `http://127.0.0.1:${app.server.address().port}`;
});

test.after(async () => {
  await new Promise(resolve => app.server.close(resolve));
  await sql.end();
});

function runtime() {
  return makeRuntime({ baseUrl, supabaseUrl: SUPABASE_URL, anonKey: ANON_KEY });
}

async function principalFor(currentRuntime, profileId) {
  return await app.authenticator.authorize({ headers: await requestHeaders(currentRuntime) }, profileId);
}

async function createFamilyRuntime(label, suffix) {
  const email = `m177-${label}-${suffix}@example.test`;
  await createParent(SUPABASE_URL, SERVICE_KEY, email);
  const currentRuntime = runtime();
  await currentRuntime.signIn(email, PASSWORD);
  await currentRuntime.enrollDevice(`l3-m177-${label}-${suffix}`);
  const family = await currentRuntime.createFamily(`Famille synthèse M177 ${label}`);
  const profile = await currentRuntime.createProfile(`Profil synthèse ${label}`, family.snapshot.revision, "6e");
  const profileId = profile.profile.profile_id;
  const principal = await principalFor(currentRuntime, profileId);
  return { runtime: currentRuntime, email, familyId: family.family.family_id, profileId, principal };
}

async function officialFor(current, variant) {
  const quizzes = await authorisedQuizzes(current.runtime, current.profileId);
  return quizzes.find(quiz => quiz.quizId === variant.quizId && quiz.quizVersion === variant.quizVersion);
}

async function historyAndProgression(current, quizId) {
  const response = await current.runtime.getProfileSnapshot(current.profileId, "m153");
  const snapshot = response.snapshot;
  return {
    revision: snapshot.revision,
    data: snapshot.data,
    history: snapshot.data.history.filter(entry => entry.quizId === quizId),
    lesson: snapshot.data.progression.lessons.find(entry => entry.lessonId === M177_LESSON_ID)
  };
}

test("M177 — contrat réel, fixture synthétique isolée, deux familles et révocation", async t => {
  const suffix = Date.now();
  const rootRegistrarId = `root-m177-${suffix}`;
  const editorialKey = `m177-synthetic-do-not-publish-${suffix}`;
  let familyA;
  let familyB;
  let submission;
  let variant;
  let aiBaseline;
  let realCandidate;

  await t.test("le candidat réel reste pendant et seule la fixture synthétique est soumise", async () => {
    realCandidate = JSON.parse(await readFile(new URL("../../reports/m177/solides-volumes.m177.candidate.json", import.meta.url), "utf8"));
    assert.equal(realCandidate.status, "pending_human_review");
    assert.equal(realCandidate.proposedQuestions.length, 7);
    assert.ok(realCandidate.proposedQuestions.every(question => question.status === "pending_human_review"
      && question.humanReview.decision === null && question.rights.rightsConfirmed === false));
    assert.equal(realCandidate.excludedQuestions.length, 1);
    assert.equal(realCandidate.excludedQuestions[0].questionId, "m177-solides-q07");
    assert.equal(realCandidate.publication.submittedToCurator, false);
    assert.equal(realCandidate.publication.officiallyPublished, false);
    assert.equal(realCandidate.rights.rightsConfirmed, false);
    const realSubmissions = await sql`select 1 from flamquiz.catalogue_submissions where editorial_key = ${realCandidate.editorialKey}`;
    assert.equal(realSubmissions.length, 0);

    familyA = await createFamilyRuntime("a", suffix);
    familyB = await createFamilyRuntime("b", suffix);
    aiBaseline = (await sql`select count(*)::int as count from flamquiz.ai_generations`)[0].count;
    await seedRootRegistrar(sql, familyA.principal, rootRegistrarId);
    const registration = await familyA.runtime.registerCuratorRegistrar({
      email: familyB.email,
      displayName: "Validateur technique synthétique M177 B",
      permissions: ["validate_human", "revoke", "administer"],
      reason: "Revue indépendante de la fixture synthétique dans la stack jetable M177."
    });
    assert.ok(registration.registrar.registrarId);

    const incomplete = createM177SyntheticSubmission(`m177-incomplete-${suffix}`);
    incomplete.payload.questions[0].sourceRefs = [];
    await assert.rejects(() => familyA.runtime.submitCuratorContribution(incomplete), error => error?.status === 400
      && error?.code === "CATALOGUE_QUESTIONS_INVALID");

    const input = createM177SyntheticSubmission(editorialKey);
    assert.ok(input.payload.title.startsWith(M177_SYNTHETIC_MARKER));
    assert.equal(JSON.stringify(input).includes("m177-solides-q"), false);
    const response = await familyA.runtime.submitCuratorContribution(input);
    submission = response.contribution;
    assert.equal(submission.status, "pending");
    assert.equal(submission.publishedQuizId, null);
    assert.equal(submission.payload.pedagogicalContractVersion, 1);
    assert.deepEqual(submission.payload.questions[0].media, input.payload.questions[0].media);
    assert.deepEqual(submission.payload.questions[0].transferCheck, input.payload.questions[0].transferCheck);
    const authorizations = await sql`select 1 from flamquiz.catalogue_quiz_authorizations where editorial_key = ${editorialKey}`;
    assert.equal(authorizations.length, 0, "la soumission ne publie rien automatiquement");
  });

  await t.test("la revue indépendante préserve le contrat dans une version officielle synthétique partagée", async () => {
    for (const sourceQuestionId of ["q1", "q2"]) {
      const response = await familyB.runtime.reviewCuratorQuestion(submission.submissionId, {
        sourceQuestionId,
        decision: "approved",
        method: "human",
        evidence: createM177SyntheticEvidence(),
        pedagogicalNote: "Revue technique de la fixture synthétique uniquement ; aucune validation du candidat réel."
      });
      assert.equal(response.contribution.reviews.filter(review => review.sourceQuestionId === sourceQuestionId).at(-1).status, "approved");
    }
    const published = await familyB.runtime.publishCuratorContribution(submission.submissionId, "PUBLIER");
    assert.equal(published.duplicate, false);
    variant = published.quiz;
    assert.equal(variant.lessonId, M177_LESSON_ID);
    assert.equal(variant.contentScope, "official");
    assert.equal(variant.pedagogicalContractVersion, 1);
    assert.equal(variant.questions.length, 2);
    assert.deepEqual(variant.questions[0].media, submission.payload.questions[0].media);
    assert.deepEqual(variant.questions[0].feedbackByChoice, submission.payload.questions[0].feedbackByChoice);
    assert.deepEqual(variant.questions[0].transferCheck, submission.payload.questions[0].transferCheck);
    assert.ok(variant.title.startsWith(M177_SYNTHETIC_MARKER));

    const officialA = await officialFor(familyA, variant);
    const officialB = await officialFor(familyB, variant);
    assert.deepEqual(officialA, variant);
    assert.deepEqual(officialB, variant);
    assert.equal(officialA.quizVersion, officialB.quizVersion);
    for (const quiz of [officialA, officialB]) {
      for (const key of ["familyId", "profileId", "registrarId", "contributionId", "contributorAccountId", "sourceQuizId", "sourceQuizVersion", "editorialKey"]) {
        assert.equal(Object.hasOwn(quiz, key), false, key);
      }
    }
  });

  await t.test("une altération du média en base est refusée par l’immuabilité et la version reste intacte", async () => {
    const rows = await sql`select payload from flamquiz.catalogue_quiz_authorizations
      where quiz_id = ${variant.quizId} and quiz_version = ${variant.quizVersion}`;
    assert.equal(rows.length, 1);
    const altered = structuredClone(rows[0].payload);
    altered.questions[0].media[0].sha256 = "0".repeat(64);
    await assert.rejects(() => sql`update flamquiz.catalogue_quiz_authorizations set payload = ${sql.json(altered)}
      where quiz_id = ${variant.quizId} and quiz_version = ${variant.quizVersion}`,
    error => error?.code === "P0001" && /immutable/.test(error?.message));
    assert.deepEqual(await officialFor(familyA, variant), variant);
    assert.deepEqual(await officialFor(familyB, variant), variant);
  });

  await t.test("les tentatives notées excluent le transfert et restent privées entre familles", async () => {
    const bBefore = await historyAndProgression(familyB, variant.quizId);
    await completeVariant(familyA.runtime, familyA.profileId, variant, `m177-a-${suffix}`);
    const aAfter = await historyAndProgression(familyA, variant.quizId);
    const bAfter = await historyAndProgression(familyB, variant.quizId);
    assert.equal(aAfter.history.length, 1);
    assert.equal(aAfter.lesson.attempts, 1);
    assert.equal(bAfter.revision, bBefore.revision);
    assert.deepEqual(bAfter.data, bBefore.data);
    const attempts = await sql`select family_id, profile_id, outcome, status from flamquiz.attempts where quiz_id = ${variant.quizId}`;
    assert.equal(attempts.length, 1);
    assert.equal(attempts[0].family_id, familyA.familyId);
    assert.equal(attempts[0].profile_id, familyA.profileId);
    assert.equal(attempts[0].status, "completed");
    assert.equal(Number(attempts[0].outcome.maxScore), 2);
    assert.equal(JSON.stringify(attempts[0].outcome).includes("transfer"), false);
    await assert.rejects(() => familyA.runtime.getProfileSnapshot(familyB.profileId, "m153"), error => error?.status === 403);
  });

  await t.test("la révocation d’une question masque média et quiz pour les deux familles sans effacer l’historique", async () => {
    const before = await historyAndProgression(familyA, variant.quizId);
    const revoked = await familyB.runtime.reviewCuratorQuestion(submission.submissionId, {
      sourceQuestionId: "q1",
      decision: "revoked",
      reason: "Révocation technique de la fixture synthétique M177.",
      pedagogicalNote: "La variante synthétique entière doit devenir indisponible selon M173."
    });
    assert.equal(revoked.contribution.status, "revoked");
    assert.equal(await officialFor(familyA, variant), undefined);
    assert.equal(await officialFor(familyB, variant), undefined);
    const after = await historyAndProgression(familyA, variant.quizId);
    assert.equal(after.revision, before.revision);
    assert.deepEqual(after.data, before.data);
    assert.equal(after.history.length, 1);
    assert.equal((await sql`select 1 from flamquiz.attempts where quiz_id = ${variant.quizId}`).length, 1);
    assert.equal((await sql`select count(*)::int as count from flamquiz.ai_generations`)[0].count, aiBaseline);
  });
});

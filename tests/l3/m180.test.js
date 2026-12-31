import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, webcrypto } from "node:crypto";
import { createApp } from "../../backend/src/app.js";
import { createDatabase } from "../../backend/src/db.js";
import { createRevisionOfflineSigner } from "../../backend/src/revision-offline.js";
import { createChildQuiz } from "../../runtime/src/pedagogical-media.js";
import { verifyRevisionResolution } from "../../runtime/src/revision-offline.js";
import {
  envValue, createParent, makeRuntime, seedRootRegistrar, PASSWORD
} from "./catalogue-helpers.js";
import {
  M180_LESSON_ID, M180_QUESTION_VERSION, M180_SOURCE_QUESTION_ID, M180_RESOURCE_QUESTION_ID,
  M180_NOTION_ID, M180_COMPETENCY_ID,
  createM180ResourcePayload, createM180SourcePayload, createM180PersonalSourcePayload,
  createM180Submission, createM180Evidence
} from "../fixtures/m180/synthetic-quiz.js";

const SUPABASE_URL = envValue("SUPABASE_URL", "API_URL").replace(/\/$/, "");
const SERVICE_KEY = envValue("SUPABASE_SERVICE_ROLE_KEY", "SERVICE_ROLE_KEY", "SECRET_KEY");
const ANON_KEY = envValue("SUPABASE_PUBLISHABLE_KEY", "SUPABASE_ANON_KEY", "ANON_KEY", "PUBLISHABLE_KEY");
const DATABASE_URL = envValue("DATABASE_URL", "DB_URL");
const PEPPER = process.env.PIN_PEPPER || "m180-local-test-pepper-0123456789";
const TTL_MS = 60 * 60 * 1000;

assert.ok(SUPABASE_URL && SERVICE_KEY && ANON_KEY && DATABASE_URL, "environnement L3 M180 incomplet");
for (const [name, value] of [["SUPABASE_URL", SUPABASE_URL], ["DATABASE_URL", DATABASE_URL]]) {
  assert.ok(/127\.0\.0\.1|localhost|::1/.test(value), `${name} doit être loopback`);
}

const pair = generateKeyPairSync("ed25519");
const privateKey = pair.privateKey.export({ format: "der", type: "pkcs8" }).toString("base64url");
const publicKey = pair.publicKey.export({ format: "der", type: "spki" }).toString("base64url");
let currentTime = new Date();
let providerCalls = 0;
const providerTrap = async (url, options) => {
  if (String(url).includes("127.0.0.1:9")) {
    providerCalls += 1;
    throw new Error("AI provider trap M180");
  }
  return await fetch(url, options);
};
const signer = createRevisionOfflineSigner({ privateKey, ttlMs: TTL_MS, now: () => currentTime });
const sql = createDatabase(DATABASE_URL);
let app;
let baseUrl;
let aiBaseline;

test.before(async () => {
  app = createApp({
    sql,
    supabaseUrl: SUPABASE_URL,
    serviceRoleKey: SERVICE_KEY,
    pinPepper: PEPPER,
    fetchImpl: providerTrap,
    aiConfig: {
      provider: "openai",
      apiKey: "m180-provider-must-not-be-used",
      model: "m180-provider-must-not-be-used",
      baseUrl: "http://127.0.0.1:9/v1/chat/completions"
    },
    revisionOfflineSigner: signer,
    revisionNow: () => currentTime
  });
  await new Promise(resolve => app.server.listen(0, "127.0.0.1", resolve));
  baseUrl = `http://127.0.0.1:${app.server.address().port}`;
  aiBaseline = await aiState();
});

test.after(async () => {
  await new Promise(resolve => app.server.close(resolve));
  await sql.end();
});

async function aiState() {
  const generations = await sql`select count(*)::int as count from flamquiz.ai_generations`;
  const usage = await sql`select coalesce(sum(debited_units), 0)::int as debited from flamquiz.profile_ai_usage`;
  return { generations: generations[0].count, debited: usage[0].debited, providerCalls };
}

async function assertNoAi(baseline = aiBaseline) {
  assert.deepEqual(await aiState(), baseline);
}

async function createFamily(label, suffix) {
  const email = `m180-${label}-${suffix}@example.test`;
  await createParent(SUPABASE_URL, SERVICE_KEY, email);
  const runtime = makeRuntime({
    baseUrl,
    supabaseUrl: SUPABASE_URL,
    anonKey: ANON_KEY,
    revisionResources: { publicKey }
  });
  await runtime.signIn(email, PASSWORD);
  await runtime.enrollDevice(`l3-m180-${label}-${suffix}`);
  const family = await runtime.createFamily(`Famille fixture M180 ${label}`);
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

async function reviewAndPublish(contributor, validator, payload, editorialKey, questionCount) {
  const submitted = await contributor.runtime.submitCuratorContribution(createM180Submission(
    payload,
    editorialKey,
    "Fixture synthétique M180 uniquement ; aucune validation du contenu réel."
  ));
  const submissionId = submitted.contribution.submissionId;
  assert.equal(submitted.contribution.status, "pending");
  for (let index = 1; index <= questionCount; index += 1) {
    await validator.runtime.reviewCuratorQuestion(submissionId, {
      sourceQuestionId: `q${index}`,
      decision: "approved",
      method: "human",
      evidence: createM180Evidence(),
      pedagogicalNote: "Revue technique de fixture synthétique M180 dans la stack jetable."
    });
  }
  const published = await validator.runtime.publishCuratorContribution(submissionId, "PUBLIER");
  return { quiz: published.quiz, submissionId };
}

async function publishPersonal(runtime, profileId, payload) {
  const quizId = payload.quizId || payload.id;
  const published = await runtime.publishQuizVersion(profileId, {
    quizId,
    chapterId: "geometrie-et-mesures",
    title: payload.title,
    subject: "Maths",
    level: "6e",
    lessonId: M180_LESSON_ID,
    quizType: "training",
    questions: payload.questions.map((question, index) => ({
      id: `q${index + 1}`,
      choices: question.choiceIds.map(id => ({ id })),
      correctChoiceId: question.choiceIds[question.answer],
      contentClassification: question.contentClassification
    }))
  });
  const quizVersion = published.quiz.quizVersion;
  const document = { ...payload, id: quizId, quizId, quizVersion, profileId };
  await runtime.putProfileDocument(profileId, quizId, document, 0);
  return document;
}

function requestFor(source, questionId = M180_SOURCE_QUESTION_ID) {
  return {
    source: { quizId: source.quizId, quizVersion: source.quizVersion },
    questionId,
    questionVersion: M180_QUESTION_VERSION
  };
}

async function resolve(current, source, questionId = M180_SOURCE_QUESTION_ID) {
  return await current.runtime.resolveRevisionResource(current.profileId, requestFor(source, questionId));
}

async function verify(current, resolution, now = currentTime) {
  return await verifyRevisionResolution(resolution, {
    profileId: current.profileId,
    publicKey,
    now,
    cryptoPort: webcrypto,
    requireAuthorization: true
  });
}

async function complete(current, quiz, prefix, correct = false) {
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

test("M180 — ressources préproduites réelles, signées et sans IA", async t => {
  const suffix = Date.now();
  const familyA = await createFamily("a", suffix);
  const familyB = await createFamily("b", suffix);
  const familyASnapshot = await familyA.runtime.getFamilySnapshot();
  const second = await familyA.runtime.createProfile("Profil A2 M180", familyASnapshot.snapshot.revision, "6e");
  const otherProfileA = { ...familyA, profileId: second.profile.profile_id };
  let resourcePublication;
  let sourcePublication;
  let officialResolution;
  let personalSource;
  let personalResolution;

  await t.test("la ressource puis la source traversent M174 avec leurs liens et versions immuables", async () => {
    await seedRootRegistrar(sql, familyA.principal, `root-m180-${suffix}`);
    await familyA.runtime.registerCuratorRegistrar({
      email: familyB.email,
      displayName: "Curateur technique synthétique M180 B",
      permissions: ["contribute", "validate_human", "revoke", "administer"],
      reason: "Fixture M180 exclusivement jetable."
    });
    resourcePublication = await reviewAndPublish(
      familyA, familyB, createM180ResourcePayload(), `m180-resource-${suffix}`, 1
    );
    sourcePublication = await reviewAndPublish(
      familyA,
      familyB,
      createM180SourcePayload(resourcePublication.quiz),
      `m180-source-${suffix}`,
      2
    );
    assert.equal(sourcePublication.quiz.revisionResourceContractVersion, 1);
    assert.equal(sourcePublication.quiz.revisionLinks[0].resource.quizId, resourcePublication.quiz.quizId);
    assert.equal(sourcePublication.quiz.revisionLinks[0].resource.quizVersion, resourcePublication.quiz.quizVersion);
    await assertNoAi();
  });

  await t.test("la résolution officielle est signée, complète, idempotente et sans appel IA ni quota", async () => {
    const beforeDocuments = await sql`select count(*)::int as count from flamquiz.profile_documents`;
    const first = await resolve(familyA, sourcePublication.quiz);
    officialResolution = first.resolution;
    assert.equal(first.duplicate, false);
    assert.equal(officialResolution.status, "available");
    assert.equal(officialResolution.link.notionId, M180_NOTION_ID);
    assert.equal(officialResolution.link.competencyId, M180_COMPETENCY_ID);
    assert.equal(officialResolution.resource.questions[0].questionId, M180_RESOURCE_QUESTION_ID);
    assert.ok(officialResolution.resource.questions[0].feedbackByChoice);
    assert.ok(officialResolution.resource.questions[0].transferCheck);
    assert.equal(officialResolution.revisionQuiz.quizType, "revision");
    assert.equal(officialResolution.revisionQuiz.lessonId, null);
    assert.equal(officialResolution.revisionQuiz.profileId, familyA.profileId);
    assert.equal(officialResolution.offlineAuthorization.algorithm, "Ed25519");
    const verified = await verify(familyA, officialResolution);
    assert.equal(verified.status, "valid", JSON.stringify(verified));
    assert.equal(verified.offline, true);
    const child = createChildQuiz(officialResolution.revisionQuiz);
    assert.equal(child.questions[0].transferCheck, undefined);
    assert.equal(child.questions[0].hasTransferCheck, true);
    assert.ok(child.questions[0].transferCheckId);
    const secondResolution = await resolve(familyA, sourcePublication.quiz);
    assert.equal(secondResolution.duplicate, true);
    assert.equal(secondResolution.resolution.revisionQuiz.quizId, officialResolution.revisionQuiz.quizId);
    assert.equal(secondResolution.resolution.revisionQuiz.quizVersion, officialResolution.revisionQuiz.quizVersion);
    const afterDocuments = await sql`select count(*)::int as count from flamquiz.profile_documents`;
    assert.equal(afterDocuments[0].count, beforeDocuments[0].count + 1);
    await assertNoAi();
  });

  await t.test("une question sans ressource retourne unavailable sans écriture pédagogique ni faux succès", async () => {
    const beforeDocuments = await sql`select count(*)::int as count from flamquiz.profile_documents`;
    const beforeAttempts = await sql`select count(*)::int as count from flamquiz.attempts`;
    const result = await resolve(familyA, sourcePublication.quiz, "m180-source-q2");
    assert.equal(result.resolution.status, "unavailable");
    assert.equal(result.resolution.reason, "no_linked_resource");
    assert.equal(result.resolution.revisionQuiz, undefined);
    assert.equal((await sql`select count(*)::int as count from flamquiz.profile_documents`)[0].count, beforeDocuments[0].count);
    assert.equal((await sql`select count(*)::int as count from flamquiz.attempts`)[0].count, beforeAttempts[0].count);
    await assertNoAi();
  });

  await t.test("la révision terminée conserve le source, la première erreur et aucune récompense", async () => {
    await complete(familyA, sourcePublication.quiz, `m180-source-${suffix}`, false);
    const before = await familyA.runtime.getProfileSnapshot(familyA.profileId, "m153");
    const result = await complete(familyA, officialResolution.revisionQuiz, `m180-revision-${suffix}`, false);
    assert.equal(Number(result.outcome.earnedPoints), 0);
    assert.equal(Number(result.outcome.maxScore), 1);
    assert.equal(Number(result.outcome.stars), 0);
    assert.equal(result.outcome.newRecord, false);
    const after = await familyA.runtime.getProfileSnapshot(familyA.profileId, "m153");
    const sourceId = sourcePublication.quiz.quizId;
    assert.deepEqual(
      after.snapshot.data.history.filter(item => item.quizId === sourceId),
      before.snapshot.data.history.filter(item => item.quizId === sourceId)
    );
    const beforeLesson = before.snapshot.data.progression.lessons.find(lesson => lesson.lessonId === M180_LESSON_ID);
    const afterLesson = after.snapshot.data.progression.lessons.find(lesson => lesson.lessonId === M180_LESSON_ID);
    assert.equal(afterLesson.attempts, beforeLesson.attempts);
    assert.equal(afterLesson.currentBest, beforeLesson.currentBest);
    assert.equal(afterLesson.everBest, beforeLesson.everBest);
    assert.equal(after.snapshot.data.progression.metrics.stars, before.snapshot.data.progression.metrics.stars);
    assert.deepEqual(after.snapshot.data.progression.badges, before.snapshot.data.progression.badges);
    const attempts = await sql`
      select outcome from flamquiz.attempts
      where family_id = ${familyA.familyId} and profile_id = ${familyA.profileId}
        and quiz_id = ${officialResolution.revisionQuiz.quizId}
    `;
    assert.equal(attempts.length, 1);
    assert.equal(Number(attempts[0].outcome.earnedPoints), 0);
    await assertNoAi();
  });

  await t.test("les autorisations signées refusent cache seul, expiration, altération et autre profil", async () => {
    const clone = value => JSON.parse(JSON.stringify(value));
    const withoutGrant = clone(officialResolution);
    withoutGrant.offlineAuthorization = null;
    assert.equal((await verify(familyA, withoutGrant)).status, "unauthorized");
    assert.equal((await verify(familyA, officialResolution, new Date(currentTime.getTime() + TTL_MS + 1))).status, "expired");
    const altered = clone(officialResolution);
    altered.revisionQuiz.questions[0].q = "Contenu altéré";
    assert.equal((await verify(familyA, altered)).status, "invalid");
    const alteredVersion = clone(officialResolution);
    alteredVersion.revisionQuiz.quizVersion = "v-modified";
    assert.equal((await verify(familyA, alteredVersion)).status, "invalid");
    assert.equal((await verify(otherProfileA, officialResolution)).status, "invalid");
    assert.equal((await verify(familyB, officialResolution)).status, "invalid");
    await assertNoAi();
  });

  await t.test("les sources et ressources personnelles restent dans leur profil et leurs documents sont immuables", async () => {
    const personalResource = await publishPersonal(familyA.runtime, familyA.profileId, {
      ...createM180ResourcePayload(),
      id: `m180-personal-resource-${suffix}`,
      quizId: `m180-personal-resource-${suffix}`,
      title: "TEST M180 — ressource personnelle"
    });
    personalSource = await publishPersonal(familyA.runtime, familyA.profileId,
      createM180PersonalSourcePayload({
        quizId: `m180-personal-source-${suffix}`,
        quizVersion: "v-pending",
        profileId: familyA.profileId,
        resourceIdentity: personalResource,
        resourceScope: "personal"
      })
    );
    const result = await resolve(familyA, personalSource);
    personalResolution = result.resolution;
    assert.equal(personalResolution.status, "available");
    assert.equal(personalResolution.source.sourceScope, "personal");
    assert.equal(personalResolution.resource.scope, "personal");
    assert.equal((await verify(familyA, personalResolution)).status, "valid");
    await assert.rejects(() => resolve(familyB, personalSource),
      error => error.status === 404 && error.code === "REVISION_SOURCE_NOT_FOUND");
    await assert.rejects(() => resolve(otherProfileA, personalSource),
      error => error.status === 404 && error.code === "REVISION_SOURCE_NOT_FOUND");
    const documents = await familyA.runtime.getProfileDocuments(familyA.profileId);
    const stored = documents.documents.find(document => document.id === personalSource.quizId);
    const altered = {
      ...stored.payload,
      revisionLinks: stored.payload.revisionLinks.map(link => ({ ...link, explanation: "Modification interdite" }))
    };
    await assert.rejects(() => familyA.runtime.putProfileDocument(
      familyA.profileId, personalSource.quizId, altered, stored.revision
    ), error => error.status === 409 && error.code === "REVISION_DOCUMENT_IMMUTABLE");
    assert.ok(!(await familyB.runtime.getProfileDocuments(familyB.profileId)).documents
      .some(document => document.id === personalResolution.revisionQuiz.quizId));
    assert.ok(!(await familyA.runtime.getProfileDocuments(otherProfileA.profileId)).documents
      .some(document => document.id === personalResolution.revisionQuiz.quizId));
    await assertNoAi();
  });

  await t.test("la révocation ressource bloque toute nouvelle résolution sans effacer l'historique", async () => {
    await familyB.runtime.reviewCuratorQuestion(resourcePublication.submissionId, {
      sourceQuestionId: "q1",
      decision: "revoked",
      reason: "Révocation technique de la ressource synthétique M180.",
      pedagogicalNote: "La résolution officielle doit être refusée."
    });
    await assert.rejects(() => resolve(familyA, sourcePublication.quiz),
      error => error.status === 403 && error.code === "REVISION_RESOURCE_NOT_AUTHORIZED");
    const attempts = await sql`
      select attempt_id from flamquiz.attempts
      where family_id = ${familyA.familyId} and profile_id = ${familyA.profileId}
        and quiz_id = ${officialResolution.revisionQuiz.quizId}
    `;
    assert.equal(attempts.length, 1);
    assert.equal((await verify(familyA, officialResolution)).status, "valid");
    await assertNoAi();
  });

  await t.test("la source synthétique est révoquée à la fin pour laisser le catalogue jetable propre", async () => {
    await familyB.runtime.reviewCuratorQuestion(sourcePublication.submissionId, {
      sourceQuestionId: "q1",
      decision: "revoked",
      reason: "Nettoyage de la source synthétique M180 en fin de stack jetable.",
      pedagogicalNote: "Aucune source M180 ne doit rester visible pour les suites suivantes."
    });
    await assert.rejects(() => resolve(familyA, sourcePublication.quiz),
      error => error.status === 403 && error.code === "REVISION_SOURCE_NOT_AUTHORIZED");
    const attempts = await sql`
      select attempt_id from flamquiz.attempts
      where family_id = ${familyA.familyId} and profile_id = ${familyA.profileId}
        and quiz_id = ${officialResolution.revisionQuiz.quizId}
    `;
    assert.equal(attempts.length, 1);
    await assertNoAi();
  });
});

import test from "node:test";
import assert from "node:assert/strict";
import { createHash, generateKeyPairSync, webcrypto } from "node:crypto";
import { createApp } from "../../backend/src/app.js";
import { createDatabase } from "../../backend/src/db.js";
import { LESSON_CATALOGUE } from "../../backend/src/lesson-catalogue.js";
import { publicRevisionKeyring } from "../../runtime/src/revision-keyring.js";
import { verifyRevisionResolution } from "../../runtime/src/revision-offline.js";
import {
  bindEditorialResources,
  compileEditorialBatch,
  submissionForCandidate
} from "../../runtime/src/editorial-import.js";
import {
  envValue, createParent, makeRuntime, requestHeaders, seedRootRegistrar,
  authorisedQuizzes, completeVariant, humanEvidence, PASSWORD
} from "./catalogue-helpers.js";
import {
  M182_CANONICAL_LESSON,
  M182_MARKER,
  createSyntheticBatch
} from "../fixtures/m182/synthetic-batch.js";

const SUPABASE_URL = envValue("SUPABASE_URL", "API_URL").replace(/\/$/, "");
const SERVICE_KEY = envValue("SUPABASE_SERVICE_ROLE_KEY", "SERVICE_ROLE_KEY", "SECRET_KEY");
const ANON_KEY = envValue("SUPABASE_PUBLISHABLE_KEY", "SUPABASE_ANON_KEY", "ANON_KEY", "PUBLISHABLE_KEY");
const DATABASE_URL = envValue("DATABASE_URL", "DB_URL");
const PEPPER = process.env.PIN_PEPPER || "m182-local-test-pepper-0123456789";
const TTL_MS = 60 * 60 * 1000;

assert.ok(SUPABASE_URL && SERVICE_KEY && ANON_KEY && DATABASE_URL, "environnement L3 M182 incomplet");
for (const [name, value] of [["SUPABASE_URL", SUPABASE_URL], ["DATABASE_URL", DATABASE_URL]]) {
  assert.ok(/127\.0\.0\.1|localhost|::1/.test(value), `${name} doit être loopback`);
}

const pair = generateKeyPairSync("ed25519");
const privateKey = pair.privateKey.export({ format: "der", type: "pkcs8" }).toString("base64url");
const publicKey = pair.publicKey.export({ format: "der", type: "spki" }).toString("base64url");
const keyId = createHash("sha256").update(Buffer.from(publicKey, "base64url")).digest("hex");
const currentTime = new Date();
const serverKeyring = {
  contractVersion: 1,
  keyringVersion: 1,
  activeKeyId: keyId,
  keys: [{
    keyId,
    publicKey,
    privateKey,
    status: "active",
    activatedAt: new Date(currentTime.getTime() - 60_000).toISOString(),
    retiredAt: null,
    acceptUntil: null,
    revokedAt: null
  }]
};
const publicKeyring = publicRevisionKeyring(serverKeyring);
let providerCalls = 0;
const providerTrap = async (url, options) => {
  if (String(url).includes("127.0.0.1:9")) {
    providerCalls += 1;
    throw new Error("AI provider trap M182");
  }
  return await fetch(url, options);
};
const sql = createDatabase(DATABASE_URL);
let app;
let baseUrl;
let aiBaseline;
let completionCounter = 0;

const clone = value => JSON.parse(JSON.stringify(value));

test.before(async () => {
  app = createApp({
    sql,
    supabaseUrl: SUPABASE_URL,
    serviceRoleKey: SERVICE_KEY,
    pinPepper: PEPPER,
    fetchImpl: providerTrap,
    aiConfig: {
      provider: "openai",
      apiKey: "m182-provider-must-not-be-used",
      model: "m182-provider-must-not-be-used",
      baseUrl: "http://127.0.0.1:9/v1/chat/completions"
    },
    revisionOfflineKeyring: serverKeyring,
    revisionOfflineTtlMs: TTL_MS,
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

async function assertNoAi() {
  assert.deepEqual(await aiState(), aiBaseline);
}

async function createFamily(label, suffix) {
  const email = `m182-${label}-${suffix}@example.test`;
  await createParent(SUPABASE_URL, SERVICE_KEY, email);
  const runtime = makeRuntime({
    baseUrl,
    supabaseUrl: SUPABASE_URL,
    anonKey: ANON_KEY,
    revisionResources: { keyring: publicKeyring }
  });
  await runtime.signIn(email, PASSWORD);
  await runtime.enrollDevice(`l3-m182-${label}-${suffix}`);
  const family = await runtime.createFamily(`Famille fixture M182 ${label}`);
  const profile = await runtime.createProfile(`Profil fixture ${label}`, family.snapshot.revision, "6e");
  const session = await runtime.getSession();
  return {
    runtime,
    email,
    familyId: family.family.family_id,
    profileId: profile.profile.profile_id,
    principal: {
      accountId: session.user.id,
      familyId: family.family.family_id,
      profileId: profile.profile.profile_id
    }
  };
}

function evidence() {
  return {
    ...humanEvidence(),
    classificationChecked: true,
    reviewNote: "Contrôle technique de la fixture synthétique M182 uniquement ; aucune validation pédagogique réelle.",
    syntheticTechnicalFixture: true,
    pedagogicalValidation: false
  };
}

async function authorizationCount(editorialKey) {
  const rows = await sql`select count(*)::int as count from flamquiz.catalogue_quiz_authorizations where editorial_key = ${editorialKey}`;
  return rows[0].count;
}

async function reviewAndPublish(contributor, validator, candidate) {
  const input = submissionForCandidate(candidate);
  const authorizationsBefore = await authorizationCount(candidate.editorialKey);
  const submitted = await contributor.runtime.submitCuratorContribution(input);
  const submissionId = submitted.contribution.submissionId;
  assert.equal(submitted.contribution.status, "pending");
  assert.equal(submitted.contribution.publishedQuizId, null);
  assert.equal(await authorizationCount(candidate.editorialKey), authorizationsBefore);
  const detail = await validator.runtime.getCuratorContribution(submissionId);
  assert.deepEqual(detail.contribution.payload.editorialContent, input.payload.editorialContent);
  assert.deepEqual(detail.contribution.payload.questions, input.payload.questions);
  if (input.payload.revisionLinks) assert.deepEqual(detail.contribution.payload.revisionLinks, input.payload.revisionLinks);
  const reviewed = await validator.runtime.reviewCuratorQuestion(submissionId, {
    sourceQuestionId: "q1",
    decision: "approved",
    method: "human",
    evidence: evidence(),
    pedagogicalNote: "Revue technique indépendante de la fixture M182 dans la stack jetable."
  });
  assert.equal(reviewed.contribution.status, "ready", JSON.stringify(reviewed));
  assert.equal(await authorizationCount(candidate.editorialKey), authorizationsBefore);
  const published = await validator.runtime.publishCuratorContribution(submissionId, "PUBLIER");
  assert.equal(published.quiz.editorialImportContractVersion, 1);
  assert.deepEqual(published.quiz.editorialContent, input.payload.editorialContent);
  assert.deepEqual(published.quiz.questions[0].sourceIds, input.payload.questions[0].sourceIds);
  assert.equal(published.quiz.questions[0].notionId, "notion-volume");
  assert.equal(published.quiz.questions[0].contentClassification.level, "SIMPLE");
  assert.equal(published.quiz.editorialContent.status, "draft");
  assert.equal(await authorizationCount(candidate.editorialKey), authorizationsBefore + 1);
  return { quiz: published.quiz, submissionId };
}

function requestFor(source, questionVersion = "source-q1-v1") {
  return {
    source: { quizId: source.quizId, quizVersion: source.quizVersion },
    questionId: "source-q1",
    questionVersion
  };
}

async function resolve(current, source, questionVersion = "source-q1-v1") {
  return await current.runtime.resolveRevisionResource(current.profileId, requestFor(source, questionVersion));
}

async function verify(current, resolution) {
  return await verifyRevisionResolution(resolution, {
    profileId: current.profileId,
    keyring: publicKeyring,
    now: currentTime,
    cryptoPort: webcrypto,
    requireAuthorization: true
  });
}

async function completeRevision(current, quiz, suffix) {
  const snapshot = await current.runtime.getProfileSnapshot(current.profileId, "m153");
  completionCounter += 1;
  const result = await current.runtime.completeQuiz(current.profileId, {
    operationId: `op-m182-revision-${suffix}-${completionCounter}`,
    attemptId: `attempt-m182-revision-${suffix}-${completionCounter}`,
    quizId: quiz.quizId,
    quizVersion: quiz.quizVersion,
    baseRevision: snapshot.snapshot.revision,
    answers: quiz.questions.map((question, index) => ({
      questionId: `q${index + 1}`,
      choiceId: question.choiceIds[question.answer]
    }))
  });
  assert.equal(result.status, "applied", JSON.stringify(result));
  assert.equal(Number(result.outcome.maxScore), 1);
  assert.equal(Number(result.outcome.stars), 0);
  assert.equal(result.outcome.newRecord, false);
  return result;
}

async function profileData(current) {
  const snapshot = await current.runtime.getProfileSnapshot(current.profileId, "m153");
  return snapshot.snapshot.data;
}

async function oldAttemptRows(source) {
  return await sql`
    select * from flamquiz.attempts
    where quiz_id = ${source.quizId} and quiz_version = ${source.quizVersion}
    order by attempt_id
  `;
}

function nextSourceVersion(previous, suffix) {
  const next = clone(previous);
  next.batchId = `batch-synthetique-m182-v2-${suffix}`;
  const source = next.lessons[0];
  source.previousVersion = source.contentVersion;
  source.contentVersion = "content-source-synthetique-v2";
  source.pedagogicalNote += ` Version technique ${suffix}.`;
  source.structure.course[0].body += ` Version éditoriale technique ${suffix}.`;
  return next;
}

test("M182 — import éditorial, curation M174 et révisions M180/M181 réelles sans IA", async t => {
  const suffix = Date.now();
  const familyA = await createFamily("a", suffix);
  const familyB = await createFamily("b", suffix);
  const familySnapshot = await familyA.runtime.getFamilySnapshot();
  const second = await familyA.runtime.createProfile("Profil A2 M182", familySnapshot.snapshot.revision, "6e");
  const otherProfileA = { ...familyA, profileId: second.profile.profile_id };
  const batch = createSyntheticBatch();
  batch.batchId = `batch-synthetique-m182-${suffix}`;
  batch.lessons[0].editorialKey = `test-m182-source-${suffix}`;
  batch.resources[0].editorialKey = `test-m182-resource-${suffix}`;
  let initial;
  let resourceCandidate;
  let sourceCandidate;
  let resourcePublication;
  let sourcePublication;
  let bound;
  let resolutionA;
  let historicalAttempts;
  let historicalEntry;
  let sourceV2Publication;

  await t.test("le compilateur ne publie rien et refuse les portées privées avant curation", async () => {
    await seedRootRegistrar(sql, familyA.principal, `root-m182-${suffix}`);
    await familyA.runtime.registerCuratorRegistrar({
      email: familyB.email,
      displayName: "Validateur technique synthétique M182",
      permissions: ["validate_human", "revoke", "administer"],
      reason: "Fixture M182 exclusivement jetable, sans contenu pédagogique réel."
    });
    initial = compileEditorialBatch(batch, { lessonCatalogue: LESSON_CATALOGUE });
    sourceCandidate = initial.candidates.find(candidate => candidate.kind === "lesson");
    resourceCandidate = initial.candidates.find(candidate => candidate.kind === "resource");
    assert.equal(sourceCandidate.submissionReady, false);
    assert.equal(sourceCandidate.blockingReasons[0].code, "RESOURCE_BINDING_REQUIRED");
    assert.equal(resourceCandidate.submissionReady, true);
    assert.throws(() => submissionForCandidate(sourceCandidate), /Editorial import refused/);
    assert.equal(await authorizationCount(batch.lessons[0].editorialKey), 0);
    assert.equal(await authorizationCount(batch.resources[0].editorialKey), 0);
    const forged = clone(resourceCandidate.submission);
    forged.payload.profileId = familyA.profileId;
    await assert.rejects(() => familyA.runtime.submitCuratorContribution(forged),
      error => error.status === 403 && error.code === "CATALOGUE_PRIVATE_SCOPE_FORBIDDEN");
    const nested = clone(resourceCandidate.submission);
    nested.payload.editorialContent.familyId = familyA.familyId;
    await assert.rejects(() => familyA.runtime.submitCuratorContribution(nested),
      error => error.status === 400 && error.code === "CATALOGUE_EDITORIAL_IMPORT_INVALID");
    assert.equal(await authorizationCount(batch.resources[0].editorialKey), 0);
    await assertNoAi();
  });

  await t.test("la ressource puis la source traversent manuellement M174 avec les champs éditoriaux intègres", async () => {
    resourcePublication = await reviewAndPublish(familyA, familyB, resourceCandidate);
    assert.match(resourcePublication.quiz.title, new RegExp(M182_MARKER));
    bound = bindEditorialResources(initial, [{
      contentId: "content-resource-synthetique",
      contentVersion: "content-resource-synthetique-v1",
      quizId: resourcePublication.quiz.quizId,
      quizVersion: resourcePublication.quiz.quizVersion
    }]);
    sourceCandidate = bound.candidates.find(candidate => candidate.kind === "lesson");
    assert.equal(sourceCandidate.submissionReady, true);
    assert.equal(sourceCandidate.payload.revisionLinks[0].resource.quizId, resourcePublication.quiz.quizId);
    sourcePublication = await reviewAndPublish(familyA, familyB, sourceCandidate);
    assert.equal(sourcePublication.quiz.revisionResourceContractVersion, 1);
    assert.equal(sourcePublication.quiz.revisionLinks[0].resource.quizVersion, resourcePublication.quiz.quizVersion);
    assert.deepEqual(sourcePublication.quiz.editorialContent.structure, batch.lessons[0].structure);
    assert.equal(sourcePublication.quiz.questions[0].feedbackByChoice["1"].includes(M182_MARKER), true);
    const keyringResponse = await fetch(baseUrl + "/revision-keyring");
    const keyringPayload = await keyringResponse.json();
    assert.equal(keyringResponse.status, 200);
    assert.deepEqual(keyringPayload.keyring, publicKeyring);
    assert.equal(JSON.stringify(keyringPayload).includes(privateKey), false);
    await assertNoAi();
  });

  await t.test("la source et la révision sont jouables, signées, privées et sans mutation croisée", async () => {
    const beforeB = await profileData(familyB);
    const beforeA2 = await profileData(otherProfileA);
    await completeVariant(familyA.runtime, familyA.profileId, sourcePublication.quiz, `m182-source-v1-${suffix}`);
    assert.deepEqual(await profileData(familyB), beforeB);
    assert.deepEqual(await profileData(otherProfileA), beforeA2);
    historicalAttempts = await oldAttemptRows(sourcePublication.quiz);
    assert.equal(historicalAttempts.length, 1);
    const afterSource = await profileData(familyA);
    historicalEntry = afterSource.history.find(item => item.quizId === sourcePublication.quiz.quizId
      && item.quizVersion === sourcePublication.quiz.quizVersion);
    assert.ok(historicalEntry);

    const first = await resolve(familyA, sourcePublication.quiz);
    resolutionA = first.resolution;
    assert.equal(first.duplicate, false);
    assert.equal(resolutionA.status, "available");
    assert.equal(resolutionA.link.notionId, "notion-volume");
    assert.equal(resolutionA.link.competencyId, "competency-volume");
    assert.equal(resolutionA.resource.quizId, resourcePublication.quiz.quizId);
    assert.equal(resolutionA.resource.questions[0].questionId, "resource-q1");
    assert.equal(resolutionA.revisionQuiz.profileId, familyA.profileId);
    assert.equal(resolutionA.revisionQuiz.lessonId, null);
    assert.equal(resolutionA.offlineAuthorization.payload.keyId, keyId);
    const verified = await verify(familyA, resolutionA);
    assert.equal(verified.status, "valid", JSON.stringify(verified));
    assert.equal(verified.keyringVersion, 1);
    assert.equal(verified.offline, true);
    assert.equal((await verify(familyB, resolutionA)).status, "invalid");
    assert.equal((await verify(otherProfileA, resolutionA)).status, "invalid");
    const beforeRevision = await profileData(familyA);
    await completeRevision(familyA, resolutionA.revisionQuiz, suffix);
    const afterRevision = await profileData(familyA);
    const sourceLessonBefore = beforeRevision.progression.lessons.find(lesson => lesson.lessonId === M182_CANONICAL_LESSON.lessonId);
    const sourceLessonAfter = afterRevision.progression.lessons.find(lesson => lesson.lessonId === M182_CANONICAL_LESSON.lessonId);
    assert.ok(sourceLessonBefore && sourceLessonAfter);
    assert.deepEqual(sourceLessonAfter, sourceLessonBefore);
    assert.equal(afterRevision.progression.metrics.quiz, beforeRevision.progression.metrics.quiz);
    assert.equal(afterRevision.progression.metrics.rev, beforeRevision.progression.metrics.rev + 1);
    assert.equal(afterRevision.progression.metrics.stars, beforeRevision.progression.metrics.stars);
    assert.deepEqual(afterRevision.progression.badges, beforeRevision.progression.badges);
    assert.deepEqual(afterRevision.progression.acquiredBadges, beforeRevision.progression.acquiredBadges);
    assert.deepEqual(
      afterRevision.history.filter(item => item.quizId === sourcePublication.quiz.quizId),
      beforeRevision.history.filter(item => item.quizId === sourcePublication.quiz.quizId)
    );
    assert.deepEqual(await profileData(familyB), beforeB);
    assert.deepEqual(await profileData(otherProfileA), beforeA2);

    const secondResolution = await resolve(familyA, sourcePublication.quiz);
    assert.equal(secondResolution.duplicate, true);
    assert.equal(secondResolution.resolution.revisionQuiz.quizVersion, resolutionA.revisionQuiz.quizVersion);
    const resolutionB = (await resolve(familyB, sourcePublication.quiz)).resolution;
    assert.equal(resolutionB.status, "available");
    assert.equal(resolutionB.revisionQuiz.profileId, familyB.profileId);
    assert.notEqual(resolutionB.revisionQuiz.quizId, resolutionA.revisionQuiz.quizId);
    assert.equal((await verify(familyB, resolutionB)).status, "valid");
    const documentsA = await familyA.runtime.getProfileDocuments(familyA.profileId);
    const documentsB = await familyB.runtime.getProfileDocuments(familyB.profileId);
    const documentsA2 = await familyA.runtime.getProfileDocuments(otherProfileA.profileId);
    assert.ok(documentsA.documents.some(document => document.id === resolutionA.revisionQuiz.quizId));
    assert.ok(!documentsB.documents.some(document => document.id === resolutionA.revisionQuiz.quizId));
    assert.ok(!documentsA2.documents.some(document => document.id === resolutionA.revisionQuiz.quizId));
    assert.ok(!documentsA.documents.some(document => document.id === resolutionB.revisionQuiz.quizId));
    await assert.rejects(() => familyB.runtime.getProfileDocuments(familyA.profileId));
    await assertNoAi();
  });

  await t.test("une nouvelle version conserve le même quizId et ne réécrit aucun résultat ancien", async () => {
    const next = nextSourceVersion(batch, suffix);
    const compiledV2 = compileEditorialBatch(next, {
      lessonCatalogue: LESSON_CATALOGUE,
      previousBatch: batch,
      resourceBindings: [{
        contentId: "content-resource-synthetique",
        contentVersion: "content-resource-synthetique-v1",
        quizId: resourcePublication.quiz.quizId,
        quizVersion: resourcePublication.quiz.quizVersion
      }]
    });
    assert.ok(compiledV2.report.preservedPreviousVersions.some(entry => entry.contentId === "content-source-synthetique"
      && entry.contentVersion === "content-source-synthetique-v1"));
    const candidateV2 = compiledV2.candidates.find(candidate => candidate.kind === "lesson");
    sourceV2Publication = await reviewAndPublish(familyA, familyB, candidateV2);
    assert.equal(sourceV2Publication.quiz.quizId, sourcePublication.quiz.quizId);
    assert.notEqual(sourceV2Publication.quiz.quizVersion, sourcePublication.quiz.quizVersion);
    assert.equal(sourceV2Publication.quiz.editorialContent.previousVersion, "content-source-synthetique-v1");
    assert.deepEqual(await oldAttemptRows(sourcePublication.quiz), historicalAttempts);
    const oldResolution = await resolve(familyA, sourcePublication.quiz);
    assert.equal(oldResolution.duplicate, true);
    assert.equal(oldResolution.resolution.revisionQuiz.quizVersion, resolutionA.revisionQuiz.quizVersion);

    const beforeB = await profileData(familyB);
    const beforeA2 = await profileData(otherProfileA);
    await completeVariant(familyA.runtime, familyA.profileId, sourceV2Publication.quiz, `m182-source-v2-${suffix}`);
    assert.deepEqual(await oldAttemptRows(sourcePublication.quiz), historicalAttempts);
    const afterV2 = await profileData(familyA);
    assert.deepEqual(afterV2.history.find(item => item.attemptId === historicalEntry.attemptId), historicalEntry);
    assert.equal(afterV2.history.filter(item => item.quizId === sourcePublication.quiz.quizId).length, 2);
    assert.deepEqual(await profileData(familyB), beforeB);
    assert.deepEqual(await profileData(otherProfileA), beforeA2);
    await assertNoAi();
  });

  await t.test("la révocation bloque les nouvelles résolutions sans effacer les historiques ni les grants déjà signés", async () => {
    await familyB.runtime.reviewCuratorQuestion(resourcePublication.submissionId, {
      sourceQuestionId: "q1",
      decision: "revoked",
      reason: "Révocation technique de la ressource synthétique M182.",
      pedagogicalNote: "Aucune nouvelle résolution ne doit utiliser cette ressource."
    });
    await assert.rejects(() => resolve(familyA, sourcePublication.quiz),
      error => error.status === 403 && error.code === "REVISION_RESOURCE_NOT_AUTHORIZED");
    await assert.rejects(() => resolve(familyA, sourceV2Publication.quiz),
      error => error.status === 403 && error.code === "REVISION_RESOURCE_NOT_AUTHORIZED");
    const visible = await authorisedQuizzes(familyA.runtime, familyA.profileId);
    assert.ok(!visible.some(quiz => quiz.quizId === resourcePublication.quiz.quizId));
    assert.equal((await verify(familyA, resolutionA)).status, "valid");
    assert.deepEqual(await oldAttemptRows(sourcePublication.quiz), historicalAttempts);
    const revisionAttempts = await sql`
      select attempt_id from flamquiz.attempts
      where family_id = ${familyA.familyId} and profile_id = ${familyA.profileId}
        and quiz_id = ${resolutionA.revisionQuiz.quizId}
    `;
    assert.equal(revisionAttempts.length, 1);

    for (const publication of [sourcePublication, sourceV2Publication]) {
      await familyB.runtime.reviewCuratorQuestion(publication.submissionId, {
        sourceQuestionId: "q1",
        decision: "revoked",
        reason: "Nettoyage de la source synthétique M182 en fin de stack jetable.",
        pedagogicalNote: "Aucun contenu M182 ne doit rester visible pour les suites suivantes."
      });
    }
    const remaining = await authorisedQuizzes(familyA.runtime, familyA.profileId);
    assert.ok(!remaining.some(quiz => quiz.quizId === sourcePublication.quiz.quizId
      || quiz.quizId === resourcePublication.quiz.quizId));
    assert.deepEqual(await oldAttemptRows(sourcePublication.quiz), historicalAttempts);
    await assertNoAi();
  });
});

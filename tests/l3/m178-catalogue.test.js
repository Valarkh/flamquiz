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
  M178_LESSON_ID,
  createM178SyntheticSubmission,
  createM178CorrectedPayload,
  createM178SyntheticEvidence
} from "../fixtures/m178/synthetic-quiz.js";

const SUPABASE_URL = envValue("SUPABASE_URL", "API_URL").replace(/\/$/, "");
const SERVICE_KEY = envValue("SUPABASE_SERVICE_ROLE_KEY", "SERVICE_ROLE_KEY", "SECRET_KEY");
const ANON_KEY = envValue("SUPABASE_ANON_KEY", "SUPABASE_PUBLISHABLE_KEY", "ANON_KEY");
const DATABASE_URL = envValue("DATABASE_URL", "DB_URL");
const PEPPER = process.env.PIN_PEPPER || "m178-local-test-pepper-0123456789";

assert.ok(SUPABASE_URL && SERVICE_KEY && ANON_KEY && DATABASE_URL, "environnement L3 M178 catalogue incomplet");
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

async function createFamily(label, suffix) {
  const email = `m178-catalogue-${label}-${suffix}@example.test`;
  await createParent(SUPABASE_URL, SERVICE_KEY, email);
  const currentRuntime = runtime();
  await currentRuntime.signIn(email, PASSWORD);
  await currentRuntime.enrollDevice(`l3-m178-catalogue-${label}-${suffix}`);
  const family = await currentRuntime.createFamily(`Famille fixture M178 catalogue ${label}`);
  const profile = await currentRuntime.createProfile(`Profil fixture ${label}`, family.snapshot.revision, "6e");
  const profileId = profile.profile.profile_id;
  const principal = await principalFor(currentRuntime, profileId);
  return { runtime: currentRuntime, email, familyId: family.family.family_id, profileId, principal };
}

async function officialVersion(current, quizId, quizVersion) {
  const quizzes = await authorisedQuizzes(current.runtime, current.profileId);
  return quizzes.find(quiz => quiz.quizId === quizId && quiz.quizVersion === quizVersion);
}

async function reviewAll(current, submissionId) {
  for (const sourceQuestionId of ["q1", "q2", "q3"]) {
    await current.runtime.reviewCuratorQuestion(submissionId, {
      sourceQuestionId,
      decision: "approved",
      method: "human",
      evidence: createM178SyntheticEvidence(),
      pedagogicalNote: "Revue technique de la fixture synthétique M178 uniquement ; aucune validation du contenu réel."
    });
  }
}

test("M178 — correction curateur versionnée, revue indépendante et immuabilité", async t => {
  const suffix = Date.now();
  const editorialKey = `m178-synthetic-do-not-publish-${suffix}`;
  const familyA = await createFamily("a", suffix);
  const familyB = await createFamily("b", suffix);
  await seedRootRegistrar(sql, familyA.principal, `root-m178-catalogue-${suffix}`);
  const registration = await familyA.runtime.registerCuratorRegistrar({
    email: familyB.email,
    displayName: "Curateur technique synthétique M178 B",
    permissions: ["contribute", "validate_human", "revoke", "administer"],
    reason: "Correction et revue techniques de la fixture synthétique dans la stack jetable M178."
  });
  assert.ok(registration.registrar.registrarId);
  let initialSubmission;
  let correctedSubmission;
  let initial;
  let corrected;
  let initialPayloadHash;

  await t.test("le candidat réel M177 n’est pas soumis et la fixture commence sans publication", async () => {
    const candidate = JSON.parse(await readFile(new URL("../../reports/m177/solides-volumes.m177.candidate.json", import.meta.url), "utf8"));
    const realRows = await sql`select 1 from flamquiz.catalogue_submissions where editorial_key = ${candidate.editorialKey}`;
    assert.equal(realRows.length, 0);
    const response = await familyA.runtime.submitCuratorContribution(createM178SyntheticSubmission(editorialKey));
    initialSubmission = response.contribution;
    assert.equal(initialSubmission.status, "pending");
    assert.equal(initialSubmission.payload.contentProductionVersion, 1);
    assert.deepEqual(initialSubmission.payload.questions.map(question => question.contentClassification.level), ["SIMPLE", "VISUEL", "INTERACTIF"]);
    const rows = await sql`select 1 from flamquiz.catalogue_quiz_authorizations where editorial_key = ${editorialKey}`;
    assert.equal(rows.length, 0);
  });

  await t.test("la revue M178 exige le contrôle explicite de la classification", async () => {
    await assert.rejects(() => familyB.runtime.reviewCuratorQuestion(initialSubmission.submissionId, {
      sourceQuestionId: "q1",
      decision: "approved",
      method: "human",
      evidence: { ...createM178SyntheticEvidence(), classificationChecked: false },
      pedagogicalNote: "Contrôle volontairement incomplet de la fixture."
    }), error => error.status === 400 && error.code === "CATALOGUE_CLASSIFICATION_CHECK_REQUIRED");
    await reviewAll(familyB, initialSubmission.submissionId);
    const detail = await familyB.runtime.getCuratorContribution(initialSubmission.submissionId);
    assert.equal(detail.contribution.status, "ready");
  });

  await t.test("la première publication conserve les trois classifications et les empreintes média", async () => {
    const published = await familyB.runtime.publishCuratorContribution(initialSubmission.submissionId, "PUBLIER");
    initial = published.quiz;
    initialPayloadHash = published.payloadHash;
    assert.equal(initial.lessonId, M178_LESSON_ID);
    assert.equal(initial.contentProductionVersion, 1);
    assert.deepEqual(initial.questions.map(question => question.contentClassification.level), ["SIMPLE", "VISUEL", "INTERACTIF"]);
    assert.equal(initial.questions[2].interaction.kind, "physical-manipulation");
    assert.deepEqual(await officialVersion(familyA, initial.quizId, initial.quizVersion), initial);
    assert.deepEqual(await officialVersion(familyB, initial.quizId, initial.quizVersion), initial);
    const rows = await sql`
      select payload_hash, technical_questions, question_map from flamquiz.catalogue_quiz_authorizations
      where quiz_id = ${initial.quizId} and quiz_version = ${initial.quizVersion}
    `;
    assert.equal(rows[0].payload_hash, initialPayloadHash);
    assert.equal(rows[0].technical_questions[1].mediaDigest[0].sha256, initial.questions[1].media[0].sha256);
    assert.equal(Object.hasOwn(rows[0].technical_questions[1].mediaDigest[0], "dataBase64"), false);
  });

  await t.test("le curateur corrige par une nouvelle contribution sans pouvoir la valider lui-même", async () => {
    const response = await familyB.runtime.submitCuratorContribution(
      createM178SyntheticSubmission(editorialKey, createM178CorrectedPayload())
    );
    correctedSubmission = response.contribution;
    assert.notEqual(correctedSubmission.submissionId, initialSubmission.submissionId);
    assert.equal(correctedSubmission.payload.questions[1].contentClassification.level, "SIMPLE");
    assert.equal(correctedSubmission.payload.questions[1].media, undefined);
    await assert.rejects(() => familyB.runtime.publishCuratorContribution(correctedSubmission.submissionId, "PUBLIER"),
      error => error.status === 403 && error.code === "CATALOGUE_CONFLICT_OF_INTEREST");
    await reviewAll(familyA, correctedSubmission.submissionId);
    const published = await familyA.runtime.publishCuratorContribution(correctedSubmission.submissionId, "PUBLIER");
    corrected = published.quiz;
    assert.equal(corrected.quizId, initial.quizId);
    assert.notEqual(corrected.quizVersion, initial.quizVersion);
    assert.equal(corrected.questions[1].contentClassification.level, "SIMPLE");
    assert.equal(corrected.questions[1].media, undefined);
    assert.equal(corrected.questions[2].contentClassification.level, "INTERACTIF");
  });

  await t.test("les deux versions restent traçables et la première est inchangée", async () => {
    const initialAgain = await officialVersion(familyB, initial.quizId, initial.quizVersion);
    assert.deepEqual(initialAgain, initial);
    assert.equal(initialAgain.questions[1].contentClassification.level, "VISUEL");
    assert.ok(initialAgain.questions[1].media.length === 1);
    const rows = await sql`
      select quiz_version, payload_hash, question_map from flamquiz.catalogue_quiz_authorizations
      where quiz_id = ${initial.quizId} order by quiz_version
    `;
    assert.equal(rows.length, 2);
    assert.equal(rows.find(row => row.quiz_version === initial.quizVersion).payload_hash, initialPayloadHash);
    const initialMap = rows.find(row => row.quiz_version === initial.quizVersion).question_map;
    const correctedMap = rows.find(row => row.quiz_version === corrected.quizVersion).question_map;
    assert.notEqual(initialMap[1].questionHash, correctedMap[1].questionHash);
  });

  await t.test("la complétion et la révocation de la version corrigée préservent historique et ancienne version", async () => {
    const bBefore = await familyB.runtime.getProfileSnapshot(familyB.profileId, "m153");
    const completion = await completeVariant(familyA.runtime, familyA.profileId, corrected, `m178-catalogue-${suffix}`);
    assert.equal(Number(completion.outcome.maxScore), 3);
    const bAfter = await familyB.runtime.getProfileSnapshot(familyB.profileId, "m153");
    assert.deepEqual(bAfter.snapshot.data, bBefore.snapshot.data);
    const aBeforeRevoke = await familyA.runtime.getProfileSnapshot(familyA.profileId, "m153");
    await familyA.runtime.reviewCuratorQuestion(correctedSubmission.submissionId, {
      sourceQuestionId: "q1",
      decision: "revoked",
      reason: "Révocation technique de la fixture corrigée M178.",
      pedagogicalNote: "Seule la version corrigée synthétique doit être retirée."
    });
    assert.equal(await officialVersion(familyA, corrected.quizId, corrected.quizVersion), undefined);
    assert.equal(await officialVersion(familyB, corrected.quizId, corrected.quizVersion), undefined);
    assert.deepEqual(await officialVersion(familyA, initial.quizId, initial.quizVersion), initial);
    const aAfterRevoke = await familyA.runtime.getProfileSnapshot(familyA.profileId, "m153");
    assert.deepEqual(aAfterRevoke.snapshot.data, aBeforeRevoke.snapshot.data);
    const attempts = await sql`select 1 from flamquiz.attempts where quiz_id = ${corrected.quizId} and quiz_version = ${corrected.quizVersion}`;
    assert.equal(attempts.length, 1);
  });

  await t.test("le nettoyage révoque la fixture initiale après les preuves d’immuabilité", async () => {
    await familyA.runtime.revokeCuratorAuthorization(initial.quizId, initial.quizVersion, {
      confirmation: "REVOQUER",
      reason: "Nettoyage de la fixture synthétique M178 après les preuves de conservation de version."
    });
    assert.equal(await officialVersion(familyA, initial.quizId, initial.quizVersion), undefined);
    assert.equal(await officialVersion(familyB, initial.quizId, initial.quizVersion), undefined);
    const attempts = await sql`select 1 from flamquiz.attempts where quiz_id = ${corrected.quizId} and quiz_version = ${corrected.quizVersion}`;
    assert.equal(attempts.length, 1);
  });
});

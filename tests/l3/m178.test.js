import test from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../../backend/src/app.js";
import { createDatabase } from "../../backend/src/db.js";
import { parseImages } from "../../backend/src/ai.js";
import { hashGenerationRequest } from "../../backend/src/ai-generations.js";
import {
  envValue, createParent, makeRuntime, publishPersonalQuiz, PASSWORD, LESSON_ID
} from "./catalogue-helpers.js";
import { createM178SyntheticPayload } from "../fixtures/m178/synthetic-quiz.js";

const SUPABASE_URL = envValue("SUPABASE_URL", "API_URL").replace(/\/$/, "");
const SERVICE_KEY = envValue("SUPABASE_SERVICE_ROLE_KEY", "SERVICE_ROLE_KEY", "SECRET_KEY");
const ANON_KEY = envValue("SUPABASE_ANON_KEY", "SUPABASE_PUBLISHABLE_KEY", "ANON_KEY");
const DATABASE_URL = envValue("DATABASE_URL", "DB_URL");
const PEPPER = process.env.PIN_PEPPER || "m178-local-test-pepper-0123456789";

assert.ok(SUPABASE_URL && SERVICE_KEY && ANON_KEY && DATABASE_URL, "environnement L3 M178 incomplet");
for (const [name, value] of [["SUPABASE_URL", SUPABASE_URL], ["DATABASE_URL", DATABASE_URL]]) {
  assert.ok(/127\.0\.0\.1|localhost|::1/.test(value), `${name} doit être loopback`);
}

function jpegDataUrl() {
  const bytes = Buffer.alloc(24);
  bytes[0] = 0xff;
  bytes[1] = 0xd8;
  bytes[2] = 0xff;
  bytes[3] = 0xc0;
  bytes.writeUInt16BE(17, 4);
  bytes[6] = 8;
  bytes.writeUInt16BE(16, 7);
  bytes.writeUInt16BE(32, 9);
  bytes[11] = 3;
  return "data:image/jpeg;base64," + bytes.toString("base64");
}

function providerQuestion(index) {
  return {
    q: `Question fixture M178 ${index} ?`,
    choices: ["A", "B", "C"],
    answer: 0,
    why: "Explication courte de la fixture.",
    tip: "Astuce courte de la fixture."
  };
}

function providerPayload(count = 3) {
  return {
    title: "Fixture M178 simple",
    subject: "Maths",
    questions: Array.from({ length: count }, (_, index) => providerQuestion(index + 1))
  };
}

function withAiMetadata(question, index) {
  return {
    ...question,
    questionId: `m178-ai-q${index}`,
    questionVersion: "m178-ai-version-1",
    sourceRefs: ["https://example.test/m178/ai-source"],
    provenance: "Fixture IA synthétique M178 limitée à la stack jetable."
  };
}

const provider = {
  calls: 0,
  mode: "ok",
  payload: providerPayload(),
  lastBody: null,
  async fetchImpl(_url, options) {
    provider.calls += 1;
    provider.lastBody = JSON.parse(options.body);
    await new Promise(resolve => setTimeout(resolve, 5));
    if (provider.mode === "http500") {
      return { ok: false, status: 500, headers: { get: () => null } };
    }
    const payload = provider.mode === "invalid"
      ? { title: "Invalide", subject: "Maths", questions: [{ q: "Incomplète ?", choices: ["A", "B", "C"], answer: 0, tip: "Sans explication." }] }
      : provider.payload;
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
      apiKey: "m178-synthetic-provider-key",
      model: "m178-synthetic-model",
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
  const email = `m178-${label}-${suffix}@example.test`;
  await createParent(SUPABASE_URL, SERVICE_KEY, email);
  const runtime = makeRuntime({ baseUrl, supabaseUrl: SUPABASE_URL, anonKey: ANON_KEY, ai: { provider: "server" } });
  await runtime.signIn(email, PASSWORD);
  await runtime.enrollDevice(`l3-m178-${label}-${suffix}`);
  const family = await runtime.createFamily(`Famille fixture M178 ${label}`);
  const profile = await runtime.createProfile(`Profil fixture ${label}`, family.snapshot.revision, "6e");
  return { runtime, email, familyId: family.family.family_id, profileId: profile.profile.profile_id };
}

async function generationRow(current, generationId) {
  const rows = await sql`
    select status, quiz_id, quiz_version, request_hash, hash_version, attempt_count, provider_call_count, generated_bytes,
      question_count, classification_counts, input_tokens, output_tokens, provider_code
    from flamquiz.ai_generations
    where family_id = ${current.familyId} and profile_id = ${current.profileId}
      and generation_id = ${generationId}
  `;
  return rows[0] || null;
}

test("M178 — passe unique, révision réutilisable et mesures réelles de fixture", async t => {
  const suffix = Date.now();
  const familyA = await createFamily("a", suffix);
  const familyB = await createFamily("b", suffix);
  const initialId = `m178-initial-${suffix}`;
  const revisionId = `m178-revision-${suffix}`;
  const retryId = `m178-retry-${suffix}`;
  const invalidId = `m178-invalid-${suffix}`;
  let initial;
  let revision;

  await t.test("une leçon majoritairement SIMPLE utilise un appel et conserve la classification dans la version", async () => {
    provider.mode = "ok";
    provider.payload = providerPayload(3);
    provider.payload.questions = provider.payload.questions.map(withAiMetadata);
    provider.payload.questions[2] = createM178SyntheticPayload().questions[1];
    const input = {
      profileId: familyA.profileId,
      prompt: "Crée une petite leçon simple à partir de cette fixture.",
      images: [jpegDataUrl()],
      chapterId: "fixture-m178",
      generationId: initialId
    };
    initial = await familyA.runtime.generateQuiz(input);
    assert.equal(initial.quiz.questions.length, 3);
    assert.equal(initial.quiz.contentProductionVersion, 1);
    assert.equal(initial.quiz.pedagogicalContractVersion, 1);
    assert.deepEqual(initial.quiz.questions.map(question => question.contentClassification.level), ["SIMPLE", "SIMPLE", "VISUEL"]);
    assert.equal(initial.quiz.questions[2].media[0].mediaId, "m178-synthetic-media-q2");
    assert.equal(initial.generation.providerCallAttempts, 1);
    assert.equal(initial.generation.attemptCount, 1);
    assert.equal(initial.generation.questionCount, 3);
    assert.deepEqual(initial.generation.classificationCounts, { SIMPLE: 2, VISUEL: 1, INTERACTIF: 0 });
    assert.ok(initial.generation.generatedBytes > 0);
    assert.equal(initial.generation.inputTokens, 10);
    assert.equal(initial.generation.outputTokens, 20);
    assert.equal(initial.generation.cost, null);
    const calls = provider.calls;
    const duplicate = await familyA.runtime.generateQuiz(input);
    assert.equal(duplicate.duplicate, true);
    assert.equal(provider.calls, calls);
    assert.equal(duplicate.generation.providerCallAttempts, 1);
    const versions = await sql`
      select questions, quiz_type from flamquiz.quiz_versions
      where family_id = ${familyA.familyId} and profile_id = ${familyA.profileId}
        and quiz_id = ${initial.quiz.quizId} and quiz_version = ${initial.quiz.quizVersion}
    `;
    assert.equal(versions.length, 1);
    assert.equal(versions[0].quiz_type, "photo");
    assert.deepEqual(versions[0].questions.map(question => question.contentClassification.level), ["SIMPLE", "SIMPLE", "VISUEL"]);
    assert.equal(versions[0].questions[2].mediaDigest[0].sha256, initial.quiz.questions[2].media[0].sha256);
  });

  await t.test("une révision réutilise le document source vérifié sans image et reste SIMPLE", async () => {
    const sourceQuizId = `m178-source-${suffix}`;
    const source = await publishPersonalQuiz(familyA.runtime, familyA.profileId, sourceQuizId, 2);
    provider.mode = "ok";
    provider.payload = providerPayload(2);
    const calls = provider.calls;
    await assert.rejects(() => familyB.runtime.generateQuiz({
      profileId: familyB.profileId,
      prompt: "Tentative de lecture croisée.",
      revisionOf: { quizId: sourceQuizId, quizVersion: source.quizVersion },
      generationId: `m178-foreign-${suffix}`
    }), error => error.status === 404 && error.code === "AI_REVISION_SOURCE_NOT_FOUND");
    assert.equal(provider.calls, calls);
    const revisionInput = {
      profileId: familyA.profileId,
      prompt: "Crée deux questions indépendantes sans recopier les énoncés.",
      revisionOf: { quizId: sourceQuizId, quizVersion: source.quizVersion },
      generationId: revisionId
    };
    revision = await familyA.runtime.generateQuiz(revisionInput);
    assert.equal(provider.calls, calls + 1);
    assert.equal(revision.quiz.quizType, "revision");
    assert.equal(revision.quiz.rev, true);
    assert.equal(revision.quiz.lessonId, LESSON_ID);
    assert.equal(revision.quiz.chapterId, "nombres-et-calculs");
    assert.equal(revision.quiz.questions.length, 2);
    assert.ok(revision.quiz.questions.every(question => question.contentClassification.level === "SIMPLE"
      && question.media === undefined && question.interaction === undefined));
    const content = provider.lastBody.messages[1].content;
    assert.equal(content.length, 1);
    assert.equal(content[0].type, "text");
    assert.match(content[0].text, /Calcul/);
    assert.match(content[0].text, /SIMPLE indépendantes/);
    const versions = await sql`
      select questions, quiz_type, lesson_id from flamquiz.quiz_versions
      where family_id = ${familyA.familyId} and profile_id = ${familyA.profileId}
        and quiz_id = ${revision.quiz.quizId} and quiz_version = ${revision.quiz.quizVersion}
    `;
    assert.equal(versions[0].quiz_type, "revision");
    assert.equal(versions[0].lesson_id, LESSON_ID);
    assert.ok(versions[0].questions.every(question => question.contentClassification.level === "SIMPLE"));
    const completedCalls = provider.calls;
    await sql`
      delete from flamquiz.profile_documents
      where family_id = ${familyA.familyId} and profile_id = ${familyA.profileId}
        and document_id = ${sourceQuizId}
    `;
    const duplicate = await familyA.runtime.generateQuiz(revisionInput);
    assert.equal(duplicate.duplicate, true);
    assert.equal(duplicate.quiz.quizId, revision.quiz.quizId);
    assert.equal(duplicate.quiz.quizVersion, revision.quiz.quizVersion);
    assert.equal(provider.calls, completedCalls);
  });

  await t.test("seule une reprise explicite incrémente les tentatives et les appels mesurés", async () => {
    const input = {
      profileId: familyA.profileId,
      prompt: "Fixture avec reprise explicite.",
      images: [jpegDataUrl()],
      generationId: retryId
    };
    provider.mode = "http500";
    await assert.rejects(() => familyA.runtime.generateQuiz(input), error => error.code === "AI_PROVIDER_UNAVAILABLE");
    let row = await generationRow(familyA, retryId);
    assert.equal(row.status, "failed_retryable");
    assert.equal(Number(row.attempt_count), 1);
    assert.equal(Number(row.provider_call_count), 1);
    provider.mode = "ok";
    provider.payload = {
      title: "Fixture M178 interactive",
      subject: "Maths",
      questions: [{
        ...providerQuestion(1),
        contentClassification: { level: "INTERACTIF", justification: "Poser deux objets rend le comptage concret." },
        interaction: {
          kind: "physical-manipulation",
          instruction: "Pose deux cubes devant toi.",
          benefit: "Associer le geste au nombre deux."
        }
      }]
    };
    const retried = await familyA.runtime.generateQuiz(input);
    assert.equal(retried.generation.status, "completed");
    assert.equal(retried.generation.attemptCount, 2);
    assert.equal(retried.generation.providerCallAttempts, 2);
    assert.equal(retried.quiz.questions[0].contentClassification.level, "INTERACTIF");
    assert.equal(retried.quiz.questions[0].interaction.kind, "physical-manipulation");
    row = await generationRow(familyA, retryId);
    assert.equal(Number(row.attempt_count), 2);
    assert.equal(Number(row.provider_call_count), 2);
    const versions = await sql`
      select questions from flamquiz.quiz_versions
      where family_id = ${familyA.familyId} and profile_id = ${familyA.profileId}
        and quiz_id = ${retried.quiz.quizId} and quiz_version = ${retried.quiz.quizVersion}
    `;
    assert.equal(versions[0].questions[0].interaction.kind, "physical-manipulation");
  });

  await t.test("un rejet définitif conserve son motif sans coût inventé", async () => {
    provider.mode = "invalid";
    await assert.rejects(() => familyA.runtime.generateQuiz({
      profileId: familyA.profileId,
      prompt: "Fixture invalide.",
      images: [jpegDataUrl()],
      generationId: invalidId
    }), error => error.code === "AI_QUIZ_INVALID");
    const row = await generationRow(familyA, invalidId);
    assert.equal(row.status, "failed_final");
    assert.equal(row.provider_code, "AI_QUIZ_INVALID");
    assert.equal(Number(row.provider_call_count), 1);
    provider.mode = "ok";
  });

  await t.test("les agrégats sont mesurés, dérivés explicitement et isolés par profil", async () => {
    const metrics = await familyA.runtime.getAiMetrics(familyA.profileId);
    assert.equal(metrics.generationCount, 4);
    assert.equal(metrics.completedCount, 3);
    assert.equal(metrics.attemptCount, 5);
    assert.equal(metrics.providerCallAttempts, 5);
    assert.equal(metrics.regeneratedGenerationCount, 1);
    assert.equal(metrics.regenerationRate, 0.25);
    assert.equal(metrics.rejectedCount, 1);
    assert.equal(metrics.rejectionRate, 0.25);
    assert.deepEqual(metrics.rejectionReasons, { AI_QUIZ_INVALID: 1 });
    assert.equal(metrics.questionCount, 6);
    assert.deepEqual(metrics.classificationCounts, { SIMPLE: 4, VISUEL: 1, INTERACTIF: 1 });
    assert.deepEqual(metrics.classificationProportions, { SIMPLE: 4 / 6, VISUEL: 1 / 6, INTERACTIF: 1 / 6 });
    assert.ok(metrics.generatedBytes > 0);
    assert.ok(metrics.averageDurationMsPerLesson >= 0);
    assert.ok(metrics.averageDurationMsPerQuestion >= 0);
    assert.equal(metrics.cost.status, "not_measured");
    assert.equal(metrics.cost.amount, null);
    assert.equal(metrics.measurement.externalBenchmark, false);
    assert.match(metrics.measurement.perQuestion, /derived average/);
    const other = await familyB.runtime.getAiMetrics(familyB.profileId);
    assert.equal(other.generationCount, 0);
    assert.equal(other.providerCallAttempts, 0);
    await assert.rejects(() => familyB.runtime.getAiMetrics(familyA.profileId), error => error.status === 403);
    assert.equal(provider.calls, 5);
  });

  await t.test("une ligne legacy est préservée et exclue des mesures M178 après une nouvelle intention v2 explicite", async () => {
    const generationId = `m178-legacy-${suffix}`;
    const prompt = "Fixture legacy avec reprise après déploiement M178.";
    const images = [jpegDataUrl()];
    const parsed = parseImages(images);
    const requestHash = hashGenerationRequest({ prompt, images: parsed, level: "6e" });
    await sql`
      insert into flamquiz.ai_generations(
        family_id, profile_id, generation_id, request_hash, hash_version, status, quiz_id,
        retryable, metrics_version, attempt_count, provider_call_count
      ) values (
        ${familyA.familyId}, ${familyA.profileId}, ${generationId}, ${requestHash}, 1, 'failed_retryable',
        ${`ai-legacy-${suffix}`}, true, null, null, null
      )
    `;
    provider.mode = "ok";
    provider.payload = providerPayload(1);
    const callsBefore = provider.calls;
    await assert.rejects(
      familyA.runtime.generateQuiz({ profileId: familyA.profileId, prompt, images, generationId }),
      error => error.code === "AI_GENERATION_KEY_CONFLICT" && error.status === 409
    );
    assert.equal(provider.calls, callsBefore);
    const unchanged = await generationRow(familyA, generationId);
    assert.equal(unchanged.status, "failed_retryable");
    assert.equal(unchanged.request_hash, requestHash);
    assert.equal(unchanged.hash_version, 1);
    assert.equal(unchanged.attempt_count, null);
    assert.equal(unchanged.provider_call_count, null);
    const before = await familyA.runtime.getAiMetrics(familyA.profileId);
    assert.equal(before.generationCount, 4);
    assert.equal(before.providerCallAttempts, 5);

    const newGenerationId = `${generationId}-v2`;
    const created = await familyA.runtime.generateQuiz({ profileId: familyA.profileId, prompt, images, generationId: newGenerationId });
    assert.equal(created.generation.status, "completed");
    assert.equal(created.quiz.questions.length, 1);
    const legacyRow = await generationRow(familyA, generationId);
    assert.equal(legacyRow.status, "failed_retryable");
    assert.equal(legacyRow.request_hash, requestHash);
    assert.equal(legacyRow.hash_version, 1);
    assert.equal(legacyRow.attempt_count, null);
    assert.equal(legacyRow.provider_call_count, null);
    const newRow = await generationRow(familyA, newGenerationId);
    assert.equal(newRow.status, "completed");
    assert.equal(newRow.hash_version, 2);
    assert.equal(newRow.attempt_count, 1);
    assert.equal(newRow.provider_call_count, 1);
    const metrics = await familyA.runtime.getAiMetrics(familyA.profileId);
    assert.equal(metrics.generationCount, 5);
    assert.equal(metrics.attemptCount, 6);
    assert.equal(metrics.providerCallAttempts, 6);
    assert.equal(provider.calls, callsBefore + 1);
  });
});

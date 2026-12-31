import test from "node:test";
import assert from "node:assert/strict";
import { createClaudeCompatibility } from "../src/claude-compat.js";
import { createHashPort } from "../../prototype-local/m153-quiz-completion/src/simulated-adapters.js";

function memoryStorage() {
  const map = new Map();
  return {
    map,
    getItem: key => map.get(key) ?? null,
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: key => map.delete(key)
  };
}

function revisionQuiz(generationId, revisionOf, overrides = {}) {
  return {
    id: "ai-revision-m179",
    quizId: "ai-revision-m179",
    quizVersion: "v1",
    generationId,
    title: "Révision fixture M179",
    quizType: "revision",
    rev: true,
    revisionOf: {
      ...revisionOf,
      sourceScope: revisionOf.quizId.startsWith("catalogue-") ? "official" : "personal"
    },
    questions: [{
      q: "Question nouvelle de la fixture M179 ?",
      choices: ["A", "B"],
      answer: 0,
      why: "Explication de la fixture.",
      contentClassification: { level: "SIMPLE", justification: "Fixture texte uniquement." }
    }],
    ...overrides
  };
}

function envelope(generationId, revisionOf, overrides = {}) {
  const quiz = revisionQuiz(generationId, revisionOf, overrides);
  return {
    quiz,
    generation: {
      generationId,
      status: "completed",
      quizId: quiz.quizId,
      quizVersion: quiz.quizVersion,
      documentRevision: 1
    },
    documentRevision: 1
  };
}

async function withHarness(fn, generateQuiz) {
  const previous = globalThis.localStorage;
  const storage = memoryStorage();
  globalThis.localStorage = storage;
  const calls = [];
  const runtime = {
    async generateQuiz(args) {
      calls.push(args);
      if (generateQuiz) return generateQuiz(args, calls.length);
      return envelope(args.generationId, args.revisionOf);
    },
    async getAiGeneration(_profileId, generationId) {
      return { generation: { generationId, status: "failed_final" }, quiz: null };
    }
  };
  const compat = createClaudeCompatibility({
    runtime,
    familyId: "family-m179",
    profileId: "profile-m179",
    hashPort: createHashPort()
  });
  try {
    await fn({ compat, storage, calls });
  } finally {
    compat.dispose();
    globalThis.localStorage = previous;
  }
}

test("M179 sample.json transmet revisionOf, conserve la demande et accepte une révision SIMPLE traçable", async () => {
  await withHarness(async ({ compat, storage, calls }) => {
    const revisionOf = { quizId: "catalogue-m179", quizVersion: "v-1" };
    const quiz = await compat.use("sample").json("Réviser cette fixture", {
      images: [],
      level: "6e",
      chapterId: "geometrie-et-mesures",
      generationId: "gen-m179-official",
      revisionOf
    });
    assert.equal(quiz.quizType, "revision");
    assert.deepEqual(calls[0].revisionOf, revisionOf);
    assert.equal(calls[0].generationId, "gen-m179-official");
    const pending = storage.getItem("flamquiz.ai-pending.profile-m179");
    assert.equal(pending, null);
  });
});

test("M179 sample.json réutilise la même intention après une erreur réseau puis la termine", async () => {
  await withHarness(async ({ compat, storage, calls }) => {
    const revisionOf = { quizId: "personal-m179", quizVersion: "v-2" };
    const options = { images: [], generationId: "gen-m179-retry", revisionOf };
    await assert.rejects(() => compat.use("sample").json("Même révision", options), error => error.code === "NETWORK_UNAVAILABLE");
    const pending = JSON.parse(storage.getItem("flamquiz.ai-pending.profile-m179"));
    assert.equal(pending.generationId, "gen-m179-retry");
    assert.deepEqual(pending.request, {
      prompt: "Même révision",
      revisionOf,
      level: null,
      chapterId: null
    });
    const quiz = await compat.use("sample").json("Même révision", options);
    assert.equal(quiz.generationId, "gen-m179-retry");
    assert.equal(calls.length, 2);
    assert.equal(calls[0].generationId, calls[1].generationId);
    assert.equal(storage.getItem("flamquiz.ai-pending.profile-m179"), null);
  }, async (args, count) => {
    if (count === 1) {
      const error = new Error("offline");
      error.code = "NETWORK_UNAVAILABLE";
      error.retryable = true;
      throw error;
    }
    return envelope(args.generationId, args.revisionOf);
  });
});

test("M179 sample.json refuse une révision altérée sans effacer la récupération", async () => {
  await withHarness(async ({ compat, storage }) => {
    const revisionOf = { quizId: "catalogue-m179", quizVersion: "v-1" };
    await assert.rejects(() => compat.use("sample").json("Révision invalide", {
      images: [], generationId: "gen-m179-invalid", revisionOf
    }), error => error.code === "SERVER_RESPONSE_INVALID");
    const pending = JSON.parse(storage.getItem("flamquiz.ai-pending.profile-m179"));
    assert.equal(pending.generationId, "gen-m179-invalid");
    assert.equal(compat.use("sample").getPending().generationId, "gen-m179-invalid");
  }, async args => envelope(args.generationId, args.revisionOf, {
    revisionOf: { quizId: "catalogue-autre", quizVersion: "v-1", sourceScope: "official" }
  }));
});

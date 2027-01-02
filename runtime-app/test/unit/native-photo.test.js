import test from "node:test";
import assert from "node:assert/strict";
import { createNativePhotoController, PHOTO_PENDING_PREFIX } from "../../src/native-photo.js";
import { createClaudeCompatibility } from "../../../runtime/src/claude-compat.js";
import { createHashPort } from "../../../prototype-local/m153-quiz-completion/src/simulated-adapters.js";
import { writeLocalProfileDeletion } from "../../../runtime/src/profile-deletion.js";

const PROFILE = { profileId: "profile-a", level: "6e", displayName: "Alice" };
const PENDING_KEY = PHOTO_PENDING_PREFIX + PROFILE.profileId;

function memoryStorage() {
  const values = new Map();
  return {
    values,
    getItem: key => values.has(key) ? values.get(key) : null,
    setItem: (key, value) => { values.set(key, String(value)); },
    removeItem: key => { values.delete(key); }
  };
}

function photo(name, bad = false) {
  const file = new Blob([bad ? "corrupt" : "image"], { type: bad ? "image/png" : "image/jpeg" });
  Object.defineProperties(file, {
    name: { value: name },
    bad: { value: bad }
  });
  return file;
}

function quiz(count = 8, generationId = "gen-1") {
  return {
    id: "quiz-1",
    quizId: "quiz-1",
    quizVersion: "v1",
    generationId,
    title: "Les fractions",
    subject: "Maths",
    level: "6e",
    questions: Array.from({ length: count }, (_, index) => ({
      q: `Question ${index + 1} ?`,
      choices: [`Choix ${index + 1} A`, `Choix ${index + 1} B`, `Choix ${index + 1} C`],
      answer: 1,
      why: "Explication courte et exploitable.",
      tip: "Astuce courte.",
      choiceIds: [`q${index + 1}-a`, `q${index + 1}-b`, `q${index + 1}-c`]
    }))
  };
}

function flattenedQuiz(count = 8, generationId = "gen-1") {
  return { ...quiz(count, generationId), generationStatus: "completed", documentRevision: 1 };
}

function completedResult(generationId = "gen-1", count = 8) {
  return {
    quiz: quiz(count, generationId),
    generation: {
      generationId,
      status: "completed",
      quizId: "quiz-1",
      quizVersion: "v1",
      documentRevision: 1
    },
    documentRevision: 1
  };
}

function generationEnvelope(args, count = 8) {
  return {
    quiz: quiz(count, args.generationId),
    generation: {
      generationId: args.generationId,
      status: "completed",
      quizId: "quiz-1",
      quizVersion: "v1",
      documentRevision: 1
    },
    documentRevision: 1,
    duplicate: false
  };
}

function makeHarness(options = {}) {
  const storage = options.storage || memoryStorage();
  const calls = { generate: [], get: [], ready: [], quota: 0, revoked: [] };
  let online = options.online ?? true;
  const sanitizeImpl = options.sanitizeImpl || (async file => {
    if (file.bad) {
      const error = new Error("invalid image");
      error.code = "image_rejected";
      throw error;
    }
    return new Blob(["sanitized-image"], { type: "image/jpeg" });
  });
  const bridge = options.bridge || {
    use(name) {
      assert.equal(name, "sample");
      return {
        async json(prompt, args) {
          calls.generate.push({ prompt, args });
          return flattenedQuiz(options.questionCount ?? 8, `gen-${calls.generate.length}`);
        }
      };
    }
  };
  const runtime = options.runtime || {
    async getAiGeneration(profileId, generationId) {
      calls.get.push([profileId, generationId]);
      return completedResult(generationId, options.questionCount ?? 8);
    }
  };
  let nextObjectUrl = 0;
  const profile = options.profile || PROFILE;
  const controller = createNativePhotoController({
    profile,
    familyId: options.familyId || null,
    runtime,
    bridge,
    storage,
    sanitizeImpl,
    isOnline: () => online,
    isCurrent: options.isCurrent || (() => true),
    onChange: options.onChange || (() => {}),
    onQuizReady: value => { calls.ready.push(value); },
    onStartQuiz: options.onStartQuiz || (() => {}),
    onQuotaRefresh: () => { calls.quota += 1; },
    onProfileDeleted: options.onProfileDeleted || null,
    createObjectUrl: () => `blob:photo-${++nextObjectUrl}`,
    revokeObjectUrl: url => { calls.revoked.push(url); }
  });
  return {
    controller,
    storage,
    calls,
    setOnline(value) { online = value; }
  };
}

async function waitFor(predicate) {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    if (predicate()) return;
    await new Promise(resolve => setImmediate(resolve));
  }
  assert.fail("condition not reached");
}

async function withGlobalStorage(storage, callback) {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: storage });
  try {
    return await callback();
  } finally {
    if (descriptor) Object.defineProperty(globalThis, "localStorage", descriptor);
    else delete globalThis.localStorage;
  }
}

test("M187 selection native : aperçu, retrait, limite de trois photos et aucune persistance image", async () => {
  const harness = makeHarness();
  assert.equal(await harness.controller.selectFiles([photo("une.jpg"), photo("deux.jpg"), photo("trois.jpg")]), true);
  assert.equal(harness.controller.getState().status, "ready");
  assert.equal(harness.controller.getState().items.length, 3);
  assert.match(harness.controller.render(), /data-photo-preview="0"/);
  assert.match(harness.controller.render(), /blob:photo-1/);
  assert.equal(harness.storage.values.size, 0);
  assert.equal(await harness.controller.selectFiles([photo("quatre.jpg")]), false);
  assert.equal(harness.controller.getState().status, "invalid");
  assert.equal(harness.controller.getState().items.length, 3);
  assert.equal(await harness.controller.removeAt(1), true);
  assert.equal(harness.controller.getState().items.length, 2);
  assert.deepEqual(harness.calls.revoked, ["blob:photo-2"]);
  assert.equal(harness.storage.values.size, 0);
  harness.controller.destroy();
  assert.deepEqual(harness.calls.revoked.sort(), ["blob:photo-2", "blob:photo-3", "blob:photo-1"].sort());
});

test("M187 sélection mixte invalide : aucun envoi partiel, aucun pending et aucun nom de fichier affiché", async () => {
  const harness = makeHarness();
  assert.equal(await harness.controller.selectFiles([photo("valide.jpg"), photo("corrompue.png", true)]), false);
  assert.equal(harness.controller.getState().status, "invalid");
  assert.ok(harness.controller.getState().items.every(item => item.sanitized === null));
  assert.equal(harness.controller.getState().items.some(item => item.valid === false), true);
  assert.equal(await harness.controller.generate(), false);
  assert.equal(harness.calls.generate.length, 0);
  assert.equal(harness.storage.getItem(PENDING_KEY), null);
  const html = harness.controller.render();
  assert.doesNotMatch(html, /valide.jpg|corrompue.png|createImageBitmap|toBlob/);
});

test("M198 génération : contrat adaptatif, anti-double-clic, résultat validé avant lancement", async () => {
  let resolveGeneration;
  const calls = [];
  const bridge = {
    use: () => ({
      json(prompt, args) {
        calls.push({ prompt, args });
        return new Promise(resolve => { resolveGeneration = resolve; });
      }
    })
  };
  const harness = makeHarness({ bridge });
  await harness.controller.selectFiles([photo("lecon.jpg")]);
  const first = harness.controller.generate();
  assert.equal(await harness.controller.generate(), false);
  await waitFor(() => calls.length === 1);
  assert.equal(harness.controller.getState().status, "generating");
  assert.equal(harness.controller.getState().busy, true);
  assert.equal(Object.hasOwn(calls[0].args, "expectedQuestionCount"), false);
  assert.equal(calls[0].args.images.length, 1);
  assert.equal(calls[0].args.images[0].type, "image/jpeg");
  assert.match(calls[0].prompt, /entre 1 et 8 questions/);
  resolveGeneration(flattenedQuiz(2));
  assert.equal(await first, true);
  const state = harness.controller.getState();
  assert.equal(state.status, "success");
  assert.equal(state.quiz.questions.length, 2);
  assert.equal(state.quiz.profileId, PROFILE.profileId);
  assert.equal(state.items.length, 0);
  assert.equal(harness.calls.ready.length, 1);
  const html = harness.controller.render();
  assert.ok(html.indexOf("data-photo-result") < html.indexOf("data-photo-start"));
  assert.match(html, /2 questions/);
  assert.match(state.message, /2 questions validées et enregistrées/);
});

test("M198 réponse fournisseur invalide : aucun quiz accepté et aucune publication locale", async () => {
  const bridge = { use: () => ({ json: async () => flattenedQuiz(9, "gen-invalid") }) };
  const harness = makeHarness({ bridge });
  await harness.controller.selectFiles([photo("lecon.jpg")]);
  assert.equal(await harness.controller.generate(), false);
  assert.equal(harness.controller.getState().status, "error");
  assert.equal(harness.controller.getState().quiz, null);
  assert.equal(harness.calls.ready.length, 0);
  assert.match(harness.controller.getState().message, /contrat de 1 à 8 questions/);
});

test("M198 native generation enforces the 0/1/2/4/8/9 matrix and real-count labels", async t => {
  for (const count of [0, 1, 2, 4, 8, 9]) {
    await t.test(`${count} questions`, async () => {
      const harness = makeHarness({ questionCount: count });
      await harness.controller.selectFiles([photo("lecon.jpg")]);
      const created = await harness.controller.generate();
      const state = harness.controller.getState();
      assert.equal(harness.calls.generate.length, 1);
      assert.equal(Object.hasOwn(harness.calls.generate[0].args, "expectedQuestionCount"), false);
      if (count >= 1 && count <= 8) {
        assert.equal(created, true);
        assert.equal(state.quiz.questions.length, count);
        assert.equal(harness.calls.ready.length, 1);
        const label = `${count} question${count > 1 ? "s" : ""}`;
        assert.match(state.message, new RegExp(label));
        assert.match(harness.controller.render(), new RegExp(label));
        if (count === 1) assert.match(state.message, /1 question validée et enregistrée/);
      } else {
        assert.equal(created, false);
        assert.equal(state.quiz, null);
        assert.equal(harness.calls.ready.length, 0);
        assert.match(state.message, /contrat de 1 à 8 questions/);
      }
    });
  }
});

test("M198 native recovery enforces the 0/1/2/4/8/9 matrix", async t => {
  for (const count of [0, 1, 2, 4, 8, 9]) {
    await t.test(`${count} questions`, async () => {
      const storage = memoryStorage();
      storage.setItem(PENDING_KEY, JSON.stringify({ generationId: `gen-${count}`, fingerprint: "a".repeat(64), contractVersion: 2 }));
      const harness = makeHarness({ storage, questionCount: count });
      const recovered = await harness.controller.recover();
      const state = harness.controller.getState();
      if (count >= 1 && count <= 8) {
        assert.equal(recovered, true);
        assert.equal(state.quiz.questions.length, count);
        assert.equal(storage.getItem(PENDING_KEY), null);
        assert.match(state.message, new RegExp(`${count} question${count > 1 ? "s" : ""}`));
      } else {
        assert.equal(recovered, false);
        assert.equal(state.quiz, null);
        assert.ok(storage.getItem(PENDING_KEY));
        assert.equal(harness.calls.ready.length, 0);
      }
      assert.equal(harness.calls.generate.length, 0);
    });
  }
});

test("M198 legacy completed intent is explicitly recovered without a new POST", async () => {
  const storage = memoryStorage();
  storage.setItem(PENDING_KEY, JSON.stringify({ generationId: "gen-legacy", fingerprint: "a".repeat(64) }));
  await withGlobalStorage(storage, async () => {
    const generateCalls = [];
    const getCalls = [];
    const runtime = {
      async generateQuiz(args) {
        generateCalls.push(args);
        return generationEnvelope(args, 8);
      },
      async getAiGeneration(profileId, generationId) {
        getCalls.push([profileId, generationId]);
        return completedResult(generationId, 2);
      }
    };
    const compat = createClaudeCompatibility({ runtime, familyId: "family-a", profileId: PROFILE.profileId, hashPort: createHashPort() });
    const harness = makeHarness({ storage, runtime, bridge: compat });
    await harness.controller.selectFiles([photo("lecon.jpg")]);
    assert.equal(await harness.controller.generate(), false);
    assert.equal(generateCalls.length, 0);
    assert.equal(getCalls.length, 1);
    assert.ok(storage.getItem(PENDING_KEY));
    assert.equal(await harness.controller.recover(), true);
    assert.equal(generateCalls.length, 0);
    assert.equal(getCalls.length, 2);
    assert.equal(harness.controller.getState().quiz.questions.length, 2);
    assert.match(harness.controller.getState().message, /2 questions/);
    assert.equal(storage.getItem(PENDING_KEY), null);
    compat.dispose();
  });
});

test("M198 legacy retryable failure is followed by an explicit new intent", async () => {
  const storage = memoryStorage();
  storage.setItem(PENDING_KEY, JSON.stringify({ generationId: "gen-legacy-failed", fingerprint: "a".repeat(64) }));
  await withGlobalStorage(storage, async () => {
    const generateCalls = [];
    const getCalls = [];
    const runtime = {
      async generateQuiz(args) {
        generateCalls.push(args);
        return generationEnvelope(args, 4);
      },
      async getAiGeneration(profileId, generationId) {
        getCalls.push([profileId, generationId]);
        return { generation: { generationId, status: "failed_retryable" }, quiz: null };
      }
    };
    const compat = createClaudeCompatibility({ runtime, familyId: "family-a", profileId: PROFILE.profileId, hashPort: createHashPort() });
    const harness = makeHarness({ storage, runtime, bridge: compat });
    await harness.controller.selectFiles([photo("lecon.jpg")]);
    assert.equal(await harness.controller.generate(), false);
    assert.equal(generateCalls.length, 0);
    assert.equal(await harness.controller.recover(), false);
    assert.equal(generateCalls.length, 0);
    assert.equal(getCalls.length, 2);
    assert.equal(storage.getItem(PENDING_KEY), null);
    assert.match(harness.controller.getState().message, /nouvelle intention/);
    assert.equal(await harness.controller.generate(), true);
    assert.equal(generateCalls.length, 1);
    assert.notEqual(generateCalls[0].generationId, "gen-legacy-failed");
    assert.equal(harness.controller.getState().quiz.questions.length, 4);
    compat.dispose();
  });
});

test("M187 hors ligne : refus propre sans intention, puis reprise explicite sans double génération", async () => {
  const harness = makeHarness({ online: false });
  await harness.controller.selectFiles([photo("lecon.jpg")]);
  assert.equal(await harness.controller.generate(), false);
  assert.equal(harness.calls.generate.length, 0);
  assert.equal(harness.storage.getItem(PENDING_KEY), null);
  assert.match(harness.controller.getState().message, /Pas de connexion internet/);
  assert.equal(await harness.controller.recover(), false);
  assert.equal(harness.calls.generate.length, 0);
  harness.setOnline(true);
  assert.equal(await harness.controller.recover(), false);
  assert.equal(harness.calls.generate.length, 0);
  assert.equal(await harness.controller.generate(), true);
  assert.equal(harness.calls.generate.length, 1);
});

test("M187 retry avec le runtime réel : même generationId après échec retryable", async () => {
  const storage = memoryStorage();
  await withGlobalStorage(storage, async () => {
    const generateCalls = [];
    let fail = true;
    const runtime = {
      async generateQuiz(args) {
        generateCalls.push(args);
        if (fail) {
          const error = new Error("timeout");
          error.code = "AI_PROVIDER_TIMEOUT";
          error.retryable = true;
          throw error;
        }
        return generationEnvelope(args);
      },
      async getAiGeneration() { throw new Error("unexpected recovery"); }
    };
    const compat = createClaudeCompatibility({
      runtime,
      familyId: "family-a",
      profileId: PROFILE.profileId,
      hashPort: createHashPort()
    });
    const harness = makeHarness({ storage, runtime, bridge: compat });
    await harness.controller.selectFiles([photo("lecon.jpg")]);
    assert.equal(await harness.controller.generate(), false);
    const pending = JSON.parse(storage.getItem(PENDING_KEY));
    assert.equal(pending.contractVersion, 2);
    assert.equal(harness.controller.getState().retryable, true);
    fail = false;
    assert.equal(await harness.controller.generate(), true);
    assert.equal(generateCalls.length, 2);
    assert.equal(generateCalls[0].generationId, pending.generationId);
    assert.equal(generateCalls[1].generationId, pending.generationId);
    assert.equal(Object.hasOwn(generateCalls[0], "expectedQuestionCount"), false);
    assert.equal(Object.hasOwn(generateCalls[1], "expectedQuestionCount"), false);
    assert.equal(storage.getItem(PENDING_KEY), null);
    compat.dispose();
  });
});

test("M187 récupération après rechargement : GET scopé uniquement, quiz restauré et pending nettoyé", async () => {
  const storage = memoryStorage();
  storage.setItem(PENDING_KEY, JSON.stringify({ generationId: "gen-recover", fingerprint: "a".repeat(64) }));
  const harness = makeHarness({ storage });
  assert.equal(await harness.controller.recover(), true);
  assert.deepEqual(harness.calls.get, [[PROFILE.profileId, "gen-recover"]]);
  assert.equal(harness.calls.generate.length, 0);
  assert.equal(harness.controller.getState().quiz.profileId, PROFILE.profileId);
  assert.equal(storage.getItem(PENDING_KEY), null);
  const reloaded = makeHarness({ storage });
  assert.equal(await reloaded.controller.recover(), false);
  assert.equal(reloaded.calls.get.length, 0);
  assert.equal(reloaded.calls.generate.length, 0);
});

test("M187 changement de profil pendant une génération : réponse tardive ignorée et URLs révoquées", async () => {
  let resolveGeneration;
  const storage = memoryStorage();
  const bridge = {
    use: () => ({
      json: () => {
        storage.setItem(PENDING_KEY, JSON.stringify({ generationId: "gen-late", fingerprint: "b".repeat(64) }));
        return new Promise(resolve => { resolveGeneration = resolve; });
      }
    })
  };
  const harness = makeHarness({ storage, bridge });
  await harness.controller.selectFiles([photo("lecon.jpg")]);
  const operation = harness.controller.generate();
  await waitFor(() => Boolean(resolveGeneration));
  harness.controller.destroy();
  resolveGeneration(flattenedQuiz(8, "gen-late"));
  assert.equal(await operation, false);
  assert.equal(harness.calls.ready.length, 0);
  assert.equal(harness.controller.getState().quiz, null);
  assert.deepEqual(harness.calls.revoked, ["blob:photo-1"]);

  const recovered = makeHarness({ storage });
  assert.equal(await recovered.controller.recover(), true);
  assert.equal(recovered.calls.generate.length, 0);
  assert.deepEqual(recovered.calls.get, [[PROFILE.profileId, "gen-late"]]);
  assert.equal(recovered.controller.getState().quiz.profileId, PROFILE.profileId);
});

test("M198 récupération incertaine ou échouée v2 : pending conservé et aucun POST automatique", async () => {
  for (const status of ["running", "outcome_unknown", "failed_retryable"]) {
    const storage = memoryStorage();
    storage.setItem(PENDING_KEY, JSON.stringify({ generationId: `gen-${status}`, fingerprint: "c".repeat(64), contractVersion: 2 }));
    const runtime = {
      async getAiGeneration(profileId, generationId) {
        return { generation: { generationId, status }, quiz: null };
      }
    };
    const harness = makeHarness({ storage, runtime });
    assert.equal(await harness.controller.recover(), false);
    assert.equal(harness.calls.generate.length, 0);
    assert.ok(storage.getItem(PENDING_KEY));
    assert.equal(harness.controller.getState().generationId, `gen-${status}`);
    if (status === "failed_retryable") assert.equal(harness.controller.getState().retryable, true);
    else assert.equal(harness.controller.getState().retryable, false);
    assert.equal(await harness.controller.generate(), false);
    assert.equal(harness.calls.generate.length, 0);
  }
});

test("M187 isolation native : le pending et le résultat restent dans le profil courant", async () => {
  const storage = memoryStorage();
  storage.setItem(PENDING_KEY, JSON.stringify({ generationId: "gen-private-a", fingerprint: "e".repeat(64) }));
  const otherProfile = { ...PROFILE, profileId: "profile-b" };
  const other = makeHarness({ storage, profile: otherProfile });
  assert.equal(await other.controller.recover(), false);
  assert.equal(other.calls.get.length, 0);
  assert.equal(other.calls.generate.length, 0);
  assert.ok(storage.getItem(PENDING_KEY));
  await other.controller.selectFiles([photo("lecon-b.jpg")]);
  assert.equal(await other.controller.generate(), true);
  assert.equal(other.controller.getState().quiz.profileId, "profile-b");
  assert.equal(other.calls.ready[0].profileId, "profile-b");
  assert.ok(storage.getItem(PENDING_KEY));
});

test("M187 récupération défensive : identité étrangère ou pending illisible jamais écrasé", async () => {
  const storage = memoryStorage();
  storage.setItem(PENDING_KEY, JSON.stringify({ generationId: "gen-a", fingerprint: "d".repeat(64) }));
  const foreign = makeHarness({
    storage,
    runtime: { async getAiGeneration() { return { generation: { generationId: "gen-b", status: "completed" }, quiz: quiz() }; } }
  });
  assert.equal(await foreign.controller.recover(), false);
  assert.equal(foreign.controller.getState().status, "error");
  assert.ok(storage.getItem(PENDING_KEY));
  assert.equal(foreign.calls.generate.length, 0);

  storage.setItem(PENDING_KEY, "{invalid");
  const malformed = makeHarness({ storage });
  assert.equal(await malformed.controller.recover(), false);
  assert.equal(malformed.controller.getState().status, "error");
  assert.equal(storage.getItem(PENDING_KEY), "{invalid");
  assert.equal(malformed.calls.get.length, 0);
  assert.equal(malformed.calls.generate.length, 0);
});

const FAMILY_ID = "family-a";
const DELETION = {
  deletionId: "deletion-a",
  familyId: FAMILY_ID,
  profileId: PROFILE.profileId,
  familyRevision: 4,
  deletedAt: "2027-01-01T00:00:00.000Z"
};

test("M190 photo native : une génération tardive est purgée après suppression et ne repart pas au redémarrage", async () => {
  const storage = memoryStorage();
  const deleted = [];
  let resolveGeneration;
  const bridge = {
    use: () => ({
      json: () => {
        storage.setItem(PENDING_KEY, JSON.stringify({ generationId: "gen-late-delete", fingerprint: "a".repeat(64) }));
        return new Promise(resolve => { resolveGeneration = resolve; });
      }
    })
  };
  const harness = makeHarness({
    storage,
    bridge,
    familyId: FAMILY_ID,
    onProfileDeleted: profileId => {
      deleted.push(profileId);
      return Promise.reject(new Error("callback déjà invalidé"));
    }
  });
  await harness.controller.selectFiles([photo("lecon.jpg")]);
  const operation = harness.controller.generate();
  await waitFor(() => Boolean(resolveGeneration));
  assert.equal(writeLocalProfileDeletion(storage, DELETION), true);
  resolveGeneration(flattenedQuiz(8, "gen-late-delete"));
  assert.equal(await operation, false);
  assert.equal(harness.controller.getState().quiz, null);
  assert.equal(harness.controller.getState().items.length, 0);
  assert.equal(storage.getItem(PENDING_KEY), null);
  assert.equal(harness.calls.ready.length, 0);
  assert.equal(harness.calls.quota, 0);
  assert.deepEqual(deleted, [PROFILE.profileId]);

  const restarted = makeHarness({ storage, familyId: FAMILY_ID });
  assert.equal(await restarted.controller.recover(), false);
  assert.equal(await restarted.controller.generate(), false);
  assert.equal(restarted.calls.get.length, 0);
  assert.equal(restarted.calls.generate.length, 0);
  assert.equal(restarted.controller.getState().quiz, null);
});

test("M190 photo native : une récupération GET tardive ne restaure ni quiz ni pending après suppression", async () => {
  const storage = memoryStorage();
  storage.setItem(PENDING_KEY, JSON.stringify({ generationId: "gen-get-late", fingerprint: "b".repeat(64) }));
  let releaseGet;
  const runtime = {
    async getAiGeneration() {
      return await new Promise(resolve => { releaseGet = resolve; });
    }
  };
  const deleted = [];
  const harness = makeHarness({
    storage,
    runtime,
    familyId: FAMILY_ID,
    onProfileDeleted: profileId => { deleted.push(profileId); }
  });
  const recovery = harness.controller.recover();
  await waitFor(() => Boolean(releaseGet));
  writeLocalProfileDeletion(storage, DELETION);
  releaseGet(completedResult("gen-get-late"));
  assert.equal(await recovery, false);
  assert.equal(harness.controller.getState().quiz, null);
  assert.equal(storage.getItem(PENDING_KEY), null);
  assert.equal(harness.calls.ready.length, 0);
  assert.equal(harness.calls.generate.length, 0);
  assert.deepEqual(deleted, [PROFILE.profileId]);
});

test("M190 photo native : une validation d’image tardive ne réarmé pas la sélection supprimée", async () => {
  const storage = memoryStorage();
  let releaseSanitize;
  const sanitizeImpl = () => new Promise(resolve => { releaseSanitize = resolve; });
  const deleted = [];
  const harness = makeHarness({
    storage,
    sanitizeImpl,
    familyId: FAMILY_ID,
    onProfileDeleted: profileId => { deleted.push(profileId); }
  });
  const selection = harness.controller.selectFiles([photo("lecon.jpg")]);
  await waitFor(() => Boolean(releaseSanitize));
  writeLocalProfileDeletion(storage, DELETION);
  releaseSanitize(new Blob(["sanitized"], { type: "image/jpeg" }));
  assert.equal(await selection, false);
  assert.equal(harness.controller.getState().items.length, 0);
  assert.equal(harness.controller.getState().quiz, null);
  assert.equal(await harness.controller.generate(), false);
  assert.equal(harness.calls.generate.length, 0);
  assert.deepEqual(deleted, [PROFILE.profileId, PROFILE.profileId]);
});

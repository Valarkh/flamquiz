import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { createQuizGenerator } from "../../../backend/src/ai.js";

const html = fs.readFileSync(new URL("../../public/legacy/index.html", import.meta.url), "utf8");

function block(startMarker, endMarker) {
  const start = html.indexOf(startMarker);
  const end = html.indexOf(endMarker, start);
  assert.ok(start >= 0 && end > start, `missing inline block ${startMarker}`);
  return html.slice(start, end);
}

const context = vm.createContext({ console, URL, PROFIL: "profile-test" });
vm.runInContext([
  block("function texteQuiz(", "\nlet creation="),
  block("function classificationValide(", "function sessionTimestampValide("),
  block("function quizPourJeu(", "function play(")
].join("\n") + "\nthis.api = { questionsValides, preparer, enveloppeIaPublieeValide, quizStartValide, quizPourJeu };", context);
const { questionsValides, preparer, enveloppeIaPublieeValide, quizStartValide, quizPourJeu } = context.api;
const plain = value => value === undefined ? undefined : JSON.parse(JSON.stringify(value));

function makeQuiz(count) {
  return {
    title: "Leçon synthétique",
    subject: "Maths",
    questions: Array.from({ length: count }, (_, index) => ({
      q: `Question ${index + 1} ?`,
      choices: [`Choix ${index + 1} A`, `Choix ${index + 1} B`, `Choix ${index + 1} C`],
      answer: 0,
      why: `Explication ${index + 1}`,
      tip: `Astuce ${index + 1}`,
      choiceIds: [`q${index + 1}-a`, `q${index + 1}-b`, `q${index + 1}-c`]
    }))
  };
}

function published(value) {
  return { ...value, documentRevision: 1, quizId: "quiz-1", quizVersion: "v1", generationId: "gen-1", generationStatus: "completed" };
}

async function backendResult(value) {
  const generate = createQuizGenerator({
    provider: "openai",
    apiKey: "server-side-test-secret",
    model: "test-vision-model",
    fetchImpl: async () => ({
      ok: true,
      status: 200,
      headers: { get: () => null },
      json: async () => ({ choices: [{ message: { content: JSON.stringify(value) } }] })
    })
  });
  try {
    const result = await generate({ prompt: "Analyse la leçon", images: ["data:image/jpeg;base64,/9j/2Q=="] });
    return { accepted: true, count: result.questions.length };
  } catch (error) {
    return { accepted: false, code: error.code };
  }
}

test("M198 legacy inline enforces the 0/1/2/4/8/9 matrix for fallback and published envelopes", async t => {
  for (const count of [0, 1, 2, 4, 8, 9]) {
    await t.test(`${count} questions`, async () => {
      const value = makeQuiz(count);
      const expected = count >= 1 && count <= 8;
      assert.equal(questionsValides(value, true) !== null, expected, "fallback");
      assert.equal(preparer(value) !== null, expected, "preparer");
      assert.equal(enveloppeIaPublieeValide(published(value)), expected, "published envelope");
      assert.equal(questionsValides(value, false) !== null, count >= 1 && count <= 50, "general contract");
      const backend = await backendResult(value);
      if (count === 0) assert.deepEqual(backend, { accepted: true, count: 0 });
      else assert.equal(backend.accepted, expected, "backend parity");
    });
  }
});

test("M198 legacy inline refuses duplicates, equivalent choices and malformed structures", async t => {
  const cases = [
    ["duplicate questions", value => { value.questions[1].q = value.questions[0].q; }],
    ["equivalent choices", value => { value.questions[0].choices = ["10", "10.0", "12"]; }],
    ["two choices", value => { value.questions[0].choices = ["A", "B"]; }],
    ["missing why", value => { value.questions[0].why = ""; }],
    ["missing tip", value => { value.questions[0].tip = ""; }],
    ["invalid answer", value => { value.questions[0].answer = 8; }],
    ["numeric question", value => { value.questions[0].q = 42; }],
    ["numeric choice", value => { value.questions[0].choices[0] = 42; }]
  ];
  for (const [name, mutate] of cases) {
    await t.test(name, async () => {
      const value = makeQuiz(2);
      mutate(value);
      assert.equal(questionsValides(value, true), null);
      assert.equal(preparer(value), null);
      assert.equal((await backendResult(value)).accepted, false, "backend parity");
    });
  }
  assert.equal(questionsValides({ title: "Invalide", questions: null }, true), null);
  assert.equal(enveloppeIaPublieeValide({ ...published(makeQuiz(2)), documentRevision: 0 }), false);
});

test("M198 legacy inline applies backend length limits without truncation", async t => {
  const cases = [
    ["title", value => { value.title = "T".repeat(121); }],
    ["question", value => { value.questions[0].q = "Q".repeat(601); }],
    ["why", value => { value.questions[0].why = "W".repeat(601); }],
    ["tip", value => { value.questions[0].tip = "T".repeat(401); }],
    ["choice", value => { value.questions[0].choices[0] = "C".repeat(241); }]
  ];
  for (const [name, mutate] of cases) {
    await t.test(name, async () => {
      const value = makeQuiz(2);
      mutate(value);
      assert.equal(preparer(value), null);
      assert.equal((await backendResult(value)).accepted, false, "backend parity");
    });
  }
});

test("M198 legacy fallback preserves pedagogical metadata and choice correspondences", () => {
  const value = makeQuiz(2);
  value.lessonId = "lesson-1";
  value.chapitre = "Chapitre conservé";
  value.questions[0] = {
    ...value.questions[0],
    questionId: "question-1",
    questionVersion: "1",
    sourceRefs: ["https://example.test/lesson"],
    provenance: "Fixture synthétique M198",
    contentClassification: { level: "SIMPLE", justification: "Classification fournie." },
    feedbackByChoice: { 1: "Feedback ciblé" },
    transferCheck: {
      id: "transfer-1",
      q: "Question de transfert distincte ?",
      choices: ["Transfert A", "Transfert B", "Transfert C"],
      answer: 1,
      why: "Explication du transfert",
      feedbackByChoice: { 0: "Feedback du transfert" }
    }
  };
  value.questions[1] = {
    ...value.questions[1],
    questionId: "question-2",
    questionVersion: "1",
    sourceRefs: ["https://example.test/lesson"],
    provenance: "Fixture synthétique M198",
    contentClassification: { level: "INTERACTIF", justification: "Manipulation requise." },
    interaction: { kind: "physical-manipulation", instruction: "Manipule les cubes.", benefit: "Visualiser le volume." }
  };
  const original = JSON.parse(JSON.stringify(value));
  const prepared = preparer(value);
  assert.ok(prepared);
  assert.equal(prepared.contentProductionVersion, 1);
  assert.equal(prepared.pedagogicalContractVersion, 1);
  assert.equal(prepared.lessonId, "lesson-1");
  assert.equal(prepared.chapitre, "Chapitre conservé");
  assert.equal(quizStartValide(prepared), true);
  assert.deepEqual([...prepared.questions[0].choices], original.questions[0].choices, "indexed feedback and transfer disable shuffling");
  for (let index = 0; index < prepared.questions.length; index += 1) {
    const question = prepared.questions[index];
    const source = original.questions[index];
    const correctText = source.choices[source.answer];
    const correctId = source.choiceIds[source.answer];
    assert.equal(question.choices[question.answer], correctText);
    assert.equal(question.choiceIds[question.answer], correctId);
    for (const field of ["questionId", "questionVersion", "sourceRefs", "provenance", "contentClassification", "feedbackByChoice", "transferCheck", "interaction"]) {
      assert.deepEqual(plain(question[field]), plain(source[field]), `${field} preserved`);
    }
  }
  const projected = quizPourJeu(prepared);
  assert.equal(projected.questions[0].hasTransferCheck, true);
  assert.equal(projected.questions[0].transferCheckId, "transfer-1");
  assert.equal(Object.hasOwn(projected.questions[0], "transferCheck"), false);
  assert.deepEqual(plain(prepared.questions[0].transferCheck), original.questions[0].transferCheck, "stored document remains unchanged");
  assert.equal(quizStartValide(projected), true);
});

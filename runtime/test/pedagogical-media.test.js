import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
  PEDAGOGICAL_CONTRACT_VERSION,
  createChildQuiz,
  isValidPedagogicalContract,
  mediaDataUrl,
  sha256Bytes
} from "../src/pedagogical-media.js";
import { isValidQuizForStart } from "../src/session-protocol.js";

const SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180" viewBox="0 0 320 180" role="img" aria-label="Cubes de test"><title>Cubes de test</title><rect x="10" y="10" width="100" height="100" fill="#dae9fd" stroke="#14214f" stroke-width="3"/><text x="160" y="150" text-anchor="middle" font-family="sans-serif" font-size="20" fill="#14214f">TEST</text></svg>`;

function bytesOf(value) {
  return new TextEncoder().encode(value);
}

function base64Of(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function svgMedia(overrides = {}) {
  const bytes = bytesOf(SVG);
  return {
    mediaId: "media-q1-svg",
    questionId: "question-q1",
    questionVersion: "2026-12-31-m177-test-1",
    mimeType: "image/svg+xml",
    width: 320,
    height: 180,
    bytes: bytes.length,
    sha256: createHash("sha256").update(bytes).digest("hex"),
    dataBase64: base64Of(bytes),
    alt: "Un cube de test et son étiquette.",
    ...overrides
  };
}

function quiz() {
  return {
    id: "quiz-contract",
    quizId: "quiz-contract",
    quizVersion: "v1",
    title: "Quiz contrat pédagogique",
    pedagogicalContractVersion: PEDAGOGICAL_CONTRACT_VERSION,
    questions: [{
      questionId: "question-q1",
      questionVersion: "2026-12-31-m177-test-1",
      sourceRefs: ["https://example.test/m177/source-q1"],
      provenance: "Fixture de test originale M177.",
      q: "Question principale ?",
      choices: ["Alpha", "Beta", "Gamma"],
      answer: 1,
      why: "Beta est la réponse principale.",
      choiceIds: ["q1-a", "q1-b", "q1-c"],
      mediaRequired: true,
      media: [svgMedia()],
      feedbackByChoice: {
        "0": "Alpha ne correspond pas au comptage.",
        "2": "Gamma compte une unité en trop."
      },
      transferCheck: {
        id: "transfer-q1",
        q: "Question de transfert distincte ?",
        choices: ["Delta", "Epsilon"],
        answer: 0,
        why: "Delta transfère la notion.",
        feedbackByChoice: { "1": "Epsilon ne transfère pas la notion." }
      }
    }]
  };
}

test("SHA-256 et URL de média sont calculés sur les octets décodés", () => {
  const bytes = bytesOf(SVG);
  assert.equal(sha256Bytes(bytes), createHash("sha256").update(bytes).digest("hex"));
  assert.equal(mediaDataUrl(svgMedia()), `data:image/svg+xml;base64,${base64Of(bytes)}`);
});

test("un PNG valide est accepté et un contenu SVG déguisé en PNG est refusé", () => {
  const dataBase64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
  const bytes = Buffer.from(dataBase64, "base64");
  const value = quiz();
  value.questions[0].media[0] = svgMedia({
    mimeType: "image/png",
    width: 1,
    height: 1,
    bytes: bytes.length,
    sha256: createHash("sha256").update(bytes).digest("hex"),
    dataBase64
  });
  assert.equal(isValidPedagogicalContract(value), true);
  const disguised = quiz();
  disguised.questions[0].media[0].mimeType = "image/png";
  assert.equal(isValidPedagogicalContract(disguised), false);
});

test("le contrat média/feedback valide préserve les champs et reste jouable", () => {
  const value = quiz();
  assert.equal(isValidPedagogicalContract(value), true);
  assert.equal(isValidQuizForStart(value), true);
  const child = createChildQuiz(value);
  assert.equal(child.questions[0].transferCheck, undefined);
  assert.equal(child.questions[0].transferCheckId, "transfer-q1");
  assert.equal(child.questions[0].hasTransferCheck, true);
  assert.equal(JSON.stringify(child).includes("Delta transfère"), false);
  assert.equal(JSON.stringify(child).includes("Epsilon ne transfère"), false);
  assert.equal(isValidQuizForStart(child), true);
  assert.equal(value.questions[0].transferCheck.answer, 0, "le quiz auteur n'est pas muté");
});

test("les médias absents, altérés, interdits ou liés à une autre version sont refusés", () => {
  const missing = quiz();
  missing.questions[0].media = [];
  assert.equal(isValidPedagogicalContract(missing), false);
  assert.equal(isValidQuizForStart(missing), false);

  const altered = quiz();
  altered.questions[0].media[0].dataBase64 = base64Of(bytesOf(SVG.replace("TEST", "FAUX")));
  assert.equal(isValidPedagogicalContract(altered), false);

  const mime = quiz();
  mime.questions[0].media[0].mimeType = "text/html";
  assert.equal(isValidPedagogicalContract(mime), false);

  const dimensions = quiz();
  dimensions.questions[0].media[0].width = 321;
  assert.equal(isValidPedagogicalContract(dimensions), false);

  const size = quiz();
  size.questions[0].media[0].bytes += 1;
  assert.equal(isValidPedagogicalContract(size), false);

  const version = quiz();
  version.questions[0].media[0].questionVersion = "autre-version";
  assert.equal(isValidPedagogicalContract(version), false);

  const question = quiz();
  question.questions[0].media[0].questionId = "autre-question";
  assert.equal(isValidPedagogicalContract(question), false);

  const external = quiz();
  external.questions[0].media[0].url = "https://example.test/tracker";
  assert.equal(isValidPedagogicalContract(external), false);

  const privateScope = quiz();
  privateScope.questions[0].media[0].familyId = "family-a";
  assert.equal(isValidPedagogicalContract(privateScope), false);
});

test("les SVG actifs, les références externes et les dimensions excessives sont refusés", () => {
  for (const malicious of [
    SVG.replace("<title>", "<script>alert(1)</script><title>"),
    SVG.replace("<title>", "<foreignObject><body>test</body></foreignObject><title>"),
    SVG.replace("<rect ", "<image href=\"https://example.test/x.png\" "),
    SVG.replace("<svg ", "<svg onload=\"alert(1)\" ")
  ]) {
    const bytes = bytesOf(malicious);
    const value = quiz();
    value.questions[0].media[0] = svgMedia({
      bytes: bytes.length,
      sha256: createHash("sha256").update(bytes).digest("hex"),
      dataBase64: base64Of(bytes)
    });
    assert.equal(isValidPedagogicalContract(value), false);
  }
  const large = quiz();
  large.questions[0].media[0].width = 5000;
  assert.equal(isValidPedagogicalContract(large), false);
});

test("le feedback ciblé et le transfert mal formé sont refusés sans affecter les anciens quiz", () => {
  const feedback = quiz();
  feedback.questions[0].feedbackByChoice["1"] = "La bonne réponse ne doit pas être un distracteur.";
  assert.equal(isValidPedagogicalContract(feedback), false);
  const longFeedback = quiz();
  longFeedback.questions[0].feedbackByChoice["0"] = "x".repeat(241);
  assert.equal(isValidPedagogicalContract(longFeedback), false);
  const sameTransfer = quiz();
  sameTransfer.questions[0].transferCheck.q = sameTransfer.questions[0].q;
  assert.equal(isValidPedagogicalContract(sameTransfer), false);
  const noSources = quiz();
  noSources.questions[0].sourceRefs = [];
  assert.equal(isValidPedagogicalContract(noSources), false);
  const noProvenance = quiz();
  noProvenance.questions[0].provenance = "";
  assert.equal(isValidPedagogicalContract(noProvenance), false);
  const leakedChild = createChildQuiz(quiz());
  leakedChild.questions[0].transferCheck = { answer: 0 };
  assert.equal(isValidPedagogicalContract(leakedChild), false);

  const legacy = quiz();
  delete legacy.pedagogicalContractVersion;
  for (const key of ["questionId", "questionVersion", "mediaRequired", "media", "feedbackByChoice", "transferCheck", "sourceRefs", "provenance"]) {
    delete legacy.questions[0][key];
  }
  assert.equal(isValidPedagogicalContract(legacy), true);
  assert.equal(isValidQuizForStart(legacy), true);
  assert.equal(createChildQuiz(legacy).questions[0].hasTransferCheck, undefined);
});

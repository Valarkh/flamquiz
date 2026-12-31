import test from "node:test";
import assert from "node:assert/strict";
import { parseRuntimeConfig } from "../src/config.js";
import { isValidQuizForStart } from "../src/session-protocol.js";
import { revisionResourceRequestKey } from "../src/revision-contract.js";
import { readPendingRevision, writePendingRevision } from "../../runtime-app/src/revision-cache.js";
import {
  M180_QUESTION_VERSION, M180_SOURCE_QUESTION_ID,
  createM180ResourcePayload, createM180SourcePayload, createM180PersonalSourcePayload
} from "../../tests/fixtures/m180/synthetic-quiz.js";

const resourceIdentity = { quizId: "catalogue-resource", quizVersion: "v-resource" };
const configInput = {
  schemaVersion: 1,
  api: { baseUrl: "https://api.example.test" },
  supabase: { url: "https://project.supabase.co", anonKey: "sb_publishable_test_key-123456789" },
  ai: { provider: "unconfigured" }
};

function officialSource() {
  return {
    ...createM180SourcePayload(resourceIdentity),
    id: "catalogue-source",
    quizId: "catalogue-source",
    quizVersion: "v-source",
    contentScope: "official"
  };
}

class MemoryStorage {
  constructor() { this.values = new Map(); }
  getItem(key) { return this.values.has(key) ? this.values.get(key) : null; }
  setItem(key, value) { this.values.set(key, String(value)); }
  removeItem(key) { this.values.delete(key); }
}

test("M180 L1 — les anciens quiz restent valides et un lien officiel complet est accepté", () => {
  const legacy = { ...createM180ResourcePayload(), quizId: "personal-legacy", quizVersion: "v1" };
  assert.equal(isValidQuizForStart(legacy), true);
  assert.equal(isValidQuizForStart(officialSource()), true);
});

test("M180 L1 — les liens incohérents ou privés depuis une source officielle sont refusés", () => {
  const wrongVersion = officialSource();
  wrongVersion.revisionLinks[0].sourceQuestionVersion = "v-other";
  assert.equal(isValidQuizForStart(wrongVersion), false);
  const privateResource = officialSource();
  privateResource.revisionLinks[0].resource = {
    ...privateResource.revisionLinks[0].resource,
    scope: "personal",
    quizId: "personal-resource"
  };
  assert.equal(isValidQuizForStart(privateResource), false);
  const noQuestion = officialSource();
  noQuestion.revisionLinks[0].resource.questionIds = [];
  assert.equal(isValidQuizForStart(noQuestion), false);
});

test("M180 L1 — la configuration accepte seulement une clé publique explicite", () => {
  const config = parseRuntimeConfig({ ...configInput, revisionResources: { publicKey: "AQID" } });
  assert.equal(config.revisionResources.publicKey, "AQID");
  assert.equal(Object.isFrozen(config.revisionResources), true);
  assert.throws(() => parseRuntimeConfig({
    ...configInput,
    revisionResources: { publicKey: "AQID", privateKey: "secret" }
  }));
  assert.throws(() => parseRuntimeConfig({
    ...configInput,
    revisionResources: { publicKey: "not base64url!" }
  }));
});

test("M180 L1 — le pending de reprise est scopé et refuse un source invalide", () => {
  const storage = new MemoryStorage();
  const payload = createM180PersonalSourcePayload({
    quizId: "personal-source",
    quizVersion: "v1",
    profileId: "profile-a",
    resourceIdentity
  });
  const request = {
    source: { quizId: "personal-source", quizVersion: "v1" },
    questionId: M180_SOURCE_QUESTION_ID,
    questionVersion: M180_QUESTION_VERSION
  };
  assert.equal(writePendingRevision(storage, "profile-a", request, payload), true);
  assert.equal(readPendingRevision(storage, "profile-a").request.source.quizId, "personal-source");
  assert.equal(readPendingRevision(storage, "profile-b"), null);
  const invalid = { ...payload, questions: [{ ...payload.questions[0], q: "" }, payload.questions[1]] };
  assert.equal(writePendingRevision(storage, "profile-a", request, invalid), false);
  const otherVersion = { ...request, questionVersion: "v2" };
  assert.notEqual(revisionResourceRequestKey(request), revisionResourceRequestKey(otherVersion));
});

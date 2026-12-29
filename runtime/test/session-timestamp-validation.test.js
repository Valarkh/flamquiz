import test from "node:test";
import assert from "node:assert/strict";
import { SESSION_PROTOCOL_VERSION, isValidSessionState, sessionStamp } from "../src/session-protocol.js";

const PROFILE = "22222222-2222-4222-8222-222222222222";
function state(overrides = {}) {
  return {
    sessionVersion: SESSION_PROTOCOL_VERSION,
    status: "active",
    profileId: PROFILE,
    updatedAt: "2026-12-29T10:15:30.000Z",
    questionIndex: 0,
    score: 0,
    answers: [null],
    quiz: {
      title: "Test",
      questions: [{ q: "Question ?", choices: ["A", "B"], answer: 0 }]
    },
    ...overrides
  };
}

test("session protocol accepts valid UTC and offset-aware timestamps", () => {
  assert.equal(isValidSessionState(state()), true);
  assert.equal(isValidSessionState(state({ updatedAt: "2026-12-29T11:15:30+01:00" })), true);
});

test("session protocol rejects timestamps that cannot be parsed as dates", async t => {
  for (const updatedAt of ["", "not-a-date", "2026-99-99T25:61:61Z", "yesterday-ish"]) {
    await t.test(JSON.stringify(updatedAt), () => {
      assert.equal(isValidSessionState(state({ updatedAt })), false);
    });
  }
});

test("session stamp retains the valid timestamp representation for ordering", () => {
  const value = "2026-12-29T10:15:30.000Z";
  assert.equal(sessionStamp(state({ updatedAt: value })), value);
});

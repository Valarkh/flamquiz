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
  for (const updatedAt of ["", "not-a-date", "2026-99-99T25:61:61Z", "2026-02-31T10:00:00Z", "2025-02-29T10:00:00Z", "2026-12-29", "yesterday-ish"]) {
    await t.test(JSON.stringify(updatedAt), () => {
      assert.equal(isValidSessionState(state({ updatedAt })), false);
    });
  }
});

test("session stamp retains the valid timestamp representation for ordering", () => {
  const value = "2026-12-29T10:15:30.000Z";
  assert.equal(sessionStamp(state({ updatedAt: value })), value);
});

test("session stamp orders offset timestamps by instant, not lexical representation", () => {
  const earlier = state({ updatedAt: "2026-12-29T11:00:00+02:00" });
  const later = state({ updatedAt: "2026-12-29T10:00:00Z" });
  assert.equal(sessionStamp(earlier), "2026-12-29T09:00:00.000Z");
  assert.equal(sessionStamp(later), "2026-12-29T10:00:00.000Z");
  assert.ok(sessionStamp(earlier) < sessionStamp(later));
});

test("session stamp normalizes pausedAt and returns empty for malformed legacy values", () => {
  assert.equal(sessionStamp({ pausedAt: "2026-12-29T12:00:00+01:00" }), "2026-12-29T11:00:00.000Z");
  assert.equal(sessionStamp({ updatedAt: "not-a-date" }), "");
  assert.equal(sessionStamp({ updatedAt: "2026-02-31T10:00:00Z" }), "", "impossible calendar date is rejected");
  assert.equal(sessionStamp({ pausedAt: "2025-02-29T10:00:00Z" }), "", "non-leap-year date is rejected");
  assert.equal(sessionStamp({ clearedAt: "2026-12-29T25:00:00Z" }), "", "impossible clock time is rejected");
  assert.equal(sessionStamp({ updatedAt: "2026-12-29T10:00:00+25:00" }), "", "invalid UTC offset is rejected");
});


test("session protocol rejects impossible calendar dates instead of Date.parse normalization", () => {
  assert.equal(isValidSessionState(state({ updatedAt: "2026-02-31T10:00:00Z" })), false);
  assert.equal(isValidSessionState(state({ updatedAt: "2024-02-29T10:00:00Z" })), true);
});

test("session stamps normalize offsets before chronological comparison", () => {
  const earlier = sessionStamp(state({ updatedAt: "2026-12-29T11:00:00+01:00" }));
  const later = sessionStamp(state({ updatedAt: "2026-12-29T10:30:00Z" }));
  assert.equal(earlier, "2026-12-29T10:00:00.000Z");
  assert.ok(earlier < later, "normalized ISO timestamps preserve chronological ordering");
});


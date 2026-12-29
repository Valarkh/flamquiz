import test from "node:test";
import assert from "node:assert/strict";
import { SESSION_PROTOCOL_VERSION, SESSION_MESSAGE_TYPES, createSessionMessage, sessionMessageType } from "../src/session-protocol.js";

const PROFILE = "22222222-2222-4222-8222-222222222222";

test("session message factory protects version, type and profile envelope from payload overrides", () => {
  const message = createSessionMessage(SESSION_MESSAGE_TYPES.HELLO, PROFILE, {
    v: 999,
    type: "attacker:message",
    profileId: "foreign-profile",
    state: { harmless: true }
  });
  assert.equal(message.v, SESSION_PROTOCOL_VERSION);
  assert.equal(message.type, sessionMessageType(SESSION_MESSAGE_TYPES.HELLO));
  assert.equal(message.profileId, PROFILE);
  assert.deepEqual(message.state, { harmless: true });
});

test("session message factory still preserves allowed payload fields", () => {
  const message = createSessionMessage(SESSION_MESSAGE_TYPES.END, PROFILE, { outcome: "finished", traceId: "trace-1" });
  assert.equal(message.outcome, "finished");
  assert.equal(message.traceId, "trace-1");
});

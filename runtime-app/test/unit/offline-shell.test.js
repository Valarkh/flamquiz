import test from "node:test";
import assert from "node:assert/strict";
import { registerOfflineShell } from "../../src/offline-shell.js";

function fakeWindow() {
  const attributes = new Map();
  const events = [];
  class CustomEvent {
    constructor(type, options) {
      this.type = type;
      this.detail = options?.detail;
    }
  }
  class MessageChannel {
    constructor() {
      this.port1 = { onmessage: null, close() {} };
      this.port2 = { port1: this.port1 };
    }
  }
  return {
    attributes,
    events,
    CustomEvent,
    MessageChannel,
    setTimeout,
    clearTimeout,
    document: {
      documentElement: {
        setAttribute: (key, value) => attributes.set(key, value),
        removeAttribute: key => attributes.delete(key)
      }
    },
    dispatchEvent: event => events.push(event)
  };
}

test("M199 registration — état unsupported sans service worker", async () => {
  const windowImpl = fakeWindow();
  const result = await registerOfflineShell({ navigatorImpl: {}, windowImpl });
  assert.equal(result, null);
  assert.equal(windowImpl.attributes.get("data-offline-shell"), "unsupported");
});

test("M199 registration — enregistrement racine et état ready", async () => {
  const windowImpl = fakeWindow();
  const registration = { addEventListener() {}, active: {} };
  let argumentsReceived;
  const navigatorImpl = {
    serviceWorker: {
      controller: null,
      register: async (...args) => {
        argumentsReceived = args;
        return registration;
      },
      ready: Promise.resolve(registration)
    }
  };
  const result = await registerOfflineShell({ navigatorImpl, windowImpl });
  assert.equal(result, registration);
  assert.deepEqual(argumentsReceived, ["/sw.js", { scope: "/", updateViaCache: "none" }]);
  assert.equal(windowImpl.attributes.get("data-offline-shell"), "ready");
});

test("M199 registration — configuration publique transmise après activation", async () => {
  const windowImpl = fakeWindow();
  let message;
  const worker = {
    postMessage(value, ports) {
      message = value;
      queueMicrotask(() => ports[0].port1.onmessage({ data: { ok: true } }));
    }
  };
  const registration = { addEventListener() {}, active: worker };
  const navigatorImpl = {
    serviceWorker: {
      controller: worker,
      register: async () => registration,
      ready: Promise.resolve(registration)
    }
  };
  const config = { schemaVersion: 1, api: { baseUrl: "https://example.test" }, supabase: { url: "https://example.test", anonKey: "sb_publishable_test_123456" }, ai: { provider: "unconfigured" } };
  await registerOfflineShell({ config, navigatorImpl, windowImpl });
  assert.equal(message.type, "flamquiz:cache-public-config");
  assert.deepEqual(message.config, config);
  assert.equal(windowImpl.attributes.get("data-offline-shell"), "ready");
});

test("M199 registration — échec explicite sans contrôleur existant", async () => {
  const windowImpl = fakeWindow();
  const navigatorImpl = {
    serviceWorker: {
      controller: null,
      register: async () => { throw new Error("network"); }
    }
  };
  const result = await registerOfflineShell({ navigatorImpl, windowImpl });
  assert.equal(result, null);
  assert.equal(windowImpl.attributes.get("data-offline-shell"), "error");
  assert.equal(windowImpl.attributes.get("data-offline-shell-error"), "REGISTRATION_FAILED");
});

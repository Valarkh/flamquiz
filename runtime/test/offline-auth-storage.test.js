import test from "node:test";
import assert from "node:assert/strict";
import { createBrowserAuthStorage, createSupabaseAuth } from "../src/supabase-auth.js";

function memoryStorage() {
  const values = new Map();
  return {
    values,
    get length() { return values.size; },
    key: index => [...values.keys()][index] ?? null,
    getItem: key => values.has(key) ? values.get(key) : null,
    setItem: (key, value) => { values.set(key, String(value)); },
    removeItem: key => { values.delete(key); }
  };
}

const session = {
  access_token: "access-token",
  refresh_token: "refresh-token",
  user: { id: "user-1", email: "parent@example.test" }
};

test("browser auth storage finds the existing Supabase session without duplicating tokens", () => {
  const local = memoryStorage();
  const storage = createBrowserAuthStorage(local);
  storage.setItem("sb-example-auth-token", JSON.stringify(session));
  assert.equal(local.getItem("flamquiz.auth-storage-key.v1"), "sb-example-auth-token");
  assert.deepEqual(storage.getLastSession(), session);
  assert.equal(local.getItem("flamquiz.auth-storage-key.v1").includes("access-token"), false);
  assert.equal([...local.values.values()].filter(value => value.includes("access-token")).length, 1);
  storage.removeItem("sb-example-auth-token");
  assert.equal(storage.getLastSession(), null);
  assert.equal(local.getItem("flamquiz.auth-storage-key.v1"), null);
});

test("browser auth storage discovers a Supabase session persisted before adapter initialization", () => {
  const local = memoryStorage();
  local.setItem("sb-localhost-auth-token", JSON.stringify(session));
  const storage = createBrowserAuthStorage(local);
  assert.deepEqual(storage.getLastSession(), session);
  assert.equal(local.getItem("flamquiz.auth-storage-key.v1"), "sb-localhost-auth-token");
  assert.equal(local.getItem("flamquiz.auth-storage-key.v1").includes("access-token"), false);
  assert.equal([...local.values.values()].filter(value => value.includes("access-token")).length, 1);
  storage.removeItem("sb-localhost-auth-token");
  assert.equal(storage.getLastSession(), null);
  assert.equal(local.getItem("flamquiz.auth-storage-key.v1"), null);
});

test("browser auth storage ignores malformed or foreign values", () => {
  const local = memoryStorage();
  const storage = createBrowserAuthStorage(local);
  storage.setItem("sb-example-auth-token", JSON.stringify({ user: { id: "user-1" } }));
  assert.equal(storage.getLastSession(), null);
  local.setItem("flamquiz.auth-storage-key.v1", "missing");
  assert.equal(storage.getLastSession(), null);
});

test("Supabase auth exposes the persisted session only through the explicit offline port", async () => {
  const local = memoryStorage();
  const storage = createBrowserAuthStorage(local);
  storage.setItem("sb-example-auth-token", JSON.stringify(session));
  let clientOptions;
  const auth = createSupabaseAuth({
    config: { url: "http://127.0.0.1:54321", anonKey: "sb_publishable_test_key" },
    storage,
    createClient: (url, key, options) => {
      clientOptions = options;
      return { auth: {} };
    }
  });
  assert.equal(clientOptions.auth.storage, storage);
  assert.deepEqual(await auth.getOfflineSession(), session);
});

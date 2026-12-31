import { parseRevisionKeyring } from "./revision-keyring.js";

const SECRET_KEYS = new Set([
  "service_role", "service_role_key", "serviceRoleKey",
  "secret", "secret_key", "api_secret", "private_key", "privateKey"
]);

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function assert(condition, message) {
  if (!condition) throw new TypeError(message);
}

function assertPublicUrl(value, label) {
  assert(typeof value === "string" && value.length <= 2048, label + " must be a URL");
  let url;
  try { url = new URL(value); } catch { throw new TypeError(label + " must be a valid URL"); }
  const local = ["localhost", "127.0.0.1", "::1"].includes(url.hostname);
  assert(url.protocol === "https:" || (local && url.protocol === "http:"), label + " must use HTTPS outside local development");
  assert(!url.username && !url.password, label + " must not contain embedded credentials");
  assert(!url.search && !url.hash, label + " must not contain query parameters or fragments");
  return url.origin;
}

function rejectSecrets(value, path = "config") {
  if (!isPlainObject(value)) return;
  for (const [key, child] of Object.entries(value)) {
    assert(!SECRET_KEYS.has(key), path + "." + key + " is forbidden in public runtime configuration");
    if (isPlainObject(child)) rejectSecrets(child, path + "." + key);
  }
}

export function parseRuntimeConfig(input) {
  assert(isPlainObject(input), "runtime configuration must be an object");
  rejectSecrets(input);
  assert(input.schemaVersion === 1, "unsupported runtime configuration schemaVersion");
  assert(isPlainObject(input.api), "api configuration is required");
  assert(isPlainObject(input.supabase), "supabase configuration is required");
  const apiBaseUrl = assertPublicUrl(input.api.baseUrl, "api.baseUrl").replace(/\/$/, "");
  const supabaseUrl = assertPublicUrl(input.supabase.url, "supabase.url");
  const anonKey = input.supabase.anonKey;
  assert(typeof anonKey === "string" && anonKey.length >= 20 && anonKey.length <= 4096, "supabase.anonKey must be a public anon/publishable key");
  assert(!/^sb_secret_/i.test(anonKey), "supabase.anonKey must not be a secret key");
  if (anonKey.startsWith("eyJ")) {
    let claims;
    try { claims = JSON.parse(atob(anonKey.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))); }
    catch { throw new TypeError("supabase.anonKey JWT is malformed"); }
    assert(claims.role === "anon", "supabase.anonKey JWT must have the anon role");
  } else {
    assert(anonKey.startsWith("sb_publishable_"), "supabase.anonKey must be a publishable/anon key or a legacy anon JWT");
  }
  const ai = input.ai ?? { provider: "unconfigured" };
  assert(isPlainObject(ai), "ai configuration must be an object");
  const provider = ai.provider ?? "unconfigured";
  assert(["unconfigured", "server"].includes(provider), "AI provider must be selected and implemented server-side");
  let revisionResources = null;
  if (input.revisionResources !== undefined) {
    assert(isPlainObject(input.revisionResources) && Object.keys(input.revisionResources).length === 1,
      "invalid revision resources public configuration");
    if (Object.hasOwn(input.revisionResources, "publicKey")) {
      const publicKey = input.revisionResources.publicKey;
      assert(typeof publicKey === "string" && /^[A-Za-z0-9_-]+$/.test(publicKey), "invalid revision resources public configuration");
      const decoded = atob(publicKey.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - publicKey.length % 4) % 4));
      assert(decoded.length > 0 && decoded.length <= 4096, "invalid revision resources public key");
      revisionResources = Object.freeze({ publicKey });
    } else {
      assert(Object.hasOwn(input.revisionResources, "keyring"), "invalid revision resources public configuration");
      revisionResources = Object.freeze({ keyring: Object.freeze(parseRevisionKeyring(input.revisionResources.keyring)) });
    }
  }
  return Object.freeze({
    schemaVersion: 1,
    api: Object.freeze({ baseUrl: apiBaseUrl }),
    supabase: Object.freeze({ url: supabaseUrl, anonKey }),
    ai: Object.freeze({ provider }),
    ...(revisionResources ? { revisionResources } : {})
  });
}

export async function loadRuntimeConfig({
  fetchImpl = globalThis.fetch,
  url = "/runtime-config.json"
} = {}) {
  assert(typeof fetchImpl === "function", "fetch is unavailable");
  const response = await fetchImpl(url, { method: "GET", cache: "no-store", credentials: "omit" });
  if (!response.ok) throw new Error("runtime configuration could not be loaded (" + response.status + ")");
  return parseRuntimeConfig(await response.json());
}

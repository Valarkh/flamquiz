import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const TEMPLATE = readFileSync(new URL("../../public/sw.js", import.meta.url), "utf8");
const ORIGIN = "https://flamquiz.test";
const SCOPE = `${ORIGIN}/`;
const VERSION = "test-version";
const CACHE = `flamquiz-shell-${VERSION}`;
const LEGACY_CACHE = `flamquiz-app-shell-${VERSION}`;
const CONFIG_CACHE = "flamquiz-public-config-v1";
const MANIFEST = {
  version: VERSION,
  resources: ["/", "/index.html", "/assets/app.js"],
  legacyResources: [
    "/index.html",
    "/legacy/index.html",
    "/legacy/image-sanitizer.js",
    "/legacy/revision-legacy-sw.js",
    "/legacy/illustrations/logo.webp",
    "/shared/image-sanitizer.js"
  ]
};

function urlOf(input) {
  return new URL(typeof input === "string" ? input : input.url, SCOPE).href;
}

function contentType(path) {
  if (path.endsWith(".json")) return "application/json";
  if (path.endsWith(".js")) return "application/javascript";
  if (path.endsWith(".webp")) return "image/webp";
  return "text/html";
}

function createHarness(fetchImpl = null) {
  const listeners = new Map();
  const stores = new Map();
  let currentFetch = fetchImpl || (async input => {
    const url = new URL(urlOf(input));
    if (url.pathname === "/offline-shell-manifest.json") {
      return new Response(JSON.stringify(MANIFEST), { status: 200, headers: { "Content-Type": "application/json" } });
    }
    return new Response(`resource:${url.pathname}`, { status: 200, headers: { "Content-Type": contentType(url.pathname) } });
  });
  const caches = {
    async open(name) {
      if (!stores.has(name)) stores.set(name, new Map());
      const store = stores.get(name);
      return {
        async addAll(requests) {
          const responses = [];
          for (const request of requests) {
            const response = await currentFetch(request);
            if (!response.ok) throw new Error(`Precache failed: ${response.status}`);
            responses.push([urlOf(request), response]);
          }
          for (const [url, response] of responses) store.set(url, response);
        },
        async match(request) {
          const response = store.get(urlOf(request));
          return response?.clone();
        },
        async put(request, response) {
          store.set(urlOf(request), response);
        },
        async keys() {
          return [...store.keys()].map(url => new Request(url));
        }
      };
    },
    async keys() { return [...stores.keys()]; },
    async delete(name) { return stores.delete(name); }
  };
  const self = {
    location: new URL(SCOPE),
    clients: {
      claimed: 0,
      async claim() { this.claimed += 1; }
    },
    addEventListener(type, listener) { listeners.set(type, listener); }
  };
  runInNewContext(
    TEMPLATE.replaceAll("__OFFLINE_SHELL_VERSION__", VERSION),
    {
      self,
      caches,
      fetch: (input, init) => currentFetch(input, init),
      Request,
      Response,
      URL,
      Map,
      Set,
      Promise,
      JSON,
      Error,
      Number,
      Array,
      Object,
      String,
      Boolean,
      RegExp,
      Date,
      atob,
      Blob
    }
  );
  return {
    self,
    stores,
    setFetch(implementation) { currentFetch = implementation; },
    async match(cacheName, request) { return await (await caches.open(cacheName)).match(request); },
    async dispatch(type, init = {}) {
      let pending;
      const event = {
        ...init,
        waitUntil(promise) { pending = promise; },
        respondWith(promise) { pending = promise; }
      };
      assert.ok(listeners.has(type), `listener ${type} registered`);
      listeners.get(type)(event);
      return await pending;
    }
  };
}

async function install(harness) {
  await harness.dispatch("install");
}

test("worker unique — installe les caches natif et legacy séparés puis nettoie les anciennes versions", async () => {
  const harness = createHarness();
  harness.stores.set("flamquiz-shell-old", new Map([["old", new Response("old")]]));
  harness.stores.set("flamquiz-app-shell-old", new Map([["old", new Response("old")]]));
  harness.stores.set("unrelated-cache", new Map());
  await install(harness);

  const nativeUrls = [...harness.stores.get(CACHE).keys()].sort();
  assert.deepEqual(nativeUrls, [`${ORIGIN}/`, `${ORIGIN}/assets/app.js`, `${ORIGIN}/index.html`, `${ORIGIN}/offline-shell-manifest.json`].sort());
  assert.equal(nativeUrls.some(url => url.includes("/legacy/") || url.endsWith("/runtime-config.json")), false);
  const legacyUrls = [...harness.stores.get(LEGACY_CACHE).keys()].sort();
  for (const path of MANIFEST.legacyResources) assert.ok(legacyUrls.includes(`${ORIGIN}${path}`), path);
  assert.equal(legacyUrls.some(url => url.endsWith("/assets/app.js")), false);
  assert.equal(harness.stores.has("flamquiz-shell-old"), true);
  assert.equal(harness.stores.has("flamquiz-app-shell-old"), true);
  assert.equal(harness.self.clients.claimed, 0);

  await harness.dispatch("activate");
  assert.equal(harness.stores.has("flamquiz-shell-old"), false);
  assert.equal(harness.stores.has("flamquiz-app-shell-old"), false);
  assert.equal(harness.stores.has("unrelated-cache"), true);
  assert.equal(harness.stores.has(CACHE), true);
  assert.equal(harness.stores.has(LEGACY_CACHE), true);
  assert.equal(harness.self.clients.claimed, 1);
});

test("worker unique — un échec legacy supprime les nouveaux caches partiels et préserve l’ancienne version", async () => {
  const harness = createHarness(async input => {
    const url = new URL(urlOf(input));
    if (url.pathname === "/offline-shell-manifest.json") {
      return new Response(JSON.stringify(MANIFEST), { status: 200, headers: { "Content-Type": "application/json" } });
    }
    if (url.pathname === "/legacy/illustrations/logo.webp") return new Response("missing", { status: 404 });
    return new Response(`resource:${url.pathname}`, { status: 200, headers: { "Content-Type": contentType(url.pathname) } });
  });
  harness.stores.set("flamquiz-shell-old", new Map([["old", new Response("old")]]));
  harness.stores.set("flamquiz-app-shell-old", new Map([["old", new Response("old")]]));
  await assert.rejects(install(harness), /Precache failed: 404/);
  assert.equal(harness.stores.has(CACHE), false);
  assert.equal(harness.stores.has(LEGACY_CACHE), false);
  assert.equal(harness.stores.has("flamquiz-shell-old"), true);
  assert.equal(harness.stores.has("flamquiz-app-shell-old"), true);
  assert.equal(harness.self.clients.claimed, 0);
});

test("worker unique — sert le shell natif et le document legacy lors de navigations hors ligne", async () => {
  const harness = createHarness();
  await install(harness);
  harness.setFetch(async () => { throw new Error("offline"); });

  const native = await harness.dispatch("fetch", {
    request: { method: "GET", mode: "navigate", url: `${ORIGIN}/family` }
  });
  assert.equal(await native.text(), "resource:/index.html");

  const legacy = await harness.dispatch("fetch", {
    request: { method: "GET", mode: "navigate", url: `${ORIGIN}/legacy/index.html` }
  });
  assert.equal(await legacy.text(), "resource:/legacy/index.html");

  const illustration = await harness.dispatch("fetch", {
    request: { method: "GET", mode: "same-origin", url: `${ORIGIN}/legacy/illustrations/logo.webp` }
  });
  assert.equal(await illustration.text(), "resource:/legacy/illustrations/logo.webp");
});

test("worker unique — mirror la configuration publique validée sans l’introduire dans le cache natif", async () => {
  const harness = createHarness();
  await install(harness);
  const replies = [];
  const config = {
    schemaVersion: 1,
    api: { baseUrl: ORIGIN },
    supabase: { url: ORIGIN, anonKey: "sb_publishable_test_key_123456" },
    ai: { provider: "unconfigured" }
  };
  await harness.dispatch("message", {
    origin: ORIGIN,
    data: { type: "flamquiz:cache-public-config", config },
    ports: [{ postMessage: value => replies.push(value) }]
  });
  assert.equal(replies.length, 1);
  assert.equal(replies[0].ok, true);

  const publicConfig = await harness.match(CONFIG_CACHE, `${ORIGIN}/runtime-config.json`);
  const legacyConfig = await harness.match(LEGACY_CACHE, `${ORIGIN}/runtime-config.json`);
  const publicText = await publicConfig.text();
  assert.equal(publicText, await legacyConfig.text());
  assert.equal(harness.stores.get(CACHE).has(`${ORIGIN}/runtime-config.json`), false);

  await harness.dispatch("message", {
    origin: ORIGIN,
    data: { type: "flamquiz:cache-public-config", config: { ...config, revisionResources: { service_role_key: "private" } } },
    ports: [{ postMessage: value => replies.push(value) }]
  });
  assert.equal(replies[1].ok, false);
  assert.equal(replies[1].code, "PUBLIC_CONFIG_REJECTED");
  assert.equal(await (await harness.match(CONFIG_CACHE, `${ORIGIN}/runtime-config.json`)).text(), publicText);

  harness.setFetch(async () => { throw new Error("offline"); });
  const offline = await harness.dispatch("fetch", {
    request: { method: "GET", mode: "same-origin", url: `${ORIGIN}/runtime-config.json` }
  });
  assert.equal(offline.status, 200);
  assert.equal((await offline.json()).supabase.anonKey, "sb_publishable_test_key_123456");
});

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const TEMPLATE = readFileSync(new URL("../../app-shell-sw-template.js", import.meta.url), "utf8");
const ORIGIN = "https://flamquiz.test";
const SCOPE = `${ORIGIN}/`;
const CACHE = "flamquiz-app-shell-test";
const PRECACHE = ["./index.html", "./runtime-config.json", "./assets/app.js", "./legacy/index.html"];

function createHarness(fetchImpl = async request => new Response(`resource:${request.url}`, { status: 200 })) {
  const listeners = new Map();
  const stores = new Map();
  let currentFetch = fetchImpl;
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
            responses.push([request.url, response]);
          }
          for (const [url, response] of responses) store.set(url, response);
        },
        async match(request) {
          const url = typeof request === "string" ? request : request.url;
          return store.get(url);
        },
        async put(request, response) {
          const url = typeof request === "string" ? request : request.url;
          store.set(url, response);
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
    registration: { scope: SCOPE },
    location: new URL(SCOPE),
    clients: {
      claimed: 0,
      async claim() { this.claimed += 1; }
    },
    addEventListener(type, listener) { listeners.set(type, listener); }
  };
  runInNewContext(
    TEMPLATE.replace("__CACHE_NAME__", CACHE).replace("__PRECACHE__", JSON.stringify(PRECACHE)),
    {
      self,
      caches,
      fetch: request => currentFetch(request),
      Request,
      Response,
      URL,
      Map,
      Promise
    }
  );
  return {
    self,
    stores,
    setFetch(implementation) { currentFetch = implementation; },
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

test("app shell installs every resource and cleans old caches only on activation", async () => {
  const harness = createHarness();
  harness.stores.set("flamquiz-app-shell-old", new Map([["old", new Response("old")]]));
  harness.stores.set("unrelated-cache", new Map());
  await harness.dispatch("install");
  assert.deepEqual([...harness.stores.get(CACHE).keys()].sort(), [
    `${ORIGIN}/assets/app.js`,
    `${ORIGIN}/index.html`,
    `${ORIGIN}/legacy/index.html`,
    `${ORIGIN}/runtime-config.json`
  ]);
  assert.equal(harness.stores.has("flamquiz-app-shell-old"), true);
  assert.equal(harness.self.clients.claimed, 0);
  await harness.dispatch("activate");
  assert.equal(harness.stores.has("flamquiz-app-shell-old"), false);
  assert.equal(harness.stores.has("unrelated-cache"), true);
  assert.equal(harness.stores.has(CACHE), true);
  assert.equal(harness.self.clients.claimed, 1);
});

test("app shell removes a partial new cache after an HTTP precache failure and preserves the old one", async () => {
  const harness = createHarness(async request => new Response("missing", {
    status: request.url.endsWith("/assets/app.js") ? 404 : 200
  }));
  harness.stores.set("flamquiz-app-shell-old", new Map([["old", new Response("old")]]));
  await assert.rejects(harness.dispatch("install"), /Precache failed: 404/);
  assert.equal(harness.stores.has(CACHE), false);
  assert.equal(harness.stores.has("flamquiz-app-shell-old"), true);
  assert.equal(harness.self.clients.claimed, 0);
});

test("app shell removes a partial new cache after a network precache failure and preserves the old one", async () => {
  const harness = createHarness(async request => {
    if (request.url.endsWith("/runtime-config.json")) throw new Error("offline");
    return new Response("ok", { status: 200 });
  });
  harness.stores.set("flamquiz-app-shell-old", new Map([["old", new Response("old")]]));
  await assert.rejects(harness.dispatch("install"), /offline/);
  assert.equal(harness.stores.has(CACHE), false);
  assert.equal(harness.stores.has("flamquiz-app-shell-old"), true);
  assert.equal(harness.self.clients.claimed, 0);
});

test("app shell serves the cached index for an offline navigation", async () => {
  const harness = createHarness();
  await harness.dispatch("install");
  harness.setFetch(async () => { throw new Error("offline"); });
  const response = await harness.dispatch("fetch", {
    request: { method: "GET", mode: "navigate", url: `${ORIGIN}/family` }
  });
  assert.equal(await response.text(), `resource:${ORIGIN}/index.html`);
});

test("app shell serves the cached legacy document for an offline legacy navigation", async () => {
  const harness = createHarness();
  await harness.dispatch("install");
  harness.setFetch(async () => { throw new Error("offline"); });
  const response = await harness.dispatch("fetch", {
    request: { method: "GET", mode: "navigate", url: `${ORIGIN}/legacy/index.html` }
  });
  assert.equal(await response.text(), `resource:${ORIGIN}/legacy/index.html`);
});

test("app shell serves cached runtime config offline and refreshes it online", async () => {
  const harness = createHarness();
  await harness.dispatch("install");
  harness.setFetch(async () => { throw new Error("offline"); });
  const offline = await harness.dispatch("fetch", {
    request: { method: "GET", mode: "same-origin", url: `${ORIGIN}/runtime-config.json` }
  });
  assert.equal(await offline.text(), `resource:${ORIGIN}/runtime-config.json`);

  harness.setFetch(async () => new Response("updated-config", { status: 200 }));
  const online = await harness.dispatch("fetch", {
    request: { method: "GET", mode: "same-origin", url: `${ORIGIN}/runtime-config.json` }
  });
  assert.equal(await online.text(), "updated-config");
  assert.deepEqual([...harness.stores.keys()], [CACHE]);
  const cached = harness.stores.get(CACHE).get(`${ORIGIN}/runtime-config.json`);
  assert.equal(await cached.text(), "updated-config");
});

test("app shell serves a precached static resource without network", async () => {
  const harness = createHarness();
  await harness.dispatch("install");
  harness.setFetch(async () => { throw new Error("offline"); });
  const response = await harness.dispatch("fetch", {
    request: { method: "GET", mode: "same-origin", url: `${ORIGIN}/assets/app.js` }
  });
  assert.equal(await response.text(), `resource:${ORIGIN}/assets/app.js`);
});

const CACHE_PREFIX = "flamquiz-app-shell-";
const CACHE = "__CACHE_NAME__";
const PRECACHE = __PRECACHE__;
const ScopeURL = new URL(self.registration.scope);
const INDEX_URL = new URL("./index.html", ScopeURL).href;
const CONFIG_PATH = new URL("./runtime-config.json", ScopeURL).pathname;
const CONFIG_URL = new URL("./runtime-config.json", ScopeURL).href;
const PRECACHE_URLS = PRECACHE.map(path => new URL(path, ScopeURL).href);
const PATH_TO_URL = new Map(PRECACHE.map((path, index) => [new URL(PRECACHE_URLS[index]).pathname, PRECACHE_URLS[index]]));

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    try {
      await cache.addAll(PRECACHE_URLS.map(url => new Request(url, { cache: "reload" })));
    } catch (error) {
      await caches.delete(CACHE);
      throw error;
    }
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (request.mode === "navigate") {
    event.respondWith((async () => {
      try {
        return await fetch(request);
      } catch {
        const cache = await caches.open(CACHE);
        const fallback = PATH_TO_URL.get(url.pathname) || INDEX_URL;
        return await cache.match(fallback) || Response.error();
      }
    })());
    return;
  }
  if (url.pathname === CONFIG_PATH) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      try {
        const response = await fetch(request);
        if (response.ok) await cache.put(CONFIG_URL, response.clone());
        return response;
      } catch {
        return await cache.match(CONFIG_URL) || Response.error();
      }
    })());
    return;
  }
  const cachedUrl = PATH_TO_URL.get(url.pathname);
  if (!cachedUrl) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    return await cache.match(cachedUrl) || fetch(request);
  })());
});

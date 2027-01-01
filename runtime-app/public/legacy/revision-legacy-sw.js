const CACHE = "flamquiz-legacy-m180-v1";
const CORE = ["/legacy/index.html", "/legacy/image-sanitizer.js", "/shared/image-sanitizer.js"];

self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(key => key.startsWith("flamquiz-legacy-") && key !== CACHE).map(key => caches.delete(key))
  )).then(() => self.clients.claim()));
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || (!url.pathname.startsWith("/legacy/") && url.pathname !== "/shared/image-sanitizer.js")) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const response = await fetch(request);
      if (response.ok) await cache.put(url.pathname, response.clone());
      return response;
    } catch {
      const cached = await cache.match(url.pathname) || await caches.match(url.pathname);
      if (cached) return cached;
      if (request.mode === "navigate") {
        const core = await cache.match("/legacy/index.html") || await caches.match("/legacy/index.html");
        if (core) return core;
      }
      return Response.error();
    }
  })());
});

const BUILD_VERSION = "__OFFLINE_SHELL_VERSION__";
const CACHE_PREFIX = "flamquiz-shell-";
const CURRENT_CACHE = CACHE_PREFIX + BUILD_VERSION;
const LEGACY_CACHE_PREFIX = "flamquiz-app-shell-";
const LEGACY_CACHE = LEGACY_CACHE_PREFIX + BUILD_VERSION;
const CONFIG_CACHE = "flamquiz-public-config-v1";
const MANIFEST_URL = "/offline-shell-manifest.json";
const CONFIG_URL = "/runtime-config.json";
const CONFIG_MESSAGE = "flamquiz:cache-public-config";
const FORBIDDEN_CONFIG_KEYS = new Set([
  "service_role",
  "service_role_key",
  "servicerolekey",
  "secret",
  "secret_key",
  "api_secret",
  "private_key",
  "privatekey",
  "password",
  "access_token",
  "refresh_token",
  "authorization",
  "cookie"
]);

function response(body, status, contentType, code) {
  return new Response(body, {
    status,
    headers: {
      "Content-Type": contentType,
      "Cache-Control": "no-store",
      "X-FlamQuiz-Offline": code
    }
  });
}

function offlineDocument() {
  return response(`<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Flam’Quiz hors ligne</title></head>
<body style="font-family:system-ui,sans-serif;background:#0c1731;color:#f2f6ff;padding:2rem"><main><h1>Flam’Quiz</h1><p>Le shell hors ligne n’est pas disponible dans ce cache. Reconnecte-toi une fois pour installer ou réparer les ressources applicatives.</p><p>Aucune donnée familiale n’a été modifiée.</p></main></body></html>`, 503, "text/html; charset=utf-8", "shell-missing");
}

function validResourceList(resources, legacy) {
  if (!Array.isArray(resources) || resources.length === 0) return false;
  const unique = new Set();
  for (const path of resources) {
    if (typeof path !== "string" || !path.startsWith("/") || path.startsWith("//") || path.includes("/../") || path.includes("/./")) return false;
    if (path === CONFIG_URL || path === MANIFEST_URL || path.startsWith("/api/") || path.startsWith("/auth/") || path.startsWith("/rest/")) return false;
    const legacyOnlyPath = path === "/shared/image-sanitizer.js" || path.startsWith("/legacy/");
    const legacyPath = path === "/index.html" || legacyOnlyPath;
    if (legacy ? !legacyPath : legacyOnlyPath) return false;
    if (unique.has(path)) return false;
    unique.add(path);
  }
  return unique;
}

function validManifest(manifest) {
  if (!manifest || manifest.version !== BUILD_VERSION) return false;
  const resources = validResourceList(manifest.resources, false);
  if (!resources || !resources.has("/") || !resources.has("/index.html")) return false;
  if (manifest.legacyResources !== undefined && !validResourceList(manifest.legacyResources, true)) return false;
  return true;
}

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const manifestResponse = await fetch(MANIFEST_URL, { cache: "no-store", credentials: "omit" });
    if (!manifestResponse.ok) throw new Error("offline manifest unavailable");
    const manifestCopy = manifestResponse.clone();
    const manifest = await manifestResponse.json();
    if (!validManifest(manifest)) throw new Error("offline manifest invalid");
    const cache = await caches.open(CURRENT_CACHE);
    const legacyResources = manifest.legacyResources || [];
    const legacyCache = legacyResources.length > 0 ? await caches.open(LEGACY_CACHE) : null;
    try {
      await cache.addAll(manifest.resources);
      if (legacyCache) await legacyCache.addAll(legacyResources);
      await cache.put(MANIFEST_URL, manifestCopy);
    } catch (error) {
      await caches.delete(CURRENT_CACHE);
      if (legacyCache) await caches.delete(LEGACY_CACHE);
      throw error;
    }
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names
      .filter(name => (name.startsWith(CACHE_PREFIX) || name.startsWith(LEGACY_CACHE_PREFIX))
        && name !== CURRENT_CACHE && name !== LEGACY_CACHE)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

async function cachedOrNetwork(request, cacheName, missing, isValid = () => true) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request, { ignoreVary: true });
  try {
    const network = await fetch(request);
    if (network.ok && isValid(network)) return network;
    if (cached) return cached;
    if (network.ok) return missing();
    return network;
  } catch {
    if (cached) return cached;
    return missing();
  }
}

function navigationFallback(request) {
  return (async () => {
    const cache = await caches.open(CURRENT_CACHE);
    try {
      return await fetch(request);
    } catch {
      const shell = await cache.match("/index.html", { ignoreVary: true }) || await cache.match("/", { ignoreVary: true });
      return shell || offlineDocument();
    }
  })();
}

function jsonResponse(response) {
  return (response.headers.get("Content-Type") || "").includes("application/json");
}

function staticResource(request) {
  return cachedOrNetwork(request, CURRENT_CACHE, () => response("Ressource statique indisponible hors ligne.", 503, "text/plain; charset=utf-8", "resource-missing"), network => !(network.headers.get("Content-Type") || "").includes("text/html"));
}

function legacyResource(request) {
  return (async () => {
    const cache = await caches.open(LEGACY_CACHE);
    try {
      const network = await fetch(request);
      const html = (network.headers.get("Content-Type") || "").includes("text/html");
      if (network.ok && (request.mode === "navigate" || !html)) return network;
    } catch {}
    const cached = await cache.match(request, { ignoreVary: true });
    if (cached) return cached;
    if (request.mode === "navigate") {
      const fallback = await cache.match("/legacy/index.html", { ignoreVary: true });
      if (fallback) return fallback;
    }
    return response("Ressource legacy indisponible hors ligne.", 503, "text/plain; charset=utf-8", "resource-missing");
  })();
}

function publicConfig(request) {
  return cachedOrNetwork(request, CONFIG_CACHE, () => response(JSON.stringify({ ok: false, code: "OFFLINE_CONFIG_UNAVAILABLE" }), 503, "application/json; charset=utf-8", "config-missing"), jsonResponse);
}

function staticRequest(request, url) {
  if (!/^\/(?:assets|illustrations)\//.test(url.pathname)) return false;
  return /\.(?:js|css|webp|png|svg|jpe?g|woff2?)$/.test(url.pathname);
}

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/legacy/") || url.pathname === "/shared/image-sanitizer.js") {
    event.respondWith(legacyResource(request));
    return;
  }
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/auth/") || url.pathname.startsWith("/rest/")) return;
  if (url.pathname === CONFIG_URL) {
    event.respondWith(publicConfig(request));
    return;
  }
  if (url.pathname === MANIFEST_URL) {
    event.respondWith(cachedOrNetwork(request, CURRENT_CACHE, () => response("Manifeste hors ligne indisponible.", 503, "text/plain; charset=utf-8", "manifest-missing"), jsonResponse));
    return;
  }
  if (request.mode === "navigate") {
    event.respondWith(navigationFallback(request));
    return;
  }
  if (staticRequest(request, url)) event.respondWith(staticResource(request));
});

function assertPublicValue(value) {
  if (!value || typeof value !== "object") return;
  for (const [key, child] of Object.entries(value)) {
    const normalized = key.toLowerCase().replace(/-/g, "_");
    if (FORBIDDEN_CONFIG_KEYS.has(normalized)) throw new Error("private config key");
    assertPublicValue(child);
  }
}

function publicUrl(value) {
  if (typeof value !== "string" || value.length > 2048) throw new Error("invalid public URL");
  const url = new URL(value);
  const local = ["localhost", "127.0.0.1", "::1"].includes(url.hostname);
  if (!(url.protocol === "https:" || (local && url.protocol === "http:")) || url.username || url.password || url.search || url.hash) throw new Error("invalid public URL");
  return url.origin;
}

function publicAnonKey(value) {
  if (typeof value !== "string" || value.length < 20 || value.length > 4096 || /^sb_secret_/i.test(value)) throw new Error("invalid anon key");
  if (value.startsWith("sb_publishable_")) return value;
  if (!value.startsWith("eyJ")) throw new Error("invalid anon key");
  const claims = JSON.parse(atob(value.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
  if (claims.role !== "anon") throw new Error("invalid anon role");
  return value;
}

function normalizePublicConfig(config) {
  if (!config || config.schemaVersion !== 1 || !config.api || !config.supabase) throw new Error("invalid public config");
  const provider = config.ai?.provider ?? "unconfigured";
  if (!["unconfigured", "server"].includes(provider)) throw new Error("invalid AI provider");
  const normalized = {
    schemaVersion: 1,
    api: { baseUrl: publicUrl(config.api.baseUrl) },
    supabase: { url: publicUrl(config.supabase.url), anonKey: publicAnonKey(config.supabase.anonKey) },
    ai: { provider }
  };
  if (config.revisionResources !== undefined) normalized.revisionResources = config.revisionResources;
  assertPublicValue(normalized);
  return normalized;
}

function reply(event, value) {
  event.ports[0]?.postMessage(value);
}

self.addEventListener("message", event => {
  if (event.data?.type !== CONFIG_MESSAGE) return;
  event.waitUntil((async () => {
    try {
      if (event.origin !== self.location.origin) throw new Error("invalid config origin");
      const config = normalizePublicConfig(event.data.config);
      const serialized = JSON.stringify(config);
      const cache = await caches.open(CONFIG_CACHE);
      await cache.put(CONFIG_URL, response(serialized, 200, "application/json; charset=utf-8", "public-config"));
      const cacheNames = await caches.keys();
      if (cacheNames.includes(LEGACY_CACHE)) {
        const legacyCache = await caches.open(LEGACY_CACHE);
        await legacyCache.put(CONFIG_URL, response(serialized, 200, "application/json; charset=utf-8", "public-config"));
      }
      reply(event, { ok: true });
    } catch {
      reply(event, { ok: false, code: "PUBLIC_CONFIG_REJECTED" });
    }
  })());
});

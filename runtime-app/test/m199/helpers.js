import http from "node:http";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, extname, resolve, sep } from "node:path";
import { chromium } from "playwright";

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webp": "image/webp",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".woff": "font/woff",
  ".woff2": "font/woff2"
};

export async function startStaticServer(t, distDir) {
  const state = {
    distDir,
    origin: "",
    failManifest: false,
    failConfig: false,
    requests: [],
    configRequests: 0
  };
  const server = http.createServer(async (request, response) => {
    const pathname = decodeURIComponent(new URL(request.url, state.origin).pathname);
    state.requests.push({ method: request.method, path: pathname });
    if (pathname === "/runtime-config.json") {
      state.configRequests += 1;
      if (state.failConfig) {
        response.writeHead(503, { "Content-Type": "application/json", "Cache-Control": "no-store" });
        response.end(JSON.stringify({ ok: false, code: "TEST_CONFIG_UNAVAILABLE" }));
        return;
      }
      response.writeHead(200, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "Vary": "Origin" });
      response.end(JSON.stringify({
        schemaVersion: 1,
        api: { baseUrl: state.origin },
        supabase: { url: state.origin, anonKey: "sb_publishable_m199_test_key_123456" },
        ai: { provider: "unconfigured" }
      }));
      return;
    }
    if (state.failManifest && pathname === "/offline-shell-manifest.json") {
      response.writeHead(503, { "Content-Type": "text/plain; charset=utf-8" });
      response.end("manifest unavailable");
      return;
    }
    const relative = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
    const root = resolve(state.distDir);
    const file = resolve(root, relative);
    if (file !== root && !file.startsWith(root + sep)) {
      response.writeHead(403);
      response.end();
      return;
    }
    try {
      const body = await readFile(file);
      response.writeHead(200, {
        "Content-Type": MIME[extname(file)] || "application/octet-stream",
        "Cache-Control": "no-cache",
        "Vary": "Origin",
        "Content-Length": body.length
      });
      response.end(request.method === "HEAD" ? undefined : body);
    } catch {
      if (!extname(pathname)) {
        const body = await readFile(resolve(root, "index.html"));
        response.writeHead(200, { "Content-Type": MIME[".html"], "Cache-Control": "no-cache", "Vary": "Origin" });
        response.end(body);
        return;
      }
      response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      response.end("not found");
    }
  });
  await new Promise((resolveListen, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolveListen);
  });
  state.origin = `http://127.0.0.1:${server.address().port}`;
  state.server = server;
  t.after(() => new Promise(resolveClose => server.close(resolveClose)));
  return state;
}

export async function openPage(t, origin) {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 360, height: 640 } });
  const page = await context.newPage();
  const evidence = { pageErrors: [], consoleErrors: [], externalRequests: [], responses: [] };
  page.on("pageerror", error => evidence.pageErrors.push(error.message));
  page.on("console", message => {
    if (message.type() === "error") evidence.consoleErrors.push(message.text());
  });
  page.on("request", request => {
    const url = new URL(request.url());
    if (url.origin !== origin && ["http:", "https:"].includes(url.protocol)) evidence.externalRequests.push(request.url());
  });
  page.on("response", response => {
    evidence.responses.push({ path: new URL(response.url()).pathname, status: response.status(), fromServiceWorker: response.fromServiceWorker() });
  });
  t.after(() => browser.close());
  return { browser, context, page, evidence };
}

export async function waitForShell(page, status = "ready") {
  await page.waitForFunction(expected => document.documentElement.dataset.offlineShell === expected, status, { timeout: 30000 });
}

export async function waitForAuth(page) {
  await page.locator("#auth-form").waitFor({ timeout: 30000 });
}

export async function cacheFacts(page) {
  return await page.evaluate(async () => {
    const names = await caches.keys();
    const shells = {};
    for (const name of names.filter(name => name.startsWith("flamquiz-shell-"))) {
      const cache = await caches.open(name);
      shells[name] = (await cache.keys()).map(request => request.url);
    }
    const configCache = await caches.open("flamquiz-public-config-v1");
    const registrations = await navigator.serviceWorker.getRegistrations();
    return {
      url: location.href,
      navigatorOnLine: navigator.onLine,
      status: document.documentElement.dataset.offlineShell || null,
      error: document.documentElement.dataset.offlineShellError || null,
      controller: navigator.serviceWorker.controller?.scriptURL || null,
      shells,
      configCached: Boolean(await configCache.match("/runtime-config.json")),
      cacheNames: names,
      registrations: registrations.map(registration => ({
        scope: registration.scope,
        active: registration.active?.state || null,
        waiting: registration.waiting?.state || null,
        installing: registration.installing?.state || null
      }))
    };
  });
}

export async function saveEvidence(name, page, facts) {
  const directory = process.env.M199_ARTIFACT_DIR || "/tmp/m199-artifacts";
  await mkdir(directory, { recursive: true });
  const screenshot = `${directory}/${name}.png`;
  await page.screenshot({ path: screenshot, fullPage: true });
  const payload = {
    name,
    headSha: process.env.CI_HEAD_SHA || process.env.GITHUB_SHA || null,
    runId: process.env.GITHUB_RUN_ID || null,
    runAttempt: process.env.GITHUB_RUN_ATTEMPT || null,
    capturedAt: new Date().toISOString(),
    facts,
    screenshot: `${name}.png`
  };
  await writeFile(`${directory}/${name}.json`, JSON.stringify(payload, null, 2) + "\n");
}

export async function readJson(path) {
  return JSON.parse(await readFile(path, "utf8"));
}

export function artifactDirectory() {
  return process.env.M199_ARTIFACT_DIR || "/tmp/m199-artifacts";
}

export async function writeArtifact(name, content) {
  const directory = artifactDirectory();
  await mkdir(dirname(resolve(directory, name)), { recursive: true });
  await writeFile(resolve(directory, name), content);
}

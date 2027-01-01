import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { cacheFacts, openPage, readJson, saveEvidence, startStaticServer, waitForAuth, waitForShell } from "./helpers.js";

const APP_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const DIST_DIR = resolve(APP_DIR, "dist");

test("M199 — installation, coupure, rechargement, routes, erreurs et retour réseau", async t => {
  const server = await startStaticServer(t, DIST_DIR);
  const { context, page, evidence } = await openPage(t, server.origin);

  await t.test("1. première visite en ligne : shell et ressources essentielles cachés", async () => {
    await page.goto(server.origin, { waitUntil: "domcontentloaded" });
    await waitForAuth(page);
    await waitForShell(page);
    const manifest = await readJson(resolve(DIST_DIR, "offline-shell-manifest.json"));
    const facts = await cacheFacts(page);
    const cacheName = `flamquiz-shell-${manifest.version}`;
    const cached = facts.shells[cacheName] || [];
    for (const path of manifest.resources) {
      assert.ok(cached.includes(new URL(path, server.origin).href), `missing cached resource ${path}`);
    }
    assert.equal(facts.configCached, true);
    assert.equal(facts.controller, `${server.origin}/sw.js`);
    assert.equal(cached.some(url => url.includes("/runtime-config.json")), false);
    assert.equal(cached.some(url => /\/(?:family|profiles|auth|rest|legacy)\//.test(url)), false);
    assert.deepEqual(evidence.externalRequests.filter(url => /fonts\.(?:googleapis|gstatic)\.com/.test(url)), []);
    await saveEvidence("01-first-online", page, { manifestVersion: manifest.version, resourceCount: manifest.resources.length, cache: facts });
  });

  await t.test("1b. configuration avec clé secrète refusée sans remplacer le cache public", async () => {
    const result = await page.evaluate(async () => {
      const config = {
        schemaVersion: 1,
        api: { baseUrl: location.origin },
        supabase: { url: location.origin, anonKey: "sb_" + "secret_" + "m199_invalid_key_123456" },
        ai: { provider: "unconfigured" }
      };
      const channel = new MessageChannel();
      const answer = new Promise(resolve => { channel.port1.onmessage = event => resolve(event.data); });
      navigator.serviceWorker.controller.postMessage({ type: "flamquiz:cache-public-config", config }, [channel.port2]);
      const reply = await answer;
      const cache = await caches.open("flamquiz-public-config-v1");
      const cached = await cache.match("/runtime-config.json");
      const current = cached ? await cached.json() : null;
      return { reply, publicKeyPreserved: current?.supabase?.anonKey?.startsWith("sb_publishable_") === true };
    });
    assert.deepEqual(result.reply, { ok: false, code: "PUBLIC_CONFIG_REJECTED" });
    assert.equal(result.publicKeyPreserved, true);
    await saveEvidence("01b-private-config-rejected", page, { result });
  });

  await t.test("2. passage hors ligne après installation : interface toujours accessible", async () => {
    await context.setOffline(true);
    await waitForAuth(page);
    const facts = await cacheFacts(page);
    assert.equal(facts.navigatorOnLine, false);
    assert.equal(await page.locator("#auth-form").count(), 1);
    await saveEvidence("02-offline-dom", page, { cache: facts });
  });

  await t.test("3. rechargement hors ligne : document, bundles et configuration servis par le worker", async () => {
    const start = evidence.responses.length;
    const response = await page.reload({ waitUntil: "domcontentloaded" });
    await waitForAuth(page);
    const responses = evidence.responses.slice(start);
    assert.equal(response.status(), 200);
    assert.equal(response.fromServiceWorker(), true);
    assert.ok(responses.some(item => item.path.endsWith(".js") && item.status === 200 && item.fromServiceWorker));
    assert.ok(responses.some(item => item.path.endsWith(".css") && item.status === 200 && item.fromServiceWorker));
    assert.ok(responses.some(item => item.path === "/runtime-config.json" && item.status === 200 && item.fromServiceWorker));
    await saveEvidence("03-offline-reload", page, { responses, cache: await cacheFacts(page) });
  });

  await t.test("5. navigation vers une route interne hors ligne : repli applicatif", async () => {
    const response = await page.goto(`${server.origin}/quizzes/m199`, { waitUntil: "domcontentloaded" });
    await waitForAuth(page);
    assert.equal(response.status(), 200);
    assert.equal(response.fromServiceWorker(), true);
    assert.equal(new URL(page.url()).pathname, "/quizzes/m199");
    await saveEvidence("05-offline-internal-route", page, { cache: await cacheFacts(page) });
  });

  await t.test("6a. ressource absente du cache : erreur explicite sans écran incohérent", async () => {
    const result = await page.evaluate(async () => {
      const response = await fetch("/illustrations/m199-absent.webp");
      return { status: response.status, code: response.headers.get("X-FlamQuiz-Offline"), body: await response.text() };
    });
    assert.equal(result.status, 503);
    assert.equal(result.code, "resource-missing");
    assert.match(result.body, /Ressource statique indisponible hors ligne/);
    await saveEvidence("06a-missing-resource", page, { result });
  });

  await t.test("6b. configuration absente : erreur de configuration explicite, shell toujours lisible", async () => {
    await page.evaluate(async () => {
      const cache = await caches.open("flamquiz-public-config-v1");
      await cache.delete("/runtime-config.json");
    });
    const response = await page.reload({ waitUntil: "domcontentloaded" });
    await page.getByText("Configuration de connexion indisponible.").waitFor({ timeout: 30000 });
    assert.equal(response.status(), 200);
    assert.equal(response.fromServiceWorker(), true);
    assert.equal(await page.locator("#auth-form").count(), 0);
    await saveEvidence("06b-missing-public-config", page, { cache: await cacheFacts(page) });
  });

  await t.test("9. retour du réseau : requêtes réseau réelles et reprise normale", async () => {
    const requestStart = server.requests.length;
    const configStart = server.configRequests;
    const expectedPath = new URL(page.url()).pathname;
    await context.setOffline(false);
    await page.reload({ waitUntil: "domcontentloaded" });
    await waitForAuth(page);
    await waitForShell(page);
    const requests = server.requests.slice(requestStart);
    assert.ok(requests.some(request => request.path === expectedPath));
    assert.ok(server.configRequests > configStart);
    assert.equal((await cacheFacts(page)).configCached, true);
    await saveEvidence("09-network-restored", page, { requests, configRequests: server.configRequests, cache: await cacheFacts(page) });
  });

  assert.deepEqual(evidence.pageErrors, []);
});

test("M199 — fermeture du navigateur puis réouverture hors ligne avec profil persistant", async t => {
  const server = await startStaticServer(t, DIST_DIR);
  const profile = await mkdtemp(join(tmpdir(), "m199-chromium-profile-"));
  let context;
  t.after(async () => {
    await context?.close().catch(() => {});
    await rm(profile, { recursive: true, force: true });
  });
  context = await chromium.launchPersistentContext(profile, { headless: true, viewport: { width: 360, height: 640 } });
  let page = await context.newPage();
  await page.goto(server.origin, { waitUntil: "domcontentloaded" });
  await waitForAuth(page);
  await waitForShell(page);
  const before = await cacheFacts(page);
  await context.close();

  context = await chromium.launchPersistentContext(profile, { headless: true, viewport: { width: 360, height: 640 } });
  await context.setOffline(true);
  page = await context.newPage();
  const response = await page.goto(server.origin, { waitUntil: "domcontentloaded" });
  await waitForAuth(page);
  const after = await cacheFacts(page);
  assert.equal(response.status(), 200);
  assert.equal(response.fromServiceWorker(), true);
  assert.equal(after.navigatorOnLine, false);
  assert.deepEqual(Object.keys(after.shells), Object.keys(before.shells));
  assert.equal(after.configCached, true);
  await saveEvidence("04-browser-restart-offline", page, { before, after });
});

test("M199 — échec d’installation explicite puis récupération en ligne et hors ligne", async t => {
  const server = await startStaticServer(t, DIST_DIR);
  server.failManifest = true;
  const { context, page } = await openPage(t, server.origin);
  await page.goto(server.origin, { waitUntil: "domcontentloaded" });
  await waitForAuth(page);
  await waitForShell(page, "error");
  const failed = await cacheFacts(page);
  assert.deepEqual(Object.keys(failed.shells), []);
  assert.equal(failed.configCached, false);
  await saveEvidence("10a-install-failed", page, { cache: failed });

  server.failManifest = false;
  await page.reload({ waitUntil: "domcontentloaded" });
  await waitForAuth(page);
  await waitForShell(page);
  const recovered = await cacheFacts(page);
  assert.equal(Object.keys(recovered.shells).length, 1);
  assert.equal(recovered.configCached, true);
  await context.setOffline(true);
  const response = await page.reload({ waitUntil: "domcontentloaded" });
  await waitForAuth(page);
  assert.equal(response.fromServiceWorker(), true);
  await saveEvidence("10b-install-recovered-offline", page, { cache: await cacheFacts(page) });
});

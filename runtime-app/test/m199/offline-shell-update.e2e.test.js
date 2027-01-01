import test from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { cacheFacts, openPage, readJson, saveEvidence, startStaticServer, waitForAuth, waitForShell, writeArtifact } from "./helpers.js";

const execute = promisify(execFile);
const APP_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const DIST_DIR = resolve(APP_DIR, "dist");

test("M199 — nouvelle version en ligne, attente cohérente et nettoyage des anciens caches", async t => {
  const updateRoot = await mkdtemp(join(tmpdir(), "m199-update-build-"));
  const updateDist = join(updateRoot, "dist");
  t.after(() => rm(updateRoot, { recursive: true, force: true }));
  const server = await startStaticServer(t, DIST_DIR);
  const { context, page } = await openPage(t, server.origin);
  await page.goto(server.origin, { waitUntil: "domcontentloaded" });
  await waitForAuth(page);
  await waitForShell(page);
  const initialManifest = await readJson(resolve(DIST_DIR, "offline-shell-manifest.json"));
  const oldCache = `flamquiz-shell-${initialManifest.version}`;

  const build = await execute("npm", ["run", "build", "--", "--outDir", updateDist], {
    cwd: APP_DIR,
    env: { ...process.env, OFFLINE_SHELL_VERSION_SALT: "m199-update-probe" },
    maxBuffer: 1024 * 1024
  });
  await writeArtifact("07a-update-build.log", build.stdout + build.stderr);
  const updateManifest = await readJson(resolve(updateDist, "offline-shell-manifest.json"));
  const newCache = `flamquiz-shell-${updateManifest.version}`;
  assert.notEqual(newCache, oldCache);

  await page.evaluate(async () => {
    const old = await caches.open("flamquiz-shell-000000000000000000000000");
    await old.put("/old-probe", new Response("old"));
    await caches.open("flamquiz-legacy-m180-v1");
    await caches.open("other-application-cache");
  });
  server.distDir = updateDist;
  await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.getRegistration();
    await registration.update();
  });
  await waitForShell(page, "update-available");
  const waiting = await cacheFacts(page);
  assert.ok(waiting.shells[oldCache]);
  assert.ok(waiting.cacheNames.includes("flamquiz-shell-000000000000000000000000"));
  assert.equal(waiting.configCached, true);
  await saveEvidence("07a-update-waiting", page, { oldCache, newCache, cache: waiting });

  await page.close();
  const updatedPage = await context.newPage();
  await updatedPage.goto(server.origin, { waitUntil: "domcontentloaded" });
  await waitForAuth(updatedPage);
  await waitForShell(updatedPage);
  const activated = await cacheFacts(updatedPage);
  assert.ok(activated.shells[newCache]);
  assert.equal(activated.shells[oldCache], undefined);
  assert.equal(activated.cacheNames.includes("flamquiz-shell-000000000000000000000000"), false);
  assert.ok(activated.cacheNames.includes("flamquiz-legacy-m180-v1"));
  assert.ok(activated.cacheNames.includes("other-application-cache"));
  assert.equal(activated.configCached, true);
  await saveEvidence("08a-old-caches-cleaned", updatedPage, { oldCache, newCache, cache: activated });

  await context.setOffline(true);
  const response = await updatedPage.reload({ waitUntil: "domcontentloaded" });
  await waitForAuth(updatedPage);
  assert.equal(response.fromServiceWorker(), true);
  await saveEvidence("08b-updated-version-offline", updatedPage, { cache: await cacheFacts(updatedPage) });
});

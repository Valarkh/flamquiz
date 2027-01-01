import test from "node:test";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createOfflineShellBuild, isShellResource } from "../../offline-shell-plugin.js";

async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(), "m199-plugin-test-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const outDir = join(root, "dist");
  await mkdir(join(outDir, "assets"), { recursive: true });
  await mkdir(join(outDir, "illustrations"), { recursive: true });
  await mkdir(join(outDir, "legacy"), { recursive: true });
  await writeFile(join(outDir, "index.html"), "<html><script src=\"/assets/app.js\"></script></html>");
  await writeFile(join(outDir, "assets", "app.js"), "console.log(\"one\");");
  await writeFile(join(outDir, "assets", "style.css"), "body{color:black}");
  await writeFile(join(outDir, "assets", "private.txt"), "not a shell resource");
  await writeFile(join(outDir, "illustrations", "logo.webp"), "image");
  await writeFile(join(outDir, "legacy", "index.html"), "legacy");
  await writeFile(join(outDir, "runtime-config.json"), "{\"private\":true}");
  await writeFile(join(outDir, "sw.js"), "generated worker");
  const swTemplatePath = join(root, "sw-template.js");
  await writeFile(swTemplatePath, "const VERSION=\"__OFFLINE_SHELL_VERSION__\";\n");
  return { outDir, swTemplatePath };
}

test("M199 manifest — ressources statiques uniquement, version déterministe et worker synchronisé", async t => {
  const { outDir, swTemplatePath } = await fixture(t);
  const first = await createOfflineShellBuild({ outDir, swTemplatePath });
  assert.deepEqual(first.manifest.resources, [
    "/",
    "/assets/app.js",
    "/assets/style.css",
    "/illustrations/logo.webp",
    "/index.html"
  ]);
  assert.match(first.manifest.version, /^[a-f0-9]{24}$/);
  assert.ok(first.worker.includes(`"${first.manifest.version}"`));
  assert.equal(first.worker.includes("__OFFLINE_SHELL_VERSION__"), false);
  const second = await createOfflineShellBuild({ outDir, swTemplatePath });
  assert.deepEqual(second, first);

  await writeFile(join(outDir, "assets", "app.js"), "console.log(\"two\");");
  const changed = await createOfflineShellBuild({ outDir, swTemplatePath });
  assert.notEqual(changed.manifest.version, first.manifest.version);
  const salted = await createOfflineShellBuild({ outDir, swTemplatePath, versionSalt: "next-release" });
  assert.notEqual(salted.manifest.version, changed.manifest.version);
});

test("M199 manifest — exclut configuration, legacy, worker et fichiers non statiques", () => {
  assert.equal(isShellResource("index.html"), true);
  assert.equal(isShellResource("assets/index-abcd.js"), true);
  assert.equal(isShellResource("assets/index-abcd.css"), true);
  assert.equal(isShellResource("illustrations/logo.webp"), true);
  assert.equal(isShellResource("runtime-config.json"), false);
  assert.equal(isShellResource("offline-shell-manifest.json"), false);
  assert.equal(isShellResource("sw.js"), false);
  assert.equal(isShellResource("legacy/index.html"), false);
  assert.equal(isShellResource("assets/private.txt"), false);
  assert.equal(isShellResource("family/snapshot"), false);
});

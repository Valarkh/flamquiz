import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { relative, resolve, sep } from "node:path";

const MANIFEST_FILE = "offline-shell-manifest.json";
const WORKER_FILE = "sw.js";
const VERSION_PLACEHOLDER = "__OFFLINE_SHELL_VERSION__";

async function listFiles(directory, root = directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const path = resolve(directory, entry.name);
    if (entry.isDirectory()) files.push(...await listFiles(path, root));
    else if (entry.isFile()) files.push(relative(root, path).split(sep).join("/"));
  }
  return files;
}

export function isShellResource(path) {
  if (path === "index.html") return true;
  if (/^assets\/.+\.(?:js|css|webp|png|svg|jpe?g|woff2?)$/.test(path)) return true;
  return /^illustrations\/.+\.(?:webp|png|svg|jpe?g)$/.test(path);
}

export function isLegacyShellResource(path) {
  if (path === "index.html" || path === "shared/image-sanitizer.js") return true;
  if (/^legacy\/(?:index\.html|image-sanitizer\.js|revision-legacy-sw\.js)$/.test(path)) return true;
  return /^legacy\/illustrations\/.+\.webp$/.test(path);
}

export async function createOfflineShellBuild({ outDir, swTemplatePath, versionSalt = "" }) {
  const allFiles = await listFiles(outDir);
  const files = allFiles.filter(isShellResource).sort();
  const legacyFiles = allFiles.filter(isLegacyShellResource).sort();
  if (!files.includes("index.html")) throw new Error("offline shell requires index.html");
  const hash = createHash("sha256");
  hash.update("flamquiz-offline-shell-v1\0");
  hash.update(versionSalt);
  hash.update("\0");
  for (const file of [...new Set([...files, ...legacyFiles])]) {
    hash.update(file);
    hash.update("\0");
    hash.update(await readFile(resolve(outDir, file)));
    hash.update("\0");
  }
  const template = await readFile(swTemplatePath);
  hash.update(template);
  const version = hash.digest("hex").slice(0, 24);
  const manifest = {
    version,
    resources: ["/", ...files.map(file => `/${file}`)]
  };
  if (legacyFiles.length > 0) manifest.legacyResources = legacyFiles.map(file => `/${file}`);
  const worker = template.toString("utf8").replaceAll(VERSION_PLACEHOLDER, version);
  if (worker.includes(VERSION_PLACEHOLDER)) throw new Error("offline shell version placeholder remains");
  return { manifest, worker };
}

export function offlineShellPlugin() {
  let outDir;
  let swTemplatePath;
  return {
    name: "flamquiz-offline-shell",
    apply: "build",
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
      swTemplatePath = resolve(config.root, "public/sw.js");
    },
    async closeBundle() {
      const { manifest, worker } = await createOfflineShellBuild({
        outDir,
        swTemplatePath,
        versionSalt: process.env.OFFLINE_SHELL_VERSION_SALT || ""
      });
      await writeFile(resolve(outDir, MANIFEST_FILE), JSON.stringify(manifest, null, 2) + "\n");
      await writeFile(resolve(outDir, WORKER_FILE), worker);
    }
  };
}

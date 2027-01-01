import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const projectRoot = fileURLToPath(new URL(".", import.meta.url));
const templateUrl = new URL("./app-shell-sw-template.js", import.meta.url);

function publicFiles(directory, prefix = "") {
  return readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const path = prefix + entry.name;
    if (entry.isDirectory()) return publicFiles(join(directory, entry.name), path + "/");
    return entry.isFile() && path !== "runtime-config.example.json" ? [path] : [];
  });
}

function appShellServiceWorker() {
  return {
    name: "flamquiz-app-shell-service-worker",
    apply: "build",
    writeBundle(options, bundle) {
      const template = readFileSync(templateUrl, "utf8");
      const outputDirectory = options.dir || join(projectRoot, "dist");
      const bundled = Object.keys(bundle);
      const published = publicFiles(join(projectRoot, "public"));
      const files = [...new Set([...bundled, "index.html", ...published])].sort();
      const hash = createHash("sha256").update(template);
      for (const file of files) {
        hash.update(file);
        const source = file === "index.html"
          ? readFileSync(join(outputDirectory, file))
          : bundle[file] ? bundle[file].source || bundle[file].code : readFileSync(join(projectRoot, "public", file));
        hash.update(source);
      }
      const cache = "flamquiz-app-shell-" + hash.digest("hex").slice(0, 16);
      const precache = files.map(file => "./" + file.split(sep).join("/"));
      const source = template
        .replace("__CACHE_NAME__", cache)
        .replace("__PRECACHE__", JSON.stringify(precache));
      writeFileSync(join(outputDirectory, "app-sw.js"), source);
    }
  };
}

export default defineConfig({
  base: "./",
  publicDir: "public",
  plugins: [appShellServiceWorker()],
  define: {
    __FLAMQUIZ_APP_SHELL_ENABLED__: JSON.stringify(existsSync(join(projectRoot, "public", "runtime-config.json")))
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    sourcemap: false
  },
  server: {
    strictPort: true
  }
});

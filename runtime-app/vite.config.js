import { defineConfig } from "vite";
import { offlineShellPlugin } from "./offline-shell-plugin.js";

export default defineConfig({
  base: "/",
  publicDir: "public",
  plugins: [offlineShellPlugin()],
  build: {
    outDir: "dist",
    emptyOutDir: true,
    sourcemap: false
  },
  server: {
    strictPort: true
  }
});

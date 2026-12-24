/// <reference types="vitest/config" />
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { defineConfig, type Plugin } from "vite";

/** Icons are for the browser and the home screen, which keep them, and the preview is for links. */
const LARGE = /^(icon-(?!48)|preview)/;

/** Lists what the page is made of for src/sw.js, which keeps it for when there is no net. */
const offline: Plugin = {
  name: "offline",
  apply: "build",
  enforce: "post",
  writeBundle({ dir }, bundle) {
    const files = ["./", ...Object.keys(bundle).filter((name) => name !== "index.html"), ...readdirSync("public").filter((name) => !LARGE.test(name))];
    const version = createHash("sha256").update(JSON.stringify(files)).update(readFileSync(`${dir}/index.html`)).digest("hex").slice(0, 12);
    writeFileSync(`${dir}/sw.js`, readFileSync("src/sw.js", "utf8").replace('"VERSION"', JSON.stringify(version)).replace('["FILES"]', JSON.stringify(files)));
  },
};

export default defineConfig({
  base: "./", plugins: [offline], build: { target: "es2023", chunkSizeWarningLimit: 1500 },
  // Some of them play whole runs. They are the last gate before a new version, so none may fail because the machine is busy.
  test: { testTimeout: 120_000 },
});

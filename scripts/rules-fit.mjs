// Usage: node scripts/rules-fit.mjs
// Flies the flat jelly and the real one side by side, and prints the stuff with which they agree best, for STUFF in
// src/rules/flat.ts. Run it when the hole or the softness of the jelly in src/world/feel.ts has changed.
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { build } from "vite";

const root = resolve(import.meta.dirname, ".."), outDir = join(root, ".builds/02/fit");
await build({ root, configFile: false, logLevel: "error", build: { ssr: "src/rules/fit.ts", outDir, emptyOutDir: true, target: "es2023" } });
await import(pathToFileURL(join(outDir, "fit.js")).href);

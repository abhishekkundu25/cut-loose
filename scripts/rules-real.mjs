// Usage: node scripts/rules-real.mjs [runs] [mouse|thumb] [--ways "dares,early"] [--average] [--tuning json]
// The same table as `node src/rules/tune.ts`, but on real jelly. A second of play takes 20 milliseconds, so ask
// for a few ways at a time.
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { build } from "vite";
import { table } from "../src/rules/tune.ts";

const root = resolve(import.meta.dirname, ".."), outDir = join(root, ".builds/02/real");
await build({ root, configFile: false, logLevel: "error", build: { ssr: "src/rules/real.ts", outDir, emptyOutDir: true, target: "es2023" } });
await table(process.argv.slice(2), pathToFileURL(join(outDir, "real.js")));

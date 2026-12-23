import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { build, preview } from "vite";

import { takes, script } from "./takes.mjs";

const guard = "../.jelly-slice-work/silent.mjs";
const { chromium, webkit } = await import(resolve(existsSync(guard) ? guard : "scripts/world-silent.mjs"));
const base = ".builds/sound";
const dir = ".builds/sound/check";
await mkdir(base, { recursive: true });
const args = process.argv.slice(2);
const safari = args.includes("--webkit");
const native = args.includes("--native");
const pace = args.includes("--pace");
const seed = args.find(s => s.startsWith("--seed="))?.slice(7);
if (seed && !/^\d+$/.test(seed)) throw Error("Use --seed=123");
const options = {
  configFile: false, logLevel: "error", publicDir: false,
  build: { outDir: dir, target: "es2023", rolldownOptions: {
    input: "src/sound/check.mjs", output: { entryFileNames: "suite.js" },
  } },
  preview: { host: "127.0.0.1", port: 5540, strictPort: true, headers: {
    "Cross-Origin-Embedder-Policy": "require-corp", "Cross-Origin-Opener-Policy": "same-origin",
  } },
};
await build(options);
await writeFile(dir + "/index.html", '<script type="module" src="./suite.js"></script>');
const server = await preview(options);
let browser;
try {
  browser = safari ? await webkit.launch({ headless: true }) : await chromium.launch({
    headless: true, channel: "chrome", args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--mute-audio"],
  });
  const page = await browser.newPage();
  page.on("pageerror", error => console.error(error));
  await page.goto("http://127.0.0.1:5540/" + (seed ? "?seed=" + seed : ""));
  if (args.includes("--check")) {
    for (const fallback of [false, true]) {
      console.log(fallback ? "Native" : "Worklet", await page.evaluate(n => window.suite.checkPause(n), fallback));
    }
  }
  let names = args.filter(n => !n.startsWith("--"));
  if (!names.length && !args.includes("--check")) {
    names = pace ? ["run", "stress"] : takes;
  }
  for (const name of names) {
    const result = await page.evaluate(opts => window.suite.render(...opts), [name, await script(name), native, pace]);
    if (pace) {
      console.log(name, result);
      continue;
    }
    const bytes = Buffer.from(result, "base64");
    const wav = Buffer.alloc(44);
    wav.write("RIFF");
    wav.writeUInt32LE(bytes.length + 36, 4);
    wav.write("WAVEfmt ", 8);
    wav.writeUInt32LE(16, 16);
    wav.writeUInt16LE(1, 20);
    wav.writeUInt16LE(2, 22);
    wav.writeUInt32LE(48000, 24);
    wav.writeUInt32LE(192000, 28);
    wav.writeUInt16LE(4, 32);
    wav.writeUInt16LE(16, 34);
    wav.write("data", 36);
    wav.writeUInt32LE(bytes.length, 40);
    const file = base + "/" + (safari ? "webkit-" : "") + (native ? "native-" : "") + (seed ? seed + "-" : "") + name;
    await writeFile(file + ".wav", Buffer.concat([wav, bytes]));
    const stats = spawnSync("ffmpeg", ["-hide_banner", "-nostats", "-i", file + ".wav", "-af",
      "ebur128=peak=true:framelog=verbose", "-f", "null", "-"], { stdio: ["ignore", "ignore", "pipe"] });
    if (stats.status !== 0) throw stats.error ?? Error(String(stats.stderr));
    const summary = String(stats.stderr).split("Summary:").at(-1);
    const loudness = summary.match(/I:\s+([-.0-9]+)/)[1];
    const peak = summary.match(/Peak:\s+([-.0-9]+)/)[1];
    console.log(file, loudness, "LUFS", peak, "dBTP");
    if (Number(peak) >= -1) process.exitCode = 1;
    if (args.includes("--plots")) {
      const plot = spawnSync("ffmpeg", ["-v", "error", "-y", "-i", file + ".wav", "-lavfi",
        "aresample=8000,showspectrumpic=s=1280x420:scale=log:color=fiery:start=0:stop=1600:drange=62",
        "-frames:v", "1", file + ".png"]);
      if (plot.status !== 0) throw Error(String(plot.stderr));
    }
  }
} finally {
  await browser?.close();
  await server.close();
}

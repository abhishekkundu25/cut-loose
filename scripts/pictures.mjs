// Usage: node scripts/pictures.mjs [--port 5530] [--only jellies|icons]
// Lets the game draw its own pictures: the thirteen jellies of the shelf, side by side in src/page/jellies.webp, and the icons in
// public/. Run it again when the look of the jelly or of the hole has changed.
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { createServer } from "vite";
import { chromium } from "./world-silent.mjs";

const option = (name, fallback) => (process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : fallback);
const root = resolve(import.meta.dirname, ".."), port = Number(option("--port", 5530)), only = option("--only", null);
const server = await createServer({ root, server: { port, strictPort: true, hmr: false, watch: null }, logLevel: "silent" });
await server.listen();
const browser = await chromium.launch({ channel: "chrome", args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] });
/** Pixels of the page, of a jelly on the shelf, and how large a jelly is drawn: any larger, and it would be behind the eye. */
const SIDE = 512, SMALL = 128, SIZE = 3.2;
try {
  const page = await browser.newPage({ viewport: { width: SIDE, height: SIDE }, deviceScaleFactor: 2 });
  page.on("pageerror", (error) => console.log("error:", error.stack));
  // The same bubbles and seeds every time.
  await page.addInitScript(() => { let seed = 7; Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647; });
  await page.goto(`http://localhost:${port}/?driven`);
  await page.waitForFunction(() => window.advance, null, { timeout: 60000 });
  await page.addStyleTag({ content: "#ui, #loading { display: none !important }" });
  const shot = async () => (await page.screenshot({ type: "png" })).toString("base64");
  const drawn = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => (stage.render(0), setTimeout(done, 60)))));

  if (only !== "icons") {
    const names = await page.evaluate(async () => (await import("/src/render/flavours.ts")).FLAVOURS.map(({ id }) => id)), all = [];
    for (const name of names) {
      // Without a pull it is round, and with the hole aside there is nothing else to be seen.
      await page.evaluate(([flavour, size]) => {
        const { mood } = stage;
        world.do({ kind: "clear" });
        world.do({ kind: "hole", hole: { rim: 0.8, pull: 1e-6, drain: 0 }, over: 0 });
        world.do({ kind: "launch", distance: 2.65, mass: 1, flavour, clockwise: false });
        for (let i = 0; i < 40; i++) world.step(1 / 60);
        mood.hole.at.set(60, 0);
        mood.far.rim = mood.far.calls = mood.danger = mood.tense = mood.shiver = mood.aura.w = mood.lap.z = mood.lap.w = mood.title.since = 0;
        [mood.carried.size, mood.carried.much] = [size, 1];
        mood.carried.at.set(0, 0);
        for (let i = 0; i < 60; i++) stage.render(1 / 60);
      }, [name, SIZE]);
      await drawn();
      all.push(await shot());
    }
    const strip = await page.evaluate(async ([all, side, small, size]) => {
      const canvas = Object.assign(document.createElement("canvas"), { width: small * all.length, height: small }), c = canvas.getContext("2d"), reach = ((0.5 * size) / stage.half.y) * side, { JELLY } = await import("/src/world/feel.ts"), r = (reach * JELLY.radius) / 0.5;
      c.imageSmoothingQuality = "high";
      for (const [i, data] of all.entries()) {
        const image = new Image();
        image.src = `data:image/png;base64,${data}`;
        await image.decode();
        c.save();
        c.beginPath();
        c.arc((i + 0.5) * small, small / 2, small / 2 - 0.5, 0, 7);
        c.clip();
        c.drawImage(image, side - r, side - r, 2 * r, 2 * r, i * small, 0, small, small);
        c.restore();
      }
      return canvas.toDataURL("image/webp", 0.9).split(",")[1];
    }, [all, SIDE, SMALL, SIZE]);
    writeFileSync(resolve(root, "src/page/jellies.webp"), Buffer.from(strip, "base64"));
    console.log(`src/page/jellies.webp: ${names.join(", ")}, ${Math.round((strip.length * 3) / 4 / 1024)} kB`);
  }
} finally {
  await browser.close();
  await server.close();
}

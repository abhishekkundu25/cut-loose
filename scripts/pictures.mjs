// Usage: node scripts/pictures.mjs [--port 5530] [--only preview|jellies|name|icons]
// Lets the game draw its own pictures: what stands beside a link to it in public/preview.jpg, the thirteen jellies of the shelf,
// side by side in src/page/jellies.webp, its name in one line in src/page/name.webp, and the icons in public/. Run it again when the
// look of the jelly or of the hole has changed.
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
  const shot = async () => (await page.screenshot({ type: "png" })).toString("base64"), wants = (what) => only === null || only === what;
  const drawn = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => (stage.render(0), setTimeout(done, 60)))));

  if (wants("preview")) {
    await page.setViewportSize({ width: 1200, height: 630 });
    // The title a moment after its hand has cut right below the hole, where that hides no letter.
    await page.evaluate(() => new Promise((done) => {
      const step = world.step.bind(world);
      let time = 0, left = Infinity;
      world.step = (dt) => {
        const events = step(dt);
        if (time > 3 && events.some(({ kind, at }) => kind === "cut" && at.y < -1.2 && Math.abs(at.x) < 0.5)) left = 10;
        return events;
      };
      // So many laps bring it before the planet.
      for (let i = 0; i < 3; i++) advance(1 / 60);
      for (let laps = 1; laps <= 8; laps++) picture.hear([{ kind: "lap", time: 0, laps, at: { x: 0, y: 2 } }], 0);
      const go = () => {
        for (let i = 0; i < 4 && left > 0; i++, left--) (advance(1 / 60), (time += 1 / 60));
        if (left > 0) return requestAnimationFrame(go);
        setTimeout(done, 100);
      };
      go();
    }));
    const data = await page.screenshot({ type: "jpeg", quality: 84, scale: "css" });
    writeFileSync(resolve(root, "public/preview.jpg"), data);
    console.log(`public/preview.jpg: 1200x630, ${Math.round(data.length / 1024)} kB`);
    await page.setViewportSize({ width: SIDE, height: SIDE });
    await page.reload();
    await page.waitForFunction(() => window.advance);
    await page.addStyleTag({ content: "#ui, #loading { display: none !important }" });
  }

  if (wants("jellies")) {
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
    await page.reload();
    await page.waitForFunction(() => window.advance);
    await page.addStyleTag({ content: "#ui, #loading { display: none !important }" });
  }

  if (wants("name")) {
    // Before they begin to sway, so that one knows to the pixel where they are.
    await page.evaluate(() => {
      const { mood } = stage;
      world.do({ kind: "clear" });
      for (let i = 0; i < 30; i++) picture.hear([], 1 / 60);
      Object.assign(mood.title, { since: 1.5, torn: 0 });
      mood.far.rim = mood.far.calls = mood.danger = mood.aura.w = mood.lap.z = mood.lap.w = 0;
      world.step(0);
      stage.render(0);
    });
    await drawn();
    const name = await page.evaluate(async ([data, side]) => {
      const image = new Image();
      image.src = `data:image/png;base64,${data}`;
      await image.decode();
      // The same strokes as in title.frag.glsl, so what lies in them is a letter, and nothing else is.
      const THICK = 0.185, SIZE = 1.13, HIGH = 2.3, RIM = 0.8, PI = Math.PI, metre = side / stage.half.x, unit = SIZE * metre, letters = [
        (c) => (c.arc(0, -0.2, 0.33, -0.45, PI, true), c.arc(0, 0.2, 0.33, PI, 0.45, true)),
        (c) => (c.moveTo(-0.33, -0.53), c.lineTo(-0.33, 0.2), c.arc(0, 0.2, 0.33, PI, 0, true), c.lineTo(0.33, -0.53)),
        (c) => (c.moveTo(-0.35, -0.53), c.lineTo(0.35, -0.53), c.moveTo(0, -0.53), c.lineTo(0, 0.53)),
        (c) => (c.moveTo(-0.26, -0.53), c.lineTo(-0.26, 0.53), c.lineTo(0.31, 0.53)),
        (c) => (c.arc(0, -0.2, 0.33, 0, PI, true), c.arc(0, 0.2, 0.33, PI, 0, true), c.closePath()),
        (c) => (c.moveTo(0.27, -0.53), c.lineTo(-0.045, -0.53), c.arc(-0.045, -0.265, 0.265, -PI / 2, PI / 2, true), c.lineTo(0.045, 0), c.arc(0.045, 0.265, 0.265, -PI / 2, PI / 2), c.lineTo(-0.29, 0.53)),
        (c) => (c.moveTo(0.3, -0.53), c.lineTo(-0.26, -0.53), c.lineTo(-0.26, 0.53), c.lineTo(0.3, 0.53), c.moveTo(-0.26, 0), c.lineTo(0.23, 0)),
      ];
      const step = 1.07 * SIZE, first = RIM + 0.68 * SIZE, places = [[-step, HIGH], [0, HIGH], [step, HIGH], [-first - step, 0], [-first, 0], [first, 0], [first + step, 0]];
      const cell = Math.ceil(1.16 * unit), high = Math.ceil(1.5 * unit), order = [0, 1, 2, null, 3, 4, "hole", 5, 6], wides = order.map((one) => (one === null ? 0.5 : one === "hole" ? 1.56 : 1.07) * unit);
      const canvas = Object.assign(document.createElement("canvas"), { width: Math.ceil(wides.reduce((a, b) => a + b, 0)), height: high }), c = canvas.getContext("2d");
      let x = 0;
      order.forEach((one, i) => {
        const wide = wides[i], middle = x + wide / 2;
        x += wide;
        if (one === null) return;
        const small = Object.assign(document.createElement("canvas"), { width: 2 * cell, height: 2 * cell }), s = small.getContext("2d"), [px, py] = one === "hole" ? [0, 0] : places[one];
        s.translate(cell, cell);
        s.beginPath();
        if (one === "hole") {
          s.arc(0, 0, 0.8 * metre * 1.04, 0, 7);
          s.filter = "blur(3px)";
          s.fill();
          s.filter = "none";
        } else {
          s.save();
          s.scale(unit, unit);
          [s.lineWidth, s.lineCap, s.lineJoin] = [2 * THICK - 0.012, "round", "round"];
          letters[one](s);
          s.stroke();
          s.restore();
        }
        s.globalCompositeOperation = "source-in";
        s.drawImage(image, side + px * metre - cell, side - py * metre - cell, 2 * cell, 2 * cell, -cell, -cell, 2 * cell, 2 * cell);
        c.drawImage(small, middle - cell, high / 2 - cell);
      });
      const out = Object.assign(document.createElement("canvas"), { width: 840, height: Math.round((840 * high) / canvas.width) }), o = out.getContext("2d");
      o.imageSmoothingQuality = "high";
      o.drawImage(canvas, 0, 0, out.width, out.height);
      return [out.toDataURL("image/webp", 0.92).split(",")[1], out.width, out.height];
    }, [await shot(), SIDE]);
    writeFileSync(resolve(root, "src/page/name.webp"), Buffer.from(name[0], "base64"));
    console.log(`src/page/name.webp: ${name[1]}x${name[2]}, ${Math.round((name[0].length * 3) / 4 / 1024)} kB`);
  }

  if (wants("icons")) {
    // A jelly in its last moment, drawn out towards the hole from the upper right. It comes down at another side from each distance.
    await page.evaluate(() => {
      const last = (distance, clockwise) => {
        world.do({ kind: "clear" });
        world.do({ kind: "launch", distance, mass: 1, flavour: "melon", clockwise });
        for (let i = 0; i < 2000 && world.flight.stretch < 1.9; i++) world.step(1 / 60);
        return Math.atan2(world.flight.at.y, world.flight.at.x);
      };
      const all = Array.from({ length: 60 }, (_, i) => [2.2 + 0.03 * (i >> 1), i % 2 > 0]), off = all.map((one) => Math.abs(last(...one) - 0.8));
      last(...all[off.indexOf(Math.min(...off))]);
      picture.sweepName();
      for (let i = 0; i < 80; i++) picture.hear([], 1 / 60);
    });
    /** The hole at a place of the picture, so many times as large as usual, and the jelly next to it. */
    const icon = async (size, at) => {
      await page.evaluate(([size, at]) => {
        const { mood } = stage;
        mood.hole.at.set(at, at);
        [mood.hole.size, mood.carried.size, mood.carried.much] = [size, 1.22 * size, 1];
        mood.carried.at.set(at + 1.32 * size, at + 1.32 * size);
        mood.aura.set(at + 1.32 * size, at + 1.32 * size, 1.1 * size, 0.3);
        mood.far.rim = mood.danger = mood.gloom = mood.lap.z = mood.lap.w = 0;
        mood.flare = 1.25;
        stage.overlay.setWake(new Float32Array(0), 0);
        stage.overlay.setDrops(new Float32Array(0), 0);
        for (let i = 0; i < 3; i++) stage.render(1 / 60);
      }, [size, at]);
      await drawn();
      return shot();
    };
    /** Drawn at twice the size of the largest, so that its edges are smooth. */
    const shrink = (data, pixels) => page.evaluate(async ([data, pixels]) => {
      const image = new Image(), canvas = Object.assign(document.createElement("canvas"), { width: pixels, height: pixels }), c = canvas.getContext("2d");
      image.src = `data:image/png;base64,${data}`;
      await image.decode();
      c.imageSmoothingQuality = "high";
      c.drawImage(image, 0, 0, pixels, pixels);
      return canvas.toDataURL("image/png").split(",")[1];
    }, [data, pixels]);
    mkdirSync(resolve(root, "public"), { recursive: true });
    const large = await icon(1.7, -0.95);
    for (const pixels of [512, 192, 180, 48]) writeFileSync(resolve(root, `public/icon-${pixels}.png`), Buffer.from(await shrink(large, pixels), "base64"));
    // One that others cut to a circle has to keep more dark around it.
    writeFileSync(resolve(root, "public/icon-round.png"), Buffer.from(await shrink(await icon(1.3, -0.7), 512), "base64"));
    console.log("public/icon-512, -192, -180, -48 and -round.png");
  }
} finally {
  await browser.close();
  await server.close();
}

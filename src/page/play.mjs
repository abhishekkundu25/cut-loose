// Usage: node src/page/play.mjs [--size 1280x800] [--ratio 2] [--seconds 20] [--title 2] [--dare 0.3] [--share 0.7] [--flat] [--port 5530]
//        [--film name [--from 0] [--every 6] [--many 24]] [--slow 1] [--browser chrome|webkit] [--out .builds/page] [--no-build]
// Builds the page as everybody does and lets a hand made of code play it in a headless browser, with real strokes. It looks at the
// title for so many seconds, and then it cuts when the tip is `dare` metres from the rim, across `share` of the way from there to the middle. Tells what a frame costs in
// milliseconds of script, paced by the screen. With --film it goes frame by frame instead and lays pictures side by side.
import { createReadStream, existsSync, mkdirSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, resolve } from "node:path";
import { build } from "vite";
import { chromium, webkit } from "../../scripts/world-silent.mjs";

const args = process.argv.slice(2);
const option = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);
const [width, height] = option("--size", "1280x800").split("x").map(Number), ratio = +option("--ratio", 2), port = +option("--port", 5530), seconds = +option("--seconds", 20), slow = +option("--slow", 1);
const film = option("--film", null), from = +option("--from", 0), every = +option("--every", 6), many = +option("--many", 24), plan = { dare: +option("--dare", 0.3), share: +option("--share", 0.7) };
const root = resolve(import.meta.dirname, "../.."), out = resolve(option("--out", ".builds/page")), folder = join(out, "site");
if (!args.includes("--no-build")) await build({ root, logLevel: "error", build: { outDir: folder, emptyOutDir: true } });

const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };
// With these two headers the clock is exact.
const headers = { "Cross-Origin-Opener-Policy": "same-origin", "Cross-Origin-Embedder-Policy": "require-corp" };
const server = createServer((request, response) => {
  const { pathname } = new URL(request.url, "http://localhost"), path = join(folder, pathname === "/" ? "index.html" : pathname);
  if (!path.startsWith(folder) || !existsSync(path)) return response.writeHead(404).end();
  response.writeHead(200, { ...headers, "Content-Type": types[extname(path)] ?? "application/octet-stream" });
  createReadStream(path).pipe(response);
});
await new Promise((done) => server.listen(port, done));

/** Runs in the page: `hand()` does what a player would do before the next frame, and `told` gets every event but those of the blade. */
function play({ dare, share }) {
  const { world, stage, rules, flow } = window, canvas = document.querySelector("canvas"), { step } = rules, OVER = 40, STEPS = 7, REST = 25;
  const touch = (type, { x, y }) => canvas.dispatchEvent(new PointerEvent(type, {
    clientX: ((1 + x / world.half.x) * innerWidth) / 2, clientY: ((1 - y / world.half.y) * innerHeight) / 2, pointerId: 1, pointerType: innerWidth < 600 ? "touch" : "mouse", isPrimary: true, buttons: 1, bubbles: true,
  }));
  canvas.setPointerCapture = () => {};
  window.told = [];
  rules.step = (...all) => {
    const answer = step.apply(rules, all);
    window.told.push(...[...all[1], ...answer.events].filter(({ kind }) => !["blade", "stroke", "dare", "heat"].includes(kind)));
    return answer;
  };
  let at = -1, rest = 0, gone = 0, before = Infinity;
  window.hand = () => {
    const { flight } = world, gap = flight?.gap ?? Infinity, comes = gap < before;
    before = gap;
    rest--;
    if (flow.phase === "escaped") return void (at = -1);
    if (!flight) {
      at = -1;
      // Nothing flies any more. One touch, and it goes on.
      if (++gone < OVER) return;
      gone = 0;
      touch("pointerdown", { x: 0, y: 0 });
      return touch("pointerup", { x: 0, y: 0 });
    }
    gone = 0;
    if (at < 0 && !(gap < dare && comes && rest < 0)) return;
    // Across the jelly as it is now, since it flies on under the finger.
    const dx = flight.at.x - flight.tip.x, dy = flight.at.y - flight.tip.y, long = Math.hypot(dx, dy) || 1, t = 2 * (++at / STEPS) - 1;
    const scale = stage.scaleAt(flight.at);
    touch(at === 0 ? "pointerdown" : at === STEPS ? "pointerup" : "pointermove", { x: scale * (flight.tip.x + share * dx - (t * dy) / long), y: scale * (flight.tip.y + share * dy + (t * dx) / long) });
    if (at === STEPS) (at = -1), (rest = REST);
  };
}

/** Runs in the page, for so many seconds. */
const look = (seconds) => new Promise((done) => {
  let first = 0;
  const tick = (now) => {
    first ||= now;
    window.advance(1 / 60);
    if (now - first < 1000 * seconds) requestAnimationFrame(tick);
    else done();
  };
  requestAnimationFrame(tick);
});
const measure = (seconds) => new Promise((done) => {
  const frames = [];
  let first = 0, last = 0;
  const tick = (now) => {
    first ||= now;
    const gap = last ? (now - last) / 1000 : 1 / 60, count = window.told.length, start = performance.now();
    window.hand();
    window.advance(Math.min(1 / 30, gap), gap);
    frames.push({ script: performance.now() - start, gap: 1000 * gap, kinds: window.told.slice(count).map(({ kind }) => kind) });
    last = now;
    if (now - first < 1000 * seconds) requestAnimationFrame(tick);
    else done(frames.slice(1));
  };
  requestAnimationFrame(tick);
});

const browser = option("--browser", "chrome") === "webkit" ? await webkit.launch() : await chromium.launch({ channel: "chrome", args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] });
try {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: ratio, hasTouch: width < 600 });
  page.on("pageerror", (error) => console.log("error:", error.stack));
  page.on("console", (message) => ["error", "warning"].includes(message.type()) && console.log(message.text().slice(0, 1500)));
  await page.goto(`http://localhost:${port}/?driven${args.includes("--flat") ? "&flat" : ""}`);
  await page.waitForFunction(() => window.advance, null, { timeout: 60000 });
  await page.evaluate(play, plan);
  if (!film && slow > 1) await (await page.context().newCDPSession(page)).send("Emulation.setCPUThrottlingRate", { rate: slow });
  await page.evaluate(look, +option("--title", 2));
  // One real press begins, since a browser does not let a hand made of code turn the sound on. That sound ends in nothing, but it costs as much.
  await page.keyboard.press("Enter");
  if (film) {
    const shots = [];
    for (let k = 0; k < many; k++) {
      const told = await page.evaluate((steps) => new Promise((done) => {
        const go = () => (window.hand(), window.advance(1 / 60));
        for (let i = 1; i < steps; i++) go();
        requestAnimationFrame(() => (go(), setTimeout(() => done(window.told.splice(0)), 40)));
      }), k ? every : from + 1);
      for (const event of told) console.log(JSON.stringify({ frame: from + k * every, ...event }, (_, value) => (typeof value === "number" ? +value.toFixed(2) : value)));
      shots.push({ label: `${from + k * every} ${told.map(({ kind, phase }) => phase ?? kind).join(" ")}`, data: (await page.screenshot({ type: "jpeg", quality: 90, scale: "css" })).toString("base64") });
    }
    const isWide = width > height, columns = isWide ? 4 : 8, wide = isWide ? 480 : 240, sheet = await browser.newPage({ viewport: { width: columns * wide, height: 100 } });
    await sheet.setContent(`<style>body{margin:0;background:#000;display:grid;grid-template-columns:repeat(${columns},${wide}px)}figure{margin:0;position:relative}img{width:100%;display:block}figcaption{position:absolute;left:6px;top:4px;font:14px system-ui;color:#fff}</style>${shots.map(({ label, data }) => `<figure><img src="data:image/jpeg;base64,${data}"><figcaption>${label}</figcaption></figure>`).join("")}`);
    await sheet.waitForFunction(() => [...document.images].every((image) => image.complete));
    mkdirSync(out, { recursive: true });
    await sheet.screenshot({ path: join(out, `${film}.png`), fullPage: true });
    console.log(join(out, `${film}.png`));
  } else {
    const frames = await page.evaluate(measure, seconds), number = (value) => +value.toFixed(2);
    const row = (list) => {
      const sorted = [...list].sort((a, b) => a - b);
      return list.length ? { frames: list.length, mean: number(list.reduce((sum, a) => sum + a, 0) / list.length), "95%": number(sorted[Math.floor(0.95 * list.length)]), worst: number(sorted.at(-1)) } : {};
    };
    const scripts = (kind) => frames.filter(({ kinds }) => !kind || kinds.includes(kind)).map(({ script }) => script);
    console.log(`${width}x${height} at ${ratio}${slow > 1 ? `, processor ${slow} times slower` : ""}: ${scripts().filter((ms) => ms > 16.7).length} frames with more than 16.7 ms of script, ${frames.filter(({ gap }) => gap > 25).length} came late`);
    console.table({ "script, all frames": row(scripts()), "a cut": row(scripts("cut")), "a jelly comes": row(scripts("launched")), "it gets away": row(scripts("escaped")), "from one frame to the next": row(frames.map(({ gap }) => gap)) });
  }
} finally {
  await browser.close();
  server.close();
}

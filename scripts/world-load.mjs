// Usage: node scripts/world-load.mjs [--seconds 20] [--size 1280x800] [--ratio 2] [--runs 1] [--slow 1] [--port 5511]
//        [--browser chrome|webkit] [--no-build] [--heavy 4]
// What the world costs in a frame, in milliseconds of script, in the built page and paced by the screen, while a hand of code
// plays: launch, orbit, small jellies to eat, a cut near the last moment, and a new jelly as soon as one is lost. `--slow 4` slows the processor four
// times. `--heavy 4` lists the frames that took longer than so many milliseconds. Nothing is photographed meanwhile.
import { createReadStream, existsSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, resolve } from "node:path";
import { build } from "vite";
import { chromium, webkit } from "./world-silent.mjs";

const args = process.argv.slice(2), option = (name, other) => (args.includes(name) ? args[args.indexOf(name) + 1] : other);
const seconds = +option("--seconds", 20), [width, height] = option("--size", "1280x800").split("x").map(Number), ratio = +option("--ratio", 2), runs = +option("--runs", 1), slow = +option("--slow", 1), port = +option("--port", 5511), heavy = +option("--heavy", 0);
const root = resolve(import.meta.dirname, ".."), folder = join(root, ".builds/01/load");
if (!args.includes("--no-build")) await build({ root, configFile: false, base: "./", logLevel: "error", build: { target: "es2023", outDir: folder, emptyOutDir: true, rolldownOptions: { input: join(root, "world.html") } } });
const types = { ".html": "text/html", ".js": "text/javascript" };
// With these two headers the clock is exact.
const headers = { "Cross-Origin-Opener-Policy": "same-origin", "Cross-Origin-Embedder-Policy": "require-corp" };
const server = createServer((request, response) => {
  const path = join(folder, new URL(request.url, "http://localhost").pathname);
  if (!path.startsWith(folder) || !existsSync(path)) return response.writeHead(404).end();
  response.writeHead(200, { ...headers, "Content-Type": types[extname(path)] ?? "application/octet-stream" });
  createReadStream(path).pipe(response);
});
await new Promise((done) => server.listen(port, done));

/** Runs in the page. */
function play(seconds) {
  const { world, stage } = window, frames = [];
  // The first cuts take many times as long as any other, so the page of the game makes some that nobody sees. So does this one.
  for (let round = 0; round < 3; round++) {
    world.do({ kind: "launch", distance: 2.65, mass: 1, flavour: "lime", clockwise: true });
    for (const [phase, x] of [["start", -1.5], ["move", 0], ["end", 1.5]]) world.stroke(phase, { x, y: 2.55 }), world.step(1 / 60), stage.render(0);
  }
  world.do({ kind: "clear" });
  world.step(0);
  let stroke = null, last = 0, began = 0, gone = 0, seed = 5, dare = 0.2, food = 0, next = 0;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  return new Promise((done) => {
    const tick = (now) => {
      began ||= now;
      const gap = last ? now - last : 0, start = performance.now(), { flight } = world;
      last = now;
      let what = "";
      if (!flight && --gone < 0) {
        world.do({ kind: "launch", distance: 2.65, mass: 1, flavour: ["lime", "strawberry", "orange"][Math.floor(3 * random())], clockwise: random() < 0.5 });
        (what = "launch"), (gone = 30);
      } else if (flight && !stroke && flight.left < dare) {
        const { tip, at } = flight, t = 0.55 + 0.3 * random(), long = Math.hypot(at.x - tip.x, at.y - tip.y) || 1, ux = (at.x - tip.x) / long, uy = (at.y - tip.y) / long;
        stroke = { k: 0, way: (s) => ({ x: tip.x + t * long * ux + s * uy, y: tip.y + t * long * uy - s * ux }) };
        world.stroke("start", stroke.way(-1));
        dare = 0.1 + 0.4 * random();
      } else if (stroke) {
        // Two places of the finger in each frame, as fast screens tell them.
        world.stroke("move", stroke.way(-1 + (2 * (++stroke.k - 0.5)) / 6));
        world.stroke(stroke.k === 6 ? "end" : "move", stroke.way(-1 + (2 * stroke.k) / 6));
        if (stroke.k === 6) stroke = null;
      }
      // As many small jellies as the rules send.
      for (; food < 22 || now - began > next; food++) {
        const r = food < 22 ? 2.6 + 1.6 * random() : 4.2, angle = 6.3 * random(), v = Math.sqrt(world.hole.pull / r);
        world.do({ kind: "morsel", id: food, at: { x: r * Math.cos(angle), y: r * Math.sin(angle) }, speed: { x: -v * Math.sin(angle), y: v * Math.cos(angle) }, mass: 0.18 });
        next = now - began + 700;
      }
      const events = world.step(Math.min(0.1, gap / 1000 || 1 / 60)), after = world.flight, stepped = performance.now();
      for (const { kind } of events) if (kind === "cut" || kind === "ate") what = kind;
      stage.mood.rim = world.hole.rim;
      stage.render(gap / 1000, gap / 1000);
      const end = performance.now();
      frames.push({ script: end - start, world: stepped - start, picture: end - stepped, gap, what, at: now - began });
      if (now - began > 1000 * seconds) done(frames);
      else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

const quantile = (list, q) => [...list].sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(q * list.length))] ?? 0, mean = (list) => list.reduce((sum, a) => sum + a, 0) / Math.max(1, list.length), f = (a) => +a.toFixed(2);
const browser = option("--browser", "chrome") === "webkit" ? await webkit.launch() : await chromium.launch({ channel: "chrome", args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] });
for (let run = 0; run < runs; run++) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: ratio });
  page.on("pageerror", (error) => console.log("error:", error.stack));
  await page.goto(`http://localhost:${port}/world.html`);
  await page.waitForFunction(() => window.world, null, { timeout: 60000 });
  await page.evaluate(() => window.started);
  if (slow > 1) await (await page.context().newCDPSession(page)).send("Emulation.setCPUThrottlingRate", { rate: slow });
  const frames = (await page.evaluate(play, seconds)).slice(1), of = (name, what) => frames.filter((frame) => what === undefined || frame.what === what).map((frame) => frame[name]), row = (list) => ({ frames: list.length, mean: f(mean(list)), "95%": f(quantile(list, 0.95)), worst: f(Math.max(0, ...list)) });
  console.log(`${width}x${height} at ${ratio}, ${slow > 1 ? `${slow} times slower, ` : ""}run ${run + 1}: ${of("script").filter((ms) => ms > 16.7).length} frames with more script than 16.7 ms, ${of("gap").filter((ms) => ms > 25).length} that came late`);
  console.table({ "all of the script": row(of("script")), "the world": row(of("world")), "the picture": row(of("picture")), "a jelly comes, the world": row(of("world", "launch")), "a cut, the world": row(of("world", "cut")), "a meal, the world": row(of("world", "ate")), "a cut, the picture": row(of("picture", "cut")) });
  if (heavy) for (const frame of frames) if (frame.script > heavy || frame.gap > 25) console.log(JSON.stringify(frame, (_, v) => (typeof v === "number" ? f(v) : v)));
  await page.close();
}
await browser.close();
server.close();
process.exit(0);

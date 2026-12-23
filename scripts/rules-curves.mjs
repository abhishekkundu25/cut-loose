// Usage: node scripts/rules-curves.mjs [flat|real] [runs] [docs/rules-curves.png]
// Draws what a hand earns by how long it dares and by how much it gives up. Real jelly takes minutes, so each call plays for
// less than one and goes on where the last one has stopped. When all runs are there it draws the picture.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { build } from "vite";
import { HANDS } from "../src/rules/players.ts";
import { many } from "../src/rules/tune.ts";
import { chromium } from "./world-silent.mjs";

const [where = "flat", count = "40", out = "docs/rules-curves.png"] = process.argv.slice(2), root = resolve(import.meta.dirname, ".."), file = join(root, `.builds/02/curves-${where}.json`), MINUTE = 48_000;
/** Metres between tip and rim at which one cuts, and the part of the length that one gives up. */
const DARES = [1.2, 0.9, 0.6, 0.4, 0.25, 0.12, 0, -0.08], SHARES = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6];
const lines = [["good", "#8dffb4", "a steady hand"], ["average", "#ffd27a", "an average one"], ["beginner", "#ff7f7f", "a beginner"]];
const jobs = lines.flatMap(([skill]) => [...DARES.map((at) => ({ skill, curve: "dare", x: at, nerve: { by: "gap", at, takes: 0.3, small: 0.35 } })), ...SHARES.map((takes) => ({ skill, curve: "share", x: takes, nerve: { by: "gap", at: 0.3, takes } }))]);
const keyOf = ({ skill, curve, x }) => `${skill} ${curve} ${x}`, done = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
for (const job of jobs) done[keyOf(job)] ??= [];

let player;
if (where === "real") {
  const outDir = join(root, ".builds/02/real");
  await build({ root, configFile: false, logLevel: "error", build: { ssr: "src/rules/real.ts", outDir, emptyOutDir: true, target: "es2023" } });
  player = pathToFileURL(join(outDir, "real.js"));
}
mkdirSync(dirname(file), { recursive: true });
const began = Date.now(), PART = 5;
for (let long = 0; Date.now() - began + long < MINUTE; ) {
  // Whoever has the fewest runs comes first, so that a picture that is not done yet is even.
  const next = jobs.filter((job) => done[keyOf(job)].length < Number(count)).sort((a, b) => done[keyOf(a)].length - done[keyOf(b)].length).slice(0, 8);
  if (!next.length) break;
  const start = Date.now(), fresh = next.filter((job) => done[keyOf(job)].length === done[keyOf(next[0])].length), from = done[keyOf(fresh[0])].length;
  const all = await many(fresh.map(({ skill, nerve }) => ({ hand: HANDS.mouse[skill], nerve, picture: "computer" })), PART, player, from);
  fresh.forEach((job, i) => done[keyOf(job)].push(...all[i].map(({ laps }) => laps)));
  writeFileSync(file, JSON.stringify(done));
  long = Math.max(long, Date.now() - start);
}
const has = Math.min(...jobs.map((job) => done[keyOf(job)].length));
console.log(`${has} of ${count} runs for each point`);
if (has < Number(count)) process.exit();

const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length, off = (list) => Math.sqrt(mean(list.map((a) => (a - mean(list)) ** 2)) / (list.length - 1));
const W = 1180, H = 560, left = 70, gap = 80, wide = (W - 2 * left - gap + 30) / 2, foot = 460, top = 96, most = Math.ceil(Math.max(...Object.values(done).map(mean)) / 10) * 10;
/** One of the two pictures. `at` is where the name of each line stands, and `dy` how far above the line. */
const panel = (x0, title, says, curve, xs, tell, at, dy) => {
  const x = (i) => x0 + (wide * i) / (xs.length - 1), y = (v) => foot - ((foot - top) * v) / most;
  const grid = Array.from({ length: most / 10 + 1 }, (_, i) => 10 * i).map((v) => `<path d="M${x0} ${y(v)}H${x0 + wide}" stroke="#cfd8ff" stroke-opacity="${v ? 0.13 : 0.45}"/><text x="${x0 - 12}" y="${y(v) + 5}" text-anchor="end">${v}</text>`).join("");
  const drawn = lines.map(([skill, colour, name]) => {
    const points = xs.map((value, i) => { const laps = done[`${skill} ${curve} ${value}`]; return [x(i), mean(laps), off(laps)]; });
    return `<path d="M${points.map(([a, m]) => `${a.toFixed(1)} ${y(m).toFixed(1)}`).join("L")}" fill="none" stroke="${colour}" stroke-width="3.5" stroke-linejoin="round"/>${points.map(([a, m, e]) => `<path d="M${a} ${y(m - e)}V${y(m + e)}" stroke="${colour}" stroke-opacity="0.5" stroke-width="2"/><circle cx="${a}" cy="${y(m)}" r="5" fill="${colour}"/>`).join("")}<text x="${points[at[skill]][0]}" y="${y(points[at[skill]][1]) - dy[skill]}" text-anchor="middle" fill="${colour}" font-weight="600">${name}</text>`;
  }).join("");
  return `<text x="${x0}" y="46" font-size="21" font-weight="600" fill="#fff">${title}</text><text x="${x0}" y="70">laps in a run, on average</text>${grid}${xs.map((value, i) => `<text x="${x(i)}" y="${foot + 26}" text-anchor="middle">${tell(value)}</text>`).join("")}<text x="${x0 + wide / 2}" y="${foot + 56}" text-anchor="middle">${says}</text>${drawn}`;
};
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" font-family="ui-rounded, Avenir Next, system-ui" font-size="15" fill="#aab3d0"><rect width="${W}" height="${H}" fill="#070913"/>${panel(left, "How long one dares", "metres between tip and rim when one cuts", "dare", DARES, (v) => (v < 0 ? "after" : v || "touch"), { good: 4, average: 3, beginner: 2 }, { good: 18, average: 22, beginner: -30 })}${panel(left + wide + gap, "How much one gives up", "part of the length that is cut off", "share", SHARES, (v) => `${100 * v}%`, { good: 2, average: 3, beginner: 3 }, { good: 18, average: 18, beginner: -30 })}</svg>`;
const browser = await chromium.launch({ channel: "chrome" }), page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 2 });
await page.setContent(`<body style="margin:0">${svg}`);
await page.screenshot({ path: resolve(root, out) });
await browser.close();
console.log(resolve(root, out));

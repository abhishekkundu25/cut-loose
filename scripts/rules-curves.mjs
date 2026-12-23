// Usage: node scripts/rules-curves.mjs [docs/rules-curves.png] [runs on the flat world] [runs on real jelly]
// Draws what a hand earns by how long it dares and by how much it gives up: as lines on the flat world for three hands, and as
// rings on real jelly for the average one. Real jelly takes minutes, so each call plays for less than one and goes on where the
// last one has stopped. When all runs are there it draws the picture.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { build } from "vite";
import { HANDS } from "../src/rules/players.ts";
import { error, many, mean } from "../src/rules/tune.ts";
import { chromium } from "./world-silent.mjs";

const [out = "docs/rules-curves.png", flat = "40", real = "12"] = process.argv.slice(2), root = resolve(import.meta.dirname, ".."), file = join(root, ".builds/02/curves.json"), LONGEST = 45_000, PART = 5;
/** Metres between tip and rim at which one cuts, and the part of the length that one gives up. */
const DARES = [1.2, 0.9, 0.6, 0.4, 0.25, 0.12, 0, -0.08], SHARES = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6];
const hands = [["good", "#8dffb4", "a steady hand"], ["average", "#ffd27a", "an average one"], ["beginner", "#ff7f7f", "a shaky one"]];
const curves = [...DARES.map((at) => ({ curve: "dare", x: at, nerve: { by: "gap", at, takes: 0.32 } })), ...SHARES.map((takes) => ({ curve: "share", x: takes, nerve: { by: "gap", at: 0.25, takes } }))];
const jobs = [...hands.flatMap(([skill]) => curves.map((one) => ({ where: "flat", skill, runs: +flat, ...one }))), ...curves.map((one) => ({ where: "real", skill: "average", runs: +real, ...one }))];
const keyOf = ({ where, skill, curve, x }) => `${where} ${skill} ${curve} ${x}`, done = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {}, runsOf = (job) => (done[keyOf(job)] ??= []);

const outDir = join(root, ".builds/02/real"), began = Date.now();
await build({ root, configFile: false, logLevel: "error", build: { ssr: "src/rules/real.ts", outDir, emptyOutDir: true, target: "es2023" } });
mkdirSync(dirname(file), { recursive: true });
for (let long = 0; Date.now() - began + long < LONGEST; ) {
  // Whoever has the fewest runs comes first, and only one world at a time.
  const [next, ...others] = jobs.filter((job) => runsOf(job).length < job.runs).sort((a, b) => runsOf(a).length / a.runs - runsOf(b).length / b.runs);
  if (!next) break;
  const start = Date.now(), from = runsOf(next).length, some = [next, ...others.filter((job) => job.where === next.where && runsOf(job).length === from)].slice(0, 8);
  const all = await many(some.map(({ skill, nerve }) => ({ hand: HANDS.mouse[skill], nerve, picture: "computer" })), PART, next.where === "real" ? pathToFileURL(join(outDir, "real.js")) : undefined, from);
  some.forEach((job, i) => runsOf(job).push(...all[i].map(({ laps }) => laps)));
  writeFileSync(file, JSON.stringify(done));
  long = Math.max(long, Date.now() - start);
}
const missing = jobs.reduce((sum, job) => sum + Math.max(0, job.runs - runsOf(job).length), 0);
if (missing > 0) {
  console.log(`${missing} of ${jobs.reduce((sum, { runs }) => sum + runs, 0)} runs are missing, call it again`);
  process.exit();
}

const W = 1180, H = 590, left = 70, gap = 80, wide = (W - 2 * left - gap + 30) / 2, foot = 460, top = 96, most = Math.ceil(Math.max(...jobs.map((job) => mean(runsOf(job)))) / 10) * 10;
const panel = (x0, title, says, curve, xs, tell) => {
  const x = (i) => x0 + (wide * i) / (xs.length - 1), y = (v) => foot - ((foot - top) * v) / most;
  const grid = Array.from({ length: most / 10 + 1 }, (_, i) => 10 * i).map((v) => `<path d="M${x0} ${y(v)}H${x0 + wide}" stroke="#cfd8ff" stroke-opacity="${v ? 0.13 : 0.45}"/><text x="${x0 - 12}" y="${y(v) + 5}" text-anchor="end">${v}</text>`).join("");
  const at = (where, skill) => xs.map((value, i) => [x(i), y(mean(runsOf({ where, skill, curve, x: value }))), ((foot - top) * error(runsOf({ where, skill, curve, x: value }))) / most]);
  const drawn = hands.map(([skill, colour]) => {
    const points = at("flat", skill);
    return `<path d="M${points.map(([a, b]) => `${a.toFixed(1)} ${b.toFixed(1)}`).join("L")}" fill="none" stroke="${colour}" stroke-width="3.5" stroke-linejoin="round"/>${points.map(([a, b]) => `<circle cx="${a}" cy="${b}" r="4.5" fill="${colour}"/>`).join("")}`;
  }).join("");
  const rings = at("real", "average").map(([a, b, e]) => `<path d="M${a} ${b - e}V${b + e}" stroke="#fff" stroke-opacity="0.55" stroke-width="2"/><circle cx="${a}" cy="${b}" r="7" fill="#070913" stroke="#fff" stroke-width="2.5"/>`).join("");
  return `<text x="${x0}" y="46" font-size="21" font-weight="600" fill="#fff">${title}</text><text x="${x0}" y="70">laps in a run, on average</text>${grid}${xs.map((value, i) => `<text x="${x(i)}" y="${foot + 26}" text-anchor="middle">${tell(value)}</text>`).join("")}<text x="${x0 + wide / 2}" y="${foot + 54}" text-anchor="middle">${says}</text>${drawn}${rings}`;
};
// The lines cross each other, so their names stand below all of them.
const names = [...hands.map(([, colour, name]) => [name, `<path d="M0 0H26" stroke="${colour}" stroke-width="3.5"/><circle cx="13" r="4.5" fill="${colour}"/>`]), ["an average hand on real jelly", `<circle cx="13" r="7" fill="#070913" stroke="#fff" stroke-width="2.5"/>`]];
const legend = names.map(([name, mark], i) => `<g transform="translate(${left + 235 * i} ${H - 26})">${mark}<text x="38" y="5" fill="#e6ebff">${name}</text></g>`).join("");
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" font-family="ui-rounded, Avenir Next, system-ui" font-size="15" fill="#aab3d0"><rect width="${W}" height="${H}" fill="#070913"/>${panel(left, "How long one dares", "metres between tip and rim when one cuts", "dare", DARES, (v) => (v < 0 ? "after" : v || "touch"))}${panel(left + wide + gap, "How much one gives up", "part of the length that is cut off", "share", SHARES, (v) => `${Math.round(100 * v)}%`)}${legend}</svg>`;
const browser = await chromium.launch({ channel: "chrome" }), page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 2 });
await page.setContent(`<body style="margin:0">${svg}`);
await page.screenshot({ path: resolve(root, out) });
await browser.close();
console.log(resolve(root, out));

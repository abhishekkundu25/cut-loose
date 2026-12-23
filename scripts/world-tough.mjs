// Usage: node scripts/world-tough.mjs [--flights 200] [--feel other.ts]
// Lets rude hands of code cut at any moment, anywhere and in any direction, also to and fro and while it eats, until nothing is left, and looks at
// every cell of every piece in every frame: whether it has lost its numbers, is turned inside out, or has another volume, whether
// anything is faster than it can be or stands still, and whether energy comes from nowhere. See docs/world.md.
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import { fileURLToPath } from "node:url";
import { FRAME, far, openLab, Shown } from "./world-lab.mjs";

const THREADS = 3;
if (isMainThread) {
  const args = process.argv.slice(2), flights = +(args.includes("--flights") ? args[args.indexOf("--flights") + 1] : 200), began = Date.now();
  await openLab();
  const parts = await Promise.all(Array.from({ length: THREADS }, (_, i) => new Promise((done, fail) => {
    const worker = new Worker(fileURLToPath(import.meta.url), { argv: args, workerData: { first: i, flights } });
    worker.on("message", done);
    worker.on("error", fail);
  })));
  const all = parts.reduce((sum, part) => Object.fromEntries(Object.entries(sum).map(([key, value]) => [key, Array.isArray(value) ? [...value, ...part[key]] : key.startsWith("most") ? Math.max(value, part[key]) : key.startsWith("least") ? Math.min(value, part[key]) : value + part[key]])));
  console.log(JSON.stringify(all, (_, v) => (typeof v === "number" ? +v.toFixed(4) : v), 1));
  console.log(`${((Date.now() - began) / 1000).toFixed(0)} s`);
  process.exit(0);
}

const { JellyWorld, SOFT, weigh } = await openLab(true), { first, flights } = workerData;
const told = { flights: 0, frames: 0, cuts: 0, ate: 0, wrongSide: 0, swallowed: 0, usedUp: 0, lostNumbers: 0, insideOut: 0, frozen: 0, mostSpeed: 0, mostStretch: 0, leastVolume: 9, mostVolume: 0, mostEnergyFromNowhere: 0, odd: [] };
const odd = (what) => told.odd.length < 6 && told.odd.push(what);

/** What a piece has in it: how many cells outside of the hole are turned inside out, its volume against that at rest, and its energy for each unit of mass. */
function look(body, { pull, rim }) {
  const { shape, size, position: p, velocity: v } = body, { cells, cellSize } = shape.lattice, { mass, volume } = weigh(shape), scale = 1 / (4 * cellSize * size), m = new Float64Array(9);
  let inside = 0, held = 0, rest = 0, energy = 0, all = 0, isIn = false;
  for (let c = 0; c < volume.length; c++) {
    m.fill(0);
    let nearest = Infinity;
    for (let corner = 0; corner < 8; corner++) {
      const n = 3 * cells[8 * c + corner];
      nearest = Math.min(nearest, Math.hypot(p[n], p[n + 1], p[n + 2]));
      for (let axis = 0; axis < 3; axis++) for (let k = 0; k < 3; k++) m[3 * axis + k] += (corner & (1 << axis) ? scale : -scale) * p[n + k];
    }
    if (nearest < rim) isIn = true;
    const det = m[0] * (m[4] * m[8] - m[5] * m[7]) - m[1] * (m[3] * m[8] - m[5] * m[6]) + m[2] * (m[3] * m[7] - m[4] * m[6]);
    if (nearest >= rim && det <= 0) inside++;
    held += det * volume[c], rest += volume[c];
    energy += 0.5 * SOFT.shear * volume[c] * (m.reduce((sum, a) => sum + a * a, 0) - 3);
  }
  mass.forEach((one, n) => {
    const i = 3 * n;
    all += one;
    energy += one * ((v[i] ** 2 + v[i + 1] ** 2 + v[i + 2] ** 2) / 2 - pull / Math.hypot(p[i], p[i + 1], p[i + 2]));
  });
  return { inside, volume: held / rest, energy: energy / all, isIn };
}

for (let flight = first; flight < flights; flight += THREADS) {
  let seed = 1000 + 37 * flight;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647, scene = new Shown(), world = new JellyWorld(scene), rude = flight % 4;
  for (let i = 0; i < 5; i++) random();
  world.do({ kind: "launch", distance: world.hole.rim * (2.6 + 1.6 * random()), mass: random() < 0.2 ? 0.3 + 0.7 * random() : 1, flavour: "lime", clockwise: random() < 0.5 });
  // In every other flight there is something to eat, at any place and speed.
  for (let id = 0; flight % 2 === 1 && id < 14; id++) {
    const r = world.hole.rim * (1.5 + 4 * random()), angle = 6.3 * random(), v = (random() < 0.8 ? 1 : 1.3 * random()) * Math.sqrt(world.hole.pull / r) * (random() < 0.9 ? 1 : -1);
    world.do({ kind: "morsel", id, at: { x: r * Math.cos(angle), y: r * Math.sin(angle) }, speed: { x: -v * Math.sin(angle), y: v * Math.cos(angle) }, mass: 0.03 + 0.25 * random() });
  }
  told.flights++;
  let last = null, stroke = null, before = null, still = 0, wait = Math.floor(200 * random());
  for (let frame = 0; frame < 60 * 60; frame++) {
    const now = world.flight;
    if (!now) break;
    if (now.mass < 0.02) {
      told.usedUp++;
      break;
    }
    // Hands: some look for the last moment, some cut whenever they like, some to and fro over all of it.
    if (!stroke && (rude === 0 ? now.left < 0.6 * random() : --wait < 0)) {
      const angle = rude === 0 ? Math.atan2(now.at.y, now.at.x) + Math.PI / 2 + 0.6 * (random() - 0.5) : 6.3 * random(), reach = 0.6 * random() ** 2, off = 6.3 * random(), t = rude === 0 ? random() : 0;
      const x = now.at.x + t * (now.tip.x - now.at.x) + (rude === 0 ? 0 : reach * Math.cos(off)), y = now.at.y + t * (now.tip.y - now.at.y) + (rude === 0 ? 0 : reach * Math.sin(off)), long = 0.7 + random();
      stroke = { x, y, dx: long * Math.cos(angle), dy: long * Math.sin(angle), frames: 1 + Math.floor(random() * 12), k: 0, turns: rude === 3 ? 1 + Math.floor(4 * random()) : 1 };
      world.stroke("start", { x: x - stroke.dx, y: y - stroke.dy });
      wait = 20 + Math.floor(240 * random());
    } else if (stroke) {
      const { x, y, dx, dy, frames, turns } = stroke, t = ++stroke.k / frames, way = t % 2 < 1 ? 2 * (t % 2) - 1 : 3 - 2 * (t % 2), isEnd = stroke.k >= frames * turns;
      world.stroke(isEnd ? "end" : "move", { x: x + way * dx, y: y + way * dy });
      if (isEnd) stroke = null;
    }
    // Screens are of all kinds, and time does not always run alike.
    const dt = flight % 5 === 1 ? 1 / 120 : flight % 5 === 2 ? 1 / 30 : flight % 5 === 3 ? FRAME * (0.7 + 0.6 * random()) : FRAME, events = world.step(dt);
    told.frames++;
    let isCut = false;
    for (const { kind, outer } of events) {
      if (kind === "cut") told.cuts++, (isCut = true);
      if (kind === "ate") told.ate++, (isCut = true);
      if (kind === "past" && outer) told.wrongSide++, (isCut = true);
      if (kind === "swallowed") told.swallowed++;
    }
    const { flight: after, hole } = world;
    if (!after) break;
    const own = [...world.air.bodies.values()].reduce((a, b) => (Math.hypot(a.middle[0] - after.at.x, a.middle[1] - after.at.y) < Math.hypot(b.middle[0] - after.at.x, b.middle[1] - after.at.y) ? a : b)), seen = look(own, hole);
    if (![...own.position, ...own.velocity].every(Number.isFinite)) told.lostNumbers++, odd(`flight ${flight} lost its numbers at ${world.time}`);
    if (seen.isIn) {
      before = null;
      continue;
    }
    told.insideOut += seen.inside;
    if (seen.inside) odd(`flight ${flight} at ${world.time.toFixed(2)}: ${seen.inside} of ${own.cellCount} cells inside out, mass ${after.mass.toFixed(3)}, stretch ${after.stretch.toFixed(2)}`);
    for (let i = 0; i < own.velocity.length; i += 3) told.mostSpeed = Math.max(told.mostSpeed, Math.hypot(own.velocity[i], own.velocity[i + 1], own.velocity[i + 2]) / Math.sqrt((2 * hole.pull) / Math.max(hole.rim, Math.hypot(own.position[i], own.position[i + 1]))));
    told.mostStretch = Math.max(told.mostStretch, after.stretch);
    told.leastVolume = Math.min(told.leastVolume, seen.volume);
    told.mostVolume = Math.max(told.mostVolume, seen.volume);
    if (before !== null && !isCut) told.mostEnergyFromNowhere = Math.max(told.mostEnergyFromNowhere, (seen.energy - before) / Math.abs(before));
    before = isCut ? null : seen.energy;
    still = last && far({ x: after.at.x - last.x, y: after.at.y - last.y }) < 0.1 * dt ? still + 1 : 0;
    if (still === 10) told.frozen++, odd(`flight ${flight} stands still at ${world.time}`);
    last = after.at;
  }
}
parentPort.postMessage(told);

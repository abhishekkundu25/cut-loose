// Usage: node scripts/world-throws.mjs [--launches 6] [--launch metres] [--shares 10,20,30,40,50] [--json file] [--feel other.ts]
// How far a throw goes in real jelly, against the moment of the cut and the share that is given up. Each cell is the middle of
// throws after launches from different distances, with the lowest and the highest behind it, and next to it what the formula of
// docs/specs/1-throw.md says for a cut by which the middle moves as far. See docs/world.md.
import { writeFileSync } from "node:fs";
import { FRAME, far, mean, openLab, quantile, Shown, swipe, wayFor } from "./world-lab.mjs";

const args = process.argv.slice(2), option = (name, other) => (args.includes(name) ? args[args.indexOf(name) + 1] : other), launches = +option("--launches", 6), json = option("--json", null);
const { HOLE, JellyWorld, LAUNCH } = await openLab(), nearest = +option("--launch", LAUNCH);
/** Seconds before the tip is at the rim, or "seen": when it is 1.3 times as long as at rest. */
const MOMENTS = ["seen", 1.5, 1, 0.7, 0.4, 0.2, 0.1, 0.05, 0], SHARES = option("--shares", "10,20,30,40,50").split(",").map((share) => share / 100);

function launch(distance) {
  const scene = new Shown(), world = new JellyWorld(scene);
  world.do({ kind: "launch", distance, mass: 1, flavour: "lime", clockwise: false });
  return { scene, world };
}

/** How long it takes until the tip is at the rim, and until one sees that it has a tail. In frames. */
function timesOf(distance) {
  const { world } = launch(distance);
  let seen = 0, frame = 0;
  for (; world.flight.gap > 0; frame++) {
    if (world.flight.stretch < 1.3) seen = frame + 1;
    world.step(FRAME);
  }
  return { seen, rim: frame };
}

/** The farthest point of the orbit of what is at distance r + d and turns around the hole as fast as something at r. */
const formula = (r, d) => {
  const near = 1 + d / r, half = 1 / (2 / near - near ** 2);
  return half > 0 ? r * (2 * half - near) : Infinity;
};

const distances = Array.from({ length: launches }, (_, i) => nearest * (1 + (0.2 * i) / Math.max(1, launches - 1))), times = distances.map(timesOf), rows = [];
for (const moment of MOMENTS)
  for (const share of SHARES) {
    const throws = distances.map((distance, i) => {
      const { world, scene } = launch(distance), frames = moment === "seen" ? times[i].seen : times[i].rim - Math.round(moment / FRAME);
      for (let k = 0; k < frames; k++) world.step(FRAME);
      const { stretch, at } = world.flight, r = far(at), cut = swipe(world, wayFor(share, scene, world.flight)).find(({ kind }) => kind === "cut");
      if (!cut) return null;
      const d = far(world.flight.at) - r;
      let top = 0, isLost = false;
      for (let k = 0; k < 60 * 14 && !top && !isLost; k++)
        for (const event of world.step(FRAME)) {
          if (event.kind === "top") top = event.high;
          if (event.kind === "swallowed") isLost = true;
        }
      return { r, d, stretch, tail: cut.tail, told: cut.high, rise: isLost ? 0 : top ? top - r : far(world.flight.at) - r, formula: formula(r, d) - r, isLost, left: (times[i].rim - frames) * FRAME };
    }).filter(Boolean);
    rows.push({ moment, share, throws });
  }

const f = (a, n = 2) => (Number.isFinite(a) ? a.toFixed(n) : "∞"), middle = (list) => quantile(list, 0.5);
console.log(`hole ${JSON.stringify(HOLE)}, ${launches} launches from ${f(distances[0])} to ${f(distances.at(-1))}\n`);
console.log(`| Seconds before the tip is at the rim | Distance | Stretch | ${SHARES.map((share) => `${100 * share}% given up`).join(" | ")} |\n|---|---|---|${SHARES.map(() => "---|").join("")}`);
for (const moment of MOMENTS) {
  const own = rows.filter((row) => row.moment === moment), all = own.flatMap(({ throws }) => throws), name = moment === "seen" ? `${f(middle(all.map(({ left }) => left)), 1)}, the first moment that one sees a tail` : f(moment);
  const cells = own.map(({ throws }) => {
    const lost = throws.filter(({ isLost }) => isLost).length, rises = throws.filter(({ isLost }) => !isLost).map(({ rise }) => rise);
    return rises.length === 0 ? "falls in" : `${f(middle(rises))} (${f(Math.min(...rises))} to ${f(Math.max(...rises))})${lost ? `, ${lost} of ${throws.length} fall in` : ""} / ${f(middle(throws.map((one) => one.formula)))}`;
  });
  console.log(`| ${name} | ${f(mean(all.map(({ r }) => r)))} | ${f(mean(all.map(({ stretch }) => stretch)))} | ${cells.join(" | ")} |`);
}
const rise = (moment, share) => middle(rows.find((row) => row.moment === moment && row.share === share).throws.map((one) => one.rise)), pairs = (moment, share, other, than) => {
  const a = rows.find((row) => row.moment === moment && row.share === share).throws, b = rows.find((row) => row.moment === other && row.share === than).throws, list = a.map((one, i) => one.rise / b[i].rise);
  return `${f(middle(list))} (${f(Math.min(...list))} to ${f(Math.max(...list))})`;
};
console.log(`\nlate (0.1 s) against early (first seen): ${SHARES.map((share) => `${100 * share}%: ${pairs(0.1, share, "seen", share)}`).join(", ")}`);
console.log(`the late throw with 30%: ${f(rise(0.1, 0.3))} of a picture that is 9 high, ${f((100 * rise(0.1, 0.3)) / 9, 0)}%`);
console.log(`40% against 20%: when first seen ${pairs("seen", 0.4, "seen", 0.2)}, 1 s before ${pairs(1, 0.4, 1, 0.2)}, 0.1 s before ${pairs(0.1, 0.4, 0.1, 0.2)}`);
if (json) writeFileSync(json, JSON.stringify(rows));
process.exit(0);

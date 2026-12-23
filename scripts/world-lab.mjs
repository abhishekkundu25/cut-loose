// The real world for scripts without a browser, and a hand that cuts just where it is told to.
import { join, resolve } from "node:path";
import { build } from "vite";

const root = resolve(import.meta.dirname, "..");

/** Builds src/world for Node, unless it `isBuilt`. With `--feel other.ts` it has the numbers of that file in place of src/world/feel.ts, to try some without a change for others. */
export async function openLab(isBuilt = false) {
  const args = process.argv, feel = args.includes("--feel") ? resolve(args[args.indexOf("--feel") + 1]) : null, outDir = join(root, ".builds/01/lab", feel ? String(process.pid) : "own");
  const instead = { name: "feel", enforce: "pre", resolveId: (source) => (feel && source === "./feel.ts" ? feel : null) };
  if (!isBuilt) await build({ root, configFile: false, logLevel: "error", plugins: [instead], build: { ssr: "src/world/lab.ts", outDir, emptyOutDir: true, target: "es2023" } });
  return import(join(outDir, "lab.js"));
}

export const FRAME = 1 / 60;
export const far = ({ x, y }) => Math.hypot(x, y);

/** Keeps what is shown, by which a hand can see where the player's jelly is. */
export class Shown {
  bodies = new Map();
  addBody(id, shape, surface, { isLost = false }) {
    this.bodies.set(id, { shape, surface, isLost });
  }
  updateBody() {}
  removeBody(id) {
    this.bodies.delete(id);
  }
  get own() {
    return [...this.bodies.values()].find(({ isLost }) => !isLost);
  }
}

/** The way square across a jelly at which this share of it comes off on the side of the hole, as a function of 0 to 1. */
export function wayFor(share, { own }, { tip, at }, wide = 1.2) {
  const { shape: { surface: { indices } }, surface: { position: p } } = own, long = far({ x: at.x - tip.x, y: at.y - tip.y }) || 1, ux = (at.x - tip.x) / long, uy = (at.y - tip.y) / long;
  /** The volume that is nearer to the hole than so many metres beyond the tip, from the closed surface. */
  const below = (most) => {
    let sum = 0;
    const height = (i) => Math.min(0, (p[3 * i] - tip.x) * ux + (p[3 * i + 1] - tip.y) * uy - most), side = (i) => p[3 * i + 1] * ux - p[3 * i] * uy;
    for (let t = 0; t < indices.length; t += 3) {
      const [a, b, c] = [indices[t], indices[t + 1], indices[t + 2]];
      sum += (((side(b) - side(a)) * (p[3 * c + 2] - p[3 * a + 2]) - (p[3 * b + 2] - p[3 * a + 2]) * (side(c) - side(a))) * (height(a) + height(b) + height(c))) / 6;
    }
    return Math.abs(sum);
  };
  const all = below(100);
  let low = -1, high = 8;
  for (let i = 0; i < 30; i++) {
    const middle = (low + high) / 2;
    if (below(middle) < share * all) low = middle;
    else high = middle;
  }
  return (t) => ({ x: tip.x + low * ux + wide * (2 * t - 1) * uy, y: tip.y + low * uy - wide * (2 * t - 1) * ux });
}

/** A swipe that begins and ends in one frame. Returns what happened. */
export function swipe(world, way) {
  world.stroke("start", way(0));
  world.stroke("move", way(0.5));
  world.stroke("end", way(1));
  return world.step(FRAME);
}

export const quantile = (list, q) => [...list].sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(q * list.length))] ?? NaN;
export const mean = (list) => list.reduce((sum, a) => sum + a, 0) / list.length;

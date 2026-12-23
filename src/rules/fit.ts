/** Finds the stuff with which the flat jelly flies as the real one does, for `node scripts/rules-fit.mjs`. */
import type { Spot, World } from "../contract.ts";
import { JELLY, LAUNCH, SOFT } from "../world/feel.ts";
import { JellyWorld, type Scene } from "../world/index.ts";
import { createFlatWorld, STUFF, type Stuff } from "./flat.ts";
import { PICTURES } from "./runs.ts";
import { TUNING } from "./tuning.ts";

const FRAME = 1 / 60, nobody: Scene = new Proxy({} as Scene, { get: () => () => {} });
const far = ({ x, y }: Spot) => Math.hypot(x, y);

function launch(world: World, distance: number): World {
  world.do({ kind: "hole", hole: TUNING.hole, over: 0 });
  world.do({ kind: "launch", distance, mass: 1, flavour: "", clockwise: true });
  return world;
}

/** How long it takes until the hole has it, where it is and how long when the tip comes near, and what cuts there do. */
function measure(make: () => World): number[] {
  const out: number[] = [];
  for (const distance of [LAUNCH - 0.2, LAUNCH, LAUNCH + 0.25]) {
    const world = launch(make(), distance), gaps = [0.9, 0.6, 0.3, 0.1];
    let end = 0;
    while (!end && world.time < 40) {
      const { flight } = world;
      if (flight && flight.gap <= (gaps[0] ?? -1)) out.push(far(flight.at), flight.stretch), gaps.shift();
      if (world.step(FRAME).some(({ kind }) => kind === "swallowed")) end = world.time;
    }
    out.push(end);
  }
  for (const gap of [0.7, 0.25]) {
    for (const deep of [0.6, 0.35, 0.1]) {
      const world = launch(make(), LAUNCH);
      while (world.flight && world.flight.gap > gap) world.step(FRAME);
      const { at, tip } = world.flight!, d = far(at), off = deep * (d - far(tip)), spot = (t: number): Spot => ({ x: at.x * (1 - off / d) - (t * at.y) / d, y: at.y * (1 - off / d) + (t * at.x) / d });
      for (const [phase, t] of [["start", -3], ["move", 3], ["end", 3]] as const) world.stroke(phase, spot(t));
      let tail = 0, top = 0;
      for (const begin = world.time; world.time < begin + 12 && !top; ) {
        for (const event of world.step(FRAME)) {
          if (event.kind === "cut") tail = event.tail;
          if (event.kind === "top") top = event.high;
        }
      }
      // One that comes nearer at once has no top.
      out.push(tail, top || 1);
    }
  }
  return out;
}

const real = measure(() => {
  const world = new JellyWorld(nobody);
  world.resize(PICTURES.computer);
  return world as World;
});
/** By which part the two differ, in the mean of squares. */
const off = (stuff: Stuff) => Math.sqrt(measure(() => createFlatWorld(PICTURES.computer, stuff)).reduce((sum, value, i) => sum + Math.min(1, Math.log(value / real[i]!) ** 2), 0) / real.length);
const all: { readonly stuff: Stuff; readonly off: number }[] = [];
for (const size of [0.94, 0.97, 1, 1.03]) {
  for (const firm of [1.9, 2.2, 2.5, 2.8]) {
    for (const damping of [4, 8, 12]) {
      const stuff = { size: +(size * JELLY.radius).toFixed(3), firm: +(firm * SOFT.shear).toFixed(2), damping };
      all.push({ stuff, off: off(stuff) });
    }
  }
}
console.log(`now     off by ${(100 * off(STUFF)).toFixed(0)}%  ${JSON.stringify(STUFF)}`);
for (const { stuff, off } of all.sort((a, b) => a.off - b.off).slice(0, 5)) console.log(`better? off by ${(100 * off).toFixed(0)}%  ${JSON.stringify(stuff)}`);

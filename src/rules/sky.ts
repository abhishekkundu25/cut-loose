/** The sweets around one hole: which come when, and where. */
import type { Command, Flight, GameEvent, MorselId } from "../contract.ts";
import type { Random } from "./random.ts";
import type { Tuning } from "./tuning.ts";

export interface Sky {
  /** Those that are there from the beginning. */
  open(): readonly Command[];
  /** Time goes by, `dt` in seconds of the world, and the world tells what has happened. */
  hear(dt: number, events: readonly GameEvent[]): void;
  /** Lets another sweet come, if it is time for that and there is too little within reach. */
  serve(flight: Flight): readonly Command[];
  /** How hard it is by now to find something to eat, from 0 to 1. */
  readonly heat: number;
}

const TAU = 2 * Math.PI;

/** `ids` gives each morsel of a run a number of its own. */
export function createSky(tuning: Tuning["sweets"], { pull, clockwise, many }: { readonly pull: number; readonly clockwise: boolean; readonly many: number }, dice: Random, ids: () => MorselId): Sky {
  /** Seconds of the world around this hole, when that began, and when the next sweet may come. */
  let time = 0, since = 0, next = 0;
  /** How far out each sweet circles, and at which angle it was in the beginning, or would have been. */
  const ring = new Map<MorselId, { readonly out: number; readonly angle: number }>();

  /** How far something so far out has gone around the hole by now. All go the way of the jelly. */
  const turned = (out: number) => (clockwise ? -1 : 1) * Math.sqrt(pull / out ** 3) * time;
  /** How far out a jelly of this mass gets hold of something when it dares. */
  const reach = (mass: number) => tuning.out * Math.cbrt(mass);
  /** Seconds until the next one may come, by now. */
  const wait = () => tuning.every + tuning.slower * time;

  /** Puts a sweet on a round orbit. */
  function sweet(angle: number, out: number): Command {
    const id = ids(), x = Math.cos(angle), y = Math.sin(angle), fast = (clockwise ? 1 : -1) * Math.sqrt(pull / out);
    ring.set(id, { out, angle: angle - turned(out) });
    return { kind: "morsel", id, at: { x: out * x, y: out * y }, speed: { x: fast * y, y: -fast * x }, mass: tuning.mass, stays: true };
  }

  /** Where there are the fewest, so that there is something to be reached on every side. */
  function widest(): number {
    const all = [...ring.values()].map(({ out, angle }) => (((angle + turned(out)) % TAU) + TAU) % TAU).sort((a, b) => a - b);
    let wide = 0, middle = dice.between(0, TAU);
    all.forEach((angle, i) => {
      const gap = (all[i + 1] ?? all[0]! + TAU) - angle;
      if (gap > wide) [wide, middle] = [gap, angle + gap / 2];
    });
    return middle;
  }

  return {
    get heat() {
      return 1 - tuning.every / wait();
    },
    // The jelly comes in at the top, between two of them, or it would eat one before it needs any.
    open: () => Array.from({ length: many }, (_, i) => sweet(Math.PI / 2 + (TAU * (i + 0.5 + dice.between(-0.15, 0.15))) / many, tuning.out)),
    hear(dt, events) {
      time += dt;
      for (const event of events) {
        if (event.kind === "launched") since = event.time;
        // The picture can slow the world down on its own, so its events know better what time it is.
        if ("time" in event) time = event.time - since;
        if (event.kind !== "ate") continue;
        next = Math.max(next, time + wait());
        ring.delete(event.id);
      }
    },
    serve({ at, mass }) {
      const out = reach(mass), near = [...ring.values()].filter((one) => one.out < out + tuning.more);
      if (time < next || near.length >= many || ring.size >= tuning.most) return [];
      const angle = widest();
      // Not right into the jelly.
      if (Math.hypot(out * Math.cos(angle) - at.x, out * Math.sin(angle) - at.y) < 1.2) return [];
      next = time + wait();
      return [sweet(angle, out)];
    },
  };
}

/** Larger things to eat, one at a time, where only a high throw gets. */
import type { Command, GameEvent, MorselId } from "../contract.ts";
import type { Random } from "./random.ts";
import type { Tuning } from "./tuning.ts";

export type Kind = Extract<GameEvent, { kind: "guest" }>["what"];
/** In the order in which they come for the first time. */
export const KINDS: readonly Kind[] = ["pearl", "comet"];

export interface Guests {
  /** Time goes by, `dt` in seconds of the world, and the world tells what has happened. */
  hear(dt: number, events: readonly GameEvent[]): void;
  /** Lets the next one come, if it is time for that: what is to be done, and what to tell. */
  serve(): { readonly commands: readonly Command[]; readonly events: readonly GameEvent[] };
}

/** `seen` is what has come on this device so far, and learns of what comes now. `runs` is how many there have been, or null in the run of a day, which must not hang on either. */
export function createGuests(tuning: Tuning["guests"], { pull, clockwise }: { readonly pull: number; readonly clockwise: boolean }, runs: number | null, seen: Set<Kind>, dice: Random, ids: () => MorselId): Guests {
  const { mass, first, again, pearl, comet } = tuning, here = new Set<MorselId>();
  let time = 0, next = first, last: Kind | null = null;

  /** At this angle and so far out, and just so fast that it gets to `other` on the other side of the hole. It goes the way of the jelly. */
  function morsel(angle: number, out: number, other: number, much: number): Command & { readonly kind: "morsel" } {
    const x = Math.cos(angle), y = Math.sin(angle), fast = (clockwise ? 1 : -1) * Math.sqrt((2 * pull * other) / (out * (out + other)));
    return { kind: "morsel", id: ids(), at: { x: out * x, y: out * y }, speed: { x: fast * y, y: -fast * x }, mass: much, stays: true };
  }

  /** What has never been there comes first, and then they take turns. */
  function choose(): Kind | null {
    const can = KINDS.filter((kind) => runs === null || runs >= tuning[kind].since), fresh = runs === null ? undefined : can.find((kind) => !seen.has(kind)), others = can.filter((kind) => kind !== last);
    return fresh ?? (others.length > 0 ? dice.pick(others) : last);
  }

  return {
    hear(dt, events) {
      time += dt;
      for (const event of events) if (event.kind === "ate" && here.delete(event.id) && here.size === 0) next = time + again;
    },
    serve() {
      const what = time < next || here.size > 0 ? null : choose();
      if (!what) return { commands: [], events: [] };
      const isNew = !seen.has(what), angle = dice.between(0, 2 * Math.PI), commands = what === "comet" ? [morsel(angle, comet.far, comet.near, mass)] : Array.from({ length: pearl.many }, (_, i) => morsel(angle + (i * pearl.apart) / pearl.out, pearl.out, pearl.out, mass / pearl.many));
      last = what;
      seen.add(what);
      for (const { id } of commands) here.add(id);
      return { commands, events: commands.map(({ id }, i) => ({ kind: "guest", id, what, isNew: isNew && i === 0 })) };
    },
  };
}

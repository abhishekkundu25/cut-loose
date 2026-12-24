/** Plays a run without a page, on any world, and writes down what came of it. */
import type { GameEvent, Spot, Wish, World } from "../contract.ts";
import { createFlatWorld, type FlatWorld } from "./flat.ts";
import { KINDS } from "./guests.ts";
import type { Keep } from "./memory.ts";
import type { Player } from "./players.ts";
import { createRules } from "./rules.ts";
import type { Tuning } from "./tuning.ts";

/** How far one can see to the side and up, in metres. What flies far out also flies into the depth, so that is twice what the picture shows of the plane of the hole. */
export const PICTURES = { computer: { x: 10.9, y: 6.8 }, phone: { x: 6.8, y: 14.7 } } as const satisfies Record<string, Spot>;
export type Picture = keyof typeof PICTURES;

export interface Report {
  readonly laps: number;
  /** How many holes it got away from, and in how many cuts that was promised. */
  readonly holes: number;
  readonly tries: number;
  /** Real seconds, and those in which the jelly was out of the picture. */
  readonly lasts: number;
  readonly away: number;
  /** "time" when it went on for too long to see its end. */
  readonly why: "late" | "small" | "far" | "time";
  readonly cuts: readonly {
    /** Real seconds and laps since the last one. */
    readonly after: number;
    readonly laps: number;
    readonly gap: number;
    readonly stretch: number;
    readonly tail: number;
    /** What was left. */
    readonly mass: number;
    readonly high: number;
  }[];
  readonly ate: number;
  /** Sweets that were no plain ones. */
  readonly guests: number;
  /** Swipes that cut nothing or the wrong side. */
  readonly missed: number;
  /** Mean mass over the run, and how many sweets there were at a time, which only the flat world tells. */
  readonly mass: number;
  readonly sweets: number;
}

const FRAME = 1 / 60;
/** Of somebody who has seen all that there is, since the first runs are not like the others. */
const PLAYED: Keep = { read: () => JSON.stringify({ runs: 99, laps: 99, holes: 9, guests: KINDS }), write() {} };

export function playRun(player: Player, seed: number, { tuning, picture = "computer", longest = 300, world = createFlatWorld(PICTURES[picture]), keep = PLAYED, wish }: { tuning?: Tuning; picture?: Picture; longest?: number; world?: World; keep?: Keep; wish?: Wish } = {}): Report {
  const known = new Set<number>(), rules = createRules(keep, tuning), half = PICTURES[picture], cuts: Report["cuts"][number][] = [];
  rules.start(seed, half, wish);
  let heard: readonly GameEvent[] = [], base = 0, laps = 0, holes = 0, tries = 0, near = 0, lasts = 0, away = 0, why: Report["why"] | null = null, ate = 0, guests = 0, missed = 0, mass = 0, sweets = 0, last = { time: 0, laps: 0 };
  while (!why && lasts < longest) {
    // As the page does it: the world moves, the rules hear of it, and their commands count from the next frame on.
    player.play(world, FRAME);
    heard = world.step(FRAME);
    const { flight } = world, { commands, events } = rules.step(FRAME, heard, flight);
    for (const command of commands) world.do(command);
    player.hear(events);
    lasts += FRAME;
    if (flight) {
      laps = base + flight.laps;
      mass += flight.mass * FRAME;
      sweets += ((world as Partial<FlatWorld>).morsels?.length ?? NaN) * FRAME;
      if (Math.abs(flight.at.x) > half.x || Math.abs(flight.at.y) > half.y) away += FRAME;
    }
    for (const event of [...heard, ...events]) {
      if (event.kind === "cut") {
        if (near === 1) tries++;
        cuts.push({ after: lasts - last.time, laps: laps - last.laps, gap: event.gap, stretch: event.stretch, tail: event.tail, mass: event.mass, high: event.high });
        last = { time: lasts, laps };
      } else if (event.kind === "guest") known.add(event.id);
      else if (event.kind === "ate") (ate += event.mass), known.has(event.id) && guests++;
      else if (event.kind === "past") missed++;
      else if (event.kind === "escape") near = event.near;
      else if (event.kind === "escaped") holes++;
      else if (event.kind === "arrived") [base, last] = [event.laps, { time: lasts, laps: event.laps }];
      else if (event.kind === "run" && event.phase === "over") why = event.why ?? "late";
    }
  }
  return { laps, holes, tries, lasts, away, why: why ?? "time", cuts, ate, guests, missed, mass: mass / lasts, sweets: sweets / lasts };
}

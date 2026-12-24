/** What stays after a run. The page gives a place to keep it, such as the storage of the browser. */
import type { Memory } from "../contract.ts";
import { KINDS, type Kind } from "./guests.ts";

export interface Keep {
  read(): string | null;
  write(text: string): void;
}

/** What a run has brought. */
export interface Tally {
  readonly laps: number;
  readonly holes: number;
  /** The highest throw, and the least real seconds that were left at a cut. */
  readonly throw: number;
  readonly late: number | null;
}
export const NOTHING: Tally = { laps: 0, holes: 0, throw: 0, late: null };

export interface Remembered {
  readonly now: Memory;
  /** A run is over. `guests` are all that have been seen by now, and `day` when it was the one that counts for that day. */
  add(run: Tally, flavour: string, guests: readonly Kind[], day?: string): void;
}

const EMPTY: Memory = { runs: 0, ...NOTHING, jellies: {}, guests: [], day: null };
const count = (value: unknown): number => (typeof value === "number" && value > 0 && Number.isFinite(value) ? value : 0);
const least = (a: number | null, b: number | null): number | null => (a === null ? b : b === null ? a : Math.min(a, b));

/** Nobody can trust what a storage gives back, so anything odd in it counts as nothing. */
function read(text: string | null): Memory {
  try {
    const found = JSON.parse(text ?? "{}") as Record<string, unknown> | null, inside = (value: unknown) => (typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {});
    const { runs, laps, holes, throw: high, late, jellies, guests, day } = inside(found), { day: name, laps: dayLaps, holes: dayHoles } = inside(day);
    return {
      runs: count(runs), laps: count(laps), holes: count(holes), throw: count(high), late: typeof late === "number" && late >= 0 ? late : null,
      // Older ones do not say how many holes it was in the best run, only that there were some.
      jellies: Object.fromEntries(Object.entries(inside(jellies)).map(([id, one]) => [id, { laps: count(inside(one).laps), holes: count(inside(one).holes), most: count(inside(one).most) || Math.min(1, count(inside(one).holes)) }])),
      guests: KINDS.filter((kind) => Array.isArray(guests) && guests.includes(kind)),
      day: typeof name === "string" ? { day: name, laps: count(dayLaps), holes: count(dayHoles) } : null,
    };
  } catch {
    return EMPTY;
  }
}

export function createMemory(keep?: Keep): Remembered {
  let now = read(keep?.read() ?? null);
  return {
    get now() {
      return now;
    },
    add({ laps, holes, throw: high, late }, flavour, guests, day) {
      const { laps: own, holes: all, most = 0 } = now.jellies[flavour] ?? { laps: 0, holes: 0 };
      now = {
        runs: now.runs + 1, laps: Math.max(now.laps, laps), holes: Math.max(now.holes, holes), throw: Math.max(now.throw, high), late: least(now.late, late),
        jellies: { ...now.jellies, [flavour]: { laps: Math.max(own, laps), holes: all + holes, most: Math.max(most, holes) } },
        guests, day: day === undefined ? now.day : { day, laps, holes },
      };
      keep?.write(JSON.stringify(now));
    },
  };
}

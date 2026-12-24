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

const count = (value: unknown): number => (typeof value === "number" && value > 0 && Number.isFinite(value) ? value : 0);
const least = (a: number | null, b: number | null): number | null => (a === null ? b : b === null ? a : Math.min(a, b));

type Found = Readonly<Record<string, unknown>>;
const inside = (value: unknown): Found => (typeof value === "object" && value !== null ? (value as Found) : {});

/** What is in the storage, or null when there is nothing that anybody could read. */
function found(keep?: Keep): Found | null {
  try {
    const all: unknown = JSON.parse(keep?.read() ?? "null");
    return typeof all === "object" && all !== null && !Array.isArray(all) ? (all as Found) : null;
  } catch {
    return null;
  }
}

/** Nobody can trust what a storage gives back, so anything odd in it counts as nothing. */
function read({ runs, laps, holes, throw: high, late, jellies, guests, day }: Found): Memory {
  const { day: name, laps: dayLaps, holes: dayHoles } = inside(day);
  return {
    runs: count(runs), laps: count(laps), holes: count(holes), throw: count(high), late: typeof late === "number" && late >= 0 ? late : null,
    // Older ones do not say how many holes it was in the best run, only that there were some.
    jellies: Object.fromEntries(Object.entries(inside(jellies)).map(([id, one]) => [id, { laps: count(inside(one).laps), holes: count(inside(one).holes), most: count(inside(one).most) || Math.min(1, count(inside(one).holes)) }])),
    guests: KINDS.filter((kind) => Array.isArray(guests) && guests.includes(kind)),
    day: typeof name === "string" ? { day: name, laps: count(dayLaps), holes: count(dayHoles) } : null,
  };
}

export function createMemory(keep?: Keep): Remembered {
  let now = read(found(keep) ?? {});
  return {
    get now() {
      return now;
    },
    add({ laps, holes, throw: high, late }, flavour, guests, day) {
      // Somebody may have played in another tab meanwhile, so what is stored now counts, and not what was there when the page was opened.
      const stored = found(keep), was = stored ? read(stored) : now, { laps: own, holes: all, most = 0 } = was.jellies[flavour] ?? { laps: 0, holes: 0 }, seen = [...(was.guests ?? []), ...guests];
      now = {
        runs: was.runs + 1, laps: Math.max(was.laps, laps), holes: Math.max(was.holes, holes), throw: Math.max(was.throw, high), late: least(was.late, late),
        jellies: { ...was.jellies, [flavour]: { laps: Math.max(own, laps), holes: all + holes, most: Math.max(most, holes) } },
        // The first go of a day counts, also when there were two at once.
        guests: KINDS.filter((kind) => seen.includes(kind)), day: day === undefined || was.day?.day === day ? was.day : { day, laps, holes },
      };
      // What a later version has written stays, or whoever gets an older page once more would lose it.
      const jellies = Object.fromEntries(Object.entries(now.jellies).map(([id, one]) => [id, { ...inside(inside(stored?.jellies)[id]), ...one }]));
      keep?.write(JSON.stringify({ ...stored, ...now, jellies }));
    },
  };
}

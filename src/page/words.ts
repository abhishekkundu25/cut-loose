/**
 * Every text of the game. Each says what to do next, in a few words. docs/page.md tells when each of them appears. Numbers with
 * their unit, such as "0.08 s left", are no texts: they tell how daring somebody was.
 */
import type { Change, GameEvent, Nearest } from "../contract.ts";
import { TUNING } from "../rules/tuning.ts";

/** How somebody cuts: with a finger, or with a mouse. */
export type Hand = "finger" | "mouse";

/**
 * What has to be learned, each until it was done once: to cut, to cut on the right side, to eat, to hold on until the next hole
 * has come, to be large enough by then, and to get away.
 */
export type Lesson = "cut" | "inner" | "eat" | "hold" | "grow" | "free";

const tap = (hand: Hand): string => (hand === "finger" ? "Tap" : "Click");

/** On the title. */
export const toPlay = (hand: Hand): string => `${tap(hand)} to play`;

export const lessonFor = (lesson: Lesson, hand: Hand): string =>
  ({ cut: `${hand === "finger" ? "Swipe" : "Drag"} along the line`, inner: "Cut nearer to the hole", eat: "Throw it through the pearls", hold: `Fly ${TUNING.escape.laps} laps to escape`, grow: "Eat more to escape", free: "Wait for gold, then cut" })[lesson];

/** What the next hole asks for. */
export const ARRIVALS: Readonly<Record<Change, string>> = { hungrier: "Cut sooner here", around: "Follow it the other way", fewer: "Take every pearl", faster: "Be quicker here" };

/** What is there for the first time. */
export const GUESTS: Readonly<Record<Extract<GameEvent, { kind: "guest" }>["what"], string>> = { comet: "Catch the comet", pearl: "Eat the whole string" };

/** What a run was, as far as it tells what to do better. */
export interface Ended {
  /** What about cutting was not done, if anything. */
  readonly missed: "cut" | "inner" | null;
  readonly why: NonNullable<Extract<GameEvent, { kind: "run" }>["why"]>;
  readonly isBest: boolean;
  readonly nearest: Nearest | null;
  readonly flavour: string;
}

const NAMES: Readonly<Record<string, string>> = { dragon: "dragon fruit", marble: "berry swirl", mint: "mint chip", duo: "lime twist" };
/** The name of a jelly as one says it. */
export const nameOf = (flavour: string): string => NAMES[flavour] ?? flavour;
/** What stands above a run, as HTML: the best run, or for that of the day how far one got when it counted. That is null while this is the go that counts. */
export function toBeat(best: number, day?: string, counted: number | null = null): string {
  if (day !== undefined) return counted === null ? "Make today's run count" : `Beat <b>${counted}</b> in today's run`;
  return best > 0 ? `Best <b>${best}</b>` : "";
}
export const inLaps = (many: number): string => `${many} ${many === 1 ? "lap" : "laps"}`;

/** What was nearest at the end of a run, or null when there is nothing to compare it with. */
export function nearTo({ isBest, nearest, flavour }: Ended): string | null {
  if (isBest) return "Your best run yet";
  if (!nearest) return null;
  const { what, got, goal } = nearest, off = Math.abs(goal - got);
  return {
    laps: `${inLaps(off)} short of a new best`, jelly: `${inLaps(off)} short of your best ${nameOf(flavour)}`, throw: `${Math.max(0.1, off).toFixed(1)} m short of your highest throw`,
    late: `${Math.max(0.01, off).toFixed(2)} s off your closest cut`, escape: `${Math.max(0.1, off).toFixed(1)} m short of an escape`, size: "One bite too small to escape",
  }[what];
}

const BETTER = { late: "cut sooner", small: "eat before you cut", far: "cut off less" } as const;
/** What to do in the next run, and how that begins. */
export function toDo({ missed, why, nearest }: Ended, hand: Hand): string {
  // The gold shows where a cut gets away. But when none could, since the jelly was never large enough, it has to eat.
  const nearly = nearest?.what === "escape" || nearest?.what === "size" ? (nearest.gave === undefined ? BETTER.small : "cut in the gold") : null, better = missed ? lessonFor(missed, hand).toLowerCase() : (nearly ?? BETTER[why]);
  return `${tap(hand)}, and ${better}`;
}

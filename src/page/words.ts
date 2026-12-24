/**
 * Every text of the game. Each says what to do next, in a few words. docs/page.md tells when each of them appears. Numbers with
 * their unit, such as "0.08 s to spare", are no texts: they tell how daring somebody was.
 */
import type { Cause, Change, GameEvent, Nearest, Twist } from "../contract.ts";
import { SPARE } from "../picture/feel.ts";

/** How somebody cuts: with a finger, or with a mouse. */
export type Hand = "finger" | "mouse";

/**
 * What one is told while a jelly flies. How to live: to cut, to do it again, or deeper, to cut on the right side, and to leave
 * enough of a small one. Where to go: to hold on until the next hole has come, to eat, to be large enough by then, and to get
 * away. What makes one better: to wait longer, and to catch what is rare. The rest is what is new at a hole, or on a day.
 */
export type Lesson = "cut" | "again" | "more" | "inner" | "limit" | "hold" | "eat" | "grow" | "free" | "thrift" | Extract<GameEvent, { kind: "guest" }>["what"] | Change | Exclude<Twist, "nearer">;

const tap = (hand: Hand): string => (hand === "finger" ? "Tap" : "Click"), swipe = (hand: Hand): string => (hand === "finger" ? "swipe" : "drag");

/** On the title. */
export const toPlay = (hand: Hand): string => `${tap(hand)} to play`;

const counted = (many: number, what: string): string => `${many} ${what}${many === 1 ? "" : "s"}`;
export const inLaps = (many: number): string => counted(many, "lap"), inHoles = (many: number): string => counted(many, "hole");
const LESSONS: Readonly<Record<Exclude<Lesson, "cut" | "hold" | "grow">, string>> = {
  again: "Cut again, along the line", more: "Cut off more, along the line", inner: "Cut nearer to the hole", limit: "Cut between the hole and the red line",
  eat: "Next cut: throw it at the pearls", free: "Wait for gold, then cut", thrift: "Next cut: wait longer, cut off less",
  pearl: "Cut later to reach the white pearls", comet: "Throw high to catch the comet",
  hungrier: "Cut sooner here", around: "Follow it the other way", fewer: "Take every pearl", faster: "Be quicker here", guests: "Throw high for strings and comets",
};
/** `many` is how many laps it takes to the way out, or how many pearls until the jelly is large enough for that. */
export function lessonFor(lesson: Lesson, hand: Hand, many = 1): string {
  if (lesson === "cut") return `${swipe(hand)} along the line`.replace(/./, (first) => first.toUpperCase());
  return lesson === "hold" ? `Fly ${inLaps(many)} to escape` : lesson === "grow" ? `Eat ${counted(many, "more pearl")} to escape` : LESSONS[lesson];
}

/** What a day has of its own, on the button for its run. */
export const TWISTS: Readonly<Record<Twist, string>> = { hungrier: "a hungrier hole", fewer: "fewer pearls", faster: "a faster hole", nearer: "the way out is near", guests: "strings and comets" };

/** What a run was, as far as it tells what to do better. */
export interface Ended {
  /** Only a line on the jelly shows how to cut to somebody who never has, or the last cut was on the wrong side. */
  readonly missed: "cut" | "inner" | null;
  readonly cause: Cause;
  /** The part that the last cut gave up, and the most that it could have. */
  readonly gave?: number;
  readonly spare?: number;
  readonly hasEaten: boolean;
  /** Whether a red line was there to be seen. */
  readonly hasLimit: boolean;
  /** Laps until the way out would have been open, and whether somebody has ever got there. */
  readonly missing: number;
  readonly isNew: boolean;
  /** Whether there have never been as many laps, and as many holes left behind. */
  readonly isBest: boolean;
  readonly isMost: boolean;
  readonly holes: number;
  readonly nearest: Nearest | null;
  readonly flavour: string;
}

const NAMES: Readonly<Record<string, string>> = { dragon: "dragon fruit", marble: "berry swirl", mint: "mint chip", duo: "lime twist" };
/** The name of a jelly as one says it. */
export const nameOf = (flavour: string): string => NAMES[flavour] ?? flavour;
/** What stands above a run, as HTML: the best run, or for that of the day how far one got when it counted. That is null while this is the go that counts. */
export function toBeat(best: number, holes = 0, day?: string, before: number | null = null): string {
  if (day !== undefined) return before === null ? "Make today's run count" : `Beat <b>${before}</b> in today's run`;
  return best > 0 ? `Best <b>${best}</b>${holes > 0 ? `, ${inHoles(holes)}` : ""}` : "";
}

/** Laps that are farther off than this are no comfort. */
const CLOSE = 5;
/** What was nearest at the end of a run, or null when nothing was. */
export function nearTo({ isMost, isBest, isNew, holes, missing, nearest, flavour }: Ended): string | null {
  if (isMost) return holes === 1 ? "Your first hole left behind" : `${holes} holes left behind, more than ever`;
  if (isBest) return "Your best run yet";
  const off = nearest ? Math.abs(nearest.goal - nearest.got) : Infinity, what = nearest?.what, isRun = what === "laps" || what === "jelly";
  // Somebody who has never got away has to hear how far that is.
  if (missing > 0 && (isNew || missing <= CLOSE) && !(isRun && off < missing)) return `${inLaps(missing)} short of the next hole`;
  if (isRun) return `${inLaps(off)} short of ${what === "laps" ? "a new best" : `your best ${nameOf(flavour)}`}`;
  return what === "escape" ? `${Math.max(0.1, off).toFixed(1)} m short of an escape` : what === "size" ? "One bite too small to escape" : null;
}

const BETTER: Readonly<Record<Exclude<Cause, "missed">, string>> = { uncut: "cut when the sky turns red", late: "cut a little sooner", thin: "cut off a third", deep: "cut off only a third", tiny: "wait longer, cut off less" };
/** With a jelly that has the red line on it, that tells how much it may be. */
const SMALL: Partial<Record<Cause, string>> = { thin: "cut up to the red line", deep: "cut inside the red line" };
/** What to do in the next run, and how that begins. It is the remedy for what has ended this one. */
export function toDo({ missed, cause, gave, spare = 1, hasEaten, hasLimit, nearest }: Ended, hand: Hand): string {
  // The last cut was meant to get away, and the gold shows where it does.
  const wasNear = nearest?.gave !== undefined && nearest.gave === gave;
  const better = missed ? lessonFor(missed, hand).toLowerCase() : wasNear ? "cut in the gold" : cause === "missed" ? `${swipe(hand)} right across it` : cause === "tiny" && !hasEaten ? "throw it at the pearls" : (hasLimit && spare < SPARE.from && SMALL[cause]) || BETTER[cause];
  return `${tap(hand)}, and ${better}`;
}

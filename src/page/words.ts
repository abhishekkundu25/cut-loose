/**
 * Every text of the game: three pieces of advice, each of which says what to do next, and none only what went wrong. After a
 * run it is the one that would have made it longer.
 */

/** How somebody cuts: with a finger, or with a mouse. */
export type Hand = "finger" | "mouse";

/** What a run was, as far as it tells what to do better. */
export interface Run {
  readonly cuts: number;
  /** What was left of the jelly when it fell in. 1 is a whole one. */
  readonly mass: number;
}

/** With less than this left the hole hardly draws it out any more, so no cut throws it far. */
const SMALL = 0.3;

/** For somebody new, and for who has cut off the far side, which would have flown away. */
export const howTo = (hand: Hand): string => `${hand === "finger" ? "Swipe off" : "Press and drag to cut off"} the side next to the hole`;

/** After a run: what to do in the next one, and how that begins. */
export function after({ cuts, mass }: Run, hand: Hand): string {
  const advice = cuts === 0 ? howTo(hand) : mass < SMALL ? "Cut off less each time" : "Cut before the tip touches the ring";
  return `${advice}. ${hand === "finger" ? "Tap" : "Click"} to go again`;
}

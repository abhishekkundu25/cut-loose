/**
 * Every text of the game: advice that says what to do next, and never only what went wrong. After a run it is the one piece that
 * would have made it longer.
 */
import type { GameEvent } from "../contract.ts";

/** How somebody cuts: with a finger, or with a mouse. */
export type Hand = "finger" | "mouse";

/** What a run was, as far as it tells what to do better. */
export interface Run {
  readonly cuts: number;
  readonly why: NonNullable<Extract<GameEvent, { kind: "run" }>["why"]>;
}

const NEXT = {
  late: "Cut before the tip touches the hole",
  small: "Eat golden pearls before you cut again",
  far: "Cut off less when you are close to the hole",
} as const;

/** For somebody new, and for who has cut off the far side, which would have flown away. */
export const howTo = (hand: Hand): string => `${hand === "finger" ? "Swipe off" : "Press and drag to cut off"} the side next to the hole`;

/** After a run: what to do in the next one, and how that begins. */
export const after = ({ cuts, why }: Run, hand: Hand): string => `${cuts === 0 ? howTo(hand) : NEXT[why]}. ${hand === "finger" ? "Tap" : "Click"} to go again`;

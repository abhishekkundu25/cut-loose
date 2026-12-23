/**
 * Every text of the game. There are only these three, for three moments, and each says what to do next. None only says what
 * went wrong.
 */
/** How somebody cuts: with a finger, or with a mouse. */
export type Hand = "finger" | "mouse";

/** Before the first cut. */
export const begin = (hand: Hand): string => `${hand === "finger" ? "Swipe off" : "Press and drag to cut off"} the side next to the hole`;

/** After the far side was cut off, which is the part that would have flown away. */
export const turnAround = (): string => "Cut off the side next to the hole, and the rest flies free";

/** After a run: what would have made it longer, and how to go on. */
export const again = (hand: Hand): string => `Cut before the tip touches the ring. ${hand === "finger" ? "Tap" : "Click"} to go again`;

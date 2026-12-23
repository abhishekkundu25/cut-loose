/** Every number that makes how the picture answers, to be tuned by hand. Seconds are real, lengths are metres of the world. */

/** The world stands nearly still for a moment when a cut is made, so that the eyes can take it in: how fast it goes then, for how long, and how soon it is back. */
export const HOLD = { pace: 0.08, lasts: 0.045, back: 0.10 } as const;

/** How fast the world goes for somebody who has yet to learn how to cut. */
export const SLOWLY = 0.5;

/** How soon the line of the aim is there, and gone. */
export const AIM = { comes: 40, goes: 16 } as const;

/** The way of a throw: how soon it shoots out from the jelly to its top, and how soon it is gone afterwards. */
export const WAY = { shoots: 0.34, goes: 5 } as const;
/**
 * After a cut the hole pulls harder on the jelly than on a point until it is round again. So the dots begin as if the jelly sank
 * by so many metres in a second more than it does, and that is over in so many. Found by a comparison with 108 throws of real
 * jelly: the dots are 0.08 m off in the middle and 0.13 in 80 of 100, instead of 0.40 without it.
 */
export const SINKS = { speed: 0.14, over: 0.8 } as const;

/** A line on the jelly that shows somebody new how to cut: which part of the way from the tip to the middle it lies away from the tip, half of its length, how often a light runs along it, and how long that takes. */
export const SHOWN = { from: 0.62, long: 0.5, every: 1.3, takes: 0.55 } as const;

/** The light that the jelly leaves behind: for how long, how wide on each side for a whole one, and how strong while it is thrown and while it circles. */
export const WAKE = { lasts: 0.62, wide: 0.27, throws: 0.62, circles: 0.2 } as const;

/** Light in the faces of a fresh cut goes out so fast. */
export const FRESH = 3.4;

/** The wave that a cut sends through space: how far it moves the stars for each part of the jelly that is given up, how fast it goes, and how soon it is over. */
export const WAVE = { least: 0.10, most: 0.34, speed: 7.5, over: 4.2 } as const;

/** How much brighter the rim gets for a moment, by what the hole has eaten, by a lap, and at the end, and how soon that is over. */
export const FLARE = { fed: 2.2, lap: 0.7, end: 3.4, fades: 3.2 } as const;
/** The rim grows with the danger. */
export const DARE = { flare: 0.7, follows: 5 } as const;
/** How much farther than usual the hole bends the light for a moment when it has eaten, and at the end. */
export const GULP = { fed: 0.16, end: 0.42, fades: 3.6 } as const;

/** How dark it gets at the end of a run, how soon, and how soon it is light again. */
export const GLOOM = { deep: 0.75, falls: 4, comes: 12 } as const;

/** Metres in a second by which the sky goes by. Only what is behind the hole moves, and that shows how the hole bends it. */
export const DRIFT = { x: 0.055, y: 0.021 } as const;

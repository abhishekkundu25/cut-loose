import { TUNING } from "../rules/tuning.ts";
import { JELLY, LEAST_KEPT } from "../world/feel.ts";

/** Every number that makes how the picture answers, to be tuned by hand. Seconds are real, lengths are metres of the world. */

/** How the disc lies: how far it leans back from the picture, and by how much the line around which it does is turned, in radians. It is mirrored for a run the other way round, so that the side that comes nearer is always the upper one, and it swings over to that so fast. */
export const LEAN = { back: 1.22, line: 0.29, swings: 5 } as const;

/** The world stands nearly still for a moment when a cut is made, so that the eyes can take it in: how fast it goes then, for how long after a usual cut, after one in the last moment and after one that sets it free, and how soon it is back. */
export const HOLD = { pace: 0.08, lasts: 0.045, close: 0.13, free: 0.20, back: 0.10 } as const;
/** How fast the world goes while somebody new has to read and to cut, and in how many seconds it gets there and back. */
export const SLOWLY = { pace: 0.5, over: 0.25 } as const;
/** The last second: from so many seconds before the end on all closes in, and the world goes this much slower at the very end, which begins so many seconds before it. */
export const DANGER = { from: 1.0, pace: 0.62, slows: 0.45, comes: 9, goes: 5 } as const;
/** The jelly glows when it is so many times as long as at rest, and as much as it can at the other number. */
export const TENSE = { from: 1.25, to: 2.3 } as const;
/** The light around the jelly: how far it reaches beyond that, and how strong it is around a whole one and around one that is next to nothing, so that one never has to look for it. At the top of a great throw it is so much stronger, and that fades so fast. */
export const AURA = { beyond: 0.42, whole: 0.10, small: 0.34, top: 0.9, fades: 2.4 } as const;
/** How many metres the skin of the jelly shivers at the very end. */
export const SHIVER = 0.011;
/** A held breath at the top of a great throw: how fast the world goes there, and in which part of the height it begins. */
export const BREATH = { pace: 0.5, from: 0.93 } as const;

/** A throw is good when it gets so many metres out, and as great as can be at the other number. */
export const GREAT = { from: 3.1, to: 6 } as const;
/** A cut is one in the last moment when there were less than so many seconds left. */
export const CLOSE = 0.34;

/** A cut has to leave such a part of the jelly on the far side of the hole, and so much of a whole one, or it is the end. */
export const LEAVES = { part: LEAST_KEPT, mass: TUNING.least } as const;
/**
 * A jelly that can spare less than such a part of itself has a red line across it. With a cut beyond that too little is left. It
 * is there from so many seconds before the end on, and reaches so many metres beyond the jelly on both sides.
 */
export const SPARE = { from: 0.52, soon: 2.4, beyond: 0.24 } as const;
/** How soon the line of the aim is there, and gone, and how soon its flash is over when it turns gold. */
export const AIM = { comes: 40, goes: 16, snaps: 14 } as const;

/** How far a whole jelly reaches from its middle when it is round. */
export const ROUND = JELLY.radius;
/** What lies on the way of a throw is so bright, and what is out of reach. It counts as on the way when it is not farther from that than its own size and so much of the jelly's. In 163 throws of real jelly 33 of 34 that shone were eaten, and 15 more that had not. */
export const PROMISE = { light: 1.9, dim: 0.66, sure: 1.05 } as const;
/** The way of a throw: how soon it shoots out from the jelly to its top, and how soon it is gone afterwards. */
export const WAY = { shoots: 0.34, goes: 5 } as const;
/**
 * After a cut the hole pulls harder on the jelly than on a point until it is round again. So its light begins as if the jelly sank
 * by so many metres in a second more than it does, and that is over in so many. Found by a comparison with 108 throws of real
 * jelly: it is 0.08 m off in the middle and 0.13 in 80 of 100, instead of 0.40 without it.
 */
export const SINKS = { speed: 0.14, over: 0.8 } as const;

/**
 * A line on the jelly that shows somebody new how to cut: the part that this gives up, and of a small jelly at most such a part of
 * what that can spare. Half of its length, how often a light runs along it, and how long that takes. Less than a fifth does not
 * throw a jelly, and a shaky thumb is off by a tenth.
 */
export const SHOWN = { gives: 0.34, spares: 0.7, long: 0.5, every: 1.3, takes: 0.55 } as const;

/** The light that the jelly leaves behind: for how long, and up to twice as long after a great throw, how wide on each side for a whole one, and how strong while it is thrown as far as can be, thrown a little, and while it circles. */
export const WAKE = { lasts: 0.5, wide: 0.38, great: 2.0, throws: 0.7, circles: 0.16 } as const;

/** So many metres the two ends of a cut spring back, of a jelly at rest and of one that is drawn out far. */
export const BACK = { least: 0.07, most: 0.17 } as const;

/** The wave that goes through space: how far it moves the stars after a small and after a large cut, when the hole eats all of a jelly, with a lap, with a new best, and when the jelly gets away, how fast it goes, and how soon it is over. */
export const WAVE = { least: 0.10, most: 0.34, fed: 0.5, lap: 0.16, best: 0.42, free: 1.1, speed: 7.5, over: 4.2 } as const;
/** How soon the stars that a great throw stretches are points again. */
export const STRETCH = 1.7;

/** What comes out of a wound: so many beads at least, so many more for all of the jelly, so many sparks, and how fast beads part from it at most. */
export const WOUND = { beads: 26, more: 90, sparks: 22, parts: 2.6 } as const;
/** When the jelly eats: by so many metres it bulges towards that for a moment, and so many sparks fly. */
export const BITE = { bulges: 0.10, drops: 40 } as const;
/** Drops in a second that a comet leaves behind. */
export const TAIL = 90;
/** Drops in a second that the tip loses just before the end, and that a throw leaves behind, a small one and a great one. */
export const DRIPS = 34, TRAILS = { small: 5, great: 70 } as const;

/** How much brighter all is that shines around the hole, for a moment: by what it has eaten, by a lap, by a new best, and at the end, and how soon that is over. */
export const FLARE = { fed: 1.3, drop: 0.035, lap: 0.35, best: 1.4, end: 3.2, fades: 2.6 } as const;
/** The ring in the hole that shows how much of a lap is done: how bright it is, how bright it flashes with a full lap and with a new best, and how soon that is over. */
export const LAP = { light: 0.62, full: 0.9, best: 1.6, fades: 3.4 } as const;
/** It grows with the danger, and beats so many times in a second at the end. */
export const DARE = { flare: 0.45, follows: 5, beats: 2.4 } as const;
/** How much farther than usual the hole bends the light for a moment when it has eaten, and at the end. */
export const GULP = { fed: 0.16, end: 0.5, fades: 3.6 } as const;

/** The end: the hole has hold of all of the jelly after so many seconds, it is wound up around the rim after so many, and then comes the flash, which is gone so fast. What was cut too small bursts after so many. */
export const END = { grips: 0.15, winds: 0.62, flash: 5.5, bursts: 0.24 } as const;
/** How dark it gets after that, how soon, and how soon it is light again. */
export const GLOOM = { deep: 0.62, falls: 3, comes: 12 } as const;

/**
 * The next hole, as one sees it from the first run on: how far it reaches in the picture when the jelly begins to circle, and when
 * it is near enough, how much farther out it stands at first, how soon it follows, how strongly it shines at most before one can
 * get there, and for a moment with each lap that brings it nearer, and how soon the light of its arrival is over.
 */
export const FAR = { least: 0.032, most: 0.13, out: 1.16, near: 0.92, follows: 3.5, hints: 0.3, lap: 0.45, hails: 1.5 } as const;
/**
 * The gate that shows where a cut gets away. It stands where the jelly will be when a finger gets there, so many real seconds
 * ahead. A line drawn where the jelly is right now would be met half a metre later and give up a tenth more than it says. It
 * reaches so far beyond the jelly on both sides, and before it is open one sees from this nearness on where it will be.
 */
export const GATE = { ahead: 0.055, beyond: 0.62, from: 0.25 } as const;
/**
 * The way to the next hole: how many real seconds it takes, which the rules leave for it, how far above that the
 * jelly comes in, in how many it then goes over to where it flies, how fast stars rush by and how fast its trail streams away
 * from there, and so many sparks fly when it gets away.
 */
export const PASSAGE = { lasts: TUNING.escape.leaves, y: 2.85, settles: 0.4, rushes: 1.1, wind: 9, sparks: 90 } as const;
/** The hole takes the name of the game in: the first letters are at the rim after so many seconds, and the last are gone after so many. While it is there one sees only such a part of the danger. */
export const NAME = { reaches: 0.22, gone: 0.75, danger: 0.25 } as const;
/** The sky goes to and fro by so many metres, in so many seconds. Only what is behind the hole moves, and that shows how the hole bends it. */
export const DRIFT = { far: 0.7, x: 71, y: 103 } as const;
/** After so many laps one gets to another place. */
export const TRAVELS = 4;

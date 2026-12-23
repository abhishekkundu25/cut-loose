import type { MouldId } from "../core/types.ts";
import type { Stiffness } from "../physics/material.ts";
import type { Hole } from "../contract.ts";

/**
 * Every number that makes the feel of the flight and the cut. Lengths are metres of the world, in which the nearest edge of
 * the picture is 4.5 away from the hole. Times are seconds of the simulation, unless it says real.
 */

/** How far away the eye is from the plane in which everything flies. */
export const EYE = 18;

/** The hole, until the rules say how it is. */
export const HOLE: Hole = { rim: 0.4, pull: 20, drain: 0.02 };

/** A whole jelly: its shape, how much larger it is than its mould, and the edges of its cells and of the triangles of its surface at rest. */
export const JELLY: { readonly mould: MouldId; readonly size: number; readonly cell: number; readonly spacing: number } = { mould: "egg", size: 0.6, cell: 0.24, spacing: 0.06 };
/** How soft it is. It is some hundred times softer than a jelly on a table, or no tide that one can play with would draw it out. */
export const SOFT: Stiffness = { shear: 1, bulk: 1000, viscosity: 0.05, slow: 0 };
/** The longest step of the simulation. */
export const STEP = 1 / 240;

/** What is inside of the rim sinks to the middle and never comes back: from the rim it falls at this speed. */
export const SINK = 5;
/** What is lost and hangs on something inside of the rim loses its way around the hole, by this part in a second. */
export const REEL = 10;
/** The tip can be inside for so long. After that nothing can be saved. */
export const CAUGHT = 0.2;
/** When less than this part would be left outside, the far end was cut off and not the tail. */
export const LEAST_KEPT = 0.25;
/** Pieces that do not fall in shrink away after so many seconds, in so many. */
export const STRAY = { after: 2.5, fades: 0.4 } as const;

/** Slower than this a finger only strokes, in metres in a real second. */
export const SLOWEST = 1.2;
/** Real seconds over which the speed of the blade is taken. */
export const BLADE_MEMORY = 0.05;
/** The cut is made when the blade will be out of the jelly in so many real seconds. */
export const SOON = 0.035;
/** A blade that comes down or is lifted inside of the jelly cuts when it has gone through this part of it. */
export const WITHIN = 0.5;
/** The direction of a cut is that of at least so many metres of the blade's way, however thin the tail is. */
export const STRAIGHT = 0.35;

import type { Hole } from "../contract.ts";
import type { Stiffness } from "../physics/material.ts";

/**
 * Every number that makes the feel of the flight and the cut. Lengths are metres of the world, in which the nearest edge of
 * the picture is 4.5 away from the hole. Times are seconds of the simulation, unless it says real. How they were found, and
 * what each of them does, is in docs/world.md.
 */

/** How far away the eye is from the plane in which everything flies. */
export const EYE = 18;

/** The hole, until the rules say how it is. The softness of the jelly belongs to it. */
export const HOLE: Hole = { rim: 0.8, pull: 52, drain: 0.36, thins: 3 };
/** From here a jelly takes about a lap until one sees a tail. */
export const LAUNCH = 2.65;

/** A whole jelly is a ball of this radius. Its cells and the triangles of its surface have such edges, for a radius of 1. */
export const JELLY = { radius: 0.44, cell: 0.2, spacing: 0.07 } as const;
/** How soft it is: some hundred times softer than one on a table, or no tide that one can play with would draw it out. */
export const SOFT: Stiffness = { shear: 1.1, bulk: 1000, viscosity: 0.06, slow: 0 };
/** The longest step of the simulation. */
export const STEP = 1 / 240;

/** What is inside of the rim sinks to the middle and never comes back: from the rim it falls at this speed. */
export const SINK = 7;
/** What is lost and hangs on something inside of the rim loses its way around the hole, by this part in a second. */
export const REEL = 14;
/** The tip can be inside for so many real seconds, so that a swipe which is on its way still counts. After that all is lost. */
export const CAUGHT = 0.15;
/** When less than this part would be left outside, the far end was cut off and not the tail. */
export const LEAST_KEPT = 0.25;
/** Pieces that do not fall in shrink away after so many seconds, in so many. */
export const STRAY = { after: 2.5, fades: 0.4 } as const;

/** So many seconds what a jelly has eaten can be seen to run together with it. */
export const MELTS = 0.4;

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

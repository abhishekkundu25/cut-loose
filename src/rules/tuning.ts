/** Every number of the rules. docs/rules.md says why they are so, and `node src/rules/tune.ts` what they do. */
import type { Change } from "../contract.ts";
import { HOLE, LAUNCH } from "../world/feel.ts";

export const TUNING = {
  /** The first one, as the search in docs/world.md found it. The softness of the jelly belongs to it. */
  hole: HOLE,
  /** So much of a whole jelly comes in. It has to eat before it is large enough to get away. With less than this an average thumb is lost after ten seconds in half of all runs. */
  mass: 0.85,
  /**
   * Where a jelly comes into its first orbit. It differs from run to run, so that nobody learns it by heart. In the very first
   * run it is nearer to the hole, since the page runs at half speed there.
   */
  distance: { first: LAUNCH - 0.3, from: LAUNCH - 0.15, to: LAUNCH + 0.05 },
  /** What gives a jelly back what it was cut off. They circle far out until somebody eats them, so that one sees what a daring throw reaches and a small one does not. */
  sweets: {
    /** So many are within reach, and never more than so many in sight, or they would hide the way of a throw. */
    many: 3, most: 5,
    /** Of a whole jelly. */
    mass: 0.34,
    /**
     * How far out they circle for a whole jelly. A smaller one is thrown less far, in proportion to its size, so for that they
     * come nearer. Otherwise a jelly that has once got small could never get large again. Those up to `more` farther out count
     * as within reach too.
     */
    out: 3.7, more: 0.3,
    /** Seconds from when one was eaten until another comes, at the beginning, and how much longer that gets in each second around a hole. This is what makes it hard. */
    every: 2, slower: 0.06,
  },
  /** Something larger to eat, one kind at a time, where only a high throw gets. */
  guests: {
    /** What one is worth in all, in parts of a whole jelly. */
    mass: 0.68,
    /** Seconds of the world until the first one comes to a hole, and from when one was eaten until the next. */
    first: 5, again: 15,
    /** On a day that is full of them both kinds are there at once, and soon again. */
    often: { first: 1, again: 3 },
    /** White pearls close behind each other on a round orbit: they come for the first time after a run of so many laps, how many, how far out, and metres from one to the next. */
    pearl: { after: 8, many: 4, out: 5, apart: 1 },
    /** It comes in from far out and goes back there. For the first time after a run that has left so many holes, and its nearest and its farthest point. */
    comet: { after: 1, near: 3, far: 9 },
  },
  /** A jelly that is thrown beyond the edge with enough left gets away. */
  escape: {
    /** The next hole comes nearer with each lap around this one, and after so many it is near enough, on some days after half of them. Then the edge is so far out, in metres. */
    laps: 10, edge: 10,
    /**
     * What has to be left, and how large the jelly has to be before the cut, in parts of a whole one. If more had to be left, the
     * way would not be open for as long as somebody needs to see it and cut.
     */
    enough: 0.4, from: 0.95,
    /** A cut that was promised to get away may give up so much more of the jelly than was said, since that falls on while the blade is in it. */
    give: 0.03,
    /** Real seconds from the cut until it is at the next hole, and how large it is by then at least. */
    leaves: 3.4, heals: 1,
  },
  /** What is new at each hole after the first, in this order and then from the beginning. It adds up. */
  changes: ["hungrier", "around", "fewer", "faster"] as readonly Change[],
  /** How many times stronger the drain of a hungrier one is, and how many times as fast time runs at a faster one. */
  hungrier: 1.2, faster: 1.1,
  /** So many of these steps at once make the twist of a day, from its first hole on. One has to feel it, but a hole that is hungrier by two steps halves the laps. */
  twists: { hungrier: 1, faster: 2, fewer: 1 } as Readonly<Record<Exclude<Change, "around">, number>>,
  /** How fast time runs. With 1 there would be a cut every six or seven seconds, which is too slow for a game. */
  pace: 1.4,
  /** Out of the picture time runs faster by the square of how far out the jelly is, so that nobody waits. But never faster than this. */
  hurry: 12,
  /**
   * In the picture it also runs faster while nothing can happen, or a throw of six metres takes nine seconds in which there is
   * nothing to do. From so many metres on it goes with the distance to the power of 1.5, as the time of a lap does. So the jelly
   * seems to go around as fast as there, but time never runs more than so many times as fast. That fades while the end is between
   * `far` and `near` seconds of the world away, so before one sees any danger time is as always. It is so for `looks` real seconds
   * after a cut or a meal too, while the world looks ahead anew, and in the first runs, since whoever learns needs the time.
   */
  calm: { out: 2.8, most: 3.5, far: 3, near: 2, looks: 0.8, after: 3 },
  /** Farther out than this it is gone for good. */
  gone: 30,
  /** What is left after a cut has to be so much of a whole jelly, or that was the end. Smaller ones are thrown nowhere, and no thumb could cut them. */
  least: 0.2,
  /** One that is smaller than this when it falls in was too small to be thrown, and did not wait too long. */
  small: 0.3,
  /** So many seconds before the end the danger begins to be felt, and a cut with fewer real seconds left than `close` was one at the last moment. */
  near: 2, close: 0.2,
};
export type Tuning = typeof TUNING;

/** All jellies there are, by their names in src/render/flavours.ts. */
export const JELLIES = ["melon", "kiwi", "orange", "dragon", "rainbow", "marble", "galaxy", "mint", "lollipop", "egg", "soda", "duo", "strawberry"] as const;

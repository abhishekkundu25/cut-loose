/** Every number of the rules. docs/rules.md says why they are so, and `node src/rules/tune.ts` what they do. */
import { HOLE, LAUNCH } from "../world/feel.ts";

export const TUNING = {
  /** As the search in docs/world.md found it. The softness of the jelly belongs to it. */
  hole: HOLE,
  /** Where a jelly comes into its first orbit. It differs from run to run, so that nobody learns it by heart, and leaves four to six seconds until the first cut has to be made. */
  distance: { from: LAUNCH + 0.1, to: LAUNCH + 0.4 },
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
    /** Seconds from when one was eaten until another comes, at the beginning, and how much longer that gets in each second of a run. This is what makes a run hard. */
    every: 2, slower: 0.06,
  },
  /** How fast time runs. With 1 there would be a cut every six or seven seconds, which is too slow for a game. */
  pace: 1.4,
  /** Out of the picture time runs faster by the square of how far out the jelly is, so that nobody waits. But never faster than this. */
  hurry: 12,
  /** Farther out than this it is gone for good. */
  gone: 30,
  /** What is left after a cut has to be so much of a whole jelly, or that was the end. Smaller ones are thrown nowhere, and no thumb could cut them. */
  least: 0.2,
  /** One that is smaller than this when it falls in was too small to be thrown, and did not wait too long. */
  small: 0.3,
  /** So many seconds before the end the danger begins to be felt. */
  near: 2,
};
export type Tuning = typeof TUNING;

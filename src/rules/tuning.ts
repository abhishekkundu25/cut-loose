/** Every number of the rules. docs/rules.md says why they are so, and `node src/rules/tune.ts` what they do. */
import { HOLE, LAUNCH } from "../world/feel.ts";

export const TUNING = {
  /** As the search in docs/world.md found it. The softness of the jelly belongs to it. */
  hole: HOLE,
  /** Where a jelly comes into its first orbit. It differs from run to run, so that nobody learns it by heart, and leaves four to six seconds until the first cut has to be made. */
  distance: { from: LAUNCH + 0.1, to: LAUNCH + 0.4 },
  /** Small jellies that drift in from the edge of the picture. They sink as the jelly does, and what nobody eats falls into the hole. */
  sweets: {
    /** Of a whole jelly. */
    mass: 0.18,
    /** How far out they come, and how far in the first ones already are. */
    edge: 4.2, inside: 2.6,
    /** So many are there at the beginning. */
    first: 14,
    /** Seconds from one to the next at the beginning, and how much longer that gets in each second of a run. This is what makes a run hard. */
    every: 2, slower: 0.03,
  },
  /** How fast time runs. With 1 there would be a cut every six or seven seconds, which is too slow for a game. */
  pace: 1.4,
  /** Out of the picture time runs faster by the square of how far out the jelly is, so that nobody waits. But never faster than this. */
  hurry: 12,
  /** Farther out than this it is gone for good. */
  gone: 30,
  /** What is left after a cut has to be so much of a whole jelly, or that was the end. Smaller ones are thrown nowhere, and no thumb could cut them. */
  least: 0.15,
  /** One that is smaller than this when it falls in was too small to be thrown, and did not wait too long. */
  small: 0.3,
  /** So many seconds before the end the danger begins to be felt. */
  near: 2,
};
export type Tuning = typeof TUNING;

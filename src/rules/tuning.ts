/** Every number of the rules. docs/rules.md says why they are so. */
import type { Hole } from "../contract.ts";

export const TUNING = {
  /** As the search in docs/world.md found it. The softness of the jelly belongs to it. */
  hole: { rim: 0.75, pull: 36, drain: 0.245, thins: 2.5 } as Hole,
  /** Where a jelly comes into its first orbit. */
  distance: 2.7,
  /** So many seconds before the end the danger begins to be felt. */
  near: 2,
};
export type Tuning = typeof TUNING;

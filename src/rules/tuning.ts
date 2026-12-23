/** Every number of the rules. docs/rules.md says why they are so. */
import type { Hole } from "../contract.ts";

export const TUNING = {
  hole: { rim: 0.4, pull: 20, drain: 0.02 } as Hole,
  /** Where a jelly comes into its first orbit. */
  distance: 2.6,
  /** So many seconds before the end the danger begins to be felt. */
  near: 2,
};
export type Tuning = typeof TUNING;

/** Every number of the rules. docs/rules.md says why they are so. */
import { HOLE, LAUNCH } from "../world/feel.ts";

export const TUNING = {
  /** As the search in docs/world.md found it. The softness of the jelly belongs to it. */
  hole: HOLE,
  /** Where a jelly comes into its first orbit. */
  distance: LAUNCH,
  /** So many seconds before the end the danger begins to be felt. */
  near: 2,
};
export type Tuning = typeof TUNING;

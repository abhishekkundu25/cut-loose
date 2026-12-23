/** What was nearest when a run ended, with true numbers. */
import type { Memory, Nearest } from "../contract.ts";
import type { Tally } from "./memory.ts";

/** A cut that might have set the jelly free. */
export interface Try {
  /** How far it went, and of a whole jelly what was left. */
  readonly high: number;
  readonly mass: number;
  /** The part that it gave up, and what would have been needed at that moment. */
  readonly gave: number;
  readonly needs: number;
}

/** How near something was, from 0 to 1. */
const near = ({ what, got, goal }: Nearest): number => (what === "late" ? goal / Math.max(got, 1e-3) : got / goal);
/** What is farther off than this is no comfort. */
const FAR = 0.5;

/** `before` is what was remembered when the run began. The first run of all has nothing to be compared with but the edge. */
export function nearestOf(run: Tally, tries: readonly Try[], before: Memory, flavour: string, { edge, enough }: { readonly edge: number; readonly enough: number }): Nearest | null {
  const all: Nearest[] = tries.flatMap(({ high, mass, gave, needs }): Nearest[] => {
    const more = { gave, needs };
    if (mass >= enough && high < edge) return [{ what: "escape", got: high, goal: edge, ...more }];
    return mass < enough && high >= edge && 1 - needs >= (enough * (1 - gave)) / mass ? [{ what: "size", got: mass, goal: enough, ...more }] : [];
  });
  const best = before.jellies[flavour]?.laps ?? 0;
  if (before.laps >= run.laps && before.laps > 0) all.push({ what: "laps", got: run.laps, goal: before.laps + 1 });
  if (best >= run.laps && best > 0 && best < before.laps) all.push({ what: "jelly", got: run.laps, goal: best + 1 });
  if (before.throw >= run.throw && run.throw > 0) all.push({ what: "throw", got: run.throw, goal: before.throw });
  if (before.late !== null && run.late !== null && before.late <= run.late && before.late > 0) all.push({ what: "late", got: run.late, goal: before.late });
  const [first] = all.filter((one) => near(one) > FAR).sort((a, b) => near(b) - near(a));
  return first ?? null;
}

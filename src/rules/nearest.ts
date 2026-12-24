/** What was nearest when a run ended, with true numbers. */
import type { Memory, Nearest } from "../contract.ts";
import type { Tally } from "./memory.ts";
import type { Tuning } from "./tuning.ts";

/** A cut that might have set the jelly free. */
export interface Try {
  /** How far it went, and of a whole jelly what was left. */
  readonly high: number;
  readonly mass: number;
  /** The part that it gave up, and what would have been needed at that moment. */
  readonly gave: number;
  readonly needs: number;
}

/** What is farther off is no comfort: more laps than this, or a throw that did less than this part of the way. */
const SHORT = 5, FAR = 0.7;

/**
 * `before` is what was remembered when the run began, and `grown` how large the jelly was at most while the way out was open, 0 when
 * it never was. The highest throw is not there, since that would reward giving up too much.
 */
export function nearestOf(run: Tally, tries: readonly Try[], grown: number, before: Memory, flavour: string, { escape: { edge, enough, from }, sweets }: Tuning): Nearest | null {
  const [near] = tries
    .map(({ high, mass, gave, needs }): Nearest => (mass >= enough ? { what: "escape", got: high, goal: edge, gave, needs } : { what: "size", got: mass, goal: enough, gave, needs }))
    .filter(({ got, goal }) => got < goal && got > FAR * goal)
    .sort((a, b) => b.got / b.goal - a.got / a.goal);
  if (near) return near;
  const own = before.jellies[flavour]?.laps ?? 0, isShort = (best: number) => best > 0 && best >= run.laps && best + 1 - run.laps <= SHORT;
  if (isShort(before.laps)) return { what: "laps", got: run.laps, goal: before.laps + 1 };
  if (own < before.laps && isShort(own)) return { what: "jelly", got: run.laps, goal: own + 1 };
  // One more bite, and it would have been large enough to try.
  return tries.length === 0 && grown < from && grown + sweets.mass >= from ? { what: "size", got: grown, goal: from } : null;
}

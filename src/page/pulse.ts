import type { GameEvent } from "../contract.ts";

/** From this danger on one feels a heart, and so many seconds lie between two beats of it at first and at the end. */
const BEATS = { from: 0.45, slow: 0.7, fast: 0.3 } as const;

/** What the hand feels: a tick for a cut, harder the later it came, one for a lap, a heart when it gets close, and the ends. */
export class Pulse {
  private dare = 0;
  private wait = 0;

  /** Returns a pattern for `navigator.vibrate`, or null. */
  hear(events: readonly GameEvent[], real: number): number | number[] | null {
    let buzz: number | number[] | null = null;
    for (const event of events) {
      if (event.kind === "dare") this.dare = event.level;
      else if (event.kind === "escaped") return [30, 40, 60, 40, 220];
      else if (event.kind === "swallowed") return [20, 30, 40, 30, 140];
      else if (event.kind === "cut") buzz = Math.round(12 + 26 * Math.max(0, 1 - event.left));
      else if (event.kind === "lap") buzz ??= 9;
    }
    // One can tell a heart from a cut, so none may follow that at once.
    if (buzz) this.wait = 0.25;
    if (buzz || this.dare < BEATS.from) return buzz;
    this.wait -= real;
    if (this.wait > 0) return null;
    const much = (this.dare - BEATS.from) / (1 - BEATS.from);
    this.wait = BEATS.slow + (BEATS.fast - BEATS.slow) * much;
    return Math.round(5 + 9 * much);
  }
}

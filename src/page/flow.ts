import type { GameEvent } from "../contract.ts";

/**
 * Where the game is. `title`: a hand of code plays, and a touch begins. `flying`: a jelly circles, and a touch cuts. `escaped`:
 * it is on its way to the next hole, and nothing can happen to it. `over`: a touch begins the next run.
 */
export type Phase = "title" | "flying" | "escaped" | "over";

/** Seconds after the end of a run in which a touch does nothing, because the hand that has just cut may still be moving. */
const DEAF = 0.25;

/** Follows a run by what is told of it. `turned` hears of each new phase. */
export class Flow {
  phase: Phase = "title";
  private since = 0;

  constructor(private readonly turned: (phase: Phase) => void = () => {}) {}

  /** `real` is how many seconds have gone by. */
  hear(events: readonly GameEvent[], real: number): void {
    this.since += real;
    // What the hand of code does is no run.
    if (this.phase === "title") return;
    for (const event of events) {
      if (event.kind === "run" && event.phase === "over") this.go("over");
      else if (event.kind === "escaped") this.go("escaped");
      else if (event.kind === "arrived") this.go("flying");
    }
  }

  /** What a touch does right now, if anything. */
  get touch(): "cut" | "begin" | null {
    if (this.phase === "flying") return "cut";
    return this.phase === "title" || (this.phase === "over" && this.since > DEAF) ? "begin" : null;
  }

  /** A run begins. */
  begin(): void {
    this.go("flying");
  }

  private go(phase: Phase): void {
    this.phase = phase;
    this.since = 0;
    this.turned(phase);
  }
}

import type { GameEvent } from "../contract.ts";

/**
 * Where a run is. `flying`: a jelly circles, and a touch cuts. `escaped`: it is on its way to the next hole, and nothing can
 * happen to it. `over`: a touch begins the next run.
 */
export type Phase = "flying" | "escaped" | "over";

/** Seconds after the end of a run in which a touch does nothing, because the hand that has just cut may still be moving. */
const DEAF = 0.25;

/** Follows a run by what is told of it. */
export class Flow {
  phase: Phase = "flying";
  private since = 0;

  /** `real` is how many seconds have gone by. */
  hear(events: readonly GameEvent[], real: number): void {
    this.since += real;
    for (const event of events) {
      if (event.kind === "run") {
        if (event.phase === "ready") this.go("flying");
        else if (event.phase === "over") this.go("over");
      } else if (event.kind === "escaped") this.go("escaped");
      else if (event.kind === "arrived") this.go("flying");
    }
  }

  /** What a touch does right now, if anything. */
  get touch(): "cut" | "begin" | null {
    if (this.phase === "flying") return "cut";
    return this.phase === "over" && this.since > DEAF ? "begin" : null;
  }

  private go(phase: Phase): void {
    this.phase = phase;
    this.since = 0;
  }
}

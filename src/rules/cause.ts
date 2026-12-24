/** What really ended a run: follows the last cut, and the swipes that cut nothing. */
import type { Cause, Flight, GameEvent } from "../contract.ts";
import type { Tuning } from "./tuning.ts";

export interface Ending {
  readonly cause: Cause;
  /** What the last cut gave up, and how much that could have been at most. Left out when there was none. */
  readonly gave?: number;
  readonly spare?: number;
}

export interface Witness {
  /** What happened in a step, and how the jelly was before that. */
  hear(events: readonly GameEvent[], flight: Flight | null): void;
  /** The hole has got it, with so much of a jelly. */
  caught(mass: number): Ending;
  /** The last cut has left too little, or has thrown it away for good. */
  wasted(isAway: boolean): Ending;
}

/** A cut has to give up this part to throw a jelly at all, and with less than `thin` it is hardly thrown. In 40 runs on real jelly the hole had it again within 0.6 laps then, and after a real throw never before 1. */
const THROWS = 0.2, THIN = 0.25, SOON = 0.7;

export function createWitness({ least, near, escape: { enough } }: Tuning): Witness {
  /** The last cut: what it gave up, how large the jelly was before, and at which lap that was. */
  let last: { readonly gave: number; readonly whole: number; readonly laps: number } | null = null;
  /** Laps by now, whether a finger is down, and whether a swipe has cut nothing since the jelly got into danger. */
  let laps = 0, isDown = false, hasMissed = false;

  const isTiny = (mass: number) => mass * (1 - THROWS) < least;
  const tell = (cause: Cause, leaves = least): Ending => (last ? { cause, gave: last.gave, spare: Math.max(0, 1 - leaves / last.whole) } : { cause });

  return {
    hear(events, flight) {
      if (flight) laps = flight.laps;
      const isNear = flight !== null && flight.left < near;
      if (flight && !isNear) hasMissed = false;
      for (const event of events) {
        if (event.kind === "stroke") isDown = event.phase === "start";
        else if (event.kind === "past") hasMissed = true;
        else if (event.kind === "cut") [last, hasMissed, isDown] = [{ gave: event.tail, whole: event.mass / (1 - event.tail), laps }, false, false];
      }
    },
    caught(mass) {
      if (last && laps - last.laps < SOON) return tell(isTiny(last.whole) ? "tiny" : last.gave < THIN ? "thin" : "late");
      return tell(isTiny(mass) ? "tiny" : isDown ? "late" : hasMissed ? "missed" : "uncut");
    },
    wasted: (isAway) => (isAway ? tell("deep", enough) : tell(last && isTiny(last.whole) ? "tiny" : "deep")),
  };
}

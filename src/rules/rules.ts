import type { Command, GameEvent, Rules } from "../contract.ts";
import { createRecords, type Best, type Keep, type Records } from "./records.ts";
import { TUNING, type Tuning } from "./tuning.ts";

/** What the page may look at besides the events. */
export interface Game extends Rules {
  readonly records: Records;
  /** What this run has brought so far. */
  readonly tally: Best;
}

export function createRules(keep?: Keep, tuning: Tuning = TUNING): Game {
  const records = createRecords(keep);
  let isOn = false, tally = empty(), commands: Command[] = [], events: GameEvent[] = [];
  /** What is to be beaten in this run. */
  let bar = records.best;

  /** Only the first time in a run, or every lap after that would be one. */
  function beat(what: keyof Best, value: number): void {
    if (records.runs > 0 && value > bar[what]) {
      events.push({ kind: "record", what, value, before: bar[what] });
      bar = { ...bar, [what]: Infinity };
    }
    tally = { ...tally, [what]: Math.max(tally[what], value) };
  }

  const run = (phase: "ready" | "start" | "over") => events.push({ kind: "run", phase, score: tally.score, best: records.best.score, laps: tally.laps });

  return {
    records,
    get tally() {
      return tally;
    },
    start() {
      [isOn, tally, bar, events] = [true, empty(), records.best, []];
      commands = [{ kind: "clear" }, { kind: "time", pace: 1, over: 0 }, { kind: "hole", hole: tuning.hole, over: 0 }, { kind: "launch", distance: tuning.distance, mass: 1, flavour: "", clockwise: true }];
      run("ready");
      run("start");
    },
    step(_, happened, flight) {
      if (isOn) {
        for (const event of happened) {
          if (event.kind === "lap") (beat("laps", event.laps), beat("score", event.laps));
          else if (event.kind === "top") beat("throw", event.high);
          else if (event.kind === "swallowed") {
            isOn = false;
            records.add(tally);
            run("over");
          }
        }
        events.push({ kind: "dare", level: isOn && flight ? Math.max(0, 1 - flight.left / tuning.near) : 0 });
      }
      const out = { commands, events };
      [commands, events] = [[], []];
      return out;
    },
  };
}

const empty = (): Best => ({ score: 0, laps: 0, throw: 0 });

import type { Command, Flight, GameEvent, Rules, Spot } from "../contract.ts";
import { random, type Random } from "./random.ts";
import { createRecords, type Best, type Keep, type Records } from "./records.ts";
import { TUNING, type Tuning } from "./tuning.ts";

/** What the page may look at besides the events. */
export interface Game extends Rules {
  readonly records: Records;
  /** What this run has brought so far. */
  readonly tally: Best;
}

export function createRules(keep?: Keep, tuning: Tuning = TUNING): Game {
  const { hole, sweets } = tuning, records = createRecords(keep);
  let isOn = false, half: Spot = { x: 1, y: 1 }, dice: Random = random(0), clockwise = true, tally = empty(), commands: Command[] = [], events: GameEvent[] = [];
  /** What is to be beaten in this run. */
  let bar = records.best;
  /** Seconds of the world in this run, and when the next sweet comes. How fast time runs now. Sweets so far. */
  let time = 0, next = 0, pace = 1, ids = 0;

  /** Only the first time in a run, or every lap after that would be one. */
  function beat(what: keyof Best, value: number): void {
    if (records.runs > 0 && value > bar[what]) {
      events.push({ kind: "record", what, value, before: bar[what] });
      bar = { ...bar, [what]: Infinity };
    }
    tally = { ...tally, [what]: Math.max(tally[what], value) };
  }

  const run = (phase: "ready" | "start") => events.push({ kind: "run", phase, score: tally.score, best: records.best.score, laps: tally.laps });

  function end(why: "late" | "small" | "far"): void {
    if (!isOn) return;
    isOn = false;
    records.add(tally);
    // Nothing hurries any more.
    if (pace > tuning.pace) commands.push({ kind: "time", pace: tuning.pace, over: 0.2 });
    events.push({ kind: "dare", level: 0 }, { kind: "run", phase: "over", score: tally.score, best: records.best.score, laps: tally.laps, why });
  }

  /** A sweet on a round orbit, the same way round as the jelly. */
  function sweet(out: number): void {
    const angle = dice.between(0, 2 * Math.PI), x = Math.cos(angle), y = Math.sin(angle), fast = (clockwise ? 1 : -1) * Math.sqrt(hole.pull / out);
    commands.push({ kind: "morsel", id: ids++, at: { x: out * x, y: out * y }, speed: { x: fast * y, y: -fast * x }, mass: sweets.mass });
  }

  /** Nobody waits for a jelly that is out of sight. */
  function hurry({ at }: Flight): void {
    const out = Math.max(Math.abs(at.x) / half.x, Math.abs(at.y) / half.y), wanted = Math.min(tuning.hurry, tuning.pace * Math.max(1, out * out));
    if (Math.abs(wanted / pace - 1) < 0.02) return;
    pace = wanted;
    commands.push({ kind: "time", pace, over: 0.15 });
  }

  return {
    records,
    get tally() {
      return tally;
    },
    start(seed, size) {
      [isOn, half, dice, tally, bar, events, time, next, pace] = [true, size, random(seed), empty(), records.best, [], 0, sweets.every, tuning.pace];
      clockwise = dice.chance(0.5);
      commands = [{ kind: "clear" }, { kind: "time", pace, over: 0 }, { kind: "hole", hole, over: 0 }, { kind: "launch", distance: dice.between(tuning.distance.from, tuning.distance.to), mass: 1, flavour: "", clockwise }];
      // As if they had always come from outside: they sink faster the nearer they are, so there are fewer.
      const { thins = 1 } = hole, spread = [sweets.inside ** thins, sweets.edge ** thins] as const;
      for (let i = 0; i < sweets.first; i++) sweet(dice.between(...spread) ** (1 / thins));
      run("ready");
      run("start");
    },
    step(dt, happened, flight) {
      for (const event of isOn ? happened : []) {
        if (event.kind === "lap") (beat("laps", event.laps), beat("score", event.laps));
        else if (event.kind === "top") beat("throw", event.high);
        else if (event.kind === "cut" && event.mass < tuning.least) end("small");
        else if (event.kind === "swallowed") end(event.mass < tuning.small ? "small" : "late");
      }
      if (isOn) {
        time += dt * pace;
        if (time >= next) {
          const every = sweets.every + sweets.slower * time;
          next += every;
          sweet(sweets.edge);
          events.push({ kind: "heat", level: 1 - sweets.every / every });
        }
        if (flight) {
          events.push({ kind: "dare", level: Math.max(0, 1 - flight.left / tuning.near) });
          if (Math.hypot(flight.at.x, flight.at.y) > tuning.gone) end("far");
          else hurry(flight);
        }
      }
      const out = { commands, events };
      [commands, events] = [[], []];
      return out;
    },
  };
}

const empty = (): Best => ({ score: 0, laps: 0, throw: 0 });

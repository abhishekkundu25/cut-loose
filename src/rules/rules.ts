import type { Command, Flight, GameEvent, MorselId, Rules, Spot } from "../contract.ts";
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
  let isOn = false, isFresh = false, half: Spot = { x: 1, y: 1 }, dice: Random = random(0), clockwise = true, tally = empty(), commands: Command[] = [], events: GameEvent[] = [];
  /** What is to be beaten in this run. */
  let bar = records.best;
  /** Seconds of the world in this run, when it began, and when the next sweet may come. How fast time runs now. */
  let time = 0, since = 0, next = 0, pace = 1;
  /** The sweets that circle now: how far out each does, and at which angle it was at the beginning of the run, or would have been. Sweets so far. */
  let ring = new Map<MorselId, { readonly out: number; readonly angle: number }>(), ids = 0;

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

  /** How far something so far out has gone around the hole since the beginning of the run. All go the way of the jelly. */
  const turned = (out: number) => (clockwise ? -1 : 1) * Math.sqrt(hole.pull / out ** 3) * time;
  /** How far out a jelly of this mass gets hold of something when it dares. */
  const reach = (mass: number) => sweets.out * Math.cbrt(mass);

  /** Puts a sweet on a round orbit. */
  function sweet(angle: number, out: number): void {
    const x = Math.cos(angle), y = Math.sin(angle), fast = (clockwise ? 1 : -1) * Math.sqrt(hole.pull / out);
    ring.set(ids, { out, angle: angle - turned(out) });
    commands.push({ kind: "morsel", id: ids++, at: { x: out * x, y: out * y }, speed: { x: fast * y, y: -fast * x }, mass: sweets.mass, stays: true });
  }

  /** Where there are the fewest, so that there is something to be reached on every side. */
  function widest(): number {
    const all = [...ring.values()].map(({ out, angle }) => (((angle + turned(out)) % TAU) + TAU) % TAU).sort((a, b) => a - b);
    let wide = 0, middle = dice.between(0, TAU);
    all.forEach((angle, i) => {
      const gap = (all[i + 1] ?? all[0]! + TAU) - angle;
      if (gap > wide) [wide, middle] = [gap, angle + gap / 2];
    });
    return middle;
  }

  /** Seconds until the next one may come, by now. */
  const wait = () => sweets.every + sweets.slower * time;

  /** Lets another one come, if it is time for that and there is too little within reach. */
  function serve({ at, mass }: Flight): void {
    const out = reach(mass), near = [...ring.values()].filter((one) => one.out < out + sweets.more);
    if (time < next || near.length >= sweets.many || ring.size >= sweets.most) return;
    const angle = widest();
    // Not right into the jelly.
    if (Math.hypot(out * Math.cos(angle) - at.x, out * Math.sin(angle) - at.y) < 1.2) return;
    sweet(angle, out);
    const every = wait();
    next = time + every;
    events.push({ kind: "heat", level: 1 - sweets.every / every });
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
      [isOn, isFresh, half, dice, tally, bar, events] = [true, true, size, random(seed), empty(), records.best, []];
      [clockwise, ring, time, since, next, pace] = [dice.chance(0.5), new Map(), 0, 0, 0, tuning.pace];
      commands = [{ kind: "clear" }, { kind: "time", pace, over: 0 }, { kind: "hole", hole, over: 0 }, { kind: "launch", distance: dice.between(tuning.distance.from, tuning.distance.to), mass: 1, flavour: "", clockwise }];
      // The jelly comes in at the top, between two of them, or it would eat one before it needs any.
      for (let i = 0; i < sweets.many; i++) sweet(Math.PI / 2 + (TAU * (i + 0.5 + dice.between(-0.15, 0.15))) / sweets.many, sweets.out);
      run("ready");
      run("start");
    },
    step(dt, happened, seen) {
      // What the world still tells of the last jelly does not count for the new one, which comes with the commands of this step.
      const news = isOn && !isFresh ? happened : [], flight = isFresh ? null : seen;
      isFresh = false;
      time += dt * pace;
      for (const event of news) {
        if (event.kind === "launched") since = event.time;
        // The picture can slow the world down on its own, so its events know better what time it is.
        if ("time" in event) time = event.time - since;
        if (event.kind === "ate") {
          next = Math.max(next, time + wait());
          ring.delete(event.id);
        } else if (event.kind === "lap") (beat("laps", event.laps), beat("score", event.laps));
        else if (event.kind === "top") beat("throw", event.high);
        else if (event.kind === "cut" && event.mass < tuning.least) end("small");
        else if (event.kind === "swallowed") end(event.mass < tuning.small ? "small" : "late");
      }
      if (isOn) {
        if (flight) {
          serve(flight);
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

const TAU = 2 * Math.PI, empty = (): Best => ({ score: 0, laps: 0, throw: 0 });

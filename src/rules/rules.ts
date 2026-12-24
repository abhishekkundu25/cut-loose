import type { Command, Flight, GameEvent, Hole, Memory, Rules, Spot, Twist, Wish } from "../contract.ts";
import { CAUGHT } from "../world/feel.ts";
import { createWitness, type Ending, type Witness } from "./cause.ts";
import { createGuests, KINDS, known, type Guests, type Kind } from "./guests.ts";
import { createMemory, NOTHING, type Keep, type Tally } from "./memory.ts";
import { nearestOf, type Try } from "./nearest.ts";
import { random, type Random } from "./random.ts";
import { createSky, type Sky } from "./sky.ts";
import { JELLIES, TUNING, type Tuning } from "./tuning.ts";

type Of<K extends GameEvent["kind"]> = Extract<GameEvent, { kind: K }>;

/** What the page may look at besides the events. */
export interface Game extends Rules {
  readonly memory: Memory;
  /** What this run has brought so far. */
  readonly tally: Tally;
}

/** The hole that the jelly flies around now. */
interface Place {
  /** Counted from 1. */
  readonly number: number;
  readonly hole: Hole;
  readonly clockwise: boolean;
  /** So many sweets are within reach, so fast time runs, and after so many laps the next hole is near enough. */
  readonly many: number;
  readonly pace: number;
  readonly laps: number;
}

/** One for each day, and never the same on two days in a row. */
const TWISTS: readonly Twist[] = ["nearer", "faster", "guests", "hungrier", "fewer"], DAY = 86_400_000;
const twistOf = (day: string): Twist => TWISTS[Math.floor((Date.parse(day) || 0) / DAY) % TWISTS.length]!;

/**
 * The jelly of the next run. The first few are new ones, and then every other one is, as long as there are any. In between comes
 * one of those that did not get far so far, since their best is the easiest to beat.
 */
function deal({ runs, jellies }: Memory, dice: Random): string {
  const fresh = random(31).shuffle(JELLIES).filter((id) => !(id in jellies)), known = JELLIES.filter((id) => id in jellies).sort((a, b) => jellies[a]!.laps - jellies[b]!.laps);
  return fresh.length > 0 && (known.length < 4 || runs % 2 === 0) ? fresh[0]! : dice.pick(known.slice(0, Math.ceil(known.length / 2)));
}

/** What a cut has to give up right now to get away: at least and at most. */
type Way = Readonly<Pick<Of<"escape">, "least" | "most">>;

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

export function createRules(keep?: Keep, tuning: Tuning = TUNING): Game {
  const memory = createMemory(keep), { enough, edge, leaves, from, give } = tuning.escape;
  let phase: "off" | "flying" | "escaped" | "over" = "off", half: Spot = { x: 1, y: 1 }, dice: Random = random(0), commands: Command[] = [], events: GameEvent[] = [];
  /** A run has begun, and the world has yet to hear of it: what it tells in the next step is about the last jelly. At a next hole that is not so, since its commands are done before the world goes on. */
  let isFresh = false;
  /** The day whose run this is, what is different on it, and whether it is the go that counts. */
  let day: string | undefined, twist: Twist | undefined, counts = false;
  let place: Place = placeOf(1, true), sky: Sky, guests: readonly Guests[] = [], witness: Witness, flavour = "", ids = 0, pace = 1;
  /** What all chance in this run comes from, and the guests that this device has seen. */
  let seeds: readonly number[] = [0], seen = new Set<Kind>();
  /** What this run has brought. Around this hole: the cuts that might have set the jelly free, how large it was at most while one could, and how it was a step before. */
  let tally = NOTHING, tries: Try[] = [], grown = 0, was: Flight | null = null;
  /** Laps around the holes before this one. What is to be beaten in this run. */
  let base = 0, before = memory.now;
  /** Real seconds since the jelly was cut or has eaten. */
  let quiet = 0;
  /** From 0 to 1, how near the next hole has come. What the last step has promised: a cut like this gets away. */
  let comes = 0, way: Way | null = null;
  /** Of a jelly that got away: what it takes along, and the real seconds until it arrives. */
  let kept = 0, wait = 0;

  function placeOf(number: number, clockwise: boolean): Place {
    const { changes, twists, escape: { laps } } = tuning, times = (what: keyof typeof twists) => Array.from({ length: number - 1 }, (_, i) => changes[i % changes.length]).filter((one) => one === what).length + (twist === what ? twists[what] : 0);
    return {
      number, clockwise, many: Math.max(1, tuning.sweets.many - times("fewer")), pace: tuning.pace * tuning.faster ** times("faster"), laps: twist === "nearer" ? laps / 2 : laps,
      hole: { ...tuning.hole, drain: tuning.hole.drain * tuning.hungrier ** times("hungrier"), edge },
    };
  }

  /** A new jelly around this hole, in place of whatever was there. */
  function come(distance: number, mass: number): void {
    const { number, hole, clockwise, many } = place, around = { pull: hole.pull, clockwise, many }, { often, ...usual } = tuning.guests, isFull = twist === "guests", can = day === undefined ? known(memory.now, tuning.guests) : KINDS;
    // Each with its own chance, so that nothing that happens around one hole changes what comes at the next.
    sky = createSky(tuning.sweets, around, random(...seeds, number, 1), () => ids++);
    // One at a time, but on some days of each kind one.
    guests = (isFull ? can.map((kind) => [kind]) : [can]).map((kinds, i) => createGuests(isFull ? { ...usual, ...often } : usual, around, kinds, day !== undefined, seen, random(...seeds, number, 2 + i), () => ids++));
    witness = createWitness(tuning);
    pace = place.pace;
    commands.push({ kind: "clear" }, { kind: "time", pace, over: 0 }, { kind: "hole", hole, over: 0 }, { kind: "launch", distance, mass, flavour, clockwise }, ...sky.open());
    [phase, comes, way, tries, grown, was, quiet] = ["flying", 0, null, [], 0, null, 0];
  }

  const tell = () => events.push({ kind: "tally", laps: tally.laps, holes: tally.holes, best: Math.max(before.laps, tally.laps), most: Math.max(before.holes, tally.holes) });

  /** Records are told when they fall, but not in the very first run, where each of them would fall all the time. */
  function count(change: Partial<Tally>): void {
    const was = tally, isFirst = before.runs === 0;
    tally = { ...tally, ...change };
    if (tally.laps !== was.laps || tally.holes !== was.holes) tell();
    const own = before.jellies[flavour]?.laps ?? 0;
    // Only the first time in a run. Every lap after that would be one.
    const falls = (now: number, last: number, bar: number) => !isFirst && now > bar && last <= bar;
    if (falls(tally.laps, was.laps, before.laps)) events.push({ kind: "record", what: "laps", value: tally.laps, before: before.laps });
    else if (own > 0 && own < before.laps && falls(tally.laps, was.laps, own)) events.push({ kind: "best", what: "jelly", value: tally.laps, before: own, flavour });
    if (falls(tally.throw, was.throw, before.throw)) events.push({ kind: "record", what: "throw", value: tally.throw, before: before.throw });
    if (falls(tally.holes, was.holes, before.holes)) events.push({ kind: "best", what: "holes", value: tally.holes, before: before.holes, flavour });
    // Less is better.
    if (tally.late !== null && before.late !== null && falls(-tally.late, -(was.late ?? Infinity), -before.late)) events.push({ kind: "best", what: "late", value: tally.late, before: before.late, flavour });
  }

  const run = (phase: "ready" | "start") => events.push({ kind: "run", phase, score: 0, best: memory.now.laps, laps: 0, holes: 0, flavour, ...(day !== undefined && { day, counts, twist }) });

  function end(why: "late" | "small" | "far", ending: Ending): void {
    if (phase !== "flying") return;
    phase = "over";
    memory.add(tally, flavour, [...seen], counts ? day : undefined);
    // Nothing hurries any more.
    if (pace !== place.pace) commands.push({ kind: "time", pace: (pace = place.pace), over: 0.2 });
    events.push({ kind: "dare", level: 0 }, { kind: "escape", near: 0, least: 1, most: 0, comes });
    events.push({
      kind: "run", phase, score: tally.laps, best: memory.now.laps, laps: tally.laps, why, ...ending, missing: Math.max(0, place.laps - (tally.laps - base)), holes: tally.holes, flavour,
      nearest: nearestOf(tally, tries, grown, before, flavour, tuning), ...(day !== undefined && { day, counts, twist }),
    });
  }

  function cut(event: Of<"cut">): void {
    const { tail, mass, high, gap, left, at } = event, promise = way;
    // Once the tip is in, it is real seconds that count. Before that they come on top.
    const seconds = gap > 0 ? left / pace + CAUGHT : left;
    if (seconds < tuning.close) {
      events.push({ kind: "close", seconds, at });
      count({ late: Math.min(tally.late ?? Infinity, seconds) });
    }
    // What was promised holds, also if the throw falls short by a little or a little too much was given up.
    const isEnough = mass >= enough || (promise !== null && tail <= promise.most + give), isFar = high >= edge || (promise !== null && tail >= promise.least);
    if (comes === 1 && isEnough && isFar) return escape(event);
    if (promise) tries.push({ high, mass, gave: tail, needs: promise.least });
    if (mass < tuning.least) end("small", witness.wasted(false));
  }

  function escape({ mass, at }: Of<"cut">): void {
    const isHome = !((before.jellies[flavour]?.holes ?? 0) > 0 || tally.holes > 0);
    [phase, kept, wait, way] = ["escaped", mass, leaves, null];
    events.push({ kind: "dare", level: 0 }, { kind: "escape", near: 0, least: 1, most: 0, comes });
    count({ holes: tally.holes + 1 });
    events.push({ kind: "escaped", at, mass, holes: tally.holes, laps: tally.laps, flavour, isHome });
  }

  /** The next hole takes it in, with its laps and its jelly. */
  function arrive(): void {
    const { changes, distance, escape: { heals } } = tuning, number = place.number + 1, change = changes[(number - 2) % changes.length]!;
    place = placeOf(number, change === "around" ? !place.clockwise : place.clockwise);
    base = tally.laps;
    come(dice.between(distance.from, distance.to), Math.max(kept, heals));
    // Its sweets come as soon again as those of the first one did.
    events.push({ kind: "arrived", number, change, hunger: 1 - 0.8 ** (number - 1), laps: base }, { kind: "heat", level: sky.heat });
  }

  /** Tells how near it is to getting away. Only a whole jelly can, when the next hole has come and it is near this one, so only then the world is asked. */
  function look(flight: Flight): void {
    comes = Math.min(1, flight.laps / place.laps);
    if (comes === 1) grown = Math.max(grown, flight.mass);
    const most = Math.max(0, 1 - enough / flight.mass), can = comes === 1 && flight.mass >= from, isSoon = can && flight.gap < 1 && flight.stretch > 1.25, least = isSoon ? (flight.free ?? 1) : 1;
    way = can && least <= most ? { least, most } : null;
    events.push({ kind: "escape", near: way ? 1 : can ? 0.2 + 0.79 * clamp(1 - (least - most) / 0.25, 0, 1) : 0, least, most, comes });
  }

  /** Nobody waits for a jelly that is out of sight, nor for one that is far out while nothing can happen to it. */
  function hurry({ at, left }: Flight): void {
    // For a moment after a cut or a meal the world does not know yet how long the new jelly has. And a day is the same for everybody.
    const { out, most, far, near, looks, after } = tuning.calm, isCalm = quiet > looks && (day !== undefined || before.runs >= after), sight = Math.max(Math.abs(at.x) / half.x, Math.abs(at.y) / half.y);
    const faster = isCalm ? clamp((Math.hypot(at.x, at.y) / out) ** 1.5, 1, most) - 1 : 0, wanted = Math.min(tuning.hurry, place.pace * Math.max(1 + faster * clamp((left - near) / (far - near), 0, 1), sight * sight));
    if (Math.abs(wanted / pace - 1) < 0.02) return;
    pace = wanted;
    commands.push({ kind: "time", pace, over: 0.15 });
  }

  function fly(dt: number, happened: readonly GameEvent[], flight: Flight | null): void {
    sky.hear(dt * pace, happened);
    for (const one of guests) one.hear(dt * pace, happened);
    witness.hear(happened, was);
    quiet = happened.some((event) => event.kind === "cut" || event.kind === "ate" || (event.kind === "past" && event.outer)) ? 0 : quiet + dt;
    for (const event of happened) {
      if (event.kind === "lap") count({ laps: base + event.laps });
      else if (event.kind === "top") count({ throw: Math.max(tally.throw, event.high) });
      else if (event.kind === "cut") cut(event);
      else if (event.kind === "swallowed") end(event.mass < tuning.small ? "small" : "late", witness.caught(event.mass));
    }
    if (phase !== "flying" || !flight) return;
    was = flight;
    if (Math.hypot(flight.at.x, flight.at.y) > tuning.gone) return end("far", witness.wasted(true));
    const sweets = sky.serve(flight);
    commands.push(...sweets);
    for (const one of guests) {
      const guest = one.serve();
      commands.push(...guest.commands);
      events.push(...guest.events);
    }
    if (sweets.length) events.push({ kind: "heat", level: sky.heat });
    events.push({ kind: "dare", level: Math.max(0, 1 - flight.left / tuning.near), spare: Math.max(0, 1 - tuning.least / flight.mass) });
    look(flight);
    hurry(flight);
  }

  return {
    get memory() {
      return memory.now;
    },
    get tally() {
      return tally;
    },
    twist: twistOf,
    start(seed, size, wish: Wish = {}) {
      day = wish.day;
      twist = day === undefined ? undefined : twistOf(day);
      counts = day !== undefined && memory.now.day?.day !== day;
      // The run of a day is the same for everybody, so nothing in it may hang on who plays or how often.
      const isFirst = memory.now.runs === 0 && day === undefined;
      seeds = day === undefined ? [seed] : [...day].map((letter) => letter.charCodeAt(0));
      [half, dice, commands, events, tally, before, base, ids, seen] = [size, random(...seeds), [], [], NOTHING, memory.now, 0, 0, new Set(memory.now.guests)];
      flavour = wish.flavour ?? (day === undefined ? deal(memory.now, random(seed, 3)) : dice.pick(JELLIES));
      place = placeOf(1, dice.chance(0.5));
      const distance = dice.between(tuning.distance.from, tuning.distance.to);
      come(isFirst ? tuning.distance.first : distance, tuning.mass);
      isFresh = true;
      run("ready");
      run("start");
      tell();
    },
    step(dt, happened, flight) {
      if (isFresh) isFresh = false;
      else if (phase === "flying") fly(dt, happened, flight);
      else if (phase === "escaped" && (wait -= dt) <= 0) arrive();
      const out = { commands, events };
      [commands, events] = [[], []];
      return out;
    },
  };
}

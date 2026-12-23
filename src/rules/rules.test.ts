import { describe, expect, it } from "vitest";
import type { Command, Flight, GameEvent, Spot } from "../contract.ts";
import { createRules, type Game } from "./rules.ts";
import type { Keep } from "./records.ts";
import { TUNING } from "./tuning.ts";

const FRAME = 1 / 60, HALF: Spot = { x: 7.2, y: 4.5 };
type Of<T extends { kind: string }, K extends T["kind"]> = Extract<T, { kind: K }>;
const events = <K extends GameEvent["kind"]>(list: readonly GameEvent[], kind: K) => list.filter((event): event is Of<GameEvent, K> => event.kind === kind);
const commands = <K extends Command["kind"]>(list: readonly Command[], kind: K) => list.filter((command): command is Of<Command, K> => command.kind === kind);

const flying = (x: number, more: Partial<Flight> = {}): Flight => ({ at: { x, y: 0 }, speed: { x: 0, y: 4 }, mass: 0.8, stretch: 1.2, tip: { x: x - 0.4, y: 0 }, gap: 1, laps: 0, left: Infinity, ...more });
const lap = (laps: number): GameEvent => ({ kind: "lap", time: laps, laps, at: { x: 0, y: 2 } });
const cut = (mass: number): GameEvent => ({ kind: "cut", time: 1, stroke: 1, at: { x: 0, y: 2 }, from: { x: 0, y: 2 }, to: { x: 1, y: 2 }, speed: 9, tail: 0.3, mass, stretch: 1.6, gap: 0.2, left: 0.2, high: 4, before: 2 });
const swallowed = (mass: number): GameEvent => ({ kind: "swallowed", time: 1, at: { x: 1, y: 0 }, mass });
/** A storage, as a browser has it. */
const memory = (text: string | null = null): Keep & { text: string | null } => ({ text, read() { return this.text; }, write(next) { this.text = next; } });

function begin(rules: Game = createRules(), seed = 1) {
  rules.start(seed, HALF);
  return { rules, first: rules.step(FRAME, [], null) };
}
/** Lets a run go on for so many seconds, and collects what the rules want and tell. */
function go(rules: Game, seconds: number, flight: Flight | null = flying(2.5)) {
  const all: { commands: Command[]; events: GameEvent[] } = { commands: [], events: [] };
  for (let t = 0; t < seconds; t += FRAME) {
    const out = rules.step(FRAME, [], flight);
    all.commands.push(...out.commands);
    all.events.push(...out.events);
  }
  return all;
}

describe("a run", () => {
  it("begins with a whole jelly on its orbit, in a sky that has been emptied before", () => {
    const { first } = begin(), kinds = first.commands.map(({ kind }) => kind), [launch] = commands(first.commands, "launch");
    expect(kinds.indexOf("clear")).toBe(0);
    expect(kinds.indexOf("hole")).toBeLessThan(kinds.indexOf("launch"));
    expect(launch!.mass).toBe(1);
    expect(events(first.events, "run").map(({ phase }) => phase)).toEqual(["ready", "start"]);
  });

  it("counts laps, ends when the hole has the jelly, and begins anew at any moment", () => {
    const { rules } = begin(createRules(memory()));
    rules.step(FRAME, [lap(1)], flying(2));
    const { events: told } = rules.step(FRAME, [lap(2), swallowed(0.8)], null), [over] = events(told, "run");
    expect(over).toMatchObject({ phase: "over", laps: 2, best: 2, why: "late" });
    // Nothing that still happens belongs to it.
    expect(events(rules.step(FRAME, [lap(3)], null).events, "run")).toEqual([]);
    expect(rules.tally.laps).toBe(2);
    const { first } = begin(rules, 2);
    expect(events(first.events, "run")[0]).toMatchObject({ phase: "ready", laps: 0, best: 2 });
  });

  it("is over when a cut leaves too little, and tells why it is over", () => {
    const why = (happened: readonly GameEvent[], flight: Flight | null = null) => {
      const { rules } = begin();
      return events(rules.step(FRAME, happened, flight).events, "run").map(({ why }) => why);
    };
    expect(why([cut(0.5)], flying(2))).toEqual([]);
    expect(why([cut(TUNING.least - 0.01)], flying(2))).toEqual(["small"]);
    expect(why([swallowed(0.2)])).toEqual(["small"]);
    expect(why([swallowed(0.9)])).toEqual(["late"]);
    expect(why([], flying(TUNING.gone + 1))).toEqual(["far"]);
  });

  it("does not hear what the last jelly still does", () => {
    const { rules } = begin();
    rules.step(FRAME, [], flying(TUNING.gone + 1));
    rules.start(2, HALF);
    // The world takes the commands of this step after it, so it still tells of the one that was flung away.
    expect(events(rules.step(FRAME, [swallowed(0.9), lap(9)], flying(TUNING.gone + 2)).events, "run").map(({ phase }) => phase)).toEqual(["ready", "start"]);
    expect(events(rules.step(FRAME, [], flying(3)).events, "run")).toEqual([]);
    expect(rules.tally.laps).toBe(0);
  });

  it("is the same with the same seed, and goes the other way round with others", () => {
    const [a, b] = [begin(undefined, 5).first.commands, begin(undefined, 5).first.commands];
    expect(a).toEqual(b);
    const ways = Array.from({ length: 20 }, (_, seed) => commands(begin(undefined, seed).first.commands, "launch")[0]!);
    expect(new Set(ways.map(({ clockwise }) => clockwise)).size).toBe(2);
    expect(new Set(ways.map(({ distance }) => distance)).size).toBe(20);
  });
});

describe("sweets", () => {
  const { many, most, out, mass, every } = TUNING.sweets, angleOf = ({ x, y }: Spot) => Math.atan2(y, x);
  const ate = (id: number, time: number): GameEvent => ({ kind: "ate", time, id, at: { x: out, y: 0 }, mass });
  /** The least angle between two places, seen from the hole. */
  const apart = (a: Spot, b: Spot) => Math.abs(Math.atan2(a.x * b.y - a.y * b.x, a.x * b.x + a.y * b.y));

  it("circle far out from the beginning, evenly spread, the way the jelly flies, and stay there", () => {
    for (const seed of [1, 2, 3, 4]) {
      const { first } = begin(undefined, seed), [launch] = commands(first.commands, "launch"), sweets = commands(first.commands, "morsel");
      expect(sweets).toHaveLength(many);
      for (const { at, speed, stays } of sweets) {
        expect(stays).toBe(true);
        expect(Math.hypot(at.x, at.y)).toBeCloseTo(out, 6);
        expect(Math.hypot(speed.x, speed.y)).toBeCloseTo(Math.sqrt(TUNING.hole.pull / out), 6);
        expect(at.x * speed.x + at.y * speed.y).toBeCloseTo(0, 6);
        expect(at.x * speed.y - at.y * speed.x < 0).toBe(launch!.clockwise);
        // The jelly comes in at the top, and is not to eat before it needs it.
        expect(apart(at, { x: 0, y: 1 })).toBeGreaterThan(0.4);
        for (const other of sweets) if (other.at !== at) expect(apart(at, other.at)).toBeGreaterThan(1);
      }
    }
  });

  it("come back one by one after they were eaten, where the ring is emptiest, and ever more slowly", () => {
    const { rules, first } = begin(), [eaten] = commands(first.commands, "morsel") as [Of<Command, "morsel">], turn = Math.sqrt(TUNING.hole.pull / out ** 3) * (eaten.at.x * eaten.speed.y > eaten.at.y * eaten.speed.x ? 1 : -1);
    expect(commands(go(rules, 5).commands, "morsel")).toEqual([]);
    /** Seconds of the world from a meal until the next sweet, and that sweet. */
    const wait = (id: number, time: number) => {
      let [next] = commands(rules.step(0, [ate(id, time)], flying(3)).commands, "morsel"), waited = 0;
      while (!next) (waited += FRAME * TUNING.pace), ([next] = commands(rules.step(FRAME, [], flying(3)).commands, "morsel"));
      return { waited, next };
    };
    const early = wait(eaten.id, 1), late = wait(early.next.id, 100);
    expect(early.waited).toBeGreaterThan(every * 0.9);
    expect(early.waited).toBeLessThan(every * 1.2);
    expect(late.waited).toBeGreaterThan(2.5 * early.waited);
    // It takes the place of the one that was eaten, which has gone on around the hole.
    const angle = angleOf(eaten.at) + turn * (1 + early.waited), place = { x: Math.cos(angle), y: Math.sin(angle) };
    expect(apart(early.next.at, place)).toBeLessThan(0.45);
    expect(new Set([...commands(first.commands, "morsel"), early.next, late.next].map(({ id }) => id)).size).toBe(many + 2);
  });

  it("come nearer for a smaller jelly, which is thrown less far, but there are never too many", () => {
    const { rules } = begin(), nearer = commands(go(rules, 30, flying(2, { mass: 0.3 })).commands, "morsel").map(({ at }) => Math.hypot(at.x, at.y));
    expect(nearer).toHaveLength(most - many);
    for (const far of nearer) expect(far).toBeCloseTo(out * Math.cbrt(0.3), 6);
    // A whole one has enough within reach already.
    expect(commands(go(begin().rules, 30, flying(2, { mass: 1 })).commands, "morsel")).toEqual([]);
  });

  it("never appear right in the jelly", () => {
    const { rules, first } = begin(), [eaten] = commands(first.commands, "morsel") as [Of<Command, "morsel">], [far] = [out * Math.cbrt(0.8)];
    // The jelly circles just where the next one would come.
    const turn = Math.sqrt(TUNING.hole.pull / out ** 3) * (eaten.at.x * eaten.speed.y > eaten.at.y * eaten.speed.x ? 1 : -1), start = angleOf(eaten.at);
    const there = (time: number): Flight => ({ ...flying(0), at: { x: far * Math.cos(start + turn * time), y: far * Math.sin(start + turn * time) } });
    rules.step(0, [ate(eaten.id, 1)], there(1));
    for (let time = 1; time < 12; time += FRAME * TUNING.pace) expect(commands(rules.step(FRAME, [], there(time)).commands, "morsel")).toEqual([]);
    expect(commands(go(rules, 0.1, flying(-9)).commands, "morsel")).toHaveLength(1);
  });

  it("tell how hard it is by now", () => {
    const { rules } = begin(), heat = [1, 40, 80, 120].map((time, id) => events([...rules.step(0, [ate(id, time)], flying(3)).events, ...go(rules, 12, flying(3)).events], "heat")[0]!.level);
    expect(heat[0]).toBeLessThan(0.25);
    expect(heat.at(-1)).toBeGreaterThan(0.6);
    expect([...heat].sort((a, b) => a - b)).toEqual(heat);
  });
});

describe("time", () => {
  it("hurries while the jelly is out of the picture, on whichever side the picture ends", () => {
    const paces = (at: Spot, half: Spot) => {
      const rules = createRules();
      rules.start(1, half);
      rules.step(FRAME, [], null);
      return commands(rules.step(FRAME, [], { ...flying(1), at }).commands, "time").map(({ pace }) => pace);
    };
    const wide = { x: 7.2, y: 4.5 }, high = { x: 4.5, y: 9.7 };
    expect(paces({ x: 6.5, y: 0 }, wide)).toEqual([]);
    expect(paces({ x: 0, y: 6.5 }, wide)[0]).toBeGreaterThan(1.5 * TUNING.pace);
    expect(paces({ x: 6.5, y: 0 }, high)[0]).toBeGreaterThan(1.5 * TUNING.pace);
    expect(paces({ x: 0, y: 25 }, wide)).toEqual([TUNING.hurry]);
  });

  it("runs as always when it is back, and after the end", () => {
    const { rules } = begin(), last = (list: readonly Command[]) => commands(list, "time").at(-1)?.pace;
    rules.step(FRAME, [], flying(12));
    expect(last(rules.step(FRAME, [], flying(3)).commands)).toBe(TUNING.pace);
    rules.step(FRAME, [], flying(12));
    expect(last(rules.step(FRAME, [swallowed(0.9)], null).commands)).toBe(TUNING.pace);
  });
});

describe("what is remembered", () => {
  it("is the best of all runs, and a record is told once in a run and never in the first", () => {
    const keep = memory(), play = (laps: number) => {
      const { rules } = begin(createRules(keep)), told: GameEvent[] = [];
      for (let n = 1; n <= laps; n++) told.push(...rules.step(FRAME, [lap(n)], flying(2)).events);
      told.push(...rules.step(FRAME, [swallowed(0.8)], null).events);
      return { records: events(told, "record").filter(({ what }) => what === "laps"), best: rules.records.best.laps };
    };
    expect(play(3)).toEqual({ records: [], best: 3 });
    expect(play(2)).toEqual({ records: [], best: 3 });
    expect(play(6)).toEqual({ records: [{ kind: "record", what: "laps", value: 4, before: 3 }], best: 6 });
  });

  it("survives a storage that is broken or full of nonsense", () => {
    for (const text of ["{", "null", "[]", '{"laps":"many","runs":-3}', '{"laps":null}']) expect(createRules(memory(text)).records).toMatchObject({ runs: 0, best: { laps: 0, score: 0, throw: 0 } });
  });
});

it("tells how near the end is", () => {
  const { rules } = begin(), level = (left: number) => events(rules.step(FRAME, [], flying(2, { left })).events, "dare")[0]!.level;
  expect(level(Infinity)).toBe(0);
  expect(level(0.2)).toBeGreaterThan(0.8);
  expect(level(1)).toBeLessThan(level(0.5));
});

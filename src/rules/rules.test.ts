import { describe, expect, it } from "vitest";
import type { Command, Flight, GameEvent, Spot, Wish } from "../contract.ts";
import { FLAVOURS } from "../render/flavours.ts";
import type { Keep } from "./memory.ts";
import { createRules, type Game } from "./rules.ts";
import { JELLIES, TUNING } from "./tuning.ts";

const FRAME = 1 / 60, HALF: Spot = { x: 10, y: 7 };
type Of<T extends { kind: string }, K extends T["kind"]> = Extract<T, { kind: K }>;
const events = <K extends GameEvent["kind"]>(list: readonly GameEvent[], kind: K) => list.filter((event): event is Of<GameEvent, K> => event.kind === kind);
const commands = <K extends Command["kind"]>(list: readonly Command[], kind: K) => list.filter((command): command is Of<Command, K> => command.kind === kind);

const flying = (x: number, more: Partial<Flight> = {}): Flight => ({ at: { x, y: 0 }, speed: { x: 0, y: 4 }, mass: 0.7, stretch: 1.2, tip: { x: x - 0.4, y: 0 }, gap: 1.2, laps: 0, left: Infinity, free: 1, ...more });
const lap = (laps: number): GameEvent => ({ kind: "lap", time: laps, laps, at: { x: 0, y: 2 } });
const cut = (more: Partial<Of<GameEvent, "cut">> = {}): GameEvent => ({ kind: "cut", time: 1, stroke: 1, at: { x: 0, y: 2 }, from: { x: 0, y: 2 }, to: { x: 1, y: 2 }, speed: 9, tail: 0.3, mass: 0.6, stretch: 1.6, gap: 0.4, left: 0.7, high: 4, before: 2, ...more });
const swallowed = (mass: number): GameEvent => ({ kind: "swallowed", time: 1, at: { x: 1, y: 0 }, mass });
const top = (high: number): GameEvent => ({ kind: "top", time: 1, at: { x: high, y: 0 }, high });
/** A storage, as a browser has it. */
const memory = (text: string | null = null): Keep & { text: string | null } => ({ text, read() { return this.text; }, write(next: string) { this.text = next; } });

function begin(rules: Game = createRules(), seed = 1, wish?: Wish) {
  rules.start(seed, HALF, wish);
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
/** Of a jelly that has got away: waits until the next hole takes it in, and stops in that step. The world tells of the new jelly in the very next one. */
function arrive(rules: Game): readonly Command[] {
  for (let t = 0; t < 2 * TUNING.escape.leaves; t += FRAME) {
    const out = rules.step(FRAME, [], null);
    if (events(out.events, "arrived").length > 0) return out.commands;
  }
  throw new Error("no hole takes it in");
}
/** Plays a run to its end with these events, and returns what was told. */
function play(keep: Keep, happened: readonly GameEvent[], seed = 1, wish?: Wish) {
  const { rules, first } = begin(createRules(keep), seed, wish), told = [...first.events];
  for (const event of [...happened, swallowed(0.8)]) told.push(...rules.step(FRAME, [event], flying(2)).events);
  return { told, rules, over: events(told, "run").at(-1)! };
}

describe("a run", () => {
  it("begins with a jelly on its orbit, in a sky that has been emptied before", () => {
    const { first } = begin(), kinds = first.commands.map(({ kind }) => kind), [launch] = commands(first.commands, "launch");
    expect(kinds.indexOf("clear")).toBe(0);
    expect(kinds.indexOf("hole")).toBeLessThan(kinds.indexOf("launch"));
    expect(launch!.mass).toBe(TUNING.mass);
    expect(events(first.events, "run").map(({ phase, flavour }) => [phase, flavour])).toEqual([["ready", launch!.flavour], ["start", launch!.flavour]]);
  });

  it("counts laps, ends when the hole has the jelly, and begins anew at any moment", () => {
    const { rules } = begin();
    rules.step(FRAME, [lap(1)], flying(2));
    const [over] = events(rules.step(FRAME, [lap(2), swallowed(0.8)], null).events, "run");
    expect(over).toMatchObject({ phase: "over", laps: 2, best: 2, why: "late", holes: 0 });
    // Nothing that still happens belongs to it.
    expect(rules.step(FRAME, [lap(3)], null).events).toEqual([]);
    expect(rules.tally.laps).toBe(2);
    expect(events(begin(rules, 2).first.events, "run")[0]).toMatchObject({ phase: "ready", laps: 0, best: 2 });
  });

  it("is over when a cut leaves too little, and tells why it is over", () => {
    const why = (happened: readonly GameEvent[], flight: Flight | null = null) => events(begin().rules.step(FRAME, happened, flight).events, "run").map(({ why }) => why);
    expect(why([cut()], flying(2))).toEqual([]);
    expect(why([cut({ mass: TUNING.least - 0.01 })], flying(2))).toEqual(["small"]);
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
    expect(begin(undefined, 5).first.commands).toEqual(begin(undefined, 5).first.commands);
    const keep = memory();
    play(keep, []);
    const ways = Array.from({ length: 20 }, (_, seed) => commands(begin(createRules(keep), seed).first.commands, "launch")[0]!);
    expect(new Set(ways.map(({ clockwise }) => clockwise)).size).toBe(2);
    expect(new Set(ways.map(({ distance }) => distance)).size).toBe(20);
  });

  it("brings a new jelly every other time until all are known, and in between one that did not get far, unless one was chosen", () => {
    expect([...JELLIES].sort()).toEqual(FLAVOURS.map(({ id }) => id).sort());
    const keep = memory(), known = new Map<string, number>(), isNew: boolean[] = [];
    for (let run = 1; known.size < JELLIES.length; run++) {
      const { flavour = "", laps } = play(keep, Array.from({ length: (7 * run) % 13 }, (_, i) => lap(i + 1)), run).over, last = known.get(flavour);
      isNew.push(last === undefined);
      if (last !== undefined) expect(last).toBeLessThanOrEqual([...known.values()].sort((a, b) => a - b)[Math.ceil(known.size / 2) - 1]!);
      known.set(flavour, Math.max(last ?? 0, laps));
    }
    expect(isNew.slice(0, 4)).toEqual([true, true, true, true]);
    for (let i = 4; i < isNew.length; i++) expect(isNew[i]).toBe(!isNew[i - 1] || i === 4);
    expect(play(keep, [], 1).over.flavour).not.toBe("");
    expect(play(keep, [], 1, { flavour: "kiwi" }).over.flavour).toBe("kiwi");
  });
});

describe("the escape", () => {
  const { edge, enough, leaves } = TUNING.escape, large = { mass: 1, gap: 0.05, stretch: 2, laps: TUNING.escape.laps };
  const told = (rules: Game, flight: Flight) => events(rules.step(FRAME, [], flight).events, "escape")[0]!;
  /** Lets it get away, with the laps so far. */
  function free(rules: Game) {
    told(rules, flying(2, { ...large, free: 1 - enough - 0.03 }));
    return rules.step(FRAME, [cut({ tail: 1 - enough - 0.01, mass: enough + 0.01, high: edge + 1 })], flying(2)).events;
  }

  it("is told beforehand: never for a small jelly, a little for a large one, and wholly while a cut can do it", () => {
    const { rules } = begin();
    expect(told(rules, flying(2, { ...large, mass: 0.6, free: 0.3 })).near).toBe(0);
    const far = told(rules, flying(2.6, { mass: 1, laps: large.laps })).near, soon = told(rules, flying(2, { ...large, free: 1 - enough + 0.05 })).near;
    expect(far).toBeGreaterThan(0);
    expect(soon).toBeGreaterThan(far);
    expect(soon).toBeLessThan(1);
    const now = told(rules, flying(2, { ...large, free: 0.42 }));
    expect(now).toMatchObject({ near: 1, least: 0.42 });
    expect(now.most).toBeCloseTo(1 - enough, 6);
  });

  it("has to wait until the next hole has come, which takes some laps around this one", () => {
    const { rules } = begin(), near: number[] = [];
    for (let laps = 0; laps < large.laps; laps++) {
      const { near: can, comes } = told(rules, flying(2, { ...large, laps, free: 0.3 }));
      expect(can).toBe(0);
      near.push(comes!);
    }
    expect(near[0]).toBe(0);
    expect(near.every((one, i) => i === 0 || one > near[i - 1]!)).toBe(true);
    // Not even the greatest throw helps before that.
    expect(events(rules.step(FRAME, [cut({ tail: 0.5, mass: 0.5, high: Infinity })], flying(2)).events, "escaped")).toEqual([]);
    expect(told(rules, flying(2, { ...large, free: 0.3 }))).toMatchObject({ near: 1, comes: 1 });
  });

  it("happens in the step of the cut, and what was promised holds even if the throw falls a little short", () => {
    for (const high of [edge + 1, edge - 0.3, Infinity]) {
      const { rules } = begin();
      told(rules, flying(2, { ...large, free: 0.42 }));
      const out = rules.step(FRAME, [cut({ tail: 0.43, mass: 0.57, high })], flying(2));
      expect(events(out.events, "escaped")).toMatchObject([{ holes: 1, mass: 0.57, isHome: true }]);
    }
  });

  it("forgives a cut that gave up a little more than was said, but only where it was said", () => {
    const { most } = told(begin().rules, flying(2, { ...large, free: 0.42 })), more = cut({ tail: most + 0.02, mass: enough - 0.02, high: 20 }), escapes = (free: number) => {
      const { rules } = begin();
      told(rules, flying(2, { ...large, free }));
      return events(rules.step(FRAME, [more], flying(2)).events, "escaped").length;
    };
    expect(escapes(0.42)).toBe(1);
    expect(escapes(1)).toBe(0);
  });

  it("does not happen when too little is left, or when the throw is too weak", () => {
    for (const happened of [cut({ tail: 1 - enough + 0.05, mass: enough - 0.05, high: 20 }), cut({ tail: 0.35, mass: 0.65, high: edge - 2 })]) {
      const { rules } = begin();
      told(rules, flying(2, { ...large, free: 0.42 }));
      expect(events(rules.step(FRAME, [happened], flying(2)).events, "escaped")).toEqual([]);
    }
  });

  it("leaves the jelly alone for a fixed time, whatever the old hole does, and then the next hole takes it in at once", () => {
    const { rules } = begin();
    rules.step(FRAME, [lap(1), lap(2)], flying(2));
    free(rules);
    const quiet = go(rules, leaves - 0.1, flying(12)), late = rules.step(FRAME, [swallowed(0.5), lap(3)], null);
    expect([...quiet.commands, ...late.commands, ...quiet.events, ...late.events]).toEqual([]);
    const then = go(rules, 0.2, flying(14)), [arrived] = events(then.events, "arrived"), kinds = then.commands.map(({ kind }) => kind), [launch] = commands(then.commands, "launch");
    expect(arrived).toMatchObject({ number: 2, change: "hungrier", laps: 2 });
    expect(events(then.events, "heat")[0]!.level).toBe(0);
    expect(kinds.slice(0, 4)).toEqual(["clear", "time", "hole", "launch"]);
    expect(launch!.mass).toBe(Math.max(enough + 0.01, TUNING.escape.heals));
    // Laps go on, though the world begins to count anew.
    expect(events(rules.step(FRAME, [lap(1), swallowed(0.8)], null).events, "run")).toMatchObject([{ laps: 3, holes: 1 }]);
  });

  it("feeds the jelly as soon at each hole and in each run as at the very beginning, however late that is in the world", () => {
    const { rules, first } = begin(), whole = flying(3, { mass: 1 });
    /** Seconds of the world from a meal until the next sweet. The world has just been told to launch a jelly, and tells of it in the next step. */
    const waits = (list: readonly Command[], clock: number): number => {
      const [eaten] = commands(list, "morsel"), meal: GameEvent = { kind: "ate", time: clock + 2, id: eaten!.id, at: eaten!.at, mass: TUNING.sweets.mass };
      rules.step(FRAME, [{ kind: "launched", time: clock, at: { x: 0, y: 2.6 }, mass: 1 }], whole);
      let waited = 0, next = commands(rules.step(0, [meal], whole).commands, "morsel");
      while (next.length === 0 && waited < 90) (waited += FRAME * TUNING.pace), (next = commands(rules.step(FRAME, [], whole).commands, "morsel"));
      return waited;
    };
    /** Gets away, and returns what is commanded when the next hole takes it in. */
    const next = () => (free(rules), arrive(rules)), seen = [waits(first.commands, 0), waits(next(), 200), waits(next(), 500)];
    rules.start(2, HALF);
    seen.push(waits(rules.step(FRAME, [], whole).commands, 900));
    for (const one of seen) expect(one).toBeCloseTo(seen[0]!, 1);
    expect(seen[0]).toBeLessThan(1.2 * TUNING.sweets.every);
  });

  it("leads to holes that are hungrier in one way more each time, in the same order for everybody", () => {
    const { rules, first } = begin(), seen = [first.commands], changes: string[] = [];
    for (let i = 0; i < 4; i++) {
      free(rules);
      const { commands, events: told } = go(rules, leaves + 0.1, null);
      seen.push(commands);
      changes.push(...events(told, "arrived").map(({ change }) => change));
    }
    expect(changes).toEqual(TUNING.changes);
    const drains = seen.map((list) => commands(list, "hole")[0]!.hole.drain), sweets = seen.map((list) => commands(list, "morsel").length), paces = seen.map((list) => commands(list, "time")[0]!.pace);
    expect(drains[1]).toBeGreaterThan(drains[0]!);
    expect(sweets[3]).toBeLessThan(sweets[2]!);
    expect(paces[4]).toBeGreaterThan(paces[3]!);
    for (const list of [drains, paces]) expect([...list].sort((a, b) => a - b)).toEqual(list);
    // It turns over where that is what is new, and nowhere else.
    const ways = seen.map((list) => commands(list, "launch")[0]!.clockwise);
    expect(ways.slice(1).map((way, i) => way !== ways[i])).toEqual(changes.map((change) => change === "around"));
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
    const whole = flying(3, { mass: 1 }), { rules, first } = begin(), [eaten] = commands(first.commands, "morsel") as [Of<Command, "morsel">], turn = Math.sqrt(TUNING.hole.pull / out ** 3) * (eaten.at.x * eaten.speed.y > eaten.at.y * eaten.speed.x ? 1 : -1);
    expect(commands(go(rules, 5, whole).commands, "morsel")).toEqual([]);
    /** Seconds of the world from a meal until the next sweet, and that sweet. */
    const wait = (id: number, time: number) => {
      let [next] = commands(rules.step(0, [ate(id, time)], whole).commands, "morsel"), waited = 0;
      while (!next) (waited += FRAME * TUNING.pace), ([next] = commands(rules.step(FRAME, [], whole).commands, "morsel"));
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
    const { rules, first } = begin(), [eaten] = commands(first.commands, "morsel") as [Of<Command, "morsel">], far = out * Math.cbrt(0.8);
    // The jelly circles just where the next one would come.
    const turn = Math.sqrt(TUNING.hole.pull / out ** 3) * (eaten.at.x * eaten.speed.y > eaten.at.y * eaten.speed.x ? 1 : -1), start = angleOf(eaten.at);
    const there = (time: number): Flight => ({ ...flying(0, { mass: 0.8 }), at: { x: far * Math.cos(start + turn * time), y: far * Math.sin(start + turn * time) } });
    rules.step(0, [ate(eaten.id, 1)], there(1));
    for (let time = 1; time < 12; time += FRAME * TUNING.pace) expect(commands(rules.step(FRAME, [], there(time)).commands, "morsel")).toEqual([]);
    expect(commands(go(rules, 0.1, flying(-9, { mass: 0.8 })).commands, "morsel")).toHaveLength(1);
  });

  it("tell how hard it is by now", () => {
    const whole = flying(3, { mass: 1 }), { rules } = begin(), heat = [1, 40, 80, 120].map((time, id) => events([...rules.step(0, [ate(id, time)], whole).events, ...go(rules, 12, whole).events], "heat")[0]!.level);
    expect(heat[0]).toBeLessThan(0.25);
    expect(heat.at(-1)).toBeGreaterThan(0.6);
    expect([...heat].sort((a, b) => a - b)).toEqual(heat);
  });
});

describe("guests", () => {
  const { mass, first, again, pearl, comet } = TUNING.guests, whole = flying(2.6, { mass: 1 }), away = ({ x, y }: Spot) => Math.hypot(x, y);
  /** Those that come within so many seconds of the world, with what is told of them. */
  function come(rules: Game, seconds: number) {
    const all = go(rules, seconds / TUNING.pace, whole), told = events(all.events, "guest"), bodies = commands(all.commands, "morsel");
    return { told, bodies: told.map(({ id }) => bodies.find((one) => one.id === id)!) };
  }
  const eat = (rules: Game, ids: readonly number[], time: number) => ids.forEach((id) => rules.step(0, [{ kind: "ate", time, id, at: { x: 5, y: 0 }, mass: 0.1 }], whole));
  /** Of somebody whose best run had so many laps and holes. */
  const after = (laps: number, holes: number, seen: readonly string[] = []) => createRules(memory(JSON.stringify({ runs: 9, laps, holes, guests: seen })));

  it("do not come before somebody can throw as high as that, and then one new thing at a time", () => {
    const kinds = (rules: Game) => [...new Set(come(begin(rules).rules, first + 1).told.map(({ what }) => what))];
    expect(kinds(after(pearl.after - 1, 0))).toEqual([]);
    expect(kinds(after(pearl.after, 0))).toEqual(["pearl"]);
    expect(kinds(after(90, 0, ["pearl"]))).toEqual(["pearl"]);
    expect(kinds(after(90, comet.after, ["pearl"]))).toEqual(["comet"]);
    // Somebody who has missed the first one still gets that before the other.
    expect(kinds(after(90, comet.after))).toEqual(["pearl"]);
  });

  it("are new only once on a device, and only the first of a string", () => {
    const keep = memory(JSON.stringify({ runs: 9, laps: 40, holes: 2 })), isNew = (seed: number) => {
      const { rules } = begin(createRules(keep), seed), { told } = come(rules, first + 1);
      rules.step(FRAME, [swallowed(0.9)], null);
      return told.map(({ what, isNew }) => (isNew ? what : ""));
    };
    expect(isNew(1)).toEqual(["pearl", "", "", ""]);
    expect(isNew(2)).toEqual(["comet"]);
    for (let seed = 3; seed < 9; seed++) expect(isNew(seed).join("")).toBe("");
  });

  it("fly farther out than any sweet, so that only a high throw gets them, and are worth more than two", () => {
    const string = come(begin(after(40, 0)).rules, first + 1).bodies, [ice] = come(begin(after(40, 2, ["pearl"])).rules, first + 1).bodies;
    expect(string).toHaveLength(pearl.many);
    string.forEach(({ at, speed, stays }, i) => {
      expect(stays).toBe(true);
      expect(away(at)).toBeCloseTo(pearl.out, 6);
      expect(away(speed)).toBeCloseTo(Math.sqrt(TUNING.hole.pull / pearl.out), 6);
      if (i > 0) expect(away({ x: at.x - string[i - 1]!.at.x, y: at.y - string[i - 1]!.at.y })).toBeCloseTo(pearl.apart, 1);
    });
    expect(pearl.out).toBeGreaterThan(TUNING.sweets.out + TUNING.sweets.more + 0.5);
    for (const much of [ice!.mass, string.reduce((sum, one) => sum + one.mass, 0)]) expect(much).toBeCloseTo(mass, 6);
    expect(mass).toBeGreaterThanOrEqual(2 * TUNING.sweets.mass);
    // By energy and turning it comes as near as it is meant to, and goes back to where it came from.
    const { pull } = TUNING.hole, turning = ice!.at.x * ice!.speed.y - ice!.at.y * ice!.speed.x, half = 1 / (2 / away(ice!.at) - away(ice!.speed) ** 2 / pull), flat = Math.sqrt(1 - turning ** 2 / (pull * half));
    expect(half * (1 - flat)).toBeCloseTo(comet.near, 6);
    expect(half * (1 + flat)).toBeCloseTo(comet.far, 6);
  });

  it("take turns, and the next one comes some time after all of the last one was eaten", () => {
    const { rules } = begin(after(40, 2, ["pearl", "comet"])), seen: string[] = [];
    let { told } = come(rules, first + 1);
    for (let i = 0; i < 5; i++) {
      seen.push(told[0]!.what);
      const ids = told.map(({ id }) => id);
      eat(rules, ids.slice(1), 10 + 20 * i);
      if (ids.length > 1) expect(come(rules, again + 2).told).toEqual([]);
      eat(rules, ids.slice(0, 1), 40 + 60 * i);
      expect(come(rules, again - 1).told).toEqual([]);
      ({ told } = come(rules, 2));
    }
    expect(seen.slice(1).map((what, i) => what !== seen[i])).toEqual([true, true, true, true]);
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

  describe("runs faster while nothing can happen", () => {
    const { out, most, near, looks, after } = TUNING.calm, half: Spot = { x: 20, y: 20 }, played = () => createRules(memory(JSON.stringify({ runs: after })));
    /** How fast it runs when the jelly has been so far out for a while. */
    const pace = (at: number, more: Partial<Flight> = {}, rules = played(), happened: readonly GameEvent[] = [], waits = looks + 0.1) => {
      rules.start(1, half);
      rules.step(FRAME, [], null);
      go(rules, 1, flying(2));
      rules.step(FRAME, happened, flying(2));
      return commands(go(rules, waits, flying(at, more)).commands, "time").at(-1)?.pace ?? TUNING.pace;
    };

    it("the farther out the jelly is, up to a limit, and not near the hole", () => {
      const paces = [1.6, out, 3.5, 4.5, 6].map((at) => pace(at) / TUNING.pace);
      expect(paces.slice(0, 2)).toEqual([1, 1]);
      expect(paces[2]).toBeGreaterThan(1.2);
      expect(paces[3]).toBeGreaterThan(paces[2]!);
      expect(paces[4]).toBeGreaterThan(paces[3]!);
      expect(pace(14) / TUNING.pace).toBeCloseTo(most, 1);
    });

    it("but as always before the end is so near that one can see it", () => {
      expect(pace(5, { left: near })).toBe(TUNING.pace);
      expect(pace(5, { left: near + 0.3 })).toBeLessThan(0.5 * (TUNING.pace + pace(5)));
    });

    it("and for a moment after the jelly has changed, since nobody knows how long that has", () => {
      for (const event of [cut(), { kind: "ate", time: 1, id: 0, at: { x: 3, y: 0 }, mass: 0.3 }, { kind: "past", time: 1, stroke: 1, at: { x: 2, y: 0 }, outer: true }] as const) {
        expect(pace(5, {}, played(), [event], looks - 0.1)).toBe(TUNING.pace);
        expect(pace(5, {}, played(), [event])).toBeGreaterThan(1.5 * TUNING.pace);
      }
    });

    it("and never for somebody who learns", () => {
      for (let runs = 0; runs < after; runs++) expect(pace(5, {}, createRules(memory(JSON.stringify({ runs }))))).toBe(TUNING.pace);
    });
  });

  it("runs as always when it is back, and after the end", () => {
    const { rules } = begin(), last = (list: readonly Command[]) => commands(list, "time").at(-1)?.pace;
    rules.step(FRAME, [], flying(20));
    expect(last(rules.step(FRAME, [], flying(3)).commands)).toBe(TUNING.pace);
    rules.step(FRAME, [], flying(20));
    expect(last(rules.step(FRAME, [swallowed(0.9)], null).commands)).toBe(TUNING.pace);
  });
});

describe("what is remembered", () => {
  it("is the best of all runs, and a record is told once in a run and never in the first", () => {
    const keep = memory(), laps = (many: number) => {
      const { told, rules } = play(keep, Array.from({ length: many }, (_, i) => lap(i + 1)));
      return { records: events(told, "record").filter(({ what }) => what === "laps"), best: rules.memory.laps };
    };
    expect(laps(3)).toEqual({ records: [], best: 3 });
    expect(laps(2)).toEqual({ records: [], best: 3 });
    expect(laps(6)).toEqual({ records: [{ kind: "record", what: "laps", value: 4, before: 3 }], best: 6 });
  });

  it("knows the highest throw, the latest cut, and how far each jelly got", () => {
    const keep = memory(), kiwi = { flavour: "kiwi" }, melon = { flavour: "melon" };
    play(keep, [lap(1), lap(2), lap(3), top(4), cut({ gap: 0, left: 0.1 })], 1, melon);
    play(keep, [lap(1), top(3)], 1, kiwi);
    const { told, rules } = play(keep, [lap(1), lap(2), top(5), cut({ gap: 0, left: 0.04 })], 1, kiwi);
    expect(events(told, "best")).toEqual([{ kind: "best", what: "jelly", value: 2, before: 1, flavour: "kiwi" }, { kind: "best", what: "late", value: 0.04, before: 0.1, flavour: "kiwi" }]);
    expect(events(told, "record")).toEqual([{ kind: "record", what: "throw", value: 5, before: 4 }]);
    expect(rules.memory).toMatchObject({ runs: 3, laps: 3, throw: 5, late: 0.04, jellies: { melon: { laps: 3 }, kiwi: { laps: 2 } } });
  });

  it("keeps the holes of the best run with a jelly beside all of them, and reads what was written before that", () => {
    const keep = memory('{"runs":3,"laps":20,"holes":2,"jellies":{"kiwi":{"laps":20,"holes":3},"melon":{"laps":4,"holes":0}}}'), run = (holes: number) => {
      const { rules } = begin(createRules(keep), 1, { flavour: "kiwi" });
      for (let i = 0; i < holes; i++) {
        rules.step(FRAME, [], flying(2, { laps: TUNING.escape.laps }));
        rules.step(FRAME, [cut({ tail: 0.5, mass: 0.5, high: 99 })], flying(2));
        arrive(rules);
      }
      rules.step(FRAME, [swallowed(0.8)], null);
      return rules.memory.jellies.kiwi;
    };
    expect(createRules(keep).memory.jellies).toEqual({ kiwi: { laps: 20, holes: 3, most: 1 }, melon: { laps: 4, holes: 0, most: 0 } });
    expect(run(3)).toEqual({ laps: 20, holes: 6, most: 3 });
    expect(run(1)).toEqual({ laps: 20, holes: 7, most: 3 });
  });

  it("understands for ever what the first public version has written", () => {
    // Not to be changed: this is how it lies in the browsers of those who have played that one.
    const first = '{"runs":41,"laps":57,"holes":3,"throw":11.25,"late":0.034,"jellies":{"melon":{"laps":57,"holes":4,"most":3},"kiwi":{"laps":12,"holes":0,"most":0},"orange":{"laps":1,"holes":0,"most":0},"dragon":{"laps":2,"holes":0,"most":0},"rainbow":{"laps":3,"holes":0,"most":0},"marble":{"laps":4,"holes":0,"most":0},"galaxy":{"laps":5,"holes":0,"most":0},"mint":{"laps":6,"holes":0,"most":0},"lollipop":{"laps":7,"holes":0,"most":0},"egg":{"laps":8,"holes":0,"most":0},"soda":{"laps":9,"holes":0,"most":0},"duo":{"laps":10,"holes":1,"most":1},"strawberry":{"laps":11,"holes":0,"most":0}},"guests":["pearl","comet"],"day":{"day":"2026-12-24","laps":21,"holes":1}}';
    const keep = memory(first);
    expect(createRules(keep).memory).toEqual(JSON.parse(first));
    // The records of a jelly are kept by its name, so no name may ever go.
    for (const id of Object.keys(JSON.parse(first).jellies)) expect(JELLIES).toContain(id);
    play(keep, [lap(1)], 1, { flavour: "kiwi" });
    expect(createRules(keep).memory).toEqual({ ...JSON.parse(first), runs: 42 });
  });

  it("loses nothing to another tab, nor what a later version has written", () => {
    const keep = memory(), kiwi = { flavour: "kiwi" }, laps = (many: number) => Array.from({ length: many }, (_, i) => lap(i + 1)), slow = createRules(keep);
    // Both pages were opened before anybody had played.
    begin(slow, 1, kiwi);
    play(keep, laps(9), 2, kiwi);
    slow.step(FRAME, [lap(1), swallowed(0.8)], null);
    expect(slow.memory).toMatchObject({ runs: 2, laps: 9, jellies: { kiwi: { laps: 9 } } });
    const later = JSON.parse(keep.text!) as { jellies: Record<string, object> };
    keep.text = JSON.stringify({ ...later, badges: [7], jellies: { ...later.jellies, kiwi: { ...later.jellies.kiwi, stars: 3 } } });
    play(keep, laps(2), 3, kiwi);
    expect(JSON.parse(keep.text)).toMatchObject({ runs: 3, badges: [7], jellies: { kiwi: { laps: 9, stars: 3 } } });
  });

  it("goes on with what it knows when the storage gives nothing back", () => {
    const deaf: Keep = { read: () => null, write() {} }, rules = createRules(deaf);
    for (const many of [3, 1]) {
      begin(rules);
      rules.step(FRAME, [...Array.from({ length: many }, (_, i) => lap(i + 1)), swallowed(0.8)], null);
    }
    expect(rules.memory).toMatchObject({ runs: 2, laps: 3 });
  });

  it("survives a storage that is broken or full of nonsense", () => {
    for (const text of ["{", "null", "[]", "7", '{"laps":"many","runs":-3,"jellies":4,"day":[]}', '{"laps":null,"late":"soon","jellies":{"kiwi":null}}']) {
      expect(createRules(memory(text)).memory).toMatchObject({ runs: 0, laps: 0, holes: 0, throw: 0, late: null, day: null });
    }
  });

  it("measures a cut at the last moment in real seconds, also after the touch", () => {
    const seconds = (more: Partial<Of<GameEvent, "cut">>) => events(begin().rules.step(FRAME, [cut(more)], flying(2)).events, "close").map(({ seconds }) => seconds);
    expect(seconds({ gap: 0.4, left: 0.7 })).toEqual([]);
    expect(seconds({ gap: 0, left: 0.08 })).toEqual([0.08]);
    // Before the touch the time of the world still has to go by, and it runs faster than that of the player.
    const [before] = seconds({ gap: 0.05, left: 0.05 });
    expect(before).toBeCloseTo(0.05 / TUNING.pace + 0.15, 6);
  });
});

describe("the end tells what was nearest, with true numbers", () => {
  const { edge, enough } = TUNING.escape;
  it("a throw that nearly got away, and what it would have taken", () => {
    const { rules } = begin(createRules(memory()));
    rules.step(FRAME, [], flying(2, { mass: 1, gap: 0.05, stretch: 2, laps: TUNING.escape.laps, free: 0.42 }));
    rules.step(FRAME, [cut({ tail: 0.36, mass: 0.64, high: edge - 1.4 })], flying(2));
    const [over] = events(rules.step(FRAME, [swallowed(0.8)], null).events, "run");
    expect(over!.nearest).toEqual({ what: "escape", got: edge - 1.4, goal: edge, gave: 0.36, needs: 0.42 });
  });

  it("one that would have got away with a little more left", () => {
    const { rules } = begin(createRules(memory()));
    rules.step(FRAME, [], flying(2, { mass: 1, gap: 0.05, stretch: 2, laps: TUNING.escape.laps, free: 0.42 }));
    rules.step(FRAME, [cut({ tail: 0.65, mass: enough - 0.05, high: 14 })], flying(2));
    const [over] = events(rules.step(FRAME, [swallowed(0.8)], null).events, "run");
    expect(over!.nearest).toEqual({ what: "size", got: enough - 0.05, goal: enough, gave: 0.65, needs: 0.42 });
  });

  it("a jelly that was one bite too small to try, but not one that was two bites away, and never before the way out was open", () => {
    const { from, laps } = TUNING.escape, nearest = (mass: number, flown = laps) => {
      const { rules } = begin(createRules(memory()));
      rules.step(FRAME, [], flying(3, { mass, laps: flown }));
      return events(rules.step(FRAME, [swallowed(0.8)], null).events, "run")[0]!.nearest;
    };
    expect(nearest(0.8)).toEqual({ what: "size", got: 0.8, goal: from });
    expect(nearest(0.8, laps - 0.5)).toBeNull();
    expect(nearest(from - TUNING.sweets.mass - 0.05)).toBeNull();
    // It could have tried.
    expect(nearest(1)).toBeNull();
  });

  it("nothing of a hole that it has left behind", () => {
    const { rules } = begin(createRules(memory())), open = flying(2, { mass: 1, gap: 0.05, stretch: 2, laps: TUNING.escape.laps, free: 0.42 });
    rules.step(FRAME, [], open);
    rules.step(FRAME, [cut({ tail: 0.36, mass: 0.64, high: edge - 1.4 })], open);
    rules.step(FRAME, [cut({ tail: 0.5, mass: 0.5, high: edge + 2 })], open);
    arrive(rules);
    expect(events(rules.step(FRAME, [swallowed(0.8)], null).events, "run")[0]!.nearest).toBeNull();
  });

  it("how many laps were missing until the way out, around the last hole", () => {
    const { laps } = TUNING.escape, { rules } = begin(createRules(memory())), over = () => events(rules.step(FRAME, [swallowed(0.8)], null).events, "run")[0]!.missing;
    rules.step(FRAME, [lap(1), lap(2), lap(3)], flying(2, { laps: 3.4 }));
    expect(over()).toBe(laps - 3);
    begin(rules);
    rules.step(FRAME, Array.from({ length: laps + 2 }, (_, i) => lap(i + 1)), flying(2, { laps: laps + 2 }));
    rules.step(FRAME, [cut({ tail: 0.5, mass: 0.5, high: edge + 2 })], flying(2));
    arrive(rules);
    rules.step(FRAME, [lap(1)], flying(2, { laps: 1.2 }));
    expect(over()).toBe(laps - 1);
  });

  it("or the best run, when that was within reach, and nothing when all was far away", () => {
    const keep = memory(), laps = (many: number) => Array.from({ length: many }, (_, i) => lap(i + 1));
    expect(play(keep, laps(10)).over.nearest).toBeNull();
    expect(play(keep, laps(9)).over.nearest).toEqual({ what: "laps", got: 9, goal: 11 });
    expect(play(keep, laps(1)).over.nearest).toBeNull();
  });
});

describe("the end tells what really was the cause", () => {
  const { least } = TUNING, danger = (laps: number, mass = 0.8) => flying(1.8, { gap: 0.1, left: 0.1, laps, mass }), stroke = (phase: "start" | "end"): GameEvent => ({ kind: "stroke", time: 1, stroke: 1, phase, at: { x: 0, y: 2 } }), past: GameEvent = { kind: "past", time: 1, stroke: 1, at: { x: 0, y: 2 }, outer: false };
  /** Of a jelly that has been in danger, after these events with the laps at which they happened, when the hole got it or a cut left too little. */
  function cause(happened: readonly (readonly [GameEvent, number])[], last: GameEvent = swallowed(0.8), laps = 5) {
    const { rules } = begin();
    for (const [event, at] of happened) {
      rules.step(FRAME, [], danger(at));
      rules.step(FRAME, [event], danger(at));
    }
    rules.step(FRAME, [], danger(laps));
    const { cause, gave, spare } = events(rules.step(FRAME, [last], null).events, "run")[0]!;
    return { cause, gave, spare };
  }

  it("nobody swiped, or past it, or the swipe was still on its way", () => {
    expect(cause([]).cause).toBe("uncut");
    expect(cause([[stroke("start"), 5], [stroke("end"), 5], [past, 5]]).cause).toBe("missed");
    expect(cause([[stroke("start"), 5]]).cause).toBe("late");
    // A swipe at nothing long before the danger has nothing to do with it.
    const { rules } = begin();
    rules.step(FRAME, [past], flying(3));
    rules.step(FRAME, [], flying(3));
    rules.step(FRAME, [], danger(5));
    expect(events(rules.step(FRAME, [swallowed(0.8)], null).events, "run")[0]!.cause).toBe("uncut");
  });

  it("the last cut gave up too little to throw it, or came too late, and one before that does not count", () => {
    expect(cause([[cut({ tail: 0.1, mass: 0.72 }), 4.7]])).toEqual({ cause: "thin", gave: 0.1, spare: 1 - least / 0.8 });
    expect(cause([[cut({ tail: 0.4, mass: 0.48 }), 4.7]]).cause).toBe("late");
    expect(cause([[cut({ tail: 0.1, mass: 0.72 }), 3.6]]).cause).toBe("uncut");
  });

  it("the last cut left too little where a smaller one would have done, or it was too small for any", () => {
    const burst = (whole: number, tail: number) => cause([], cut({ tail, mass: whole * (1 - tail) }));
    expect(burst(0.5, 0.7)).toEqual({ cause: "deep", gave: 0.7, spare: 1 - least / 0.5 });
    expect(burst(0.24, 0.4).cause).toBe("tiny");
    expect(cause([], swallowed(0.22)).cause).toBe("tiny");
  });

  it("a cut threw it away for good, and could have given up so much for the way out", () => {
    const { rules } = begin();
    rules.step(FRAME, [], danger(5, 1));
    rules.step(FRAME, [cut({ tail: 0.7, mass: 0.3, high: Infinity })], danger(5, 1));
    const [over] = events(rules.step(FRAME, [], flying(TUNING.gone + 1)).events, "run");
    expect(over).toMatchObject({ why: "far", cause: "deep", gave: 0.7 });
    expect(over!.spare).toBeCloseTo(1 - TUNING.escape.enough, 6);
  });
});

describe("while it flies one is told", () => {
  it("how much a cut may give up right now, less the smaller the jelly is", () => {
    const { rules } = begin(), spare = (mass: number) => events(rules.step(FRAME, [], flying(2, { mass })).events, "dare")[0]!.spare;
    expect(spare(1)).toBeCloseTo(1 - TUNING.least, 6);
    expect(spare(2 * TUNING.least)).toBeCloseTo(0.5, 6);
    expect(spare(TUNING.least)).toBe(0);
  });

  it("laps and holes, and the best that rises with them", () => {
    const keep = memory();
    play(keep, [lap(1), lap(2), lap(3)]);
    const { rules, first } = begin(createRules(keep)), told = [first.events, ...[1, 2, 3, 4, 5].map((n) => rules.step(FRAME, [lap(n)], flying(2, { laps: 10 })).events), rules.step(FRAME, [cut({ tail: 0.5, mass: 0.5, high: 99 })], flying(2)).events].map((list) => events(list, "tally"));
    expect(told.map((list) => list.length)).toEqual([1, 1, 1, 1, 1, 1, 1]);
    expect(told.map(([one]) => [one!.laps, one!.best, one!.holes, one!.most])).toEqual([[0, 3, 0, 0], [1, 3, 0, 0], [2, 3, 0, 0], [3, 3, 0, 0], [4, 4, 0, 0], [5, 5, 0, 0], [5, 5, 1, 1]]);
  });
});

describe("the run of a day", () => {
  it("is the same for everybody and different on other days, and so is what comes later and at the next hole", () => {
    const keep = memory();
    /** The clock of the world runs since the page was opened, which nobody else can know. */
    const of = (rules: Game, seed: number, day: string, waits: number, clock: number) => {
      const whole = flying(3, { mass: 1 }), launched = (time: number): GameEvent => ({ kind: "launched", time, at: { x: 0, y: 2.6 }, mass: 1 }), places = (list: readonly Command[]) => commands(list, "morsel").map(({ at }) => at);
      const { first } = begin(rules, seed, { day });
      rules.step(FRAME, [launched(clock)], whole);
      const later = go(rules, waits, whole);
      rules.step(FRAME, [], flying(2, { laps: TUNING.escape.laps }));
      rules.step(FRAME, [cut({ tail: 0.5, mass: 0.5, high: Infinity })], flying(2));
      const next = arrive(rules), [eaten] = commands(next, "morsel");
      rules.step(FRAME, [launched(clock + 60)], whole);
      const meal = rules.step(FRAME, [{ kind: "ate", time: clock + 62, id: eaten!.id, at: eaten!.at, mass: 0.3 }], whole), then = go(rules, 6, whole);
      return { first: first.commands, guests: places(later.commands), next: next.filter(({ kind }) => kind !== "morsel"), sweets: places(next), after: [...places(meal.commands), ...places(then.commands)] };
    };
    for (let i = 0; i < 5; i++) play(keep, [lap(1)], i);
    const day = of(createRules(memory()), 1, "2026-12-24", 5, 3), same = of(createRules(keep), 99, "2026-12-24", 9, 700), other = of(createRules(keep), 1, "2026-12-25", 5, 3);
    for (const list of [day.guests, day.sweets, day.after]) expect(list.length).toBeGreaterThan(0);
    expect(same).toEqual(day);
    for (const key of ["first", "guests", "sweets", "after"] as const) expect(other[key]).not.toEqual(day[key]);
  });

  it("counts once, and whoever misses a day loses nothing", () => {
    const keep = memory(), today = { day: "2026-12-24" };
    expect(play(keep, [lap(1), lap(2)], 1, today).over).toMatchObject({ day: "2026-12-24", counts: true, laps: 2 });
    const again = play(keep, [lap(1), lap(2), lap(3)], 1, today);
    expect(again.over).toMatchObject({ day: "2026-12-24", counts: false, laps: 3 });
    expect(again.rules.memory).toMatchObject({ day: { day: "2026-12-24", laps: 2 }, laps: 3 });
    play(keep, [lap(1)]);
    expect(createRules(keep).memory.day).toEqual({ day: "2026-12-24", laps: 2, holes: 0 });
    expect(play(keep, [lap(1)], 1, { day: "2026-12-29" }).over.counts).toBe(true);
  });

  it("has a twist of its own that one can feel from the first hole on, and never the one of the day before", () => {
    const days = Array.from({ length: 40 }, (_, i) => new Date(Date.UTC(2026, 11, 20 + i)).toISOString().slice(0, 10)), twist = createRules().twist!, plain = begin(createRules(memory())).first.commands;
    days.forEach((day, i) => i > 0 && expect(twist(day)).not.toBe(twist(days[i - 1]!)));
    const [launched] = events([{ kind: "launched", time: 0, at: { x: 0, y: 2.6 }, mass: 1 }], "launched"), whole = flying(3, { mass: 1 }), of = (wanted: ReturnType<typeof twist>) => begin(createRules(memory()), 1, { day: days.find((day) => twist(day) === wanted)! }), hole = (list: readonly Command[]) => commands(list, "hole")[0]!.hole;
    const { first, rules: hungry } = of("hungrier");
    expect(events(first.events, "run")[0]!.twist).toBe("hungrier");
    expect(hole(first.commands).drain).toBeGreaterThan(1.1 * hole(plain).drain);
    expect(events(hungry.step(FRAME, [swallowed(0.8)], null).events, "run")[0]!.twist).toBe("hungrier");
    expect(commands(of("fewer").first.commands, "morsel").length).toBeLessThan(commands(plain, "morsel").length);
    expect(commands(of("faster").first.commands, "time")[0]!.pace).toBeGreaterThan(1.05 * TUNING.pace);
    const near = of("nearer").rules;
    expect(events(near.step(FRAME, [], flying(2, { laps: TUNING.escape.laps / 2 })).events, "escape")[0]!.comes).toBe(1);
    // Both kinds are there at once, and soon again.
    const full = of("guests").rules;
    full.step(FRAME, [launched!], whole);
    const eaten = events(go(full, 2, whole).events, "guest");
    expect(new Set(eaten.map(({ what }) => what)).size).toBe(2);
    full.step(FRAME, eaten.map(({ id }) => ({ kind: "ate", time: 5, id, at: { x: 5, y: 0 }, mass: 0.1 })), whole);
    expect(new Set(events(go(full, 4, whole).events, "guest").map(({ what }) => what)).size).toBe(2);
  });
});

it("tells how near the end is", () => {
  const { rules } = begin(), level = (left: number) => events(rules.step(FRAME, [], flying(2, { left })).events, "dare")[0]!.level;
  expect(level(Infinity)).toBe(0);
  expect(level(0.2)).toBeGreaterThan(0.8);
  expect(level(1)).toBeLessThan(level(0.5));
});

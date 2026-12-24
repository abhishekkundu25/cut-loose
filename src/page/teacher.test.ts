import { describe, expect, it } from "vitest";
import type { Flight, GameEvent, Spot } from "../contract.ts";
import { Teacher } from "./teacher.ts";
import type { Lesson } from "./words.ts";

const FRAME = 1 / 60;
const flight = (mass: number, left = Infinity): Flight => ({ at: { x: 2, y: 0 }, speed: { x: 0, y: 3 }, mass, stretch: 1.2, tip: { x: 1.5, y: 0 }, gap: 0.7, laps: 0.5, left });
const run = (phase: "ready" | "over", more: object = {}): GameEvent => ({ kind: "run", phase, score: 0, best: 0, laps: 0, ...more }), ready = run("ready"), over = run("over");
const cut = (tail = 0.3, mass = 0.6, gap = 0.3): GameEvent => ({ kind: "cut", time: 1, stroke: 1, at: { x: 1, y: 0 }, from: { x: 1, y: 0 }, to: { x: 1, y: 1 }, speed: 5, tail, mass, stretch: 2, gap, left: 0.3, high: 4, before: 2 });
const past = (outer: boolean): GameEvent => ({ kind: "past", time: 1, stroke: 1, at: { x: 1, y: 0 }, outer }), ate = (id = 1): GameEvent => ({ kind: "ate", time: 2, id, at: { x: 1, y: 0 }, mass: 0.3 });
const escape = (near: number, comes: number): GameEvent => ({ kind: "escape", near, least: 1, most: 0.6, comes }), spare = (spare: number): GameEvent => ({ kind: "dare", level: 0, spare });
const escaped: GameEvent = { kind: "escaped", at: { x: 0, y: 0 }, mass: 0.5, holes: 1, laps: 12, flavour: "kiwi", isHome: true };
const arrived: GameEvent = { kind: "arrived", number: 2, change: "hungrier", hunger: 0.2, laps: 12 };

/** Somebody who knows this already, or nothing. */
function open(...known: Lesson[]) {
  const teacher = new Teacher(new Set(known)), guests = new Map<number, Spot>();
  /** So many seconds go by, and these texts stood there, one after the other. */
  const go = (seconds: number, jelly: Flight | null, events: readonly GameEvent[] = []): readonly Lesson[] => {
    const seen: Lesson[] = [];
    for (let time = 0; time < seconds; time += FRAME) {
      teacher.hear(time === 0 ? events : [], jelly, FRAME, (id) => guests.get(id) ?? null);
      if (teacher.says && teacher.says !== seen.at(-1)) seen.push(teacher.says);
    }
    return seen;
  };
  return { teacher, guests, go };
}
const CALM = 20, DANGER = 0.9;

describe("the teacher", () => {
  it("shows how to cut from the beginning, with time for it, until that is done", () => {
    const { teacher, go } = open();
    expect(go(60, flight(0.85), [ready])).toEqual(["cut"]);
    expect([teacher.shows, teacher.slows]).toEqual([true, true]);
    go(FRAME, flight(0.6), [cut()]);
    expect([teacher.says, teacher.shows, teacher.slows]).toEqual([null, false, false]);
  });

  it("shows it again when the end comes near, until there were three good cuts", () => {
    const { teacher, go } = open();
    go(1, flight(0.85), [ready]);
    for (const next of ["again", "again", null]) {
      go(8, flight(0.6), [cut()]);
      go(1, flight(0.6, DANGER));
      expect([teacher.says, teacher.shows, teacher.slows]).toEqual([next, next !== null, next !== null]);
    }
    expect(teacher.known).toContain("cut");
  });

  it("asks for more after a cut that gave up next to nothing, which counts for nothing", () => {
    const { teacher, go } = open();
    go(1, flight(0.85), [ready]);
    for (let i = 0; i < 5; i++) {
      go(1, flight(0.8), [cut(0.05, 0.8)]);
      expect(go(1, flight(0.8, DANGER))).toEqual(["more"]);
    }
    expect(teacher.known).not.toContain("cut");
  });

  it("tells where to go in the first calm moment, and what to eat in the next one, but only one thing in each throw", () => {
    const { teacher, go } = open();
    go(1, flight(0.85), [ready]);
    expect(go(CALM, flight(0.6), [cut()])).toEqual(["hold"]);
    expect(go(CALM, flight(0.5), [cut()])).toEqual(["eat"]);
    expect(go(CALM, flight(0.5), [cut()])).toEqual([]);
    expect(teacher.known).not.toContain("eat");
    go(1, flight(0.8), [ate()]);
    expect(teacher.known).toContain("eat");
  });

  it("is quiet for a while after a cut, and in the danger to whoever can cut", () => {
    const { go } = open("cut");
    go(1, flight(0.85), [ready]);
    expect(go(1, flight(0.6), [cut()])).toEqual([]);
    expect(go(1, flight(0.6))).toEqual(["hold"]);
    expect(go(2, flight(0.6, DANGER)).slice(1)).toEqual([]);
    // Nobody can read it in what is left.
    expect(go(2, flight(0.6, 2.5), [cut()])).toEqual([]);
  });

  it("says it again when there was no time to read it, but nothing for ever", () => {
    const { go } = open("cut", "eat");
    go(1, flight(0.85), [ready]);
    go(2, flight(0.6), [cut()]);
    go(1, flight(0.6, DANGER));
    expect(go(CALM, flight(0.6), [cut()])).toEqual(["hold"]);
    const runs = [1, 2, 3, 4].map(() => (go(1, flight(0.85), [over, ready]), go(CALM, flight(0.6), [cut()]).length));
    expect(runs).toEqual([1, 0, 0, 0]);
  });

  it("tells at the tenth lap how much the jelly has to eat, and when it is large enough to wait for gold, also in the danger", () => {
    const { teacher, go } = open("cut", "eat");
    go(1, flight(0.85), [ready]);
    go(CALM, flight(0.6), [cut()]);
    expect(go(4, flight(0.5), [cut(), escape(0, 1)])).toEqual(["grow"]);
    expect(teacher.many).toBe(2);
    go(1, flight(0.84), [ate()]);
    expect([teacher.says, teacher.many]).toEqual(["grow", 1]);
    expect(go(2, flight(1.1), [ate(), escape(0.2, 1)])).toEqual(["free"]);
    expect(go(1, flight(1.1, DANGER))).toEqual(["free"]);
    expect([teacher.shows, teacher.slows]).toEqual([false, true]);
    // With every throw, as long as nobody has ever got away.
    expect(go(CALM, flight(0.7), [cut(), escape(0, 1)])).toEqual(["grow"]);
    expect(go(CALM, flight(0.7), [cut(), escape(0, 1)])).toEqual(["grow"]);
    expect(go(3, flight(0.6), [escaped])).toEqual([]);
    expect(go(CALM, flight(1), [arrived])).toEqual(["hungrier"]);
    expect(go(CALM, flight(1.1), [cut(), escape(0.2, 1)])).toEqual([]);
  });

  it("tells at once what it means that the next hole has come, and slows time down when there is little of it", () => {
    const { teacher, go } = open("cut", "eat");
    go(1, flight(0.85), [ready]);
    expect(go(CALM, flight(0.6, 2.7), [cut()])).toEqual([]);
    expect(go(3, flight(0.6, 2.6), [escape(0, 1)])).toEqual(["grow"]);
    expect(teacher.slows).toBe(true);
    // Later there is always time after the next cut.
    go(1, flight(0.6, DANGER));
    expect(go(CALM, flight(0.6, 2.6), [cut()])).toEqual([]);
    expect(go(1, flight(0.6))).toEqual(["grow"]);
    expect(teacher.slows).toBe(false);
  });

  it("never tells anybody to wait for gold before there can be any", () => {
    const { go } = open("cut", "hold", "eat");
    expect([0.7, 0.9, 1, 1.2].flatMap((mass) => go(CALM, flight(mass), [ready, cut(), escape(0, 0.9)]))).toEqual([]);
  });

  it("tells once in a run to mind the red line, when it is there and the jelly comes down, until that was done", () => {
    const { teacher, go } = open("cut", "hold", "eat");
    go(1, flight(0.85), [ready]);
    expect(go(1, flight(0.9, 1), [spare(0.77)])).toEqual([]);
    expect(go(CALM, flight(0.3), [cut(0.4, 0.3), spare(0.33)])).toEqual([]);
    expect(go(1, flight(0.3, 1))).toEqual(["limit"]);
    expect([teacher.shows, teacher.slows]).toEqual([false, true]);
    // It bursts, so nothing was learned.
    go(1, flight(0.1, 1), [cut(0.5, 0.1), over]);
    expect(teacher.known).not.toContain("limit");
    go(1, flight(0.3, 1), [ready, spare(0.33)]);
    go(1, flight(0.25), [cut(0.2, 0.24), spare(0.2)]);
    expect(teacher.known).toContain("limit");
    expect(go(1, flight(0.25, 1))).toEqual([]);
  });

  it("shows the line again to somebody who has not got far and has lost the jelly by a thin cut", () => {
    const { teacher, go } = open("cut", "hold", "eat"), lost = (best: number) => (go(1, flight(0.85), [ready, { kind: "tally", laps: 0, holes: 0, best, most: 0 }]), go(1, null, [run("over", { cause: "thin" })]), go(1, flight(0.85), [ready]), go(1, flight(0.85, DANGER)));
    expect(lost(4)).toEqual(["cut"]);
    go(1, flight(0.6), [cut()]);
    expect(teacher.known).toContain("cut");
    expect(lost(12)).toEqual([]);
  });

  it("sends somebody who cut too deep beside the line back to it, and knows whether there was a red one", () => {
    const { teacher, go } = open(), ends = () => (go(1, flight(0.4, DANGER), [ready, cut(), spare(0.4)]), go(FRAME, flight(0.1, DANGER), [cut(0.7, 0.1), run("over", { cause: "deep" })]), [teacher.missed, teacher.hasLimit]);
    expect(ends()).toEqual(["cut", false]);
    teacher.known.add("cut");
    expect(ends()).toEqual([null, true]);
    go(1, flight(0.85), [ready]);
    expect(teacher.hasLimit).toBe(false);
  });

  it("asks somebody who can fly to wait longer and to give up less, until that is done three times in a run", () => {
    const { teacher, go } = open("cut", "hold", "eat"), tally: GameEvent = { kind: "tally", laps: 0, holes: 0, best: 12, most: 0 };
    go(1, flight(0.85), [ready, tally]);
    expect(go(CALM, flight(0.6), [cut(0.25, 0.6, 0.3)])).toEqual([]);
    expect(go(CALM, flight(0.6), [cut(0.4, 0.6, 0.05)])).toEqual([]);
    expect(go(CALM, flight(0.6), [cut(0.4, 0.6, 0.4)])).toEqual(["thrift"]);
    for (let i = 0; i < 3; i++) go(1, flight(0.6), [cut(0.25, 0.6, 0.05)]);
    expect(teacher.known).toContain("thrift");
  });

  it("speaks of a guest only to somebody who can eat, and only while it is there and can be reached", () => {
    const comet: GameEvent = { kind: "guest", id: 7, what: "comet", isNew: true }, { teacher, guests, go } = open("cut", "hold");
    guests.set(7, { x: 8, y: 0 });
    go(1, flight(0.85), [ready, comet]);
    expect(go(CALM, flight(0.8), [cut()])).toEqual(["eat"]);
    go(1, flight(0.8), [ate()]);
    expect(go(CALM, flight(0.8), [cut()])).toEqual([]);
    guests.set(7, { x: 4, y: 0 });
    expect(go(CALM, flight(0.3), [cut()])).toEqual([]);
    expect(go(CALM, flight(0.8), [cut()])).toEqual(["comet"]);
    go(1, flight(0.8), [ate(7)]);
    expect(teacher.known).toContain("comet");
  });

  it("tells at the start of a day's run what it has of its own, and how many laps it takes", () => {
    const { teacher, go } = open("cut", "hold", "eat");
    expect(go(2, flight(0.85), [run("ready", { day: "2026-12-24", twist: "guests" })])).toEqual(["guests"]);
    expect(go(2, flight(0.85), [run("ready", { day: "2026-12-25", twist: "nearer" })])).toEqual(["hold"]);
    expect(teacher.many).toBe(5);
    go(2, flight(0.85), [ready]);
    expect(teacher.says).toBe(null);
  });

  it("says each time that the wrong side was cut off, and never when a swipe only went past", () => {
    const { teacher, go } = open("cut", "hold", "eat");
    expect(go(1, flight(0.8), [ready, past(false)])).toEqual([]);
    for (let i = 0; i < 2; i++) {
      expect(go(1, flight(0.8), [past(true)])).toEqual(["inner"]);
      expect(teacher.shows).toBe(true);
      expect(go(1, flight(0.8), [cut()])).toEqual([]);
    }
  });

  it("says nothing after the end, but tells what was not done", () => {
    const { teacher, go } = open();
    const endsAfter = (...events: readonly GameEvent[]) => {
      go(1, flight(0.8, DANGER), [ready]);
      for (const event of events) go(1, flight(0.8, DANGER), [event]);
      expect(go(1, flight(0.8, DANGER), [over])).toEqual([]);
      expect(teacher.slows).toBe(false);
      return teacher.missed;
    };
    expect([endsAfter(), endsAfter(cut()), endsAfter(cut(), past(true))]).toEqual(["cut", null, "inner"]);
  });
});

import { describe, expect, it } from "vitest";
import type { Flight, GameEvent } from "../contract.ts";
import { Teacher } from "./teacher.ts";
import type { Lesson } from "./words.ts";

const flight = (mass: number): Flight => ({ at: { x: 2, y: 0 }, speed: { x: 0, y: 3 }, mass, stretch: 1.2, tip: { x: 1.5, y: 0 }, gap: 0.7, laps: 0.5, left: Infinity });
const ready: GameEvent = { kind: "run", phase: "ready", score: 0, best: 0, laps: 0 }, over: GameEvent = { ...ready, phase: "over", why: "late" };
const cut = { kind: "cut", time: 1, stroke: 1, at: { x: 1, y: 0 }, from: { x: 1, y: 0 }, to: { x: 1, y: 1 }, speed: 5, tail: 0.4, mass: 0.5, stretch: 2, gap: 0.2, left: 0.3, high: 4, before: 2 } as const;
const past = (outer: boolean): GameEvent => ({ kind: "past", time: 1, stroke: 1, at: { x: 1, y: 0 }, outer }), ate: GameEvent = { kind: "ate", time: 2, id: 1, at: { x: 1, y: 0 }, mass: 0.3 };

const escape = (near: number, comes: number): GameEvent => ({ kind: "escape", near, least: 1, most: 0.6, comes });

describe("the lessons", () => {
  it("begin with the cut, and go on to eating, to the laps until the next hole has come, and to getting there", () => {
    const teacher = new Teacher(new Set());
    teacher.hear([ready, escape(0, 0)], flight(0.8), 0);
    expect(teacher.lesson).toBe("cut");
    teacher.hear([], flight(0.8), 60);
    expect(teacher.lesson).toBe("cut");
    teacher.hear([cut], flight(0.5), 0.1);
    expect(teacher.lesson).toBe("eat");
    teacher.hear([ate], flight(0.85), 0.1);
    expect(teacher.lesson).toBe("hold");
    teacher.hear([], flight(1), 6);
    expect(teacher.lesson).toBe(null);
    // The next hole has come, but the jelly is too small for that. Then it has eaten.
    teacher.hear([escape(0, 1)], flight(0.8), 0.1);
    expect(teacher.lesson).toBe("grow");
    teacher.hear([escape(0.2, 1)], flight(1), 6);
    expect(teacher.lesson).toBe("free");
    teacher.hear([], flight(1), 6);
    expect(teacher.lesson).toBe(null);
  });

  it("never tell somebody to wait for gold before there can be any", () => {
    const teacher = new Teacher(new Set<Lesson>(["cut", "inner", "eat", "hold"]));
    for (const mass of [0.7, 0.9, 1, 1.2]) {
      teacher.hear([ready, cut, escape(0, 0.9)], flight(mass), 0.1);
      expect(teacher.lesson).toBe(null);
    }
  });

  it("are over for good when they are done", () => {
    const known = new Set<Lesson>(), teacher = new Teacher(known);
    teacher.hear([ready, cut, ate, { kind: "escaped", at: { x: 0, y: 0 }, mass: 0.5, holes: 1, laps: 2, flavour: "kiwi", isHome: true }], null, 0);
    expect(known).toEqual(new Set(["cut", "inner", "eat", "hold", "grow", "free"]));
    const later = new Teacher(known);
    for (const comes of [0, 1]) for (const mass of [0.8, 0.4, 1.1]) later.hear([ready, cut, escape(comes && 0.3, comes)], flight(mass), 0.1);
    expect(later.lesson).toBe(null);
  });

  it("come back for each cut on the wrong side, and never for one that only went past", () => {
    const teacher = new Teacher(new Set<Lesson>(["cut", "inner", "eat", "hold", "grow", "free"]));
    teacher.hear([ready, past(false)], flight(0.8), 0.1);
    expect(teacher.lesson).toBe(null);
    for (let i = 0; i < 2; i++) {
      teacher.hear([past(true)], flight(0.8), 0.1);
      expect(teacher.lesson).toBe("inner");
      teacher.hear([cut], flight(0.8), 0.1);
      expect(teacher.lesson).toBe(null);
    }
  });

  it("say nothing after the end, but tell what was not done", () => {
    const teacher = new Teacher(new Set());
    teacher.hear([ready, over], null, 0.1);
    expect([teacher.lesson, teacher.missed]).toEqual([null, "cut"]);
    teacher.hear([ready, cut, over], null, 0.1);
    expect(teacher.missed).toBe(null);
    teacher.hear([ready, cut, past(true), over], null, 0.1);
    expect(teacher.missed).toBe("inner");
  });
});

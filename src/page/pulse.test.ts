import { describe, expect, it } from "vitest";
import type { GameEvent } from "../contract.ts";
import { Pulse } from "./pulse.ts";

const cut = (left: number): GameEvent => ({ kind: "cut", time: 1, stroke: 1, at: { x: 1, y: 0 }, from: { x: 1, y: 0 }, to: { x: 1, y: 1 }, speed: 5, tail: 0.3, mass: 0.7, stretch: 2, gap: 0.2, left, high: 4, before: 2 });

describe("what the hand feels", () => {
  it("is a harder tick the later a cut comes", () => {
    const early = new Pulse().hear([cut(2)], 0.016), late = new Pulse().hear([cut(0.05)], 0.016);
    expect(late).toBeGreaterThan(early as number);
  });

  it("is a heart that beats faster when it gets close, and none while it is not", () => {
    const beats = (level: number) => {
      const pulse = new Pulse();
      pulse.hear([{ kind: "dare", level }], 0);
      return Array.from({ length: 300 }, () => pulse.hear([], 1 / 60)).filter(Boolean).length;
    };
    expect(beats(0.2)).toBe(0);
    expect(beats(0.6)).toBeGreaterThan(4);
    expect(beats(1)).toBeGreaterThan(beats(0.6) + 3);
  });
});

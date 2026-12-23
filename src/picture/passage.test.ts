import { describe, expect, it } from "vitest";
import { momentAt, type Moment } from "./passage.ts";

const RIM = 0.8, FAR = { x: 4.2, y: -2.2, rim: 0.1 }, LANDS = { x: 0, y: 2.9 }, STEPS = 400;
const all = Array.from({ length: STEPS + 1 }, (_, i) => momentAt(i / STEPS, RIM, FAR, LANDS));
/** Where the next hole is and how far it reaches, whichever of the two it is by now. */
const nextOf = ({ hole, far, isThere }: Moment) => (isThere ? { x: hole.x, y: hole.y, rim: hole.size * RIM } : far);

describe("the way to the next hole", () => {
  it("begins as if nothing had happened, and ends as if one had always been there", () => {
    const first = all[0]!, last = all.at(-1)!;
    expect(first.hole).toEqual({ x: -0, y: 0, size: 1 });
    expect(first.far).toEqual({ x: FAR.x, y: FAR.y, rim: FAR.rim });
    expect(first.jelly.much).toBe(0);
    expect(first.speed).toBe(0);
    expect(last.hole.size).toBeCloseTo(1);
    expect(Math.hypot(last.hole.x, last.hole.y)).toBeCloseTo(0);
    expect(Math.hypot(last.jelly.x - LANDS.x, last.jelly.y - LANDS.y)).toBeCloseTo(0);
    expect([last.jelly.size, last.jelly.much]).toEqual([1, 1]);
    expect(last.speed).toBeCloseTo(0);
  });

  it("never jumps", () => {
    for (let i = 1; i <= STEPS; i++) {
      const a = nextOf(all[i - 1]!), b = nextOf(all[i]!), { jelly, speed } = all[i]!, before = all[i - 1]!;
      expect(Math.hypot(b.x - a.x, b.y - a.y)).toBeLessThan(0.05);
      expect(b.rim / a.rim).toBeLessThan(1.04);
      expect(Math.hypot(jelly.x - before.jelly.x, jelly.y - before.jelly.y, jelly.size - before.jelly.size)).toBeLessThan(0.05);
      expect(Math.abs(speed - before.speed)).toBeLessThan(0.05);
    }
  });

  it("has the old hole out of sight before the next one takes its place, and a quiet moment between", () => {
    const turns = all.findIndex(({ isThere }) => isThere);
    expect(all[turns - 1]!.hole.size).toBe(0);
    expect(all.some(({ hole, speed, far }) => hole.size === 0 && speed < 0.05 && far.rim < 2 * FAR.rim)).toBe(true);
  });
});

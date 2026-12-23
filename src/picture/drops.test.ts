import { describe, expect, it } from "vitest";
import type { Hole } from "../contract.ts";
import { NUMBERS } from "../render/overlay.ts";
import { Drop, Drops, MOST } from "./drops.ts";

const HOLE: Hole = { rim: 0.8, pull: 52, drain: 0 };
const bead = (x: number, vy: number, life = 100) => ({ kind: Drop.Bead, at: { x, y: 0 }, speed: { x: 0, y: vy }, size: 0.02, life, color: [1, 0, 0] as const });
const far = ({ data }: Drops, k = 0) => Math.hypot(data[NUMBERS * k]!, data[NUMBERS * k + 1]!);

describe("drops around the hole", () => {
  it("fly on orbits: one that is fast enough goes around and stays as far away", () => {
    const drops = new Drops();
    drops.add(bead(2, Math.sqrt(HOLE.pull / 2)));
    for (let i = 0; i < 600; i++) {
      drops.step(1 / 60, HOLE);
      expect(far(drops)).toBeCloseTo(2, 1);
    }
  });

  it("wind into the hole through its gas, and are gone there", () => {
    const drops = new Drops();
    drops.add(bead(2, Math.sqrt(HOLE.pull / 2)));
    let eaten = 0, before = 2;
    for (let i = 0; i < 1200 && drops.count; i++) {
      eaten += drops.step(1 / 60, { ...HOLE, drain: 1.33, thins: 5 });
      if (drops.count && i % 60 === 0) {
        expect(far(drops)).toBeLessThanOrEqual(before + 0.05);
        before = far(drops);
      }
    }
    expect(eaten).toBe(1);
    expect(drops.count).toBe(0);
  });

  it("go when their life is over, and the oldest go when there are too many", () => {
    const drops = new Drops();
    drops.add(bead(3, 4, 0.5));
    for (let i = 0; i < 40; i++) drops.step(1 / 60, HOLE);
    expect(drops.count).toBe(0);
    for (let i = 0; i <= MOST; i++) drops.add(bead(2 + i / MOST, 4));
    expect(drops.count).toBe(MOST);
    expect(far(drops)).toBeCloseTo(2 + 1 / MOST, 5);
  });
});

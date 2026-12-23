import { describe, expect, it } from "vitest";
import type { Hole } from "../contract.ts";
import { LINKS } from "../render/overlay.ts";
import { Thread } from "./thread.ts";

const HOLE: Hole = { rim: 0.8, pull: 52, drain: 1.33, thins: 5 };

describe("the thread at the end", () => {
  it("is wound up around the rim within a second and a half, and never goes in or away", () => {
    const thread = new Thread();
    thread.begin({ x: 0.8, y: 0 }, { x: 1.4, y: 0.1 }, { x: -0.5, y: 5.2 }, 0.2, HOLE);
    let wound = 0, longest = 0;
    for (let i = 0; i < 90; i++) {
      wound = thread.step(1 / 60, HOLE);
      let long = 0;
      for (let k = 0; k < LINKS; k++) {
        const x = thread.points[4 * k]!, y = thread.points[4 * k + 1]!;
        expect(Math.hypot(x, y)).toBeGreaterThan(HOLE.rim);
        expect(Math.hypot(x, y)).toBeLessThan(3);
        if (k) long += Math.hypot(x - thread.points[4 * k - 4]!, y - thread.points[4 * k - 3]!);
      }
      longest = Math.max(longest, long);
    }
    expect(wound).toBeCloseTo(1);
    // More than half around it, though the jelly was only a metre long.
    expect(longest).toBeGreaterThan(Math.PI * HOLE.rim);
  });
});

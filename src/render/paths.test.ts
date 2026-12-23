import { describe, expect, it } from "vitest";
import { pathOf, SHADOW } from "./paths.ts";

/** How much the light is bent on its whole way: how far it gets around the hole, less half a turn. */
function bendOf(aim: number): number {
  const count = 4001, turn = 3 * Math.PI, path = pathOf(aim, count, turn);
  let last = 0;
  path.forEach((u, i) => u > 0 && (last = i));
  return (last * turn) / (count - 1) - Math.PI;
}

describe("light around a black hole", () => {
  it("is bent as Einstein says when it goes by far away", () => {
    // 4 / aim, and the next term of the series.
    for (const aim of [100, 300]) expect(bendOf(aim)).toBeCloseTo(4 / aim + (15 * Math.PI) / 4 / aim ** 2, 2);
  });

  it("falls in when it aims nearer than the shadow, and else comes out again", () => {
    expect(pathOf(SHADOW * 0.99, 2000, 4 * Math.PI).at(-1)).toBe(1);
    expect(pathOf(SHADOW * 1.01, 2000, 4 * Math.PI).at(-1)).toBe(0);
  });

  it("goes straight where there is hardly any pull", () => {
    const aim = 1000, count = 181, path = pathOf(aim, count, Math.PI);
    for (const degrees of [30, 90, 150]) expect(1 / path[degrees]! / (aim / Math.sin((degrees * Math.PI) / 180))).toBeCloseTo(1, 1);
  });

  it("comes as near as a formula says", () => {
    // For the nearest point r of a path, aim² = r³ / (r - 2).
    for (const near of [4, 8, 20]) expect(1 / Math.max(...pathOf(Math.sqrt(near ** 3 / (near - 2)), 2000, 2 * Math.PI))).toBeCloseTo(near, 1);
  });
});

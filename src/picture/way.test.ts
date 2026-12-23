import { describe, expect, it } from "vitest";
import type { Hole, Spot } from "../contract.ts";
import { orbitOf } from "../world/orbit.ts";
import { wayOut } from "./way.ts";

const HOLE: Hole = { rim: 0.4, pull: 20, drain: 0 }, MANY = 60;
const farOf = ({ x, y }: Spot): number => Math.hypot(x, y);

function wayOf(hole: Hole, at: Spot, speed: Spot, high: number, most = 50): Spot[] {
  const out = new Float32Array(2 * MANY), many = wayOut(hole, at, speed, high, most, out);
  return Array.from({ length: many }, (_, i) => ({ x: out[2 * i]!, y: out[2 * i + 1]! }));
}
/** Where a point has been that flies until it turns, in steps so small that nobody could tell it from an exact one. */
function fly({ pull, drain }: Hole, { x, y }: Spot, { x: vx, y: vy }: Spot): Spot[] {
  const dt = 2e-4, been: Spot[] = [{ x, y }];
  for (let rises = false; been.length < 1e5; ) {
    const falls = (-pull * dt) / Math.hypot(x, y) ** 3;
    vx += falls * x - drain * dt * vx, vy += falls * y - drain * dt * vy;
    x += dt * vx, y += dt * vy;
    been.push({ x, y });
    const isUp = x * vx + y * vy > 0;
    if (rises && !isUp) break;
    rises ||= isUp;
  }
  return been;
}

describe("the way of a throw", () => {
  for (const [name, at, speed, drain] of [
    ["just thrown, around with the clock", { x: 0, y: 1.6 }, { x: 4.1, y: 0 }, 0],
    ["on its way out, against the clock", { x: 1.2, y: -1.1 }, { x: 3.1, y: 2.4 }, 0],
    ["still sinking a little, as jelly does right after a cut", { x: -0.9, y: 1.3 }, { x: 3.5, y: 1.4 }, 0],
    ["through gas that slows it down", { x: 0, y: 1.6 }, { x: 4.2, y: 0.4 }, 0.05],
  ] as const) it(`goes where a point flies: ${name}`, () => {
    const hole = { ...HOLE, drain }, been = fly(hole, at, speed), high = farOf(been.at(-1)!), way = wayOf(hole, at, speed, high);
    if (drain === 0) expect(high).toBeCloseTo(orbitOf(HOLE.pull, at, speed).high, 2);
    expect(farOf({ x: way[0]!.x - at.x, y: way[0]!.y - at.y })).toBeLessThan(1e-5);
    expect(farOf(way.at(-1)!)).toBeCloseTo(high, 1);
    // Within two pixels of the page. The last one can lie a step behind the top.
    way.forEach((place, i) => expect(Math.min(...been.map(({ x, y }) => Math.hypot(x - place.x, y - place.y)))).toBeLessThan(i < MANY - 1 ? 0.02 : 0.1));
  });

  it("ends as high as the world says, when the hole pulls harder on the jelly than on a point", () => {
    const at = { x: 0, y: 1.6 }, speed = { x: 4.3, y: 0.3 }, point = orbitOf(HOLE.pull, at, speed).high;
    for (const high of [0.9 * point, 0.7 * point, 0.5 * point]) expect(farOf(wayOf(HOLE, at, speed, high).at(-1)!)).toBeCloseTo(high, 1);
  });

  it("ends where it leaves what anybody can see", () => {
    for (const high of [9, Infinity]) {
      const way = wayOf(HOLE, { x: 0, y: 1.6 }, { x: 4.9, y: 0 }, high, 5);
      expect(way.length).toBeGreaterThan(20);
      expect(farOf(way.at(-1)!)).toBeCloseTo(5, 0);
    }
  });

  it("is none for something that falls straight in", () => {
    expect(wayOf(HOLE, { x: 0, y: 2 }, { x: 0, y: -3 }, 2)).toHaveLength(0);
  });
});

import { describe, expect, it } from "vitest";
import type { Spot } from "../contract.ts";
import { orbitOf } from "../world/orbit.ts";
import { wayOut } from "./way.ts";

const PULL = 20;
/** Lets a point fly for so many seconds, in steps so small that nobody could tell it from an exact one. */
function fly({ x, y }: Spot, { x: vx, y: vy }: Spot, until: (at: Spot, time: number) => boolean): Spot[] {
  const dt = 1e-4, been: Spot[] = [];
  for (let time = 0; time < 60 && !until({ x, y }, time); time += dt) {
    const pull = (-PULL * dt) / Math.hypot(x, y) ** 3;
    vx += pull * x, vy += pull * y;
    x += dt * vx, y += dt * vy;
    been.push({ x, y });
  }
  return been;
}
const placesOf = (way: Float32Array, many: number): Spot[] => Array.from({ length: many }, (_, i) => ({ x: way[2 * i]!, y: way[2 * i + 1]! }));

describe("the way of a throw", () => {
  for (const [name, at, speed] of [
    ["just thrown, around with the clock", { x: 0, y: 1.6 }, { x: 4.1, y: 0 }],
    ["on its way out, against the clock", { x: 1.2, y: -1.1 }, { x: 3.1, y: 2.4 }],
    ["still sinking a little, as jelly does right after a cut", { x: -0.9, y: 1.3 }, { x: 3.5, y: 1.4 }],
  ] as const) it(`goes where a point flies: ${name}`, () => {
    const way = new Float32Array(2 * 60), many = wayOut(PULL, at, speed, 50, way), places = placesOf(way, many);
    expect(many).toBe(60);
    expect(places[0]!.x).toBeCloseTo(at.x, 5);
    expect(places[0]!.y).toBeCloseTo(at.y, 5);
    const top = places.at(-1)!, { high } = orbitOf(PULL, at, speed);
    expect(Math.hypot(top.x, top.y)).toBeCloseTo(high, 3);
    const been = fly(at, speed, ({ x, y }) => Math.hypot(x - top.x, y - top.y) < 2e-3);
    for (const place of places) expect(Math.min(...been.map(({ x, y }) => Math.hypot(x - place.x, y - place.y)), Math.hypot(at.x - place.x, at.y - place.y))).toBeLessThan(4e-3);
  });

  it("ends where it leaves what anybody can see", () => {
    const way = new Float32Array(2 * 60), many = wayOut(PULL, { x: 0, y: 1.6 }, { x: 4.8, y: 0 }, 5, way);
    expect(many).toBeGreaterThan(2);
    expect(many).toBeLessThan(60);
    for (const { x, y } of placesOf(way, many)) expect(Math.hypot(x, y)).toBeLessThanOrEqual(5.001);
  });

  it("is none for something that falls straight in", () => {
    expect(wayOut(PULL, { x: 0, y: 2 }, { x: 0, y: -3 }, 5, new Float32Array(20))).toBe(0);
  });
});

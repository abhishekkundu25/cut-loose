import { describe, expect, it } from "vitest";
import type { Hole, Spot } from "../contract.ts";
import { wayOut } from "./way.ts";

const HOLE: Hole = { rim: 0.4, pull: 20, drain: 0 }, MANY = 60;
const farOf = ({ x, y }: Spot): number => Math.hypot(x, y);
/** The farthest point of an orbit when nothing but the pull moves something, by its energy and its spin. */
function highOf({ pull }: Hole, { x, y }: Spot, { x: vx, y: vy }: Spot): number {
  const energy = (vx * vx + vy * vy) / 2 - pull / Math.hypot(x, y), spin = x * vy - y * vx;
  return (-pull / (2 * energy)) * (1 + Math.sqrt(1 + (2 * energy * spin * spin) / (pull * pull)));
}

function wayOf(hole: Hole, at: Spot, speed: Spot, high: number, most = 50): Spot[] {
  const out = new Float32Array(2 * MANY), { many } = wayOut(hole, at, speed, high, most, out);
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
    if (drain === 0) expect(high).toBeCloseTo(highOf(HOLE, at, speed), 2);
    expect(farOf({ x: way[0]!.x - at.x, y: way[0]!.y - at.y })).toBeLessThan(1e-5);
    expect(farOf(way.at(-1)!)).toBeCloseTo(high, 1);
    // Within two pixels of the page. The last one can lie a step behind the top.
    way.forEach((place, i) => expect(Math.min(...been.map(({ x, y }) => Math.hypot(x - place.x, y - place.y)))).toBeLessThan(i < MANY - 1 ? 0.02 : 0.1));
  });

  it("ends as high as the world says, when the hole pulls harder on the jelly than on a point", () => {
    const at = { x: 0, y: 1.6 }, speed = { x: 4.3, y: 0.3 }, point = highOf(HOLE, at, speed);
    for (const high of [0.9 * point, 0.7 * point, 0.5 * point]) expect(farOf(wayOf(HOLE, at, speed, high).at(-1)!)).toBeCloseTo(high, 1);
  });

  it("ends where it leaves what anybody can see", () => {
    for (const high of [9, Infinity]) {
      const way = wayOf(HOLE, { x: 0, y: 1.6 }, { x: 4.9, y: 0 }, high, 5);
      expect(way.length).toBeGreaterThan(20);
      expect(farOf(way.at(-1)!)).toBeCloseTo(5, 0);
    }
  });

  it("is none for a throw that does not come out of it", () => {
    for (const high of [1.5, 1.61]) expect(wayOf(HOLE, { x: 0, y: 1.6 }, { x: 3.2, y: 0.4 }, high)).toHaveLength(0);
  });

  it("is none for something that falls straight in", () => {
    expect(wayOf(HOLE, { x: 0, y: 2 }, { x: 0, y: -3 }, 2)).toHaveLength(0);
  });

  it("has nothing to show for a jelly that sinks again, a little below its top, and not the whole next lap", () => {
    const out = new Float32Array(200), hole: Hole = { rim: 0.8, pull: 52, drain: 0.36, thins: 3 }, round = Math.sqrt(hole.pull / 3.2);
    for (const up of [0.02, 0, -0.05, -0.3]) {
      const { many } = wayOut(hole, { x: 3.2, y: 0 }, { x: up, y: 0.8 * round }, 3.32, 30, out);
      let around = 0;
      for (let i = 2; i < 2 * many; i += 2) around += Math.abs(Math.atan2(out[i - 2]! * out[i + 1]! - out[i - 1]! * out[i]!, out[i - 2]! * out[i]! + out[i - 1]! * out[i + 1]!));
      expect(around).toBeLessThan(1.6);
    }
  });
});

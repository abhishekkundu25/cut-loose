import { describe, expect, it } from "vitest";
import { markOf } from "./mark.ts";

const HALF = { x: 4.5, y: 9.74 }, at = (x: number, y: number) => markOf({ x, y }, HALF, 390, 844);

describe("the mark for a jelly that has left the picture", () => {
  it("is not there while one sees the middle of the jelly", () => {
    expect(at(0, 2)).toBeNull();
    expect(at(4.4, -9)).toBeNull();
  });

  it("stands at the edge as high as the jelly is, and points to it", () => {
    const right = at(5.5, 0)!, left = at(-5.5, 3)!;
    expect(right.x).toBe(370);
    expect(right.y).toBeCloseTo(422);
    expect(right.turn).toBeCloseTo(0);
    expect(left.x).toBe(20);
    expect(left.y).toBeCloseTo(422 - (3 * 422) / 9.74);
    expect(Math.abs(left.turn)).toBeCloseTo(Math.PI);
    // Down on the page is up in the world the other way round.
    expect(at(0, 11)!.turn).toBeCloseTo(-Math.PI / 2);
  });

  it("gets smaller the farther away the jelly is", () => expect(at(7, 0)!.size).toBeLessThan(at(5, 0)!.size));
});

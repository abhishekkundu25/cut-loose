import { describe, expect, it } from "vitest";
import { cropAt } from "./photo.ts";

const HALF = { x: 5.5, y: 3.4 };

describe("the part of the picture that is sent", () => {
  it("has the form of the card, on a wide screen and on a tall one", () => {
    for (const [wide, high] of [[2560, 1600], [1170, 2532], [500, 500]] as const) {
      const [x, y, w, h] = cropAt({ x: 0, y: 0 }, HALF, wide, high);
      expect(w / h).toBeCloseTo(1080 / 1350);
      expect([x >= 0, y >= 0, x + w <= wide + 1e-6, y + h <= high + 1e-6]).toEqual([true, true, true, true]);
    }
  });

  it("follows the jelly, but never beyond the edge", () => {
    const [middle] = cropAt({ x: 0, y: 0 }, HALF, 2560, 1600), [right] = cropAt({ x: 1.5, y: 0 }, HALF, 2560, 1600), [edge, , wide] = cropAt({ x: 5.4, y: 0 }, HALF, 2560, 1600);
    expect(right).toBeGreaterThan(middle);
    expect(edge + wide).toBeCloseTo(2560);
  });
});

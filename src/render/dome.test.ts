import { describe, expect, it } from "vitest";
import { domeAt, FLAT, SPARE } from "./dome.ts";

const PHONE = { x: 3.4, y: 7.36 }, COMPUTER = { x: 5.44, y: 3.4 };

describe("the depth into which a throw flies", () => {
  it("changes nothing where one cuts", () => {
    for (let turn = 0; turn < 6; turn += 0.5) expect(domeAt({ x: 0.99 * FLAT * Math.cos(turn), y: 0.99 * FLAT * Math.sin(turn) }, PHONE)).toBe(1);
  });

  it("keeps every throw in the picture, in every direction", () => {
    for (const half of [PHONE, COMPUTER]) for (const far of [3, 5, 9, 40]) for (let turn = 0; turn < 6.3; turn += 0.1) {
      const at = { x: far * Math.cos(turn), y: far * Math.sin(turn) }, scale = domeAt(at, half);
      expect(Math.abs(at.x * scale)).toBeLessThanOrEqual(half.x - SPARE + 1e-9);
      expect(Math.abs(at.y * scale)).toBeLessThanOrEqual(half.y - SPARE + 1e-9);
    }
  });

  it("still shows the higher of two throws farther out, and smaller", () => {
    let out = FLAT, before = 1;
    for (let far = FLAT + 0.1; far < 9; far += 0.1) {
      const scale = domeAt({ x: 0, y: far }, COMPUTER);
      expect(far * scale).toBeGreaterThan(out);
      expect(scale).toBeLessThan(before);
      [out, before] = [far * scale, scale];
    }
  });

  it("has no step where it begins", () => {
    expect(domeAt({ x: FLAT + 1e-3, y: 0 }, COMPUTER)).toBeCloseTo(1, 4);
  });
});

import { expect, it } from "vitest";
import { makeBank, rate } from "./bank";

const bank = makeBank(905);

it("all sounds fit the output range and a stopped sound leaves no edge", () => {
  for (const [name, takes] of Object.entries(bank)) {
    for (const take of takes) {
      const peak = take.reduce((a, b) => Math.max(a, Math.abs(b)), 0);
      expect(peak, name).toBeCloseTo(1);
      if (["wire", "hole", "throat", "air", "call"].includes(name)) {
        const step = take.reduce((a, b, i) => Math.max(a, Math.abs(b - take[i - 1] || 0)), 0);
        expect(Math.abs(take.at(-1)! - take[0]), name).toBeLessThan(step);
      } else {
        expect(take[0], name).toBeCloseTo(0);
        expect(take.at(-1), name).toBeCloseTo(0);
      }
    }
  }
});

it("the hole has upper harmonics even if a speaker loses the bottom two octaves", () => {
  const a = bank.hole[0];
  function amplitude(hz: number) {
    return Math.abs(a.reduce((sum, x, i) => sum + x * Math.sin(2 * Math.PI * i * hz / rate), 0)) * 2 / a.length;
  }
  expect(amplitude(48)).toBeGreaterThan(0.45);
  expect(amplitude(192)).toBeGreaterThan(0.05);
  expect(amplitude(288)).toBeGreaterThan(0.01);
});

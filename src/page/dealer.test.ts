import { describe, expect, it } from "vitest";
import { dealer } from "./dealer.ts";

const ALL = ["a", "b", "c", "d"];
/** The same numbers every time. */
function dice(seed: number): () => number {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

describe("the dealer", () => {
  it("brings all of them before one comes again", () => {
    for (let seed = 1; seed < 50; seed++) {
      const next = dealer(ALL, dice(seed)), rounds = Array.from({ length: 5 }, () => ALL.map(next));
      for (const round of rounds) expect([...round].sort()).toEqual(ALL);
    }
  });

  it("never brings the same one twice running", () => {
    for (let seed = 1; seed < 50; seed++) {
      const next = dealer(ALL, dice(seed)), all = Array.from({ length: 60 }, next);
      expect(all.some((one, i) => one === all[i + 1])).toBe(false);
    }
  });
});

import { describe, expect, it } from "vitest";
import { after, howTo } from "./words.ts";

const RUNS = { "nobody cut": { cuts: 0, mass: 1 }, "cut too late": { cuts: 2, mass: 0.6 }, "hardly anything left": { cuts: 5, mass: 0.2 } };

describe("the texts", () => {
  it("are three pieces of advice, and each begins with what to do", () => {
    for (const hand of ["finger", "mouse"] as const) {
      const all = [howTo(hand), ...Object.values(RUNS).map((run) => after(run, hand))], advice = new Set(all.map((text) => text.split(". ")[0]!));
      expect(advice.size).toBe(3);
      for (const text of advice) {
        expect(text).toMatch(/^(Swipe off|Press and drag to cut off|Cut) /);
        expect(text).not.toMatch(/miss|wrong|fail|late|lost|swallowed/i);
      }
    }
  });

  it("tell after a run what would have made it longer, and how to go on", () => {
    expect(after(RUNS["nobody cut"], "finger")).toBe("Swipe off the side next to the hole. Tap to go again");
    expect(after(RUNS["cut too late"], "finger")).toMatch(/before the tip touches the ring\. Tap to go again$/);
    expect(after(RUNS["hardly anything left"], "mouse")).toMatch(/less each time\. Click to go again$/);
  });
});

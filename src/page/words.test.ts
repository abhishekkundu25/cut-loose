import { describe, expect, it } from "vitest";
import { after, howTo } from "./words.ts";

const RUNS = { "nobody cut": { cuts: 0, why: "late" }, "cut too late": { cuts: 2, why: "late" }, "cut too small": { cuts: 5, why: "small" }, "flung away": { cuts: 3, why: "far" } } as const;

describe("the texts", () => {
  it("are four pieces of advice, and each begins with what to do", () => {
    for (const hand of ["finger", "mouse"] as const) {
      const all = [howTo(hand), ...Object.values(RUNS).map((run) => after(run, hand))], advice = new Set(all.map((text) => text.split(". ")[0]!));
      expect(advice.size).toBe(4);
      for (const text of advice) {
        expect(text).toMatch(/^(Swipe off|Press and drag to cut off|Cut|Eat) /);
        expect(text).not.toMatch(/miss|wrong|fail|late|lost|swallowed/i);
      }
    }
  });

  it("tell after a run what would have made it longer, and how to go on", () => {
    expect(after(RUNS["nobody cut"], "finger")).toBe("Swipe off the side next to the hole. Tap to go again");
    expect(after(RUNS["cut too late"], "finger")).toMatch(/before the tip touches the hole\. Tap to go again$/);
    expect(after(RUNS["cut too small"], "mouse")).toMatch(/^Eat small jellies .*\. Click to go again$/);
    expect(after(RUNS["flung away"], "mouse")).toMatch(/^Cut off less .*\. Click to go again$/);
  });
});

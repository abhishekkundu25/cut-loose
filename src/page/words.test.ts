import { describe, expect, it } from "vitest";
import * as words from "./words.ts";

describe("the texts", () => {
  const all = (["finger", "mouse"] as const).flatMap((hand) => [words.begin(hand), words.turnAround(), words.again(hand)]);

  it("are at most three", () => expect(Object.keys(words)).toHaveLength(3));

  it("begin with what to do, and never only say what went wrong", () => {
    for (const text of all) {
      expect(text).toMatch(/^(Swipe|Press and drag|Cut) /);
      expect(text).not.toMatch(/miss|wrong|fail|late|lost|swallowed/i);
    }
  });

  it("speak of the hand that plays", () => {
    expect(words.begin("finger")).toMatch(/^Swipe/);
    expect(words.again("finger")).toMatch(/Tap to go again$/);
    expect(words.again("mouse")).toMatch(/Click to go again$/);
  });
});

import { describe, expect, it } from "vitest";
import type { Cause } from "../contract.ts";
import { lessonFor, nearTo, toBeat, toDo, toPlay, type Ended, type Hand, type Lesson } from "./words.ts";

const HANDS: readonly Hand[] = ["finger", "mouse"], CAUSES: readonly Cause[] = ["uncut", "missed", "late", "thin", "deep", "tiny"];
const LESSONS: readonly Lesson[] = ["cut", "again", "more", "inner", "limit", "hold", "eat", "grow", "free", "thrift", "pearl", "comet", "hungrier", "around", "fewer", "faster", "guests"];
const END: Ended = { missed: null, cause: "late", hasEaten: true, hasLimit: true, missing: 0, isNew: false, isBest: false, isMost: false, holes: 0, nearest: null, flavour: "kiwi" };
const doing = HANDS.flatMap((hand) => [toPlay(hand), ...LESSONS.map((lesson) => lessonFor(lesson, hand, 2)), ...CAUSES.flatMap((cause) => ([null, "cut", "inner"] as const).flatMap((missed) => [true, false].map((hasEaten) => toDo({ ...END, cause, missed, hasEaten }, hand))))]);

describe("the texts", () => {
  it("say what to do, in a few words", () => {
    for (const text of doing) {
      expect(text).toMatch(/^(Tap|Click|Swipe|Drag|Cut|Throw|Wait|Follow|Take|Be|Eat|Fly|Next cut)\b/);
      expect(text.split(" ").length).toBeLessThanOrEqual(8);
    }
  });

  it("speak of a finger only to somebody who has one there", () => {
    const all = (hand: Hand) => [toPlay(hand), ...LESSONS.map((lesson) => lessonFor(lesson, hand)), ...CAUSES.map((cause) => toDo({ ...END, cause }, hand))].join();
    expect(all("finger")).not.toMatch(/click|drag/i);
    expect(all("mouse")).not.toMatch(/tap|swipe/i);
  });

  it("tell how many laps and pearls it takes", () => {
    expect([lessonFor("hold", "finger", 10), lessonFor("hold", "finger", 5)]).toEqual(["Fly 10 laps to escape", "Fly 5 laps to escape"]);
    expect([lessonFor("grow", "finger", 1), lessonFor("grow", "finger", 2)]).toEqual(["Eat 1 more pearl to escape", "Eat 2 more pearls to escape"]);
  });

  it("tell what was nearest, and praise what has never been", () => {
    expect(nearTo(END)).toBe(null);
    expect(nearTo({ ...END, nearest: { what: "laps", got: 6, goal: 7 } })).toBe("1 lap short of a new best");
    expect(nearTo({ ...END, nearest: { what: "jelly", got: 3, goal: 5 } })).toBe("2 laps short of your best kiwi");
    expect(nearTo({ ...END, isBest: true, nearest: { what: "escape", got: 9, goal: 10 } })).toBe("Your best run yet");
    // Holes are worth more than laps.
    expect(nearTo({ ...END, isBest: true, isMost: true, holes: 1 })).toBe("Your first hole left behind");
    expect(nearTo({ ...END, isMost: true, holes: 3 })).toBe("3 holes left behind, more than ever");
  });

  it("tell how far the next hole was, to somebody who has never been there from anywhere, and to others when it was near", () => {
    expect(nearTo({ ...END, missing: 8, isNew: true })).toBe("8 laps short of the next hole");
    expect(nearTo({ ...END, missing: 8 })).toBe(null);
    expect(nearTo({ ...END, missing: 2 })).toBe("2 laps short of the next hole");
    const nearest = { what: "laps", got: 6, goal: 7 } as const;
    expect(nearTo({ ...END, missing: 4, nearest })).toBe("1 lap short of a new best");
    expect(nearTo({ ...END, missing: 1, nearest })).toBe("1 lap short of the next hole");
  });

  it("tell above a run what there is to beat", () => {
    expect([toBeat(0), toBeat(7), toBeat(43, 2), toBeat(12, 1)]).toEqual(["", "Best <b>7</b>", "Best <b>43</b>, 2 holes", "Best <b>12</b>, 1 hole"]);
    expect(toBeat(7, 0, "2026-12-24")).toMatch(/^Make/);
    expect(toBeat(7, 0, "2026-12-24", 4)).toMatch(/^Beat <b>4<\/b>/);
  });

  it("tell somebody who has not cut how to", () => {
    expect(toDo({ ...END, missed: "cut" }, "finger")).toBe("Tap, and swipe along the line");
    expect(toDo({ ...END, missed: "inner" }, "mouse")).toBe("Click, and cut nearer to the hole");
  });

  it("have a remedy of its own for each thing that ends a run", () => {
    expect(new Set(CAUSES.map((cause) => toDo({ ...END, cause }, "finger"))).size).toBe(CAUSES.length);
    const wayOf = (more: Partial<Ended>) => toDo({ ...END, ...more }, "finger");
    // A third is right for a large jelly, and a small one has a red line.
    expect([wayOf({ cause: "deep", gave: 0.8, spare: 0.7 }), wayOf({ cause: "thin", gave: 0.1, spare: 0.7 })]).toEqual(["Tap, and cut off only a third", "Tap, and cut off a third"]);
    expect([wayOf({ cause: "deep", gave: 0.4, spare: 0.3 }), wayOf({ cause: "thin", gave: 0.1, spare: 0.3 })]).toEqual(["Tap, and cut inside the red line", "Tap, and cut up to the red line"]);
    expect(wayOf({ cause: "thin", gave: 0.1, spare: 0.3, hasLimit: false })).toBe("Tap, and cut off a third");
    expect(wayOf({ cause: "tiny", hasEaten: false })).toBe("Tap, and throw it at the pearls");
  });

  it("send to the gold only whoever lost the jelly by missing that", () => {
    const nearest = { what: "escape", got: 8, goal: 10, gave: 0.4, needs: 0.5 } as const;
    expect([toDo({ ...END, cause: "thin", gave: 0.4, nearest }, "finger"), nearTo({ ...END, nearest })]).toEqual(["Tap, and cut in the gold", "2.0 m short of an escape"]);
    expect(toDo({ ...END, cause: "thin", gave: 0.1, nearest }, "finger")).toBe("Tap, and cut off a third");
    const never: Ended = { ...END, cause: "uncut", nearest: { what: "size", got: 0.8, goal: 0.95 } };
    expect([nearTo(never), toDo(never, "finger")]).toEqual(["One bite too small to escape", "Tap, and cut when the sky turns red"]);
  });
});

import { describe, expect, it } from "vitest";
import { ARRIVALS, GUESTS, lessonFor, nearTo, toBeat, toDo, toPlay, type Ended, type Hand, type Lesson } from "./words.ts";

const HANDS: readonly Hand[] = ["finger", "mouse"], END: Ended = { missed: null, why: "late", isBest: false, nearest: null, flavour: "kiwi" };
const doing = [...HANDS.flatMap((hand) => [toPlay(hand), ...(["cut", "inner", "eat", "hold", "grow", "free"] as Lesson[]).map((lesson) => lessonFor(lesson, hand)), ...(["late", "small", "far"] as const).flatMap((why) => ([null, "cut", "inner"] as const).map((missed) => toDo({ ...END, why, missed }, hand)))]), ...Object.values(ARRIVALS), ...Object.values(GUESTS)];

describe("the texts", () => {
  it("say what to do, in a few words", () => {
    for (const text of doing) {
      expect(text).toMatch(/^(Tap|Click|Swipe|Drag|Cut|Throw|Wait|Follow|Take|Be|Catch|Eat|Fly)\b/);
      expect(text.split(" ").length).toBeLessThanOrEqual(7);
    }
  });

  it("speak of a finger only to somebody who has one there", () => {
    expect([toPlay("finger"), lessonFor("cut", "finger"), toDo(END, "finger")].join()).not.toMatch(/click|drag/i);
    expect([toPlay("mouse"), lessonFor("cut", "mouse"), toDo(END, "mouse")].join()).not.toMatch(/tap|swipe/i);
  });

  it("tell with true numbers what was nearest", () => {
    expect(nearTo(END)).toBe(null);
    expect(nearTo({ ...END, nearest: { what: "laps", got: 6, goal: 7 } })).toBe("1 lap short of a new best");
    expect(nearTo({ ...END, nearest: { what: "jelly", got: 3, goal: 5 } })).toBe("2 laps short of your best kiwi");
    expect(nearTo({ ...END, nearest: { what: "late", got: 0.121, goal: 0.09 } })).toBe("0.03 s off your closest cut");
    expect(nearTo({ ...END, nearest: { what: "throw", got: 5.21, goal: 5.6 } })).toBe("0.4 m short of your highest throw");
    expect(nearTo({ ...END, isBest: true, nearest: { what: "late", got: 0.12, goal: 0.09 } })).toBe("Your best run yet");
  });

  it("tell above a run what there is to beat", () => {
    expect([toBeat(0), toBeat(7)]).toEqual(["", "Best <b>7</b>"]);
    expect(toBeat(7, "2026-12-24")).toMatch(/^Make/);
    expect(toBeat(7, "2026-12-24", 4)).toMatch(/^Beat <b>4<\/b>/);
  });

  it("tell somebody who has not cut how to", () => {
    expect(toDo({ ...END, missed: "cut" }, "finger")).toBe("Tap, and swipe along the line");
    expect(toDo({ ...END, missed: "inner" }, "mouse")).toBe("Click, and cut nearer to the hole");
  });

  it("send somebody who nearly got away to the gold, and somebody who was never large enough to the pearls", () => {
    expect(toDo({ ...END, nearest: { what: "escape", got: 8, goal: 9, gave: 0.4, needs: 0.5 } }, "finger")).toBe("Tap, and cut in the gold");
    expect(toDo({ ...END, nearest: { what: "size", got: 0.36, goal: 0.4, gave: 0.65, needs: 0.5 } }, "finger")).toBe("Tap, and cut in the gold");
    const never: Ended = { ...END, nearest: { what: "size", got: 0.8, goal: 0.95 } };
    expect([nearTo(never), toDo(never, "finger")]).toEqual(["One bite too small to escape", "Tap, and eat before you cut"]);
  });
});

import { expect, it, vi } from "vitest";
import type { Flight, GameEvent } from "../contract";
import type { Output } from "./mix";
import { Score } from "./score";

const at = { x: 0, y: 2.65 };
const start = { kind: "run", phase: "start", score: 0, best: 0, laps: 0 } as const;
const flight: Flight = { at, speed: at, mass: 1, gap: 1.33, stretch: 1.16, laps: 0, tip: at, left: Infinity };
const cut = { kind: "cut", time: 8, at, from: at, to: at, speed: 15, stroke: 1, tail: 0.32, mass: 0.68,
  stretch: 1.8, gap: 0.3, left: 0.32, high: 3.1, before: 2 } as const;

function play() {
  const out = { follow: vi.fn<Output["follow"]>(), play: vi.fn<Output["play"]>(), quiet: vi.fn(), cancel: vi.fn(), blade: vi.fn() };
  const score = new Score(out, 456);
  score.hear([start], 0, flight);
  out.play.mockClear();
  function frame(t: number, f: Partial<Flight>, ...events: GameEvent[]) {
    score.hear(events, t, { ...flight, ...f });
    return out.follow.mock.calls.at(-1)![1];
  }
  return { out, score, frame, cues: () => out.play.mock.calls.map(([name]) => name) };
}

it("length raises pitch, the deadline and smaller gaps speed the beating, and the grace period never sounds safer", () => {
  const { frame } = play();
  const calm = frame(1, {});
  const long = frame(2, { stretch: 1.7 });
  expect(long.pitch).toBeGreaterThan(calm.pitch);
  const near = frame(3, { stretch: 1.7, gap: 0.5 });
  const late = frame(4, { stretch: 1.7, gap: 0.5, left: 0.2 });
  expect(near.beat).toBeGreaterThan(long.beat);
  expect(late.beat).toBeGreaterThan(near.beat);
  const rim = frame(5, { gap: 0.01, left: 0.01, stretch: 2.1 });
  const caught = frame(6, { gap: 0, left: 0.15, stretch: 2.3 });
  expect(caught.pitch).toBeGreaterThan(rim.pitch);
  expect(caught.beat).toBeGreaterThanOrEqual(rim.beat);
});

it("the snap is immediate, the strands let go and only the rescue gets the answering notes", () => {
  const { out, frame, cues } = play();
  const early = frame(0.1, flight, cut);
  expect(out.play.mock.calls[0].slice(0, 2)).toEqual(["snap", 0.1]);
  expect(early.pull).toBe(0);
  expect(cues()).not.toContain("tine");
  frame(0.2, flight, { ...cut, left: 0.16 });
  expect(cues().filter(name => name === "tine")).toHaveLength(3);
});

it("a high throw is wider, lighter and quieter, with a pause at the top", () => {
  function throwTo(high: number) {
    const { frame, out } = play();
    frame(0.1, {}, { ...cut, high });
    const wing = out.play.mock.calls.find(([name]) => name === "wing")!;
    const halo = out.play.mock.calls.find(([name]) => name === "halo")!;
    const at = { x: 0, y: high };
    const top = frame(2, { at }, { kind: "top", time: 2, at, high });
    const later = frame(3.2, {});
    expect(top.bass).toBeLessThan(later.bass);
    return { width: Math.abs(wing[4]), pitch: halo[3], top };
  }
  const low = throwTo(3), high = throwTo(5);
  expect(high.width).toBeGreaterThan(low.width);
  expect(high.pitch).toBeGreaterThan(low.pitch);
  expect(high.top.bass).toBeLessThan(low.top.bass);
  expect(high.top.music).toBeLessThan(low.top.music);
});

it("heat deepens the hole, dare brings the double pulse, and a wrong cut earns no flight", () => {
  const { frame, cues } = play();
  const calm = frame(0.1, {});
  const hot = frame(0.2, {}, { kind: "dare", level: 0.8 });
  expect(cues()).toEqual(["pulse", "pulse"]);
  expect(hot.music).toBeLessThan(calm.music);
  const hungry = frame(0.3, {}, { kind: "heat", level: 1 }, { kind: "past", stroke: 3, time: 3, at, outer: true });
  expect(hungry.throat).toBeGreaterThan(calm.throat);
  expect(cues()).toContain("snap");
  expect(cues()).not.toContain("wing");
});

it("celebrates simultaneous records once, falls silent once and returns immediately on restart", () => {
  const { out, frame, score, cues } = play();
  const record = { kind: "record", what: "score", value: 2, before: 1 } as const;
  frame(0.1, {}, { ...record, what: "laps" }, record);
  expect(cues()).toHaveLength(4);
  score.hear([{ kind: "swallowed", at, time: 3, mass: 1 }, { ...start, phase: "over" }], 3, null);
  expect(out.quiet).toHaveBeenCalledOnce();
  expect(cues().at(-1)).toBe("end");
  score.hear([{ kind: "fed", at, time: 3.2, mass: 0.2 }], 3.2, null);
  expect(cues().at(-1)).toBe("end");
  expect(frame(3.26, {}, start).bass).toBeGreaterThan(0);
  expect(cues().at(-1)).toBe("horn");
});

it("leaves a disappearing throw in the distance and ignores what happens after the run", () => {
  const { frame, cues } = play();
  frame(0.1, {}, { ...start, phase: "over", why: "far" });
  frame(0.2, {}, { kind: "lap", laps: 2, time: 2, at }, { kind: "swallowed", at, time: 3, mass: 1 });
  expect(cues()).toEqual(["halo"]);
});

it("the last half second has the same landmark whatever the length and mass", () => {
  const { frame } = play();
  expect(frame(1, { stretch: 2, left: 0.51 }).fifth).toBe(0);
  const small = frame(2, { mass: 0.11, stretch: 1.3, left: 0.4 });
  const large = frame(3, { mass: 1, stretch: 1.95, left: 0.4 });
  expect(small.fifth).toBeGreaterThan(0);
  expect(large.fifth).toBe(small.fifth);
  expect(frame(4, { left: 0.12 }, cut).fifth).toBe(0);
});

const escape = { kind: "escape", near: 1, least: 0.48, most: 0.55 } as const;
const escaped = { kind: "escaped", at, mass: 0.5, holes: 1, laps: 3, flavour: "mint", isHome: true } as const;
const arrived = { kind: "arrived", number: 2, hunger: 0.2, change: "hungrier", laps: 3 } as const;

it("lets the far hole swell, calls once when a cut can escape and falls back with a missed chance", () => {
  const { frame, cues } = play();
  const far = frame(0.1, {}, { ...escape, near: 0.23 });
  const near = frame(0.2, {}, { ...escape, near: 0.87 });
  expect(near.call).toBeGreaterThan(far.call);
  expect(cues()).toEqual([]);
  const open = frame(0.3, {}, escape);
  expect(open.call).toBeGreaterThan(near.call);
  frame(0.31, {}, escape);
  frame(0.32, {}, { ...escape, near: 0.97 });
  frame(0.33, {}, escape);
  expect(cues()).toEqual(["tine"]);
  expect(frame(0.4, {}, { ...escape, near: 0 }).call).toBe(0);
  expect(cues()).not.toContain("sunrise");
});

it("holds after a single snap, resolves and keeps the old hole quiet until arrival", () => {
  const { frame, out, cues } = play();
  const first = frame(0.1, {});
  const free = frame(1, {}, cut, { ...escape, near: 0 }, escaped);
  expect(cues().filter(n => n === "snap")).toHaveLength(1);
  expect(out.play.mock.calls.find(([n]) => n === "sunrise")![1]).toBeCloseTo(1.2);
  expect(free.pull + free.call + free.bass).toBe(0);
  const before = cues();
  const middle = frame(2.8, {}, { kind: "swallowed", at, mass: 1, time: 2 }, { kind: "lap", at, laps: 4, time: 2 });
  expect(middle.bass).toBe(0);
  expect(cues()).toEqual(before);
  expect(frame(4.1, {}).bass).toBeGreaterThan(0);
  const next = frame(4.4, {}, arrived);
  expect(next.root).toBeLessThan(first.root);
  expect(next.throat).toBeGreaterThan(first.throat);
  frame(4.42, {}, { kind: "launched", time: 3, mass: 1, at });
  expect(cues()).not.toContain("recoil");
  expect(frame(5, {}, start).root).toEqual(first.root);
});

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
  frame(0.2, flight, { ...cut, left: 0.16 }, { kind: "close", seconds: 0.16, at });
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

it("keeps the snap when the cut itself leaves too little to fly", () => {
  const { score, out, cues } = play();
  score.hear([{ ...cut, mass: 0.12 }, { kind: "close", seconds: 0.08, at },
    { ...start, phase: "over", why: "small" }], 2, null);
  expect(cues()).toEqual(["snap", "end"]);
  const [snap, swallow] = out.play.mock.calls;
  expect(snap[1]).toEqual(2);
  expect(swallow[1]).toBeGreaterThan(snap[1]);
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

it("lights one mark per lap in either event order and closes the ring once", () => {
  const { score, out, cues } = play();
  const approach = { ...escape, near: 0 };
  for (let laps = 1; laps <= 10; laps++) {
    const howFar = { ...approach, comes: laps / 10 };
    const lap = { kind: "lap", laps, at, time: laps } as const;
    score.hear([{ ...howFar, comes: (laps - 0.01) / 10 }], laps - 0.01, null);
    expect(cues().filter(n => n === "tine")).toHaveLength(laps - 1);
    score.hear(laps % 2 ? [lap, howFar] : [howFar, lap], laps, null);
    score.hear([howFar], laps + 0.01, null);
    if (laps === 10) score.hear([lap, howFar], laps + 0.02, null);
    expect(cues().filter(n => n === "tine")).toHaveLength(laps);
    expect(cues().includes("rush")).toBe(laps === 10);
  }
  const marks = out.play.mock.calls.filter(([name]) => name === "tine");
  for (let i = 0; i < 5; i++) {
    expect(marks[i][3]).toBe(marks[i + 5][3]);
    expect(marks[i][2]).toBeLessThan(marks[i + 5][2]);
    expect(marks[i][4]).toBeGreaterThan(0);
    expect(marks[i + 5][4]).toBeLessThan(0);
  }
  expect(cues().filter(n => n === "pulse")).toHaveLength(1);
  expect(cues()).not.toContain("sunrise");
  out.play.mockClear();
  score.hear([{ ...approach, comes: 1 }, { kind: "lap", laps: 11, at, time: 11 }], 11, null);
  expect(cues()).toEqual(["tine"]);
  score.hear([{ ...escape, comes: 1 }], 11.1, null);
  expect(cues()).toEqual(["tine", "tine"]);
});

it("does not catch up missed marks and resets the ring at each hole and new run", () => {
  const { score, out, cues } = play();
  const progress = { ...escape, near: 0, comes: 0.92 };
  score.hear([progress], 1, null);
  expect(cues()).toEqual(["tine"]);
  score.hear([{ ...progress, comes: 1 }], 2, null);
  expect(cues()).toContain("rush");
  score.hear([escaped], 3, null);
  score.hear([arrived], 6.4, null);
  out.play.mockClear();
  score.hear([{ ...progress, comes: 0.1 }], 7, null);
  expect(cues()).toEqual(["tine"]);
  score.hear([start, { ...progress, comes: 0.1 }], 8, null);
  expect(cues()).toEqual(["tine", "tine"]);
  expect(out.play.mock.calls[0][3]).toBeLessThan(out.play.mock.calls[1][3]);
});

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

it("uses the real seconds in close for a finer, quicker answer and never guesses from the forecast", () => {
  const { out, frame, cues } = play();
  frame(0.12, {}, { ...cut, left: 0.02 });
  expect(cues()).not.toContain("tine");
  function answer(seconds: number) {
    out.play.mockClear();
    frame(0.18, {}, { kind: "close", seconds, at });
    const notes = out.play.mock.calls.filter(([n]) => n === "tine");
    return { pitch: notes[2][3], span: notes[2][1] - notes[0][1] };
  }
  const earlier = answer(0.26), later = answer(0.035);
  expect(later.pitch).toBeGreaterThan(earlier.pitch);
  expect(later.span).toBeLessThan(earlier.span);
});

it("answers records once in play and recalls the nearest goal only after the swallow", () => {
  const { frame, out, score } = play();
  const best = { kind: "best", what: "jelly", value: 8, before: 7, flavour: "mint" } as const;
  frame(0.1, {}, best, { ...best, what: "late", value: 0.02, before: 0.05 });
  const records = out.play.mock.calls.filter(c => c[6] === "record");
  expect(records).toHaveLength(3);
  const end = { ...start, phase: "over", nearest: { what: "escape", got: 8.5, goal: 9 } } as const;
  score.hear([{ kind: "swallowed", at, time: 1, mass: 1 }, end], 1, null);
  const goal = out.play.mock.calls.filter(c => c[6] === "goal");
  expect(goal).toHaveLength(2);
  expect(goal[0][1]).toBeGreaterThan(1.6);
  frame(1.26, {}, start);
  expect(out.cancel).toHaveBeenCalledWith("goal", 1.26);
});

it("links guests to their bites by id, steps up a run of sweets and resets on a break", () => {
  const { out, frame } = play();
  const guest = { kind: "guest", what: "pearl", isNew: true, id: 11 } as const;
  const ate = { kind: "ate", at, time: 0.2, id: 11, mass: 0.2 } as const;
  frame(0.1, {}, guest, { ...guest, what: "comet", id: 22 });
  out.play.mockClear();
  frame(0.2, {}, { ...ate, id: 22 }, ate);
  const [one, comet, two, pearl] = out.play.mock.calls;
  expect(comet[0]).toBe("wing");
  expect(pearl[0]).toBe("halo");
  expect(two[1]).toBeGreaterThan(one[1]);
  expect(two[3]).toBeGreaterThan(one[3]);
  frame(1.5, {}, { ...ate, id: 33 });
  expect(out.play.mock.calls[4][3]).toEqual(one[3]);
});

it("the day has its own opening, once per start and softer on a replay", () => {
  function opening(day: string, counts: boolean) {
    const { score, out } = play();
    const daily = { ...start, day, counts };
    score.hear([{ ...daily, phase: "ready" }, daily], 0, null);
    return out.play.mock.calls;
  }
  const first = opening("2026-12-24", true), second = opening("2026-12-24", false);
  expect(first).toHaveLength(4);
  expect(first.map(c => c[3])).toEqual(second.map(c => c[3]));
  expect(first[0][2]).toBeGreaterThan(second[0][2]);
  expect(first.map(c => c[3])).not.toEqual(opening("2026-12-25", true).map(c => c[3]));
});

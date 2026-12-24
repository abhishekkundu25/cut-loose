import * as THREE from "three";
import { describe, expect, it } from "vitest";
import type { Flight, GameEvent, Spot, World } from "../contract.ts";
import { Overlay } from "../render/overlay.ts";
import type { Mood } from "../render/stage.ts";
import { createPicture } from "./index.ts";

const FRAME = 1 / 60;
/** A jelly right of the hole that flies upwards on a round orbit. */
const FLIGHT: Flight = { at: { x: 2, y: 0 }, speed: { x: 0, y: 3.2 }, mass: 1, stretch: 1.5, tip: { x: 1.2, y: 0 }, gap: 0.8, laps: 0.2, left: Infinity };
const CUT: Extract<GameEvent, { kind: "cut" }> = { kind: "cut", time: 1, stroke: 1, at: { x: 1.6, y: 0 }, from: { x: 1.6, y: -0.3 }, to: { x: 1.6, y: 0.3 }, speed: 8, tail: 0.3, mass: 0.7, stretch: 1.5, gap: 0.8, left: 1, high: 3.4, before: 2 };

function open(world: Partial<Pick<World, "flight" | "aim">> = {}) {
  const half = new THREE.Vector2(7.2, 4.5), overlay = new Overlay({ value: half }, { value: 0.011 }, { value: 0.4 });
  const mood: Mood = {
    clock: 0, place: 0, next: 1, drift: new THREE.Vector2(), rim: 1, hole: { at: new THREE.Vector2(), size: 1, tint: 0 }, far: { at: new THREE.Vector2(), rim: 0, tint: 1, calls: 0, comes: 0, hails: 0, laps: 10 }, lap: new THREE.Vector4(0, 0, 0, 0), lapColor: new THREE.Color(), title: { since: 0, torn: 0, letters: [0, 1, 2, 3, 4, 5, 6] }, carried: { at: new THREE.Vector2(), size: 1, much: 0 }, flare: 1, bend: 1, way: 1, turn: 1, lean: new THREE.Vector2(), meals: [{ from: 0, age: Infinity, much: 0, color: new THREE.Color(0) }], wave: new THREE.Vector4(0, 0, 0, 0), shiver: 0, torn: 0, tense: 0, aura: new THREE.Vector4(), auraColor: new THREE.Color(), danger: 0, stretch: 0, flash: 0, gloom: 0,
    glows: [0, 1].map(() => ({ at: new THREE.Vector3(), color: new THREE.Color(0) })),
  };
  // The jelly is even from its tip to its other end.
  const spread = (ax: number) => ({ low: ax * FLIGHT.at.x - 0.8, deep: 1.6 / 40, parts: new Float64Array(40).fill(1 / 40) });
  const now = { hole: { rim: 0.4, pull: 20, drain: 0 }, flight: FLIGHT as Flight | null, aim: null as World["aim"], time: 0, ...world };
  const picture = createPicture({ mood, overlay, half, sweets: new Map(), scaleAt: () => 1, jellyAt: ({ x, y }) => ({ x, y, size: 1 }), spread, wound: () => {}, bite: () => {}, hide: () => [], welcome: () => {} }, now);
  const go = (seconds: number, events: readonly GameEvent[] = []) => {
    picture.hear(events, FRAME);
    for (let time = FRAME; time < seconds; time += FRAME) picture.hear([], FRAME);
  };
  return { picture, mood, overlay, now, go };
}
const lineOf = ({ aim: { x, y, z, w } }: Overlay): readonly [Spot, Spot] => [{ x, y }, { x: z, y: w }];

describe("the picture", () => {
  it("nearly stops the world for a moment when a cut is made, and not for longer", () => {
    const { picture, go } = open();
    go(1);
    expect(picture.pace).toBe(1);
    go(FRAME, [CUT]);
    expect(picture.pace).toBeLessThan(0.2);
    go(0.2);
    expect(picture.pace).toBe(1);
  });

  it("shows the way of a throw from the cut to its top", () => {
    const { overlay, go } = open();
    go(0.5);
    expect(overlay.way).toBeLessThan(0.02);
    go(FRAME, [CUT]);
    expect(overlay.way).toBe(1);
    go(0.5);
    expect(overlay.drawn).toBe(1);
    go(1, [{ kind: "top", time: 2, at: { x: -3.4, y: 0 }, high: 3.4 }]);
    expect(overlay.way).toBeLessThan(0.02);
  });

  it("shows the straight cut that is going to be made while a finger is down, and only then", () => {
    const { picture, overlay, now, go } = open();
    picture.stroke("start", { x: 1.6, y: -1 });
    go(0.1);
    expect(overlay.aimed).toBeLessThan(0.02);
    now.aim = { from: { x: 1.6, y: -0.3 }, to: { x: 1.6, y: 0.3 } };
    picture.stroke("move", { x: 1.6, y: 0 });
    go(0.1);
    expect(overlay.aimed).toBeGreaterThan(0.9);
    const [from, to] = lineOf(overlay);
    expect([from.y, to.y]).toEqual([-0.3, 0.3]);
    expect(overlay.reached).toBeCloseTo(0.5);
    now.aim = null;
    picture.stroke("end", { x: 1.6, y: 1 });
    go(0.5);
    expect(overlay.aimed).toBeLessThan(0.02);
  });

  it("shows somebody new where to cut, and goes slowly for that, as long as it is asked to", () => {
    const { picture, overlay, go } = open(), shown = () => overlay.aimed > 0.5, middle = () => (lineOf(overlay)[0].x + lineOf(overlay)[1].x) / 2;
    picture.shows = picture.slows = true;
    go(0.3);
    expect([shown(), picture.pace]).toEqual([true, 0.5]);
    // Straight across, and about a third of it lies before that.
    expect((middle() - 1.2) / 1.6).toBeCloseTo(0.34, 2);
    // Less when it can spare less.
    go(0.1, [{ kind: "dare", level: 0.5, spare: 0.2 }]);
    expect((middle() - 1.2) / 1.6).toBeLessThan(0.2);
    picture.shows = picture.slows = false;
    go(0.5);
    expect([shown(), picture.pace]).toEqual([false, 1]);
  });

  it("draws a red line across a small jelly that comes near, beyond which a cut leaves too little", () => {
    const { picture, overlay, now, go } = open(), dare = (spare: number): GameEvent => ({ kind: "dare", level: 0.5, spare });
    go(1, [dare(0.3)]);
    // Not while it is far away, and never on one that can spare a lot.
    expect(overlay.limits).toBeLessThan(0.02);
    now.flight = { ...FLIGHT, left: 1 };
    go(1, [dare(0.8)]);
    expect(overlay.limits).toBeLessThan(0.02);
    go(0.5, [dare(0.3)]);
    expect(overlay.limits).toBeGreaterThan(0.9);
    const { x, y, z, w } = overlay.zone;
    expect(Math.hypot((x + z) / 2, (y + w) / 2)).toBeCloseTo(1.2 + 1.6 * 0.3, 1);
    // Somebody new has another line to look at.
    picture.shows = true;
    go(0.3);
    expect(overlay.limits).toBeLessThan(0.02);
    picture.shows = false;
    go(0.5);
    expect(overlay.limits).toBeGreaterThan(0.9);
    // It is gone with the end of the run.
    go(0.3, [{ kind: "dare", level: 0 }]);
    expect(overlay.limits).toBeLessThan(0.02);
  });

  it("promises no throw to a jelly that is too small to be thrown", () => {
    const { overlay, go } = open();
    go(0.2, [{ ...CUT, tail: 0.6, mass: 0.15 }]);
    expect(overlay.way).toBeLessThan(0.02);
    go(0.2, [CUT]);
    expect(overlay.way).toBe(1);
  });

  it("lets the rim flare up when the hole eats, also a tail that it had hold of before the cut", () => {
    const flareAfter = (event: GameEvent) => {
      const { mood, go } = open();
      go(0.1, [event]);
      return mood.flare;
    };
    expect(flareAfter(CUT)).toBeCloseTo(1, 1);
    expect(flareAfter({ kind: "fed", time: 1, at: { x: 0.4, y: 0 }, mass: 0.3 })).toBeGreaterThan(1.5);
    expect(flareAfter({ ...CUT, gap: 0 })).toBeGreaterThan(1.5);
  });

  it("gets to another place every few laps, and begins each run where they all do", () => {
    const { mood, go } = open(), lap = (laps: number) => go(0.1, [{ kind: "lap", time: laps, laps, at: { x: 0, y: 2 } }]);
    const seen = new Set<number>();
    for (let laps = 1; laps <= 12; laps++) (lap(laps), seen.add(mood.place));
    expect(seen.size).toBeGreaterThan(2);
    expect(mood.next).not.toBe(mood.place);
    go(0.1, [{ kind: "launched", time: 20, at: { x: 0, y: 2 }, mass: 1 }]);
    expect(mood.place).toBe(0);
  });

  const escape = (near: number, comes: number): GameEvent => ({ kind: "escape", near, least: near < 1 ? 1 : 0.3, most: 0.5, comes });

  it("shows the way out while a cut can do it, and before that where it will be", () => {
    const { mood, overlay, go } = open();
    go(1, [escape(0.8, 1)]);
    expect(overlay.frees).toBeLessThan(0.02);
    expect(overlay.waits).toBeGreaterThan(0.9);
    const before = mood.far.calls;
    expect(before).toBeGreaterThan(0);
    // One line, where the gold will begin.
    expect(overlay.zone.x).toBeCloseTo(overlay.zone.z);
    go(0.5, [escape(1, 1)]);
    expect(overlay.frees).toBeGreaterThan(0.9);
    expect(overlay.waits).toBeLessThan(0.02);
    expect(mood.far.calls).toBeGreaterThan(2 * before);
    // From the least that has to be given up nearly to the most, and that is nearer to the tip.
    const far = ({ x, y }: Spot) => Math.hypot(x, y), { x, y, z, w } = overlay.zone;
    expect(far({ x: z, y: w }) - far({ x, y })).toBeCloseTo(1.6 * 0.2, 2);
    expect(far({ x, y })).toBeCloseTo(1.2 + 1.6 * 0.3, 1);
  });

  it("turns the line of the finger to gold when that cut gets away, and never for less or more", () => {
    const { picture, overlay, now, go } = open();
    picture.stroke("start", { x: 1.6, y: -1 });
    picture.stroke("move", { x: 1.6, y: 0 });
    // Across the jelly, which is even from 1.2 to 2.8, so this gives up a fifth of it, and so on.
    const isGolden = (share: number, near = 1) => {
      const x = 1.2 + 1.6 * share;
      now.aim = { from: { x, y: -0.3 }, to: { x, y: 0.3 } };
      go(FRAME, [escape(near, 1)]);
      return overlay.golden > 0;
    };
    expect([0.2, 0.28, 0.32, 0.4, 0.48, 0.52, 0.7].map((share) => isGolden(share))).toEqual([false, false, true, true, true, false, false]);
    expect(isGolden(0.4, 0.9)).toBe(false);
  });

  it("shows the gate where the jelly will be when a finger gets there, and not where it is", () => {
    const { overlay, now, go } = open();
    // The world has to go on, or nothing moves.
    const run = (frames: number, event?: GameEvent) => { for (let i = 0; i < frames; i++) (now.time += FRAME), go(FRAME, event ? [event] : []); };
    run(30, escape(1, 1));
    // It flies upwards on the right of the hole.
    expect(overlay.zone.y).toBeGreaterThan(0.05);
    expect(overlay.zone.y).toBeLessThan(0.3);
  });

  it("lets the next hole come nearer with each lap, and tells when it is there", () => {
    const { mood: { far }, go } = open(), seen: number[] = [];
    for (const comes of [0, 0.3, 0.6, 0.9]) (go(2, [escape(0, comes)]), seen.push(far.rim));
    for (let i = 1; i < seen.length; i++) expect(seen[i]).toBeGreaterThan(1.1 * seen[i - 1]!);
    expect(far.hails).toBeLessThan(0.02);
    go(0.05, [escape(0, 1)]);
    expect(far.hails).toBeGreaterThan(0.8);
    go(4, [escape(0, 1)]);
    expect(far.hails).toBeLessThan(0.02);
    // Only once.
    go(0.05, [escape(0, 1)]);
    expect(far.hails).toBeLessThan(0.02);
  });

  it("carries a jelly that gets away to the next hole, which has another colour and another sky", () => {
    const { mood, go } = open(), { tint } = mood.hole;
    go(0.5, [{ kind: "launched", time: 0, at: { x: 0, y: 2 }, mass: 1 }]);
    const { place } = mood;
    go(1.8, [{ kind: "escaped", at: { x: 2, y: 0 }, mass: 0.6, holes: 1, laps: 3, flavour: "melon", isHome: true }]);
    expect(mood.carried.much).toBe(1);
    go(1.6);
    expect([mood.hole.tint === tint, mood.place === place, mood.hole.size > 0.95]).toEqual([false, false, true]);
    go(1, [{ kind: "launched", time: 0, at: { x: 0, y: 2 }, mass: 1 }, { kind: "arrived", number: 2, change: "hungrier", hunger: 0.2, laps: 3 }]);
    expect(mood.carried.much).toBe(0);
    expect([mood.hole.at.length(), mood.hole.size]).toEqual([0, 1]);
  });

  it("puts the name of the game around the hole until that takes it in", () => {
    const { picture, mood, go } = open();
    picture.showName();
    go(2);
    expect([mood.title.since > 1.5, mood.title.torn]).toEqual([true, 0]);
    picture.sweepName();
    go(0.3);
    expect(mood.title.torn).toBeGreaterThan(0.2);
    go(1);
    expect(mood.title.since).toBe(0);
  });

  it("holds the sky and the light still for somebody whom motion makes sick", () => {
    const { picture, mood, overlay, go } = open({ flight: { ...FLIGHT, left: 0.1 } });
    picture.still = true;
    go(1, [CUT, { kind: "swallowed", time: 1, at: { x: 0, y: 0.4 }, mass: 1 }]);
    expect(mood.drift.length()).toBe(0);
    expect(mood.wave.w).toBe(0);
    expect(mood.bend).toBe(1);
    expect(mood.shiver).toBe(0);
    go(1, [{ kind: "launched", time: 3, at: { x: 0, y: 2 }, mass: 1 }]);
    go(0.7, [{ kind: "escaped", at: { x: 2, y: 0 }, mass: 0.6, holes: 1, laps: 3, flavour: "melon", isHome: true }]);
    expect(overlay.rush.w).toBe(0);
  });
});

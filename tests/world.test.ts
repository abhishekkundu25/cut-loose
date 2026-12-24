import { describe, expect, test } from "vitest";
import { weigh, type Flyer } from "../src/arena/flight.ts";
import type { GameEvent, Hole, Spot } from "../src/contract.ts";
import type { BodyShape, DeformedSurface } from "../src/core/types.ts";
import { CAUGHT, HOLE, LAUNCH, SOFT } from "../src/world/feel.ts";
import { JellyWorld, type Scene } from "../src/world/world.ts";

const FRAME = 1 / 60;
type Of<K extends GameEvent["kind"]> = Extract<GameEvent, { kind: K }>;
const only = <K extends GameEvent["kind"]>(events: readonly GameEvent[], kind: K) => events.filter((event): event is Of<K> => event.kind === kind);
const far = ({ x, y }: Spot) => Math.hypot(x, y);

/** Keeps what is shown, as a picture would. */
class Shown implements Scene {
  readonly bodies = new Map<number, { readonly shape: BodyShape; readonly surface: DeformedSurface; readonly isLost: boolean }>();
  addBody(id: number, shape: BodyShape, surface: DeformedSurface, look: { readonly isLost?: boolean }): void {
    this.bodies.set(id, { shape, surface, isLost: look.isLost ?? false });
  }
  updateBody(): void {}
  removeBody(id: number): void {
    this.bodies.delete(id);
  }
  /** The one that is the player's. */
  get own() {
    return [...this.bodies.values()].find(({ isLost }) => !isLost)!;
  }
}

interface Start {
  readonly distance?: number;
  readonly mass?: number;
  readonly hole?: Hole;
  readonly clockwise?: boolean;
}
function launch({ distance = LAUNCH, mass = 1, hole = HOLE, clockwise = false }: Start = {}): { world: JellyWorld; scene: Shown } {
  const scene = new Shown(), world = new JellyWorld(scene);
  world.do({ kind: "hole", hole, over: 0 });
  world.do({ kind: "launch", distance, mass, flavour: "lime", clockwise });
  return { world, scene };
}

function run(world: JellyWorld, seconds: number, seen?: () => void): GameEvent[] {
  const events: GameEvent[] = [];
  for (let i = 0; i < Math.round(seconds / FRAME); i++) events.push(...world.step(FRAME)), seen?.();
  return events;
}

/** Flies on until the tip will be at the rim in so many seconds. */
function wait(world: JellyWorld, left: number): GameEvent[] {
  const events: GameEvent[] = [];
  while (world.flight && world.flight.left > left) events.push(...world.step(FRAME));
  return events;
}

/** The way across the jelly, square to the line from its tip through its middle: `place` is 0 at the tip and 1 in the middle. */
function across(world: JellyWorld, place: number, wide = 1.2): (t: number) => Spot {
  const { tip, at } = world.flight!, long = far({ x: at.x - tip.x, y: at.y - tip.y }), ux = (at.x - tip.x) / long, uy = (at.y - tip.y) / long, x = tip.x + place * (at.x - tip.x), y = tip.y + place * (at.y - tip.y);
  return (t) => ({ x: x + wide * (2 * t - 1) * uy, y: y - wide * (2 * t - 1) * ux });
}

/** A swipe that begins and ends in one frame. */
function swipe(world: JellyWorld, way: (t: number) => Spot, dt = FRAME): readonly GameEvent[] {
  world.stroke("start", way(0));
  world.stroke("move", way(0.5));
  world.stroke("end", way(1));
  return world.step(dt);
}

/** The place at which so much of the jelly comes off, found by trying it on others that fly in the same way. */
function placeFor(share: number, start: Start, left: number): number {
  let low = 0, high = 1.6;
  for (let i = 0; i < 9; i++) {
    const place = (low + high) / 2, { world } = launch(start);
    wait(world, left);
    const [cut] = only(swipe(world, across(world, place)), "cut");
    if ((cut?.tail ?? 0) < share) low = place;
    else high = place;
  }
  return (low + high) / 2;
}

/** How far a cut raises the jelly above the place at which it was made. */
function throwOf(share: number, left: number, start: Start = {}): { readonly cut: Of<"cut">; readonly rise: number; readonly top: number } {
  const place = placeFor(share, start, left), { world } = launch(start);
  wait(world, left);
  const from = far(world.flight!.at), [cut] = only(swipe(world, across(world, place)), "cut");
  let top = 0;
  for (const event of run(world, 12)) if (event.kind === "top" && top === 0) top = event.high;
  return { cut: cut!, rise: top - from, top };
}

/** Mass, momentum, turning around the hole and energy of bodies, all but the first for each unit of mass. */
function sum(bodies: Iterable<Flyer>, pull: number): { readonly mass: number; readonly each: readonly number[] } {
  const each = [0, 0, 0, 0];
  let mass = 0;
  for (const { shape, size, position: p, velocity: v } of bodies) {
    const { mass: weights, volume } = weigh(shape), { cells, cellSize } = shape.lattice, much = size ** 3;
    weights.forEach((one, n) => {
      const m = one * much, i = 3 * n;
      mass += m;
      each[0]! += m * v[i]!;
      each[1]! += m * v[i + 1]!;
      each[2]! += m * (p[i]! * v[i + 1]! - p[i + 1]! * v[i]!);
      each[3]! += m * ((v[i]! ** 2 + v[i + 1]! ** 2 + v[i + 2]! ** 2) / 2 - pull / Math.hypot(p[i]!, p[i + 1]!, p[i + 2]!));
    });
    // What is in the springs of each cell, by its mean stretch.
    for (let c = 0; c < volume.length; c++) {
      let square = 0;
      for (let axis = 0; axis < 3; axis++)
        for (let k = 0; k < 3; k++) {
          let d = 0;
          for (let corner = 0; corner < 8; corner++) d += (corner & (1 << axis) ? 1 : -1) * p[3 * cells[8 * c + corner]! + k]!;
          square += (d / (4 * cellSize * size)) ** 2;
        }
      each[3]! += 0.5 * SOFT.shear * volume[c]! * much * (square - 3);
    }
  }
  return { mass, each: each.map((a) => a / mass) };
}

describe("without a cut", () => {
  const CALM: Hole = { rim: 0.4, pull: 36, drain: 0 };

  test("a small jelly flies as the formula for a point says, and loses nothing", () => {
    // A thousandth of a whole one is a tenth as large, so the tide has no hold on it.
    const r = 3, { world } = launch({ distance: r, mass: 0.001, hole: CALM }), turn = Math.sqrt(CALM.pull / r ** 3), energy = -CALM.pull / (2 * r);
    let off = 0, lost = 0;
    run(world, 5 * ((2 * Math.PI) / turn), () => {
      const { at, speed } = world.flight!, angle = Math.PI / 2 + turn * world.time;
      off = Math.max(off, Math.hypot(at.x - r * Math.cos(angle), at.y - r * Math.sin(angle)));
      lost = Math.max(lost, Math.abs((speed.x ** 2 + speed.y ** 2) / 2 - CALM.pull / far(at) - energy));
    });
    // After five laps, which are 94 metres.
    expect(off).toBeLessThan(0.1);
    expect(lost / Math.abs(energy)).toBeLessThan(0.001);
    expect(world.flight!.laps).toBeCloseTo(5, 1);
  });

  test("it sinks just as fast as the drain takes its speed, also when that is thicker near the hole", () => {
    // From dr/dt = -2 r drain / r^thins.
    for (const [drain, thins, seconds] of [[0.02, 0, 8], [0.3, 2.5, 8]] as const) {
      const r = 3, { world } = launch({ distance: r, mass: 0.001, hole: { ...CALM, drain, thins } }), away: number[] = [];
      run(world, seconds - 1);
      // Over a lap, since it does not get rounder than it was.
      run(world, 2, () => away.push(far(world.flight!.at)));
      const mean = away.reduce((all, a) => all + a, 0) / away.length;
      expect(mean).toBeCloseTo(thins ? (r ** thins - 2 * thins * drain * seconds) ** (1 / thins) : r * Math.exp(-2 * drain * seconds), 1);
    }
  });

  test("a whole one goes around a little faster than a point, because the pull on its near half is stronger", () => {
    const r = 3.2, { world } = launch({ distance: r, hole: CALM }), lap = 2 * Math.PI * Math.sqrt(r ** 3 / CALM.pull), away: number[] = [], [first] = only(run(world, 1.2 * lap, () => away.push(far(world.flight!.at))), "lap");
    expect(first!.time / lap).toBeGreaterThan(0.94);
    expect(first!.time / lap).toBeLessThan(1);
    expect(Math.min(...away)).toBeGreaterThan(0.94 * r);
    expect(Math.max(...away)).toBeLessThan(1.02 * r);
  });

  test("the nearer it is the longer it gets, and always towards the hole", () => {
    const { world } = launch(), seen: { r: number; stretch: number }[] = [];
    run(world, 0.2);
    while (world.flight!.gap > 0) {
      const { at, tip, stretch } = world.flight!;
      // Its tip is on the side of the hole, up to 25 degrees behind.
      expect(Math.abs(Math.atan2(at.x * tip.y - at.y * tip.x, at.x * tip.x + at.y * tip.y))).toBeLessThan(0.45);
      seen.push({ r: far(at), stretch });
      world.step(FRAME);
    }
    const at = (r: number) => seen.find((one) => one.r <= r)!.stretch;
    expect(at(2.5)).toBeLessThan(1.3);
    expect(at(2.25)).toBeGreaterThan(1.3);
    expect(at(1.86)).toBeGreaterThan(1.8);
  });

  test("the end is told four seconds ahead, to a frame, and then it is swallowed", () => {
    const { world } = launch({ distance: 2.75 }), told: { at: number; left: number }[] = [];
    let touched = 0;
    const events: GameEvent[] = [];
    while (world.flight) {
      if (world.flight.gap > 0) told.push({ at: world.time, left: world.flight.left });
      else touched ||= world.time;
      events.push(...world.step(FRAME));
    }
    const known = told.filter(({ left }) => left < Infinity);
    expect(touched - known[0]!.at).toBeGreaterThan(3.9);
    for (const { at, left } of known) expect(Math.abs(at + left - touched)).toBeLessThan(1.5 * FRAME);
    const [swallowed] = only(events, "swallowed");
    expect(swallowed!.time - touched).toBeCloseTo(CAUGHT, 1);
    expect(swallowed!.mass).toBe(1);
    expect(only(run(world, 3), "swallowed")).toEqual([]);
    expect(world.flight).toBeNull();
    // A new go at once.
    world.do({ kind: "launch", distance: LAUNCH, mass: 1, flavour: "lime", clockwise: true });
    expect(world.flight).toMatchObject({ mass: 1, laps: 0 });
  });

  test("it flies the same way when time runs twelve times as fast, and still knows its end", () => {
    const { world } = launch(), { world: fast } = launch();
    fast.do({ kind: "time", pace: 12, over: 0 });
    const events: GameEvent[] = [], told: number[] = [];
    run(world, 4);
    for (let i = 0; i < 20; i++) events.push(...fast.step(FRAME));
    expect(fast.time).toBeCloseTo(world.time, 6);
    expect(far({ x: fast.flight!.at.x - world.flight!.at.x, y: fast.flight!.at.y - world.flight!.at.y })).toBeLessThan(0.05);
    expect(fast.flight!.laps).toBeCloseTo(world.flight!.laps, 1);
    // As slowly as ever again: what is ahead is known at once, for it never fell behind.
    fast.do({ kind: "time", pace: 1, over: 0 });
    for (let i = 0; i < 30 && fast.flight; i++) fast.step(FRAME), told.push(fast.flight?.left ?? 0);
    expect(told.filter((left) => left === Infinity).length).toBeLessThan(25);
    expect(only(events, "lap").map(({ laps }) => laps)).toEqual([1]);
  });

  test("it flies either way around", () => {
    for (const clockwise of [true, false]) {
      const { world } = launch({ clockwise });
      run(world, 0.5);
      expect(Math.sign(world.flight!.at.x)).toBe(clockwise ? 1 : -1);
      expect(world.flight!.laps).toBeGreaterThan(0.08);
    }
  });
});

describe("a cut", () => {
  test("adds nothing: mass, momentum, turning and energy of all parts together stay what they were", () => {
    for (const [left, place] of [[1.2, 0.5], [0.4, 0.4], [0.4, 0.9], [0.1, 0.7]] as const) {
      const { world } = launch();
      wait(world, left);
      const before = sum(world.air.bodies.values(), HOLE.pull);
      // In no time, so that nothing else can change it.
      expect(only(swipe(world, across(world, place), 1e-9), "cut")).toHaveLength(1);
      const after = sum(world.air.bodies.values(), HOLE.pull);
      expect(world.air.bodies.size).toBe(2);
      // Cells that hold only a little count for more than they hold, so there is a trace more on both sides of a cut.
      expect(after.mass / before.mass).toBeGreaterThan(0.999);
      expect(after.mass / before.mass).toBeLessThan(1.02);
      const [x, y, turn, energy] = after.each, [x0, y0, turn0, energy0] = before.each;
      expect(Math.hypot(x! - x0!, y! - y0!) / Math.hypot(x0!, y0!)).toBeLessThan(0.006);
      expect(turn! / turn0!).toBeGreaterThan(0.99);
      expect(turn! / turn0!).toBeLessThan(1.001);
      expect(Math.abs(energy! / energy0! - 1)).toBeLessThan(0.01);
    }
  });

  test("throws a small way as far as the formula says: seven times as far as the middle has moved", () => {
    // Far away and hard to draw out, as in the formula: a round orbit, a body that turns once in a lap, and no drain.
    const r = 4, { world } = launch({ distance: r, hole: { rim: 0.4, pull: 36, drain: 0 } });
    run(world, 0.3);
    const before = far(world.flight!.at), [cut] = only(swipe(world, across(world, 0.55)), "cut"), moved = far(world.flight!.at) - before, [top] = only(run(world, 8), "top");
    expect(moved).toBeGreaterThan(0.02);
    expect(moved).toBeLessThan(0.12);
    expect((top!.high - before) / moved).toBeGreaterThan(5.5);
    expect((top!.high - before) / moved).toBeLessThan(8.5);
    expect(cut!.high / top!.high).toBeCloseTo(1, 1);
  });

  test("tells how high it goes, also the second and third time", () => {
    let throws = 0;
    for (const distance of [2.55, 2.65, 2.75]) {
      const { world } = launch({ distance });
      for (let i = 0; i < 3; i++) {
        wait(world, 0.3);
        if (!world.flight) break;
        const [cut] = only(swipe(world, across(world, 0.8)), "cut"), events: GameEvent[] = [];
        expect(cut).toBeDefined();
        while (world.flight && world.flight.left > 0.3 && !events.some(({ kind }) => kind === "top")) events.push(...world.step(FRAME));
        const [top] = only(events, "top");
        if (!top || cut!.high === Infinity) continue;
        throws++;
        expect(cut!.high / top.high).toBeGreaterThan(0.93);
        expect(cut!.high / top.high).toBeLessThan(1.1);
        expect(cut!.before).toBeLessThan(cut!.high);
      }
    }
    expect(throws).toBeGreaterThan(5);
  });

  test("that gives up what is told gets to the edge, and one that gives up clearly less does not", () => {
    const hole: Hole = { ...HOLE, edge: 9 };
    for (const left of [0.12, 0.04]) {
      const { world } = launch({ hole });
      wait(world, left);
      const share = world.flight!.free!;
      expect(share).toBeGreaterThan(0.3);
      expect(share).toBeLessThan(0.7);
      // The rules keep the promise when it falls short by a trace.
      expect(throwOf(share + 0.01, left, { hole }).cut.high).toBeGreaterThan(0.95 * 9);
      expect(throwOf(share - 0.1, left, { hole }).cut.high).toBeLessThan(9);
    }
  }, 20_000);

  test("can set nothing free far from the hole, or where there is no edge, and to ask changes nothing", () => {
    const { world } = launch({ hole: { ...HOLE, edge: 9 } }), { world: calm } = launch({ hole: { ...HOLE, edge: 9 } }), { world: endless } = launch();
    expect(world.flight!.free).toBe(1);
    run(world, 1.5, () => world.flight?.free);
    run(calm, 1.5);
    expect(world.flight!.at).toEqual(calm.flight!.at);
    wait(endless, 0.04);
    expect(endless.flight!.free).toBe(1);
  });

  test("is told for the jelly that flies now, whatever was asked about the one before", () => {
    const hole: Hole = { ...HOLE, edge: 9 }, share = (asks: boolean) => {
      const { world } = launch({ hole });
      wait(world, 0.3);
      if (asks) expect(world.flight!.free).toBeGreaterThan(0.5);
      world.do({ kind: "launch", distance: LAUNCH, mass: 1, flavour: "lime", clockwise: false });
      wait(world, 0.02);
      return world.flight!.free!;
    };
    expect(Math.abs(share(true) - share(false))).toBeLessThan(0.013);
  });

  test("goes where the hand went, and the outer part stays the player's", () => {
    for (const [place, turn] of [[0.5, 0], [0.8, 0.5], [0.3, -0.4], [1, 0.2]] as const) {
      const { world, scene } = launch();
      wait(world, 0.35);
      const straight = across(world, place), middle = straight(0.5), c = Math.cos(turn), s = Math.sin(turn);
      const way = (t: number): Spot => ({ x: middle.x + c * (straight(t).x - middle.x) - s * (straight(t).y - middle.y), y: middle.y + s * (straight(t).x - middle.x) + c * (straight(t).y - middle.y) });
      const [cut] = only(swipe(world, way, 1e-9), "cut"), a = way(0), b = way(1), long = far({ x: b.x - a.x, y: b.y - a.y });
      const beside = ({ x, y }: Spot) => ((b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x)) / long, hole = Math.sign(beside({ x: 0, y: 0 }));
      for (const spot of [cut!.from, cut!.to, cut!.at]) expect(Math.abs(beside(spot))).toBeLessThan(0.02);
      // What one sees of the player's part is all on the other side of that line.
      const { surface: { position: p } } = scene.own, eye = 18;
      for (let i = 0; i < p.length; i += 3) expect(hole * beside({ x: (p[i]! * eye) / (eye - p[i + 2]!), y: (p[i + 1]! * eye) / (eye - p[i + 2]!) })).toBeLessThan(0.03);
      expect(cut!.mass + cut!.tail).toBeCloseTo(1, 6);
      expect(world.flight!.mass).toBe(cut!.mass);
    }
  });

  test("of a slow hand goes where it met the jelly, though that flies on in the meantime", () => {
    const shares = [1, 6, 14].map((frames) => {
      const { world } = launch();
      wait(world, 0.8);
      // Along with the jelly, as somebody would who follows it with the eyes: seen from there it is always the same straight way.
      // In the direction in which it flies, or a hand as slow as this would nearly stand still, and that does not cut.
      const events: GameEvent[] = [];
      for (let k = 0; k <= frames; k++) {
        world.stroke(k === 0 ? "start" : k === frames ? "end" : "move", across(world, 0.7, 0.6)(1 - k / frames));
        events.push(...world.step(FRAME));
      }
      return only(events, "cut")[0]!.tail;
    });
    expect(Math.abs(shares[1]! - shares[0]!)).toBeLessThan(0.06);
    expect(Math.abs(shares[2]! - shares[0]!)).toBeLessThan(0.08);
  });

  test("is made once by a swipe, however often that goes around, and again when the finger was lifted or has rested", () => {
    /** Goes to and fro across the jelly where it is, with a pause between two ways that is as long as this. */
    const cuts = (rest: number, lifts: boolean) => {
      const { world } = launch({ hole: { ...HOLE, drain: 0 }, distance: 3 });
      let many = 0;
      const step = () => (many += world.step(FRAME).filter((event) => event.kind === "cut" || (event.kind === "past" && event.outer)).length);
      world.stroke("start", across(world, 0.5)(0));
      for (let i = 0; i < 3; i++) {
        const way = across(world, 0.5, 0.9), from = i % 2;
        for (let k = 0; k <= 8; k++) world.stroke("move", way(from ? 1 - k / 8 : k / 8)), step();
        if (lifts) world.stroke("end", way(1 - from)), world.stroke("start", across(world, 0.5, 0.9)(1 - from));
        for (let t = 0; t < rest; t += FRAME) step();
      }
      return many;
    };
    expect(cuts(0, false)).toBe(1);
    expect(cuts(0.1, false)).toBeGreaterThan(1);
    expect(cuts(0, true)).toBeGreaterThan(1);
  });

  test("shows in the same frame, and the straight line of it before that", () => {
    const { world, scene } = launch();
    wait(world, 0.5);
    const before = scene.bodies.size;
    // Up to its middle, at a pace at which it is not through in a moment.
    for (const [phase, t] of [["start", 0.3], ["move", 0.36], ["move", 0.42], ["move", 0.48]] as const) {
      world.stroke(phase, across(world, 0.7)(t));
      expect(only(world.step(FRAME), "cut")).toEqual([]);
    }
    const { aim } = world, way = across(world, 0.7);
    expect(aim).not.toBeNull();
    // From side to side of the jelly.
    for (const spot of [aim!.from, aim!.to]) {
      const off = far({ x: spot.x - way(0.5).x, y: spot.y - way(0.5).y });
      expect(off).toBeGreaterThan(0.2);
      expect(off).toBeLessThan(0.6);
    }
    world.stroke("end", way(1));
    expect(only(world.step(FRAME), "cut")).toHaveLength(1);
    expect(scene.bodies.size).toBe(before + 1);
    expect(world.aim).toBeNull();
  });

  test("gives up what the line has shown before, whichever way the finger goes around with a jelly that turns", () => {
    for (const side of [1, -1]) {
      const { world } = launch({ clockwise: true }), { world: twin } = launch({ clockwise: true });
      for (const one of [world, twin]) wait(one, 0.25);
      const way = across(world, 0.7, 1.3), spot = (i: number) => way(0.5 + side * (i / 9 - 0.5));
      let line: ReturnType<typeof across> | null = null, cut: Of<"cut"> | undefined;
      world.stroke("start", spot(0));
      for (let i = 1; !cut; i++) {
        world.stroke("move", spot(i));
        [cut] = only(world.step(FRAME), "cut");
        if (line) continue;
        twin.step(FRAME);
        const { aim } = world;
        if (aim) line = (t) => ({ x: aim.from.x + (3 * t - 1) * (aim.to.x - aim.from.x), y: aim.from.y + (3 * t - 1) * (aim.to.y - aim.from.y) });
      }
      // The same jelly, cut at once along the first line that was shown.
      const [shown] = only(swipe(twin, line!, 1e-9), "cut");
      expect(Math.abs(cut.tail - shown!.tail)).toBeLessThan(0.02);
    }
  });

  test("feeds the hole with the tail", () => {
    const { world, scene } = launch();
    wait(world, 0.2);
    const [cut] = only(swipe(world, across(world, 0.8)), "cut"), events = run(world, 1.5), [fed] = only(events, "fed");
    expect(fed!.mass).toBeCloseTo(cut!.tail, 1);
    expect(fed!.time - cut!.time).toBeLessThan(0.5);
    expect(scene.bodies.size).toBe(1);
  });

  test("on the far side is told apart, and what is left falls in sooner", () => {
    const { world } = launch(), { world: other } = launch();
    wait(world, 2);
    wait(other, 2);
    const events = swipe(world, across(world, 1.5));
    expect(only(events, "cut")).toEqual([]);
    expect(only(events, "past")).toMatchObject([{ outer: true }]);
    expect(world.flight!.mass).toBeGreaterThan(0.75);
    expect(world.flight!.mass).toBeLessThan(1);
    const touch = (one: JellyWorld) => (wait(one, 0.02), one.time);
    expect(touch(world)).toBeLessThan(touch(other));
  });

  test("beside the jelly is told once, and a tap is not told at all", () => {
    const { world } = launch();
    run(world, 0.5);
    world.stroke("start", { x: 3, y: -3 });
    world.stroke("move", { x: 4, y: -3 });
    world.stroke("end", { x: 4, y: -2 });
    expect(only(world.step(FRAME), "past")).toMatchObject([{ outer: false }]);
    expect(only(run(world, 0.3), "past")).toEqual([]);
    world.stroke("start", { x: 3, y: -3 });
    world.stroke("end", { x: 3.05, y: -3 });
    expect(only(world.step(FRAME), "past")).toEqual([]);
    expect(world.flight!.mass).toBe(1);
  });

  test("still counts for a moment after the tip has touched the rim, and not after that", () => {
    const { world } = launch();
    while (world.flight!.gap > 0) world.step(FRAME);
    expect(world.flight!.left).toBeLessThanOrEqual(CAUGHT);
    run(world, 0.05);
    expect(only(swipe(world, across(world, 1)), "cut")).toHaveLength(1);
    expect(only(run(world, 0.6), "swallowed")).toEqual([]);
    const { world: late } = launch();
    while (late.flight!.gap > 0) late.step(FRAME);
    expect(only(run(late, 0.3), "swallowed")).toHaveLength(1);
  });
});

describe("something to eat", () => {
  /** On a round orbit of its own, the same way round as the jelly: so far from the hole, and so many radians ahead of the top. */
  const serve = (world: JellyWorld, id: number, r: number, ahead: number, mass: number, stays = false) => {
    const angle = Math.PI / 2 + ahead, v = Math.sqrt(world.hole.pull / r);
    world.do({ kind: "morsel", id, at: { x: r * Math.cos(angle), y: r * Math.sin(angle) }, speed: { x: -v * Math.sin(angle), y: v * Math.cos(angle) }, mass, ...(stays && { stays }) });
  };
  const middle = ({ position: p }: DeformedSurface): Spot => {
    let x = 0, y = 0;
    for (let i = 0; i < p.length; i += 3) (x += p[i]!), (y += p[i + 1]!);
    return { x: (3 * x) / p.length, y: (3 * y) / p.length };
  };

  test("flies as a point does, stays through a new launch, and is gone in the hole or when all is cleared", () => {
    const { world, scene } = launch({ hole: { ...HOLE, drain: 0 } });
    serve(world, 0, 3.6, 2, 0.1);
    world.do({ kind: "launch", distance: LAUNCH, mass: 1, flavour: "lime", clockwise: false });
    const small = [...scene.bodies.values()].find(({ surface: { position } }) => Math.abs(far(middle({ position, normal: position })) - 3.6) < 0.05)!, turn = Math.sqrt(HOLE.pull / 3.6 ** 3);
    run(world, 2);
    expect(far(middle(small.surface))).toBeCloseTo(3.6, 2);
    const angle = Math.PI / 2 + 2 + 2 * turn;
    expect(middle(small.surface).x).toBeCloseTo(3.6 * Math.cos(angle), 1);
    expect(middle(small.surface).y).toBeCloseTo(3.6 * Math.sin(angle), 1);
    const before = scene.bodies.size;
    // One that stands still falls right in.
    world.do({ kind: "morsel", id: 1, at: { x: 0, y: -1.5 }, speed: { x: 0, y: 0 }, mass: 0.05 });
    expect(scene.bodies.size).toBe(before + 1);
    run(world, 0.6);
    expect(scene.bodies.size).toBe(before);
    world.do({ kind: "clear" });
    expect(scene.bodies.size).toBe(0);
  });

  test("sinks through the gas as jelly does, unless it is told to stay", () => {
    const { world, scene } = launch(), own = new Set(scene.bodies.keys());
    serve(world, 0, 3.6, 2, 0.1);
    serve(world, 1, 3.6, 4, 0.1, true);
    const [sinks, stays] = [...scene.bodies.entries()].filter(([id]) => !own.has(id)).map(([, { surface }]) => () => far(middle(surface))) as [() => number, () => number];
    run(world, 8);
    // The gas brings a round orbit nearer by twice what it takes from the speed.
    const { drain, thins = 0 } = HOLE;
    expect(sinks()).toBeCloseTo((3.6 ** thins - 2 * thins * drain * 8) ** (1 / thins), 1);
    expect(sinks()).toBeLessThan(3.5);
    expect(stays()).toBeCloseTo(3.6, 2);
  });

  test("melts into the jelly that touches it: mass, momentum and turning around the hole stay what they were, and it is a round one again", () => {
    const { world, scene } = launch();
    wait(world, 0.2);
    swipe(world, across(world, 0.9));
    run(world, 0.8);
    const { at, speed, mass, stretch } = world.flight!, long = far(at), out = { x: at.x / long, y: at.y / long };
    // Just outside of it, on nearly the same way.
    const morsel = { at: { x: at.x + 0.62 * out.x, y: at.y + 0.62 * out.y }, speed: { x: speed.x - 1.2 * out.x, y: speed.y - 1.2 * out.y }, mass: 0.15 };
    world.do({ kind: "morsel", id: 7, ...morsel });
    let before = { mass: 0, x: 0, y: 0, turn: 0 }, now = before;
    /** In units of a whole jelly. */
    const total = (more: number) => {
      const own = [...world.air.bodies.values()].reduce((a, b) => (Math.hypot(a.middle[0] - at.x, a.middle[1] - at.y) < Math.hypot(b.middle[0] - at.x, b.middle[1] - at.y) ? a : b)), { each: [x, y, turn] } = sum([own], HOLE.pull), { mass } = world.flight!;
      return { mass: mass + more, x: mass * x!, y: mass * y!, turn: mass * turn! };
    };
    const events: GameEvent[] = [];
    while (only(events, "ate").length === 0 && events.length < 60) {
      before = total(0.15);
      events.push(...world.step(1 / 600));
      now = total(0);
    }
    expect(only(events, "ate")).toMatchObject([{ id: 7, mass: 0.15 }]);
    expect(now.mass).toBeCloseTo(mass + 0.15, 6);
    expect(now.mass).toBeCloseTo(before.mass, 6);
    // Its own part of both, from where it was then. A few milliseconds of the pull are in between.
    const [{ at: eaten }] = only(events, "ate") as [Of<"ate">];
    expect(now.x - before.x).toBeCloseTo(0.15 * morsel.speed.x, 0);
    expect(Math.abs(now.x - before.x - 0.15 * morsel.speed.x)).toBeLessThan(0.05);
    expect(Math.abs(now.y - before.y - 0.15 * morsel.speed.y)).toBeLessThan(0.05);
    expect(Math.abs(now.turn - before.turn - 0.15 * (eaten.x * morsel.speed.y - eaten.y * morsel.speed.x))).toBeLessThan(0.08);
    // Drawn out as it was, but round: as wide in the picture as deep.
    expect(world.flight!.stretch).toBeGreaterThan(0.8 * stretch);
    expect(world.flight!.stretch).toBeLessThan(1.25 * stretch);
    run(world, 0.6);
    expect(scene.own.shape.volume).toBeCloseTo((4 / 3) * Math.PI, 1);
    expect(only(run(world, 1), "ate")).toEqual([]);
  });

  test("makes it larger for the eye bit by bit, and not with a jump", () => {
    const { world, scene } = launch();
    wait(world, 0.2);
    swipe(world, across(world, 0.9));
    run(world, 0.8);
    const { at, speed } = world.flight!, long = far(at);
    world.do({ kind: "morsel", id: 1, at: { x: at.x * (1 + 0.6 / long), y: at.y * (1 + 0.6 / long) }, speed: { x: 0.75 * speed.x, y: 0.75 * speed.y }, mass: 0.2 });
    const reach = () => {
      const { x, y } = world.flight!.at, { position: p } = scene.own.surface;
      let far = 0;
      for (let i = 0; i < p.length; i += 3) far = Math.max(far, Math.hypot(p[i]! - x, p[i + 1]! - y));
      return far;
    };
    let ate = -1, last = 0, most = 0;
    for (let i = 0; i < 90; i++) {
      const events = world.step(FRAME), now = reach();
      if (only(events, "ate").length > 0) ate = i;
      // In the frame of the meal the morsel itself counts to the jelly.
      else if (ate >= 0) most = Math.max(most, Math.abs(now - last));
      last = now;
    }
    expect(ate).toBeGreaterThanOrEqual(0);
    expect(most).toBeLessThan(0.08);
  });

  test("never makes more than a whole one, and pushes nobody who is full", () => {
    const { world } = launch(), { world: other } = launch(), { at, speed } = world.flight!;
    world.do({ kind: "morsel", id: 1, at: { x: at.x + 0.5, y: at.y }, speed: { x: speed.x - 3, y: speed.y }, mass: 0.27 });
    const events = run(world, 0.5);
    run(other, 0.5);
    expect(only(events, "ate")).toHaveLength(1);
    expect(world.flight!.mass).toBe(1);
    expect(far({ x: world.flight!.at.x - other.flight!.at.x, y: world.flight!.at.y - other.flight!.at.y })).toBeLessThan(1e-6);
  });

  test("leaves a jelly that can be cut and thrown again, and that knows its end", () => {
    const { world } = launch();
    for (let i = 0; i < 16; i++) serve(world, i, 3.3, (i * Math.PI) / 8, 0.05);
    wait(world, 0.2);
    const [first] = only(swipe(world, across(world, 0.9)), "cut"), events: GameEvent[] = [];
    while (world.flight!.left > 0.2) events.push(...world.step(FRAME));
    const eaten = only(events, "ate").reduce((all, { mass }) => all + mass, 0);
    expect(eaten).toBeGreaterThan(0);
    expect(world.flight!.mass).toBeCloseTo(first!.mass + eaten, 6);
    // The end that was told comes, if nobody cuts.
    const { left } = world.flight!, begin = world.time;
    const [second] = only(swipe(world, across(world, 0.9)), "cut");
    expect(second!.left).toBeCloseTo(left, 6);
    expect(world.time - begin).toBeLessThan(0.02);
    let top = 0;
    while (world.flight && top === 0) for (const event of world.step(FRAME)) {
      // What it eats on the way out changes how far it gets.
      if (event.kind === "ate") return;
      if (event.kind === "top") top = event.high;
    }
    expect(second!.high / top).toBeGreaterThan(0.93);
    expect(second!.high / top).toBeLessThan(1.1);
  });
});

describe("the throw is worth a game", () => {
  // The lines of "Pass or stop" of docs/specs/1-throw.md. docs/world.md has the whole table, and how each word is meant.
  const LATE = 0.1;
  /** Seconds before the end at which it is 1.3 times as long as at rest. */
  function firstSeen(): number {
    const { world } = launch();
    let at = 0;
    while (world.flight!.gap > 0) {
      if (world.flight!.stretch < 1.3) at = world.time;
      world.step(FRAME);
    }
    return world.time - at;
  }

  test("a late cut throws at least twice as far as an early one, and a quarter of the picture", () => {
    const early = throwOf(0.3, firstSeen()), late = throwOf(0.3, LATE);
    expect(late.rise / early.rise).toBeGreaterThan(2);
    expect(late.rise).toBeGreaterThan(9 / 4);
    // It stays in the picture, whose nearest edge is 4.5 away.
    expect(late.top).toBeLessThan(4.5);
  }, 20_000);

  test("40% given up throws at least one and a half times as far as 20%", () => {
    for (const left of [firstSeen(), LATE]) expect(throwOf(0.4, left).rise / throwOf(0.2, left).rise).toBeGreaterThan(1.5);
  }, 20_000);
});

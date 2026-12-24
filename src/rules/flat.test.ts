import { expect, test } from "vitest";
import type { GameEvent, Hole, Spot } from "../contract.ts";
import { HOLE } from "../world/feel.ts";
import { createFlatWorld, STUFF, type FlatWorld, type Stuff } from "./flat.ts";

const FRAME = 1 / 60, CALM: Hole = { ...HOLE, drain: 0 };
/** Hard as wood, so that nothing but the cut moves its middle. */
const WOOD: Stuff = { ...STUFF, firm: 40, damping: 10 };
type Of<K extends GameEvent["kind"]> = Extract<GameEvent, { kind: K }>;
const only = <K extends GameEvent["kind"]>(events: readonly GameEvent[], kind: K) => events.filter((event): event is Of<K> => event.kind === kind);
const far = ({ x, y }: Spot) => Math.hypot(x, y);

function launch(distance: number, { hole = CALM, stuff = STUFF, clockwise = true }: { hole?: Hole; stuff?: Stuff; clockwise?: boolean } = {}): FlatWorld {
  const world = createFlatWorld({ x: 4.5, y: 4.5 }, stuff);
  world.do({ kind: "hole", hole, over: 0 });
  world.do({ kind: "launch", distance, mass: 1, flavour: "lime", clockwise });
  return world;
}
function run(world: FlatWorld, seconds: number, seen?: () => void): GameEvent[] {
  const events: GameEvent[] = [];
  for (let t = 0; t < seconds; t += FRAME) events.push(...world.step(FRAME)), seen?.();
  return events;
}
/** A swipe in one frame, across the line from the hole to the middle, so far nearer to the hole than that. */
function swipe(world: FlatWorld, nearer: number): readonly GameEvent[] {
  const { at } = world.flight!, d = far(at), out = { x: at.x / d, y: at.y / d }, spot = (t: number): Spot => ({ x: at.x - nearer * out.x - t * out.y, y: at.y - nearer * out.y + t * out.x });
  world.stroke("start", spot(-3));
  world.stroke("move", spot(3));
  world.stroke("end", spot(3));
  return world.step(FRAME);
}
/** The farthest point of the orbit of what is at distance `r + d` and turns around the hole as fast as something at `r`. */
const formula = (r: number, d: number) => {
  const near = 1 + d / r, half = 1 / (2 / near - near ** 2);
  return r * (2 * half - near);
};

test("without a cut the middle flies as a point would, and nothing is lost", () => {
  const world = launch(3, { stuff: WOOD }), lap = 2 * Math.PI * Math.sqrt(27 / HOLE.pull), away: number[] = [];
  const laps = only(run(world, 5.02 * lap, () => away.push(far(world.flight!.at))), "lap");
  expect(laps).toHaveLength(5);
  // The hole pulls a little more on the near half than less on the far one.
  expect(laps[4]!.time / (5 * lap)).toBeGreaterThan(0.95);
  expect(laps[4]!.time / (5 * lap)).toBeLessThan(1);
  expect(Math.min(...away)).toBeGreaterThan(2.85);
  expect(Math.max(...away)).toBeLessThan(3.01);
});

test("the drain brings it nearer, twice as fast as it takes the speed, and faster near the hole when it is thicker there", () => {
  for (const [drain, thins] of [[0.02, 0], [0.245, 2.5]] as const) {
    const world = launch(3, { stuff: WOOD, hole: { ...CALM, drain, thins } });
    run(world, 5);
    let sum = 0, many = 0;
    run(world, 4, () => ((sum += far(world.flight!.at)), many++));
    const exact = thins ? (3 ** thins - 2 * thins * drain * 7) ** (1 / thins) : 3 * Math.exp(-2 * drain * 7);
    expect(sum / many / exact).toBeCloseTo(1, 1);
  }
});

test("what is kept is thrown out as far as the formula says, some seven times as far as its middle has moved", () => {
  for (const [r, nearer] of [[3.5, 0.3], [3, 0.2], [3, 0.05], [2.4, 0.2]] as const) {
    const world = launch(r, { stuff: WOOD }), points = world.jelly!.x.filter((_, i) => i % 2).map((y) => y - r), kept = points.filter((y) => y > -nearer), d = kept.reduce((sum, y) => sum + y, 0) / kept.length;
    const [cut] = only(swipe(world, nearer), "cut"), [top] = only(run(world, 20), "top");
    expect(cut!.tail).toBeCloseTo(1 - kept.length / points.length, 6);
    expect(cut!.high / formula(r, d)).toBeCloseTo(1, 1);
    expect(top!.high / cut!.high).toBeCloseTo(1, 1);
    // Seven times for a small way, and more for a larger one.
    if (d < 0.1) expect((cut!.high - r) / d).toBeGreaterThan(6.3);
    if (d < 0.1) expect((cut!.high - r) / d).toBeLessThan(8.5);
  }
});

test("the tide draws it out more the nearer it is, and points it at the hole", () => {
  const stretch = [3.2, 2.7, 2.2].map((distance) => {
    const world = launch(distance), seen: number[] = [];
    run(world, 2, () => seen.push(world.flight!.stretch));
    return Math.max(...seen);
  });
  expect(stretch[1]).toBeGreaterThan(1.03 * stretch[0]!);
  expect(stretch[2]).toBeGreaterThan(1.05 * stretch[1]!);
});

test("nothing is added at a cut: speed and place of both parts together stay what they were", () => {
  const world = launch(2.2);
  run(world, 1);
  const sums = () => [world.jelly!, ...world.tails].flatMap(({ x, v }) => [x, v]).reduce((all, list, i) => (list.forEach((a, k) => (all[2 * (i % 2) + (k % 2)]! += a)), all), [0, 0, 0, 0]);
  const { at, speed } = world.flight!, many = world.jelly!.x.length / 2;
  // One step long, as short as can be, so that nothing has moved yet.
  const d = far(at), spot = (t: number): Spot => ({ x: at.x * (1 - 0.1 / d) - t * at.y, y: at.y * (1 - 0.1 / d) + t * at.x });
  world.stroke("start", spot(-1));
  world.stroke("move", spot(1));
  expect(only(world.step(1e-9), "cut")).toHaveLength(1);
  const after = sums().map((sum) => sum / many);
  [at.x, at.y, speed.x, speed.y].forEach((was, i) => expect(after[i]).toBeCloseTo(was, 5));
});

test("too near is the end, and one is told how long there is left before", () => {
  const world = launch(1.9, { hole: HOLE }), told: { readonly time: number; readonly left: number }[] = [];
  const events = run(world, 9, () => world.flight && told.push({ time: world.time, left: world.flight.left })), [end] = only(events, "swallowed");
  expect(end).toBeDefined();
  const known = told.filter(({ time, left }) => left < Infinity && time < end!.time);
  expect(known.length).toBeGreaterThan(30);
  for (const { time, left } of known) expect(time + left).toBeCloseTo(end!.time, 0);
  expect(world.flight).toBeNull();
});

test("a cut in time saves it, and the tail is eaten", () => {
  const world = launch(1.9, { hole: HOLE });
  while (world.flight!.left > 0.3) world.step(FRAME);
  const { mass, gap } = world.flight!, [cut] = only(swipe(world, 0.2), "cut");
  expect(cut!.mass).toBeCloseTo(mass * (1 - cut!.tail), 6);
  expect(cut!.gap).toBeCloseTo(gap, 1);
  expect(cut!.high).toBeGreaterThan(cut!.before);
  const events = run(world, 1.5);
  expect(only(events, "swallowed")).toEqual([]);
  expect(only(events, "fed")[0]!.mass).toBeCloseTo(cut!.tail, 6);
});

test("one is told what a cut has to give up to get beyond the edge, and that is true", () => {
  const near = (hole: Hole) => {
    const world = launch(2.3, { hole });
    while (world.flight!.left > 0.05) world.step(FRAME);
    return world;
  };
  const hole = { ...HOLE, edge: 9 }, share = near(hole).flight!.free!, cuts = Array.from({ length: 30 }, (_, i) => only(swipe(near(hole), i / 30), "cut")[0]).filter((cut) => cut !== undefined);
  expect(share).toBeGreaterThan(0.25);
  expect(share).toBeLessThan(0.7);
  // One point of the jelly more or less, since it is made of some sixty.
  for (const { tail, high } of cuts) if (Math.abs(tail - share) > 0.04) expect(high > 9, `gives up ${tail}`).toBe(tail > share);
  expect(near(HOLE).flight!.free).toBe(1);
  expect(launch(3, { hole }).flight!.free).toBe(1);
});

test("what a cut has to give up is told for the jelly that flies now, whatever was asked about the one before", () => {
  const hole = { ...HOLE, edge: 9 }, share = (asks: boolean) => {
    const world = launch(2.3, { hole });
    while (world.flight!.left > 0.3) world.step(FRAME);
    if (asks) expect(world.flight!.free).toBeGreaterThan(0.4);
    world.do({ kind: "launch", distance: 2.3, mass: 1, flavour: "lime", clockwise: true });
    while (world.flight!.left > 0.02) world.step(FRAME);
    return world.flight!.free;
  };
  expect(share(true)).toBeCloseTo(share(false)!, 2);
});

test("cutting off the far end is told apart, and so is a swipe at nothing", () => {
  const world = launch(2.6);
  run(world, 0.3);
  const [past] = only(swipe(world, -0.22), "past");
  expect(past!.outer).toBe(true);
  expect(world.flight!.mass).toBeGreaterThan(0.7);
  const [miss] = only(swipe(world, 2), "past");
  expect(miss!.outer).toBe(false);
});

test("a swipe makes one cut, however often it goes around, and another one after a rest", () => {
  const cuts = (rest: number) => {
    const world = launch(3), across = (t: number): Spot => {
      const { at } = world.flight!;
      return { x: at.x * 0.98 - (t * at.y) / 3, y: at.y * 0.98 + (t * at.x) / 3 };
    };
    let many = 0;
    const step = () => (many += only(world.step(FRAME), "cut").length);
    world.stroke("start", across(-1));
    for (const way of [1, -1, 1]) {
      for (let k = -4; k <= 4; k++) world.stroke("move", across((way * k) / 4)), step();
      for (let t = 0; t < rest; t += FRAME) step();
    }
    return many;
  };
  expect(cuts(0)).toBe(1);
  expect(cuts(0.1)).toBeGreaterThan(1);
});

test("one sees the cut that is about to be made", () => {
  const world = launch(2.6), { x, y } = world.flight!.at;
  world.stroke("start", { x: x - 1, y });
  world.stroke("move", { x: x + 0.2, y });
  world.step(1e-9);
  const { from, to } = world.aim!;
  expect(from.x).toBeCloseTo(x - STUFF.size, 1);
  expect(to.x).toBeCloseTo(x + STUFF.size, 1);
  world.stroke("move", { x: x + 1, y });
  world.stroke("end", { x: x + 1, y });
  const [cut] = only(world.step(1e-9), "cut");
  expect(cut!.from.x).toBeCloseTo(from.x, 1);
  expect(world.aim).toBeNull();
});

test("what it touches melts into it, makes it round and never more than whole", () => {
  const world = launch(3), morsel = (id: number, mass: number) => {
    const { at, speed } = world.flight!;
    world.do({ kind: "morsel", id, at: { x: at.x * 1.1, y: at.y * 1.1 }, speed, mass });
  };
  swipe(world, 0.05);
  const { mass } = world.flight!, before = world.flight!.speed;
  expect(mass).toBeLessThan(0.75);
  morsel(1, 0.1);
  const [ate] = only(run(world, 0.1), "ate");
  expect(ate).toMatchObject({ id: 1, mass: 0.1 });
  expect(world.flight!.mass).toBeCloseTo(mass + 0.1, 6);
  // It goes on as it did.
  expect(world.flight!.speed.x).toBeCloseTo(before.x, 0);
  morsel(2, 0.9);
  run(world, 0.1);
  expect(world.flight!.mass).toBe(1);
  expect(world.morsels).toEqual([]);
});

test("what nobody eats goes on around the hole", () => {
  const world = launch(3), v = Math.sqrt(HOLE.pull / 4);
  world.do({ kind: "morsel", id: 7, at: { x: 0, y: -4 }, speed: { x: v, y: 0 }, mass: 0.05 });
  run(world, 3);
  const { at } = world.morsels[0]!;
  expect(far(at)).toBeCloseTo(4, 2);
  expect(at.x).toBeCloseTo(4 * Math.sin(world.time * Math.sqrt(HOLE.pull / 64)), 1);
  world.do({ kind: "clear" });
  expect(world.morsels).toEqual([]);
});

test("it can fly the other way round, and time can run slower", () => {
  const right = launch(2.6), left = launch(2.6, { clockwise: false });
  right.do({ kind: "time", pace: 0.5, over: 0 });
  run(right, 2);
  run(left, 1);
  expect(right.flight!.at.x).toBeGreaterThan(1);
  expect(left.flight!.at.x).toBeCloseTo(-right.flight!.at.x, 1);
  expect(left.flight!.laps).toBeCloseTo(right.flight!.laps, 2);
});

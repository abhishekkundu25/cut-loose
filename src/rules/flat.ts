/**
 * The world without jelly, for tests, for players made of code and for flat.html. A handful of points on springs flies around
 * the hole, and each point gets the pull at its own place. That is all: tide, throw and tumbling follow from it, as they do
 * in real jelly.
 */
import type { Flight, GameEvent, Hole, Spot, World } from "../contract.ts";

/** What the jelly is made of. */
export interface Stuff {
  /** Radius of a whole jelly at rest, in metres. */
  readonly size: number;
  /** How hard its springs pull back, per metre and mass. */
  readonly firm: number;
  /** How much of the speed between two neighbours is lost in a second. */
  readonly damping: number;
}
export const STUFF: Stuff = { size: 0.6, firm: 420, damping: 2 };
export const HOLE: Hole = { rim: 0.45, pull: 40, drain: 0.03 };

/** A piece of jelly, to be drawn: two numbers for each point, and pairs of points that hold each other. */
export interface Lump {
  x: Float64Array;
  v: Float64Array;
  links: Uint16Array;
  /** The same points at rest. */
  home: Float64Array;
  /** How far it reaches around its links. */
  readonly skin: number;
  /** It has touched the hole, and falls in. */
  caught: boolean;
}

export interface FlatWorld extends World {
  half: Spot;
  readonly jelly: Lump | null;
  /** What was cut off and is not gone yet. */
  readonly tails: readonly Lump[];
}

/** Points from the middle of a whole jelly to its edge. */
const RINGS = 4;
/** The longest step of the simulation, in seconds. */
const STEP = 1 / 240;
/** How many seconds are looked ahead to know how long there is left. */
const AHEAD = 4;
/** The blade is looked at so often on its way, and has to go through this part of the jelly when it is lifted inside. */
const NEAR = 0.05, ENOUGH = 0.6;
/** When less than this stays outside, it was the far end that was cut off. */
const LEAST_KEPT = 0.25;
/** What the hole has caught loses its speed so fast. */
const CATCH = 9;

export function createFlatWorld(half: Spot, stuff: Stuff = STUFF): FlatWorld {
  let time = 0, pace = 1, goal = 1, change = 0, events: GameEvent[] = [];
  let from = HOLE, to = HOLE, since = 0, over = 0;
  let jelly: Lump | null = null, tails: Lump[] = [], laps = 0, angle = 0;
  /** Where a throw is: right after the cut the jelly may still sink a little before it rises. */
  let thrown: "no" | "cut" | "rises" = "no";
  /** Mass of one point, and 1 when it flies against the clock. */
  let grain = 0, way = 1;
  /** Flies ahead of the jelly as if nobody cut any more. */
  let ghost: { readonly lump: Lump; time: number } | null = null;
  let stroke = 0, blade: Spot | null = null, went = 0, hits = 0, clock = 0;
  /** Where the blade came into the jelly, seen from the middle of that, and when. */
  let entry: (Spot & { readonly at: number }) | null = null;
  let moves: { readonly phase: "start" | "move" | "end"; readonly at: Spot }[] = [];

  function holeAt(when: number): Hole {
    const t = over > 0 ? Math.min(1, (when - since) / over) : 1, mix = (a: number, b: number) => a + (b - a) * t;
    return t === 1 ? to : { rim: mix(from.rim, to.rim), pull: mix(from.pull, to.pull), drain: mix(from.drain, to.drain) };
  }

  function launch(distance: number, whole: number, clockwise: boolean): void {
    const { points, links, skin } = ball(stuff.size * Math.cbrt(whole)), turn = (clockwise ? -1 : 1) * Math.sqrt(holeAt(time).pull / distance ** 3);
    const x = points.map((p, i) => (i % 2 ? p + distance : p));
    jelly = { x, v: x.map((_, i) => (i % 2 ? turn * x[i - 1]! : -turn * x[i + 1]!)), links, home: points, skin, caught: false };
    [grain, way, laps, angle, thrown, tails] = [(2 * whole) / x.length, clockwise ? -1 : 1, 0, Math.PI / 2, "no", []];
    foresee();
    events.push({ kind: "launched", time, at: { x: 0, y: distance }, mass: whole });
  }

  const massOf = (one: Lump) => (grain * one.x.length) / 2;

  function foresee(): void {
    ghost = jelly && !jelly.caught ? { lump: { ...jelly, x: jelly.x.slice(), v: jelly.v.slice() }, time } : null;
  }

  function left(): number {
    if (!ghost) return jelly ? 0 : Infinity;
    while (!ghost.lump.caught && ghost.time < time + AHEAD) {
      const hole = holeAt(ghost.time);
      move(ghost.lump, hole, stuff, STEP);
      ghost.time += STEP;
      ghost.lump.caught = nearest(ghost.lump) < hole.rim;
    }
    return ghost.lump.caught ? Math.max(0, ghost.time - time) : Infinity;
  }

  function flight(): Flight | null {
    if (!jelly) return null;
    const { near, far } = ends(jelly), { x, home, skin } = jelly, [nx, ny] = [x[near]!, x[near + 1]!], out = Math.hypot(nx, ny) || 1;
    const long = Math.hypot(x[far]! - nx, x[far + 1]! - ny), rest = Math.hypot(home[far]! - home[near]!, home[far + 1]! - home[near + 1]!);
    const tip = { x: nx * (1 - skin / out), y: ny * (1 - skin / out) };
    return { at: middle(x), speed: middle(jelly.v), mass: massOf(jelly), stretch: (long + 2 * skin) / (rest + 2 * skin), tip, gap: Math.max(0, out - skin - holeAt(time).rim), laps, left: left() };
  }

  /** Cuts along the line through two places that are seen from the middle of the jelly. */
  function cut(a: Spot, b: Spot, speed: number): void {
    const one = jelly!, { x, v } = one, { x: cx, y: cy } = middle(x);
    const side = (i: number) => (b.x - a.x) * (x[i + 1]! - cy - a.y) - (b.y - a.y) * (x[i]! - cx - a.x) > 0;
    const parts = [part(one, side), part(one, (i) => !side(i))].filter(({ x }) => x.length > 0);
    if (parts.length < 2) return;
    hits++;
    const [inner, outer] = parts.sort((p, q) => far(middle(p.x)) - far(middle(q.x))) as [Lump, Lump], share = inner.x.length / x.length;
    const line = through(one, { x: cx + a.x, y: cy + a.y }, { x: cx + b.x, y: cy + b.y }), at = { x: (line.from.x + line.to.x) / 2, y: (line.from.y + line.to.y) / 2 }, isWrong = 1 - share < LEAST_KEPT, { stretch, gap, left } = flight()!, { pull } = holeAt(time);
    const before = highest(middle(x), middle(v), pull);
    jelly = isWrong ? inner : outer;
    tails.push(isWrong ? outer : inner);
    const now = middle(jelly.x);
    angle = Math.atan2(now.y, now.x);
    foresee();
    if (isWrong) return void events.push({ kind: "past", time, stroke, at, outer: true });
    thrown = "cut";
    events.push({ kind: "cut", time, stroke, at, ...line, speed, tail: share, mass: massOf(jelly), stretch, gap, left, high: highest(now, middle(jelly.v), pull), before });
  }

  /** Follows the blade from one place to the next, in steps so short that it cannot jump over anything. */
  function follow(a: Spot, b: Spot, dt: number): void {
    const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / NEAR));
    for (let i = 1; i <= steps && jelly && !jelly.caught; i++) {
      const { x, y } = middle(jelly.x), at = { x: a.x + ((b.x - a.x) * i) / steps - x, y: a.y + ((b.y - a.y) * i) / steps - y }, when = clock + (dt * i) / steps;
      const isOver = touches(jelly, at.x + x, at.y + y);
      if (isOver && !entry) entry = { ...at, at: when };
      else if (!isOver && entry) {
        const { at: began, ...begin } = entry, way = Math.hypot(at.x - begin.x, at.y - begin.y);
        entry = null;
        if (way > 2 * NEAR) cut(begin, at, way / Math.max(1e-3, when - began));
      }
    }
  }

  /** The blade is lifted inside: most of the way through is as good as through. */
  function lift(spot: Spot): void {
    if (!jelly || jelly.caught || !entry) return;
    const { x: cx, y: cy } = middle(jelly.x), at = { x: spot.x - cx, y: spot.y - cy }, dx = at.x - entry.x, dy = at.y - entry.y, long = Math.hypot(dx, dy);
    if (long < 2 * NEAR) return;
    const { from, to } = through(jelly, { x: cx + entry.x, y: cy + entry.y }, spot);
    if (long > ENOUGH * Math.hypot(to.x - from.x, to.y - from.y)) cut(entry, at, long / Math.max(1e-3, clock - entry.at));
  }

  function strokes(dt: number): void {
    const many = moves.filter(({ phase }) => phase !== "start").length || 1;
    for (const { phase, at } of moves) {
      if (phase === "start") {
        [entry, went, hits] = [null, 0, 0];
        stroke++;
        events.push({ kind: "stroke", time, stroke, phase, at });
      } else if (blade) {
        const way = Math.hypot(at.x - blade.x, at.y - blade.y);
        went += way;
        follow(blade, at, dt / many);
        clock += dt / many;
        events.push({ kind: "blade", time, at, speed: way / Math.max(1e-3, dt / many) });
      }
      blade = at;
      if (phase !== "end") continue;
      lift(at);
      if (!hits && went > 0.3 && jelly && !jelly.caught) events.push({ kind: "past", time, stroke, at, outer: false });
      events.push({ kind: "stroke", time, stroke, phase, at });
      [blade, entry] = [null, null];
    }
    moves = [];
  }

  /** What is caught goes in point by point. Returns whether something is still outside. */
  function sink(one: Lump, hole: Hole, dt: number): boolean {
    move(one, hole, stuff, dt);
    Object.assign(one, part(one, (i) => Math.hypot(one.x[i]!, one.x[i + 1]!) > hole.rim), { caught: true });
    return one.x.length > 0;
  }

  function fly(dt: number): void {
    const hole = holeAt(time);
    time += dt;
    tails = tails.filter((one) => {
      if (one.caught) return sink(one, hole, dt);
      move(one, hole, stuff, dt);
      if (nearest(one) < hole.rim) {
        one.caught = true;
        events.push({ kind: "fed", time, at: middle(one.x), mass: massOf(one) });
      }
      return true;
    });
    if (jelly?.caught && !sink(jelly, hole, dt)) jelly = null;
    if (!jelly || jelly.caught) return;
    const before = far(middle(jelly.x));
    move(jelly, hole, stuff, dt);
    const at = middle(jelly.x), now = Math.atan2(at.y, at.x), whole = Math.floor(laps);
    laps += (way * Math.atan2(Math.sin(now - angle), Math.cos(now - angle))) / (2 * Math.PI);
    angle = now;
    if (Math.floor(laps) > whole) events.push({ kind: "lap", time, laps: Math.floor(laps), at });
    if (thrown === "cut" && far(at) > before) thrown = "rises";
    else if (thrown === "rises" && far(at) < before) {
      thrown = "no";
      events.push({ kind: "top", time, at, high: before });
    }
    if (nearest(jelly) < hole.rim) {
      jelly.caught = true;
      ghost = null;
      events.push({ kind: "swallowed", time, at, mass: massOf(jelly) });
    }
  }

  return {
    half,
    get time() {
      return time;
    },
    get hole() {
      return holeAt(time);
    },
    get flight() {
      return flight();
    },
    get aim() {
      if (!jelly || jelly.caught || !entry || !blade) return null;
      const { x, y } = middle(jelly.x), begin = { x: x + entry.x, y: y + entry.y };
      return Math.hypot(blade.x - begin.x, blade.y - begin.y) > 2 * NEAR ? through(jelly, begin, blade) : null;
    },
    get jelly() {
      return jelly;
    },
    get tails() {
      return tails;
    },
    do(command) {
      if (command.kind === "launch") launch(command.distance, command.mass, command.clockwise);
      else if (command.kind === "hole") {
        [from, to, since, over] = [holeAt(time), command.hole, time, command.over];
        foresee();
      } else if (command.kind === "time") {
        goal = command.pace;
        change = Math.abs(goal - pace) / Math.max(command.over, 1e-6);
        if (command.over === 0) pace = goal;
      } else if (command.kind === "clear") [jelly, ghost, tails] = [null, null, []];
    },
    stroke(phase, at) {
      moves.push({ phase, at });
    },
    step(real) {
      const before = pace;
      pace = pace < goal ? Math.min(goal, pace + change * real) : Math.max(goal, pace - change * real);
      // As in the real world the cut comes first, so that it is in the next picture.
      strokes(real);
      const dt = (real * (before + pace)) / 2, steps = Math.ceil(dt / STEP);
      for (let i = 0; i < steps; i++) fly(dt / steps);
      const happened = events;
      events = [];
      return happened;
    },
  };
}

/** How far out something gets that is here and this fast: the farthest point of its orbit. Infinity when it never comes back. */
export function highest({ x, y }: Spot, { x: vx, y: vy }: Spot, pull: number): number {
  const energy = (vx * vx + vy * vy) / 2 - pull / Math.hypot(x, y), spin = x * vy - y * vx;
  return energy < 0 ? (-pull / (2 * energy)) * (1 + Math.sqrt(Math.max(0, 1 + (2 * energy * spin * spin) / (pull * pull)))) : Infinity;
}

const far = ({ x, y }: Spot): number => Math.hypot(x, y);

function middle(list: Float64Array): Spot {
  let x = 0, y = 0;
  for (let i = 0; i < list.length; i += 2) (x += list[i]!), (y += list[i + 1]!);
  return { x: (2 * x) / list.length, y: (2 * y) / list.length };
}

/** The points that are nearest to the hole and farthest from it. */
function ends({ x }: Lump): { readonly near: number; readonly far: number } {
  let near = 0, far = 0, least = Infinity, most = -1;
  for (let i = 0; i < x.length; i += 2) {
    const d = x[i]! * x[i]! + x[i + 1]! * x[i + 1]!;
    if (d < least) [least, near] = [d, i];
    if (d > most) [most, far] = [d, i];
  }
  return { near, far };
}
function nearest({ x, skin }: Lump): number {
  let least = Infinity;
  for (let i = 0; i < x.length; i += 2) least = Math.min(least, x[i]! * x[i]! + x[i + 1]! * x[i + 1]!);
  return Math.sqrt(least) - skin;
}

/** A round piece of a grid of triangles, `size` in radius. */
function ball(size: number): { readonly points: Float64Array; readonly links: Uint16Array; readonly skin: number } {
  const wide = size / (RINGS + 0.5), points: number[] = [], links: number[] = [];
  for (let row = -RINGS; row <= RINGS; row++) {
    const many = 2 * RINGS + 1 - Math.abs(row);
    for (let i = 0; i < many; i++) points.push(wide * (i - (many - 1) / 2), (wide * row * Math.sqrt(3)) / 2);
  }
  for (let i = 0; i < points.length; i += 2) for (let k = 0; k < i; k += 2) if (Math.hypot(points[i]! - points[k]!, points[i + 1]! - points[k + 1]!) < 1.1 * wide) links.push(k, i);
  return { points: Float64Array.from(points), links: Uint16Array.from(links), skin: wide / 2 };
}

/** The points for which `takes` is true, with the links between them. */
function part({ x, v, home, links, skin }: Lump, takes: (i: number) => boolean): Lump {
  const from: number[] = [], to = new Map<number, number>(), kept: number[] = [];
  for (let i = 0; i < x.length; i += 2) if (takes(i)) to.set(i, from.length), from.push(i, i + 1);
  for (let k = 0; k < links.length; k += 2) {
    const a = to.get(links[k]!), b = to.get(links[k + 1]!);
    if (a !== undefined && b !== undefined) kept.push(a, b);
  }
  const pick = (list: Float64Array) => Float64Array.from(from, (i) => list[i]!);
  return { x: pick(x), v: pick(v), home: pick(home), links: Uint16Array.from(kept), skin, caught: false };
}

/** The line through two places, from where it comes into the jelly to where it leaves it. */
function through({ x, links, skin }: Lump, a: Spot, b: Spot): { readonly from: Spot; readonly to: Spot } {
  const long = Math.hypot(b.x - a.x, b.y - a.y) || 1, dx = (b.x - a.x) / long, dy = (b.y - a.y) / long;
  let first = Infinity, last = -Infinity;
  for (let k = 0; k < links.length; k += 2) {
    const i = links[k]!, j = links[k + 1]!, off = (n: number) => dx * (x[n + 1]! - a.y) - dy * (x[n]! - a.x), along = (n: number) => dx * (x[n]! - a.x) + dy * (x[n + 1]! - a.y);
    const oi = off(i), oj = off(j);
    if (oi > 0 === oj > 0) continue;
    const t = along(i) + ((along(j) - along(i)) * oi) / (oi - oj);
    [first, last] = [Math.min(first, t - skin), Math.max(last, t + skin)];
  }
  if (first > last) [first, last] = [0, long];
  return { from: { x: a.x + first * dx, y: a.y + first * dy }, to: { x: a.x + last * dx, y: a.y + last * dy } };
}

function touches({ x, links, skin }: Lump, px: number, py: number): boolean {
  for (let k = 0; k < links.length; k += 2) {
    const a = links[k]!, b = links[k + 1]!, dx = x[b]! - x[a]!, dy = x[b + 1]! - x[a + 1]!, ex = px - x[a]!, ey = py - x[a + 1]!;
    const t = Math.min(1, Math.max(0, (ex * dx + ey * dy) / (dx * dx + dy * dy || 1)));
    if ((ex - t * dx) ** 2 + (ey - t * dy) ** 2 < skin * skin) return true;
  }
  return false;
}

/** Half of the way, all that pulls, and the other half. */
function move({ x, v, links, home, caught }: Lump, { pull, drain }: Hole, { firm, damping }: Stuff, dt: number): void {
  const half = dt / 2, keeps = Math.exp(-(caught ? CATCH : drain) * dt);
  for (let i = 0; i < x.length; i++) x[i]! += half * v[i]!;
  for (let i = 0; i < x.length; i += 2) {
    const px = x[i]!, py = x[i + 1]!, d = Math.hypot(px, py), a = (dt * pull) / (d * d * d);
    v[i] = keeps * (v[i]! - a * px);
    v[i + 1] = keeps * (v[i + 1]! - a * py);
  }
  for (let k = 0; k < links.length; k += 2) {
    const a = links[k]!, b = links[k + 1]!, dx = x[b]! - x[a]!, dy = x[b + 1]! - x[a + 1]!, long = Math.hypot(dx, dy) || 1e-9;
    const rest = Math.hypot(home[b]! - home[a]!, home[b + 1]! - home[a + 1]!), fast = ((v[b]! - v[a]!) * dx + (v[b + 1]! - v[a + 1]!) * dy) / long;
    const f = (dt * (firm * (long - rest) + damping * fast)) / long;
    v[a]! += f * dx;
    v[a + 1]! += f * dy;
    v[b]! -= f * dx;
    v[b + 1]! -= f * dy;
  }
  for (let i = 0; i < x.length; i++) x[i]! += half * v[i]!;
}

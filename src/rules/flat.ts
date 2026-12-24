/**
 * The world without jelly, for tests, for players made of code and for flat.html. A handful of points on springs flies around
 * the hole, and each point gets the pull at its own place. That is all: tide, throw and tumbling follow from it, as they do
 * in real jelly. `node scripts/rules-fit.mjs` brings it to that.
 */
import type { Flight, GameEvent, Hole, MorselId, Spot, World } from "../contract.ts";
import { BLADE_MEMORY, HOLE, SLOWEST } from "../world/feel.ts";

/** What the jelly is made of. */
export interface Stuff {
  /** Radius of a whole jelly at rest, in metres. */
  readonly size: number;
  /** How hard it is to draw out: the square of the speed at which a tug runs along it. */
  readonly firm: number;
  /** How much of the speed between two neighbours is lost in a second. */
  readonly damping: number;
}
/** As the jelly of the real world is at the moment. */
export const STUFF: Stuff = { size: 0.415, firm: 2.4, damping: 8 };

/** A piece of jelly, to be drawn: two numbers for each point, and pairs of points that hold each other. */
export interface Lump {
  x: Float64Array;
  v: Float64Array;
  /** The same points at rest. */
  home: Float64Array;
  links: Uint16Array;
  /** How long each link is at rest. */
  rest: Float64Array;
  /** How far it reaches around its links. */
  readonly skin: number;
  /** For how many seconds the hole has had hold of it. */
  held: number;
}

/** Something to eat. */
export interface Morsel {
  readonly id: MorselId;
  readonly at: Spot;
  readonly speed: Spot;
  readonly mass: number;
  /** Its radius. */
  readonly size: number;
  /** The gas does not slow it down. */
  readonly stays: boolean;
}

export interface FlatWorld extends World {
  half: Spot;
  readonly jelly: Lump | null;
  readonly morsels: readonly Morsel[];
  /** What was cut off and is not gone yet. */
  readonly tails: readonly Lump[];
}

/** Points from the middle of a whole jelly to its edge. */
const RINGS = 4;
/** The longest step of the simulation, in seconds. */
const STEP = 1 / 120;
/** How many seconds are looked ahead to know how long there is left, and to find the farthest point of a throw. */
const AHEAD = 4, FARTHEST = 20;
/** The blade is looked at so often on its way, and has to go through this part of the jelly when it is lifted inside. */
const NEAR = 0.05, ENOUGH = 0.6;
/** When less than this stays outside, it was the far end that was cut off. */
const LEAST_KEPT = 0.25;
/** Giving up more than this sets nobody free that anybody would want to be. And when a throw is so far on its way to the edge it flies as a point. */
const MOST_FREE = 0.7, OUT = 0.42;
/** As in the real world: what is inside of the rim sinks this fast, what hangs on it loses its way, and after so many real seconds nothing can be saved. */
const SINK = 7, REEL = 14, HELD = 0.15;

export function createFlatWorld(half: Spot, stuff: Stuff = STUFF): FlatWorld {
  let time = 0, pace = 1, goal = 1, change = 0, events: GameEvent[] = [];
  let from = HOLE, to = HOLE, since = 0, over = 0;
  let jelly: Lump | null = null, tails: Tail[] = [], morsels: Floating[] = [], laps = 0, angle = 0;
  /** Mass of the jelly, and 1 when it flies against the clock. */
  let mass = 0, way = 1;
  /** Where a throw is: right after the cut the jelly may still sink a little before it rises. */
  let thrown: "no" | "cut" | "rises" = "no";
  /** Flies ahead of the jelly as if nobody cut any more. */
  let ghost: Ghost | null = null;
  /** The share that had to go in the frame before to set the jelly free, or 0. */
  let free = 0;
  let stroke = 0, blade: Spot | null = null, went = 0, hits = 0, clock = 0;
  /** As in the real world one swipe makes one cut, and the next one begins when the finger is lifted or has rested for so many seconds. */
  let isSpent = false, rests = 0;
  /** Where the blade came into the jelly, seen from the middle of that, and when. */
  let entry: (Spot & { readonly at: number }) | null = null;
  let moves: { readonly phase: "start" | "move" | "end"; readonly at: Spot }[] = [];

  function holeAt(when: number): Hole {
    const t = over > 0 ? Math.min(1, (when - since) / over) : 1, mix = (a: number, b: number) => a + (b - a) * t;
    return t === 1 ? to : { ...to, rim: mix(from.rim, to.rim), pull: mix(from.pull, to.pull), drain: mix(from.drain, to.drain) };
  }

  function launch(distance: number, whole: number, clockwise: boolean): void {
    const ball = roundOne(stuff.size * Math.cbrt(whole)), turn = (clockwise ? -1 : 1) * Math.sqrt(holeAt(time).pull / distance ** 3), x = ball.home.map((p, i) => (i % 2 ? p + distance : p));
    jelly = { ...ball, x, v: x.map((_, i) => (i % 2 ? turn * x[i - 1]! : -turn * x[i + 1]!)), held: 0 };
    [mass, way, laps, angle, thrown, tails] = [whole, clockwise ? -1 : 1, 0, Math.PI / 2, "no", []];
    scoutAgain();
    events.push({ kind: "launched", time, at: { x: 0, y: distance }, mass });
  }

  /** Another jelly flies now, or around another hole, so nothing is known of what will come. */
  function scoutAgain(): void {
    ghost = jelly && ghostOf(jelly);
    free = 0;
  }

  const ghostOf = (one: Lump): Ghost => ({ lump: { ...one, x: one.x.slice(), v: one.v.slice() }, time });

  /** Lets a ghost fly on for a moment. Returns whether it still flies, and the hole has not got hold of it. */
  function haunt(ghost: Ghost): boolean {
    if (ghost.lump.held > 0) return false;
    move(ghost.lump, holeAt(ghost.time), stuff, STEP);
    ghost.time += STEP;
    return true;
  }

  /** As the real world tells it: until the tip touches the rim, and from then on for how long a cut still counts. */
  function left(): number {
    if (!ghost || !jelly) return Infinity;
    if (jelly.held > 0) return Math.max(0, HELD - jelly.held / pace);
    while (ghost.time < time + AHEAD && haunt(ghost));
    return ghost.lump.held > 0 ? Math.max(0, ghost.time - time) : Infinity;
  }

  /** Whether what is left after a cut that gives up so many points, `order` from the tip on, gets beyond the edge. */
  function reaches(one: Lump, order: readonly number[], many: number, edge: number): boolean {
    const gone = new Set(order.slice(0, many)), flies = ghostOf(part(one, (i) => !gone.has(i)));
    flies.lump.held = 0;
    let last = far(middle(flies.lump.x));
    while (flies.time < time + AHEAD && haunt(flies)) {
      const at = middle(flies.lump.x), now = far(at);
      if (now > OUT * edge && now > last) return orbitTop(at, middle(flies.lump.v), holeAt(time).pull) > edge;
      last = now;
    }
    return false;
  }

  function freeShare(one: Lump): number {
    const { edge = Infinity } = holeAt(time), { x } = one, at = middle(x), { near } = ends(one), many = x.length / 2, ax = at.x - x[near]!, ay = at.y - x[near + 1]!;
    if (edge === Infinity) return 1;
    const order = Array.from({ length: many }, (_, i) => 2 * i).sort((a, b) => ax * (x[a]! - x[b]!) + ay * (x[a + 1]! - x[b + 1]!)), most = Math.floor(MOST_FREE * many);
    let [low, high] = free ? [Math.max(0, Math.round((free - 0.07) * many)), Math.min(most, Math.round((free + 0.03) * many))] : [0, most];
    if (free && !reaches(one, order, high, edge)) [low, high] = [high, most];
    if (high >= most && !reaches(one, order, most, edge)) return (free = 0), 1;
    while (high - low > 1) {
      const middle = (low + high) >> 1;
      if (reaches(one, order, middle, edge)) high = middle;
      else low = middle;
    }
    return (free = high / many);
  }

  /**
   * How far out the middle of something gets that flies on like this. What is drawn out is pulled more than a point at its
   * middle would be, so no formula tells it, but a flight ahead does.
   */
  function highest(one: Lump): number {
    const flies = ghostOf(one);
    let last = far(middle(one.x)), most = last, rises = false;
    while (flies.time < time + FARTHEST && haunt(flies)) {
      const now = far(middle(flies.lump.x));
      if (rises && now < last) return most;
      // It may still be on its way in.
      rises ||= now > last && flies.time > time + 0.1;
      [last, most] = [now, Math.max(most, now)];
    }
    return rises && flies.lump.held === 0 ? Infinity : most;
  }

  function flight(): Flight | null {
    if (!jelly) return null;
    const { near, far } = ends(jelly), { x, home, skin } = jelly, [nx, ny] = [x[near]!, x[near + 1]!], out = Math.hypot(nx, ny) || 1;
    const long = Math.hypot(x[far]! - nx, x[far + 1]! - ny), rest = Math.hypot(home[far]! - home[near]!, home[far + 1]! - home[near + 1]!);
    return {
      at: middle(x), speed: middle(jelly.v), mass, stretch: (long + 2 * skin) / (rest + 2 * skin), tip: { x: nx * (1 - skin / out), y: ny * (1 - skin / out) },
      gap: Math.max(0, out - skin - holeAt(time).rim), laps,
      // Worked out only for those who ask.
      get left() {
        return left();
      },
      get free() {
        return jelly ? freeShare(jelly) : 1;
      },
    };
  }

  /** Cuts along the line through two places that are seen from the middle of the jelly. */
  function cut(a: Spot, b: Spot, speed: number): void {
    const one = jelly!, { x } = one, { x: cx, y: cy } = middle(x);
    const side = (i: number) => (b.x - a.x) * (x[i + 1]! - cy - a.y) - (b.y - a.y) * (x[i]! - cx - a.x) > 0;
    const parts = [part(one, side), part(one, (i) => !side(i))].filter(({ x }) => x.length > 0);
    if (parts.length < 2) return;
    hits++;
    isSpent = true;
    const [inner, outer] = parts.sort((p, q) => far(middle(p.x)) - far(middle(q.x))) as [Lump, Lump], share = inner.x.length / x.length;
    const line = through(one, { x: cx + a.x, y: cy + a.y }, { x: cx + b.x, y: cy + b.y }), at = { x: (line.from.x + line.to.x) / 2, y: (line.from.y + line.to.y) / 2 };
    const isWrong = 1 - share < LEAST_KEPT, { stretch, gap, left } = flight()!, rim = holeAt(time).rim;
    jelly = isWrong ? inner : outer;
    tails.push(Object.assign(isWrong ? outer : inner, { mass: mass * (isWrong ? 1 - share : share) }));
    mass *= isWrong ? share : 1 - share;
    // What was not in the hole is free again.
    if (nearest(jelly) > rim) jelly.held = 0;
    const now = middle(jelly.x);
    angle = Math.atan2(now.y, now.x);
    scoutAgain();
    if (isWrong) return void events.push({ kind: "past", time, stroke, at, outer: true });
    thrown = "cut";
    events.push({ kind: "cut", time, stroke, at, ...line, speed, tail: share, mass, stretch, gap, left, high: highest(jelly), before: highest(one) });
  }

  /** Follows the blade from one place to the next, in steps so short that it cannot jump over anything. */
  function follow(a: Spot, b: Spot, dt: number): void {
    const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / NEAR));
    for (let i = 1; i <= steps && jelly && !isSpent; i++) {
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
    if (!jelly || !entry || isSpent) return;
    const { x: cx, y: cy } = middle(jelly.x), at = { x: spot.x - cx, y: spot.y - cy }, long = Math.hypot(at.x - entry.x, at.y - entry.y);
    if (long < 2 * NEAR) return;
    const { from, to } = through(jelly, { x: cx + entry.x, y: cy + entry.y }, spot);
    if (long > ENOUGH * Math.hypot(to.x - from.x, to.y - from.y)) cut(entry, at, long / Math.max(1e-3, clock - entry.at));
  }

  function strokes(dt: number): void {
    const many = moves.filter(({ phase }) => phase !== "start").length || 1;
    let way = 0;
    for (const { phase, at } of moves) {
      if (phase === "start") {
        [entry, went, hits, isSpent, rests] = [null, 0, 0, false, 0];
        stroke++;
        events.push({ kind: "stroke", time, stroke, phase, at });
      } else if (blade) {
        const far = Math.hypot(at.x - blade.x, at.y - blade.y);
        way += far;
        went += far;
        follow(blade, at, dt / many);
        clock += dt / many;
        events.push({ kind: "blade", time, at, speed: far / Math.max(1e-3, dt / many) });
      }
      blade = at;
      if (phase !== "end") continue;
      lift(at);
      if (!hits && went > 0.3 && jelly) events.push({ kind: "past", time, stroke, at, outer: false });
      events.push({ kind: "stroke", time, stroke, phase, at });
      [blade, entry] = [null, null];
    }
    moves = [];
    rests = blade && way < SLOWEST * dt ? rests + dt : 0;
    if (rests >= BLADE_MEMORY) isSpent = false;
  }

  /**
   * What the jelly touches melts into it, with its speed, and makes it round again. If it only swelled, it would get shorter
   * from cut to cut and thicker towards the eye, and nothing would throw it any more. More than a whole one it never gets.
   */
  function eat(one: Lump): void {
    const { x: cx, y: cy } = middle(one.x);
    let reach = 0;
    for (let i = 0; i < one.x.length; i += 2) reach = Math.max(reach, (one.x[i]! - cx) ** 2 + (one.x[i + 1]! - cy) ** 2);
    reach = Math.sqrt(reach) + one.skin;
    morsels = morsels.filter(({ id, at, speed, mass: more, size }) => {
      // Most of them are far away.
      if (!jelly || (at.x - cx) ** 2 + (at.y - cy) ** 2 > (reach + size) ** 2 || !touches(jelly, at.x, at.y, size)) return true;
      const whole = Math.min(1, mass + more), was = middle(jelly.v), dx = (more * (speed.x - was.x)) / whole, dy = (more * (speed.y - was.y)) / whole;
      jelly = rounded(jelly, stuff.size * Math.cbrt(whole), mass / whole);
      jelly.v.forEach((_, i, v) => (v[i]! += i % 2 ? dy : dx));
      mass = whole;
      scoutAgain();
      events.push({ kind: "ate", time, id, at, mass: more });
      return false;
    });
  }

  function fly(dt: number): void {
    const hole = holeAt(time);
    time += dt;
    if (morsels.length > 0) {
      for (const one of morsels) float(one, hole, dt);
      morsels = morsels.filter(({ at }) => far(at) > hole.rim);
      if (jelly) eat(jelly);
    }
    tails = tails.filter((one) => {
      const isNew = one.held === 0;
      move(one, hole, stuff, dt, REEL);
      if (one.held === 0) return true;
      if (isNew) events.push({ kind: "fed", time, at: middle(one.x), mass: one.mass });
      Object.assign(one, part(one, (i) => Math.hypot(one.x[i]!, one.x[i + 1]!) > hole.rim));
      return one.x.length > 0;
    });
    if (!jelly) return;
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
    if (jelly.held < HELD * pace) return;
    events.push({ kind: "swallowed", time, at, mass });
    tails.push({ ...jelly, mass });
    jelly = ghost = null;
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
      if (!jelly || !entry || !blade) return null;
      const { x, y } = middle(jelly.x), begin = { x: x + entry.x, y: y + entry.y };
      return Math.hypot(blade.x - begin.x, blade.y - begin.y) > 2 * NEAR ? through(jelly, begin, blade) : null;
    },
    get jelly() {
      return jelly;
    },
    get tails() {
      return tails;
    },
    get morsels() {
      return morsels;
    },
    do(command) {
      if (command.kind === "launch") launch(command.distance, command.mass, command.clockwise);
      else if (command.kind === "hole") {
        [from, to, since, over] = [holeAt(time), command.hole, time, command.over];
        scoutAgain();
      } else if (command.kind === "time") {
        goal = command.pace;
        change = Math.abs(goal - pace) / Math.max(command.over, 1e-6);
        if (command.over === 0) pace = goal;
      } else if (command.kind === "morsel") morsels.push({ id: command.id, at: { ...command.at }, speed: { ...command.speed }, mass: command.mass, size: stuff.size * Math.cbrt(command.mass), stays: command.stays ?? false });
      else [jelly, ghost, tails, morsels] = [null, null, [], []];
    },
    stroke(phase, at) {
      moves.push({ phase, at });
    },
    step(real) {
      const before = pace;
      pace = pace < goal ? Math.min(goal, pace + change * real) : Math.max(goal, pace - change * real);
      // As in the real world the cut comes first, so that it is in the next picture.
      strokes(real);
      const dt = (real * (before + pace)) / 2, steps = Math.ceil(dt / STEP - 1e-6);
      for (let i = 0; i < steps; i++) fly(dt / steps);
      const happened = events;
      events = [];
      return happened;
    },
  };
}

interface Floating extends Morsel {
  readonly at: { x: number; y: number };
  readonly speed: { x: number; y: number };
}

interface Tail extends Lump {
  readonly mass: number;
}

interface Ghost {
  readonly lump: Lump;
  time: number;
}

const far = ({ x, y }: Spot): number => Math.hypot(x, y);

/** The farthest point of the orbit of something that is here and this fast. */
function orbitTop({ x, y }: Spot, { x: vx, y: vy }: Spot, pull: number): number {
  const energy = (vx * vx + vy * vy) / 2 - pull / Math.hypot(x, y), spin = x * vy - y * vx;
  return energy < 0 ? (-pull / (2 * energy)) * (1 + Math.sqrt(Math.max(0, 1 + (2 * energy * spin * spin) / (pull * pull)))) : Infinity;
}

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
function nearest(one: Lump): number {
  const { near } = ends(one);
  return Math.hypot(one.x[near]!, one.x[near + 1]!) - one.skin;
}

/** A round piece of a grid of triangles, `size` in radius, around 0. */
function roundOne(size: number): Pick<Lump, "home" | "links" | "rest" | "skin"> {
  const wide = size / (RINGS + 0.5), points: number[] = [], links: number[] = [];
  for (let row = -RINGS; row <= RINGS; row++) {
    const many = 2 * RINGS + 1 - Math.abs(row);
    for (let i = 0; i < many; i++) points.push(wide * (i - (many - 1) / 2), (wide * row * Math.sqrt(3)) / 2);
  }
  for (let i = 0; i < points.length; i += 2) for (let k = 0; k < i; k += 2) if (Math.hypot(points[i]! - points[k]!, points[i + 1]! - points[k + 1]!) < 1.1 * wide) links.push(k, i);
  return { home: Float64Array.from(points), links: Uint16Array.from(links), rest: new Float64Array(links.length / 2).fill(wide), skin: wide / 2 };
}

/**
 * A round one in the place of what is left of another, and drawn out in the same way. What came to it, all but the part
 * `share`, did not turn, so it turns more slowly than before.
 */
function rounded({ x, v, home, held }: Lump, size: number, share: number): Lump {
  const ball = roundOne(size), { x: hx, y: hy } = middle(home);
  let aa = 0, ab = 0, bb = 0;
  for (let i = 0; i < home.length; i += 2) {
    const a = home[i]! - hx, b = home[i + 1]! - hy;
    aa += a * a, ab += a * b, bb += b * b;
  }
  const wide = (list: Float64Array) => list.reduce((sum, a) => sum + a * a, 0) / list.length, slower = Math.min(1, (share * (aa + bb)) / home.length / wide(ball.home));
  /** The straight map from the shape at rest that fits all of its points best, and `much` of it. */
  const placed = (list: Float64Array, much: number): Float64Array => {
    const { x: cx, y: cy } = middle(list), all = aa * bb - ab * ab || 1, m = [0, 0, 0, 0];
    for (let i = 0; i < home.length; i++) {
      const k = i - (i % 2), a = home[k]! - hx, b = home[k + 1]! - hy, off = list[i]! - (i % 2 ? cy : cx), row = 2 * (i % 2);
      m[row]! += (much * off * (a * bb - b * ab)) / all;
      m[row + 1]! += (much * off * (b * aa - a * ab)) / all;
    }
    return ball.home.map((_, i, h) => (i % 2 ? cy + m[2]! * h[i - 1]! + m[3]! * h[i]! : cx + m[0]! * h[i]! + m[1]! * h[i + 1]!));
  };
  return { ...ball, x: placed(x, 1), v: placed(v, slower), held };
}

/** The points for which `takes` is true, with the links between them. */
function part({ x, v, home, links, rest, skin, held }: Lump, takes: (i: number) => boolean): Lump {
  const from: number[] = [], to = new Map<number, number>(), pairs: number[] = [], long: number[] = [];
  for (let i = 0; i < x.length; i += 2) if (takes(i)) to.set(i, from.length), from.push(i, i + 1);
  for (let k = 0; k < links.length; k += 2) {
    const a = to.get(links[k]!), b = to.get(links[k + 1]!);
    if (a !== undefined && b !== undefined) pairs.push(a, b), long.push(rest[k / 2]!);
  }
  const pick = (list: Float64Array) => Float64Array.from(from, (i) => list[i]!);
  return { x: pick(x), v: pick(v), home: pick(home), links: Uint16Array.from(pairs), rest: Float64Array.from(long), skin, held };
}

/** The line through two places, from where it comes into the jelly to where it leaves it. */
function through({ x, links, skin }: Lump, a: Spot, b: Spot): { readonly from: Spot; readonly to: Spot } {
  const long = Math.hypot(b.x - a.x, b.y - a.y) || 1, dx = (b.x - a.x) / long, dy = (b.y - a.y) / long;
  const off = (n: number) => dx * (x[n + 1]! - a.y) - dy * (x[n]! - a.x), along = (n: number) => dx * (x[n]! - a.x) + dy * (x[n + 1]! - a.y);
  let first = Infinity, last = -Infinity;
  for (let k = 0; k < links.length; k += 2) {
    const i = links[k]!, j = links[k + 1]!, oi = off(i), oj = off(j);
    if (oi > 0 === oj > 0) continue;
    const t = along(i) + ((along(j) - along(i)) * oi) / (oi - oj);
    [first, last] = [Math.min(first, t - skin), Math.max(last, t + skin)];
  }
  if (first > last) [first, last] = [0, long];
  return { from: { x: a.x + first * dx, y: a.y + first * dy }, to: { x: a.x + last * dx, y: a.y + last * dy } };
}

/** Whether something round is on the jelly. */
function touches({ x, links, skin }: Lump, px: number, py: number, size = 0): boolean {
  const near = (skin + size) ** 2;
  for (let k = 0; k < links.length; k += 2) {
    const a = links[k]!, b = links[k + 1]!, dx = x[b]! - x[a]!, dy = x[b + 1]! - x[a + 1]!, ex = px - x[a]!, ey = py - x[a + 1]!;
    const t = Math.min(1, Math.max(0, (ex * dx + ey * dy) / (dx * dx + dy * dy || 1)));
    if ((ex - t * dx) ** 2 + (ey - t * dy) ** 2 < near) return true;
  }
  return false;
}

/** Moves something small on by `dt`. */
function float({ at, speed, stays }: Floating, { pull, drain, thins = 0 }: Hole, dt: number): void {
  const x = at.x + (dt / 2) * speed.x, y = at.y + (dt / 2) * speed.y, r = Math.hypot(x, y), keeps = stays ? 1 : Math.exp((-dt * drain) / r ** thins), a = (dt * pull) / r ** 3;
  speed.x = keeps * (speed.x - a * x);
  speed.y = keeps * (speed.y - a * y);
  at.x = x + (dt / 2) * speed.x;
  at.y = y + (dt / 2) * speed.y;
}

/** Half of the way, all that pulls, and the other half. `reel` is how fast what the hole holds loses its way around it. */
function move(one: Lump, { pull, drain, thins = 0, rim }: Hole, { firm, damping }: Stuff, dt: number, reel = 0): void {
  const { x, v, links, rest, skin, held } = one, many = x.length, half = dt / 2, { x: mx, y: my } = middle(x);
  const keeps = Math.exp(-dt * (drain / Math.hypot(mx, my) ** thins + (held > 0 ? reel : 0))), hard = (dt * firm) / (4 * skin * skin), soft = dt * damping, edge = (rim + skin) ** 2;
  let isHeld = false;
  for (let i = 0; i < many; i++) x[i]! += half * v[i]!;
  for (let i = 0; i < many; i += 2) {
    const px = x[i]!, py = x[i + 1]!, square = px * px + py * py;
    if (square < edge) {
      isHeld = true;
      if (square < rim * rim) {
        [v[i], v[i + 1]] = [(-SINK * px) / rim, (-SINK * py) / rim];
        continue;
      }
    }
    const a = (dt * pull) / (square * Math.sqrt(square));
    v[i] = keeps * (v[i]! - a * px);
    v[i + 1] = keeps * (v[i + 1]! - a * py);
  }
  for (let k = 0, n = 0; k < links.length; k += 2, n++) {
    const a = links[k]!, b = links[k + 1]!, dx = x[b]! - x[a]!, dy = x[b + 1]! - x[a + 1]!, square = dx * dx + dy * dy || 1e-12, long = Math.sqrt(square);
    const f = hard * (1 - rest[n]! / long) + (soft * ((v[b]! - v[a]!) * dx + (v[b + 1]! - v[a + 1]!) * dy)) / square;
    v[a]! += f * dx;
    v[a + 1]! += f * dy;
    v[b]! -= f * dx;
    v[b + 1]! -= f * dy;
  }
  for (let i = 0; i < many; i++) x[i]! += half * v[i]!;
  if (isHeld || held > 0) one.held += dt;
}

import { Flight as Air, weigh, type Flyer, type Launch } from "../arena/flight.ts";
import type { Command, Flight, GameEvent, Hole, Spot, World } from "../contract.ts";
import type { BodyShape, CutPlane, DeformedSurface, Vec3 } from "../core/types.ts";
import { createShape, cutBody, deformSurface } from "../geometry/index.ts";
import { poseOf } from "../liquid/pocket.ts";
import type { Stage } from "../render/stage.ts";
import { FLAVOURS, type Flavour } from "../render/flavours.ts";
import { Blade, type Line, type Seen } from "./blade.ts";
import * as feel from "./feel.ts";
import { farOut, fly } from "./fly.ts";
import { Melt } from "./melt.ts";
import { BALL, Morsels, type Morsel } from "./morsels.ts";
import { Scout } from "./scout.ts";
import { nearness, Silhouette } from "./silhouette.ts";
import { bodyOf, partOf, slopeOf, Straight, straightOf } from "./straight.ts";

/** What the world shows itself on. */
export type Scene = Pick<Stage, "addBody" | "updateBody" | "removeBody">;

/** A frame never counts as longer than this in real seconds. */
const LONGEST = 1 / 30;
/** When time runs fast, the world goes on in pieces that are no longer than this, so that nobody flies past what they would touch. */
const PIECE = 1 / 30;
/** Seconds between two events about the blade. */
const BLADE_BEAT = 0.05;
/** Metres that a finger goes before a stroke that cuts nothing is told. Less is a tap. */
const TAP = 0.3;
/** Giving up more than this sets nobody free that anybody would want to be. */
const MOST_FREE = 0.7;
/** The simple body flies some percent too far, so it has to get this much farther than the edge. Then what is told is enough. */
const SURELY = 1.09;
/** So many seconds ahead is looked for the end, and for the farthest point of a throw. */
const END = 4, TOP = 12;

/** A jelly, or a part of one. */
interface Piece {
  readonly state: Flyer;
  readonly surface: DeformedSurface;
  readonly flavour: Flavour;
  /** 1 is a whole jelly. */
  readonly mass: number;
  /** Seconds since it came or was cut off. */
  age: number;
  /** Some of it is inside of the rim. */
  isCaught: boolean;
  /** It has just eaten, and that can still be seen. */
  melt: Melt | null;
}

/** The one that is the player's. */
interface Jelly {
  piece: Piece;
  /** 1 when it flies against the clock. */
  readonly way: 1 | -1;
  /** Where it was last, as an angle around the hole. */
  angle: number;
  laps: number;
  /** How far it has turned around itself. */
  turn: number;
  /** Where a throw is. Right after the cut it can still sink a little before it rises. */
  thrown: "no" | "cut" | "rises";
  /** How far its middle was from the hole in the last frame. */
  far: number;
  /** For how many real seconds the hole has had hold of its tip. */
  caught: number;
}

const clamp = (a: number, low: number, high: number): number => Math.min(high, Math.max(low, a));

/** The hole with real jelly around it. Needs no page, so tests and other programs can play on it. */
export class JellyWorld implements World {
  half: Spot = { x: 7.2, y: 4.5 };
  time = 0;
  readonly blade = new Blade();
  /** All the jelly there is. */
  readonly air = new Air();
  private readonly scout = new Scout();
  /** What one sees of it, by the number of its body. */
  private readonly pieces = new Map<number, Piece>();
  private readonly morsels: Morsels;
  private jelly: Jelly | null = null;
  private events: GameEvent[] = [];
  private pace = 1;
  /** Where the pace goes to, and how much it changes in a real second. */
  private goal = { pace: 1, rate: 0 };
  /** The hole goes over from one to another. */
  private change = { from: feel.HOLE, to: feel.HOLE, since: 0, over: 0 };
  private bladeBeat = 0;
  /** Whether this stroke has cut something. */
  private hasCut = false;
  private flight_: Flight | null = null;
  /** The share that had to go in the frame before to set the jelly free, or 0 when nobody has asked about this jelly yet. */
  private free = 0;
  private seen: Silhouette | null = null;

  constructor(private readonly scene: Scene) {
    this.morsels = new Morsels(scene);
  }

  /** The picture has another size now. */
  resize(half: Spot): void {
    this.half = half;
  }

  get hole(): Hole {
    return this.holeAt(this.time);
  }

  private readonly holeAt = (time: number): Hole => {
    const { from, to, since, over } = this.change, t = over > 0 ? clamp((time - since) / over, 0, 1) : 1, mix = (a = 0, b = 0) => a + t * (b - a);
    return t === 1 ? to : { ...to, rim: mix(from.rim, to.rim), pull: mix(from.pull, to.pull), drain: mix(from.drain, to.drain), thins: mix(from.thins, to.thins) };
  };

  do(command: Command): void {
    switch (command.kind) {
      case "launch":
        return this.launch(command.distance, command.mass, command.flavour, command.clockwise);
      case "hole":
        this.change = { from: this.hole, to: command.hole, since: this.time, over: command.over };
        this.scoutAgain();
        return;
      case "time":
        this.goal = { pace: command.pace, rate: command.over > 0 ? Math.abs(command.pace - this.pace) / command.over : 0 };
        if (command.over <= 0) this.pace = command.pace;
        return;
      case "clear":
        this.morsels.clear();
        return this.drop();
      case "morsel":
        return this.morsels.add(command.id, command.at, command.speed, command.mass, command.stays ?? false, this.jelly?.piece.flavour ?? FLAVOURS[0]!);
    }
  }

  stroke(phase: "start" | "move" | "end", at: Spot): void {
    const { blade } = this;
    if (phase === "move") return blade.move(at);
    if (phase === "start") {
      this.bladeBeat = 0;
      this.hasCut = false;
      blade.start(at);
    } else {
      if (!blade.down) return;
      blade.move(at);
      blade.end();
    }
    this.events.push({ kind: "stroke", time: this.time, stroke: blade.stroke, phase, at });
  }

  /** The straight cut that the blade would make if it went on as it does, while it is in the jelly. */
  get aim(): { readonly from: Spot; readonly to: Spot } | null {
    const { blade } = this, jelly = blade.down ? this.look(this.pace) : null;
    return jelly && blade.aim(jelly);
  }

  step(real: number): readonly GameEvent[] {
    const wait = clamp(real, 0, LONGEST), { goal, blade } = this;
    this.pace += clamp(goal.pace - this.pace, -goal.rate * wait, goal.rate * wait);
    const dt = wait * this.pace;
    if (this.jelly?.piece.isCaught) this.jelly.caught += wait;
    if (wait > 0 && blade.active) {
      const isEnd = !blade.down, { at, way } = blade;
      // The cut comes before the jelly moves on, so that it is in the next picture.
      blade.sweep(wait, this.look(dt), (line) => this.cut(line));
      if (isEnd && !this.hasCut && way > TAP) this.events.push({ kind: "past", time: this.time, stroke: blade.stroke, at, outer: false });
      this.tellBlade(wait);
    }
    for (let left = Math.ceil(dt / PIECE - 1e-6), piece = dt / left; left > 0; left--) this.move(piece);
    return this.events.splice(0);
  }

  /** Everything goes but what there is to eat. */
  private drop(): void {
    for (const id of this.pieces.keys()) this.scene.removeBody(id);
    this.pieces.clear();
    this.air.clear();
    this.jelly = this.flight_ = this.seen = null;
    this.blade.forget();
  }

  /**
   * On a round orbit from the top of the picture. It turns once in a lap, so that the same end always looks at the hole, and the
   * tide has drawn it out already as far as it does at this distance. So it does not wobble before anything has happened.
   */
  private launch(distance: number, mass: number, flavour: string, clockwise: boolean): void {
    this.drop();
    const { pull } = this.hole, size = feel.JELLY.radius * Math.cbrt(mass), way = clockwise ? -1 : 1, turn = way * Math.sqrt(pull / distance ** 3);
    // Tide against softness. At 1/3 nothing would hold it together.
    const tide = Math.min(0.3, (pull * size ** 2) / (5 * feel.SOFT.shear * distance ** 3)), even = Math.cbrt((1 - 3 * tide) * (1 + tide)), [out, along, across] = [even / (1 - 3 * tide), even, even / (1 + tide)].map((square) => size * Math.sqrt(square)) as [number, number, number];
    const start: Launch = ([x, y, z], to, v, at) => {
      to.set([along * x, distance + out * y, across * z], at);
      v.set([-turn * (distance + out * y), turn * along * x, 0], at);
    };
    const state = this.air.add(wholeJelly(), size, start);
    if (!state) throw new RangeError("there is no room for a jelly");
    const piece = this.show(state, FLAVOURS.find(({ id }) => id === flavour) ?? FLAVOURS[0]!, mass, false);
    this.jelly = { piece, way, angle: Math.PI / 2, laps: 0, turn: 0, thrown: "no", far: distance, caught: 0 };
    this.scoutAgain();
    this.events.push({ kind: "launched", time: this.time, at: { x: 0, y: distance }, mass });
  }

  private show(state: Flyer, flavour: Flavour, mass: number, isLost: boolean): Piece {
    const { length } = state.shape.surface.rest, surface: DeformedSurface = { position: new Float32Array(length), normal: new Float32Array(length) };
    deformSurface(state.shape, state.position, surface);
    this.scene.addBody(state.id, state.shape, surface, { flavour, isLost });
    const piece: Piece = { state, surface, flavour, mass, age: 0, isCaught: reachOf(surface.position).near < this.hole.rim, melt: null };
    this.pieces.set(state.id, piece);
    return piece;
  }

  private lose({ state: { id } }: Piece): void {
    this.scene.removeBody(id);
    this.air.remove(id);
    this.pieces.delete(id);
  }

  /** The jelly as it was drawn last, for the blade. `dt` is the step that comes. */
  private look(dt = 0): Seen | null {
    const { jelly } = this;
    if (!jelly) return null;
    const { piece: { state, surface }, turn } = jelly, [x, y, z] = state.middle, near = nearness(z), [vx, vy] = state.drift;
    this.seen ??= new Silhouette(surface.position);
    return { shape: this.seen, x: x * near, y: y * near, angle: turn, dx: vx * near * dt, dy: vy * near * dt, turn: this.air.turningOf(state)[2] * dt };
  }

  private move(dt: number): void {
    const { pieces, air, jelly } = this;
    fly(air, this.hole, dt, ({ id }) => pieces.get(id)!.isCaught && id !== jelly?.piece.state.id);
    this.time += dt;
    if (jelly) jelly.turn += air.turningOf(jelly.piece.state)[2] * dt;
    this.flight_ = this.seen = null;
    for (const piece of [...pieces.values()]) this.follow(piece, dt);
    this.morsels.step(dt, this.hole);
    if (!jelly) return;
    const { state, surface } = jelly.piece;
    for (const morsel of this.morsels.touching(state.middle, state.reach, surface.position)) this.eat(jelly, morsel);
    this.guide(jelly);
  }

  /**
   * The jelly takes in what it touches and is a round one again, of the mass of both together, but never of more than a whole one. It
   * is in their common middle, goes on with their common speed, drawn out as it was, and turns as both did around that middle.
   * If it only swelled it would get shorter with each cut and thicker towards the eye, until nothing would throw it any more.
   */
  private eat(jelly: Jelly, { id, at, speed, mass: more, radius }: Morsel): void {
    const { air, morsels } = this, { piece } = jelly, { state, mass, flavour, surface: { position: before } } = piece, whole = Math.min(1, mass + more), part = 1 - mass / whole, size = feel.JELLY.radius * Math.cbrt(whole), ate: GameEvent = { kind: "ate", time: this.time, id, at: { ...at }, mass: more };
    if (part <= 0) {
      this.events.push(ate);
      return morsels.remove(id);
    }
    const { map, change } = straightOf(bodyOf(state)), [mx, my, mz] = state.middle, [vx, vy, vz] = state.drift, dx = at.x - mx, dy = at.y - my, dz = -mz, ux = speed.x - vx, uy = speed.y - vy, uz = -vz;
    // From the size of the old one to that of the new, and to its volume if the old one was bent.
    const grown = size / Math.cbrt(Math.max(0.3 * state.size ** 3, slopeOf(map, new Float64Array(9)))), place = (m: Float64Array, i: number, [x, y, z]: readonly [number, number, number]) => grown * (m[i]! * x + m[i + 1]! * y + m[i + 2]! * z);
    const ball = air.add(wholeJelly(), size, (rest, x, v, i) => {
      x.set([mx + part * dx + place(map, 0, rest), my + part * dy + place(map, 3, rest), mz + part * dz + place(map, 6, rest)], i);
      v.set([vx + part * ux + place(change, 0, rest), vy + part * uy + place(change, 3, rest), vz + part * uz + place(change, 6, rest)], i);
    });
    // No room for it now. It can still be eaten in the next frame.
    if (!ball) return;
    this.events.push(ate);
    // What did not turn slows it down, and one that comes from the side lets it turn otherwise.
    const heavy = part * weightOf(state), [a, b, c] = air.momentumOf(state);
    air.whirl(ball, [a + heavy * (dy * uz - dz * uy), b + heavy * (dz * ux - dx * uz), c + heavy * (dx * uy - dy * ux)]);
    this.lose(piece);
    morsels.remove(id);
    jelly.piece = this.show(ball, flavour, whole, false);
    jelly.piece.melt = new Melt(ball, jelly.piece.surface, { position: before, indices: state.shape.surface.indices }, { at, radius });
    jelly.piece.melt.shape(0, ball, jelly.piece.surface);
    this.scene.updateBody(ball.id);
    Object.assign(jelly, { angle: Math.atan2(ball.middle[1], ball.middle[0]), far: farOut(ball) });
    this.flight_ = this.seen = null;
    this.scoutAgain();
  }

  /** Finds the surface of a piece again, and lets go of what is lost. */
  private follow(piece: Piece, dt: number): void {
    const { state, surface } = piece, { rim } = this.hole, isOwn = piece === this.jelly?.piece;
    piece.age += dt;
    deformSurface(state.shape, state.position, surface);
    if (piece.melt && !piece.melt.shape(dt, state, surface)) piece.melt = null;
    const { tip, near, far } = reachOf(surface.position);
    if (near < rim && !piece.isCaught) {
      piece.isCaught = true;
      if (!isOwn) this.events.push({ kind: "fed", time: this.time, at: tip, mass: piece.mass });
    }
    if (!isOwn && (far < rim || farOut(state) > 2 * Math.hypot(this.half.x, this.half.y))) return this.lose(piece);
    const { after, fades } = feel.STRAY, left = piece.isCaught || isOwn ? 1 : 1 - (piece.age - after) / fades;
    if (left <= 0) return this.lose(piece);
    if (left < 1) shrink(piece, left);
    this.scene.updateBody(state.id);
  }

  /** What the jelly has done in this frame. */
  private guide(jelly: Jelly): void {
    const { piece: { state, mass }, way, thrown, far: before } = jelly, { time, events } = this, [x, y] = state.middle, at = { x, y }, now = Math.atan2(y, x), far = farOut(state), whole = Math.floor(jelly.laps);
    jelly.laps += (way * Math.atan2(Math.sin(now - jelly.angle), Math.cos(now - jelly.angle))) / (2 * Math.PI);
    jelly.angle = now;
    jelly.far = far;
    if (Math.floor(jelly.laps) > whole) events.push({ kind: "lap", time, laps: Math.floor(jelly.laps), at });
    if (thrown === "cut" && far > before) jelly.thrown = "rises";
    else if (thrown === "rises" && far < before) {
      jelly.thrown = "no";
      events.push({ kind: "top", time, at, high: before });
    }
    if (jelly.caught <= feel.CAUGHT) return;
    events.push({ kind: "swallowed", time, at, mass });
    this.jelly = null;
    this.blade.forget();
  }

  get flight(): Flight | null {
    const { jelly } = this;
    if (!jelly) return null;
    if (this.flight_) return this.flight_;
    const { piece, laps } = jelly, { state, surface, mass, isCaught } = piece, [x, y] = state.middle, [vx, vy] = state.drift, { tip, near } = reachOf(surface.position);
    const gap = Math.max(0, near - this.hole.rim), left = isCaught ? Math.max(0, feel.CAUGHT - jelly.caught) : this.scout.left(this.time, END, this.holeAt);
    let free: number | undefined;
    const ask = () => (free ??= this.freeShare(piece, tip));
    return (this.flight_ = {
      at: { x, y }, speed: { x: vx, y: vy }, mass, stretch: stretchOf(state, surface), tip, gap, laps, left,
      get free() {
        return ask();
      },
    });
  }

  /** Another jelly flies now, or around another hole, so nothing is known of what will come. */
  private scoutAgain(): void {
    this.free = 0;
    if (this.jelly) this.scout.follow(this.air, this.jelly.piece.state, this.time);
  }

  /** How far out the middle of a jelly gets. */
  private highest(state: Flyer): number {
    return new Straight(bodyOf(state), this.hole, feel.SOFT).highest(TOP);
  }

  /**
   * The part that a cut across the jelly has to give up now to throw the rest beyond the edge. It is found by trying cuts with a
   * simple body, near to where it was in the frame before, so that a few are enough.
   */
  private freeShare({ state }: Piece, tip: Spot): number {
    const { hole } = this, { edge = Infinity } = hole, body = bodyOf(state), { mass, position: p } = body, [mx, my] = state.middle, long = Math.hypot(mx - tip.x, my - tip.y), ax = (mx - tip.x) / long, ay = (my - tip.y) / long;
    if (edge === Infinity) return 1;
    const along = Float64Array.from(mass, (_, n) => (p[3 * n]! - tip.x) * ax + (p[3 * n + 1]! - tip.y) * ay), order = [...along.keys()].sort((a, b) => along[a]! - along[b]!), all = mass.reduce((a, b) => a + b, 0);
    // Between two layers of nodes a cut takes a part of both.
    const wide = long * feel.JELLY.cell;
    const isFree = (share: number): boolean => {
      let sum = 0, at = 0;
      for (const n of order) if ((sum += mass[n]!) <= share * all) at = along[n]!;
      const kept = partOf(body, (n) => clamp((along[n]! - at) / wide + 0.5, 0, 1));
      return new Straight(kept, hole, feel.SOFT).reaches(SURELY * edge);
    };
    let [low, high] = this.free ? [Math.max(0, this.free - 0.05), Math.min(MOST_FREE, this.free + 0.02)] : [0.2, MOST_FREE];
    if (this.free && !isFree(high)) [low, high] = [high, MOST_FREE];
    if (high === MOST_FREE && !isFree(high)) return (this.free = 0), 1;
    while (high - low > 0.012) {
      const share = (low + high) / 2;
      if (isFree(share)) high = share;
      else low = share;
    }
    return (this.free = high);
  }

  /** The blade has gone through the jelly along this line. */
  private cut({ from, to, speed, stroke }: Line): void {
    const { jelly, flight } = this;
    if (!jelly || !flight) return;
    const { piece } = jelly, { state, mass, flavour } = piece, result = cutBody(state, planeOf(from, to));
    if (!result || result.pieces.length < 2) return;
    const before = this.highest(state), parts = this.air.split(state.id, result);
    if (!parts) return;
    const all = result.pieces.reduce((sum, { shape: { volume } }) => sum + volume, 0), at = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 };
    const share = (part: Flyer): number => part.shape.volume / all;
    // One on each side. Crumbs that came off with it count as given up.
    const [inner, outer] = ([1, -1] as const).map((side) => parts.filter((_, i) => result.pieces[i]!.side === side).reduce((a, b) => (share(a) > share(b) ? a : b))).sort((a, b) => farOut(a) - farOut(b)) as [Flyer, Flyer];
    const isWrong = share(outer) < feel.LEAST_KEPT, own = isWrong ? inner : outer, [x, y] = own.middle;
    this.scene.removeBody(state.id);
    this.pieces.delete(state.id);
    for (const part of parts) {
      const shown = this.show(part, flavour, mass * share(part), part !== own);
      if (part === own) jelly.piece = shown;
    }
    if (!jelly.piece.isCaught) jelly.caught = 0;
    Object.assign(jelly, { angle: Math.atan2(y, x), far: Math.hypot(x, y), thrown: isWrong ? "no" : "cut" });
    this.hasCut = true;
    this.flight_ = this.seen = null;
    this.scoutAgain();
    if (isWrong) return void this.events.push({ kind: "past", time: this.time, stroke, at, outer: true });
    const { stretch, gap, left } = flight, high = this.highest(own);
    this.events.push({ kind: "cut", time: this.time, stroke, at, from, to, speed, tail: 1 - share(own), mass: jelly.piece.mass, stretch, gap, left, high, before });
  }

  private tellBlade(real: number): void {
    const { blade } = this;
    this.bladeBeat -= real;
    if (this.bladeBeat > 0 || !blade.down) return;
    this.bladeBeat = BLADE_BEAT;
    this.events.push({ kind: "blade", time: this.time, at: blade.at, speed: blade.speed });
  }
}

let whole: BodyShape | undefined;
/** The shape of a whole jelly, a ball of radius 1. It is made only once, which takes some 20 ms. */
export const wholeJelly = (): BodyShape => (whole ??= createShape(BALL, feel.JELLY.cell, feel.JELLY.spacing));

const weightOf = ({ shape, size }: Flyer): number => size ** 3 * weigh(shape).mass.reduce((a, b) => a + b, 0);

/** The plane through the eye and a line of the picture. */
function planeOf(from: Spot, to: Spot): CutPlane {
  const ux = to.x - from.x, uy = to.y - from.y, { EYE } = feel, nx = -uy * EYE, ny = ux * EYE, nz = -(from.x * uy - from.y * ux), long = Math.hypot(nx, ny, nz);
  return { origin: [from.x, from.y, 0], normal: [nx / long, ny / long, nz / long] as Vec3, roughness: 0, seed: 1 };
}

/** The point of a surface that is nearest to the hole, how near that is, and how far away the farthest one. */
function reachOf(p: Float32Array): { readonly tip: Spot; readonly near: number; readonly far: number } {
  let least = Infinity, most = 0, at = 0;
  for (let i = 0; i < p.length; i += 3) {
    const square = p[i]! * p[i]! + p[i + 1]! * p[i + 1]! + p[i + 2]! * p[i + 2]!;
    if (square < least) (least = square), (at = i);
    if (square > most) most = square;
  }
  return { tip: { x: p[at]!, y: p[at + 1]! }, near: Math.sqrt(least), far: Math.sqrt(most) };
}

/** How many times longer it is than at rest, along the way in which it is drawn out most. */
function stretchOf(state: Flyer, { position }: DeformedSurface): number {
  const m = poseOf(state).turn.elements, dot = (i: number, k: number) => m[i]! * m[k]! + m[i + 3]! * m[k + 3]! + m[i + 6]! * m[k + 6]!;
  const angle = 0.5 * Math.atan2(2 * dot(0, 1), dot(0, 0) - dot(1, 1)), ax = Math.cos(angle), ay = Math.sin(angle), rest = [0, 3, 6].map((i) => ax * m[i]! + ay * m[i + 1]!) as [number, number, number], long = Math.hypot(...rest);
  return widthOf(position, ax, ay, 0) / (state.size * widthOf(state.shape.surface.rest, rest[0] / long, rest[1] / long, rest[2] / long));
}

function widthOf(p: Float32Array, a: number, b: number, c: number): number {
  let low = Infinity, high = -Infinity;
  for (let i = 0; i < p.length; i += 3) {
    const at = a * p[i]! + b * p[i + 1]! + c * p[i + 2]!;
    if (at < low) low = at;
    if (at > high) high = at;
  }
  return high - low;
}

/** Draws the surface of a piece together around its middle. */
function shrink({ surface: { position: p }, state: { middle: [x, y, z] } }: Piece, part: number): void {
  const size = part * (2 - part);
  for (let i = 0; i < p.length; i += 3) (p[i] = x + size * (p[i]! - x)), (p[i + 1] = y + size * (p[i + 1]! - y)), (p[i + 2] = z + size * (p[i + 2]! - z));
}

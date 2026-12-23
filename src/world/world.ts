import { Flight as Air, type Flyer, type Launch } from "../arena/flight.ts";
import type { Command, Flight, GameEvent, Hole, Spot, World } from "../contract.ts";
import type { BodyShape, CutPlane, DeformedSurface, Vec3 } from "../core/types.ts";
import { createMould, cutBody, deformSurface } from "../geometry/index.ts";
import { poseOf } from "../liquid/pocket.ts";
import type { Stage } from "../render/stage.ts";
import { FLAVOURS, type Flavour } from "../render/flavours.ts";
import { Blade, type Line, type Seen } from "./blade.ts";
import * as feel from "./feel.ts";
import { farOf, orbitOf } from "./orbit.ts";
import { nearness, Silhouette } from "./silhouette.ts";

/** What the world shows itself on. */
export type Scene = Pick<Stage, "addBody" | "updateBody" | "removeBody">;

/** A frame never counts as longer than this. */
const LONGEST = 1 / 30;
/** Seconds between two events about the blade. */
const BLADE_BEAT = 0.05;
/** Metres that a finger goes before a stroke that cuts nothing is told. Less is a tap. */
const TAP = 0.3;
/** How far ahead anybody wants to know when the end comes. */
const FAR_OFF = 4;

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
  /** After a cut: it goes outwards, until it is farthest from the hole. */
  isThrown: boolean;
  /** For how long the hole has had hold of its tip. */
  caught: number;
  /** How fast its tip comes nearer to the rim, in metres in a second. */
  closing: number;
  gap: number;
}

const clamp = (a: number, low: number, high: number): number => Math.min(high, Math.max(low, a));

/** The hole with real jelly around it. Needs no page, so tests and other programs can play on it. */
export class JellyWorld implements World {
  half: Spot = { x: 7.2, y: 4.5 };
  time = 0;
  readonly blade = new Blade();
  private readonly air = new Air();
  /** All the jelly there is, by the number of its body. */
  private readonly pieces = new Map<number, Piece>();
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
  private seen: Silhouette | null = null;

  constructor(private readonly scene: Scene) {}

  /** The picture has another size now. */
  resize(half: Spot): void {
    this.half = half;
  }

  get hole(): Hole {
    const { from, to, since, over } = this.change, t = over > 0 ? clamp((this.time - since) / over, 0, 1) : 1, mix = (a: number, b: number) => a + t * (b - a);
    return t === 1 ? to : { rim: mix(from.rim, to.rim), pull: mix(from.pull, to.pull), drain: mix(from.drain, to.drain) };
  }

  do(command: Command): void {
    switch (command.kind) {
      case "launch":
        return this.launch(command.distance, command.mass, command.flavour, command.clockwise);
      case "hole":
        this.change = { from: this.hole, to: command.hole, since: this.time, over: command.over };
        return;
      case "time":
        this.goal = { pace: command.pace, rate: command.over > 0 ? Math.abs(command.pace - this.pace) / command.over : 0 };
        if (command.over <= 0) this.pace = command.pace;
        return;
      case "clear":
        return this.clear();
      case "morsel":
        // Comes with phase 2.
        return;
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
    const jelly = this.look();
    return jelly && this.blade.aim(jelly);
  }

  step(real: number): readonly GameEvent[] {
    const wait = clamp(real, 0, LONGEST), { goal, blade } = this;
    this.pace += clamp(goal.pace - this.pace, -goal.rate * wait, goal.rate * wait);
    const dt = wait * this.pace;
    if (wait > 0 && blade.active) {
      const isEnd = !blade.down, { at, way } = blade;
      // The cut comes before the jelly moves on, so that it is in the next picture.
      blade.sweep(wait, this.look(dt), (line) => this.cut(line));
      if (isEnd && !this.hasCut && way > TAP) this.events.push({ kind: "past", time: this.time, stroke: blade.stroke, at, outer: false });
      this.tellBlade(wait);
    }
    if (dt > 0) this.move(dt);
    return this.events.splice(0);
  }

  private clear(): void {
    for (const id of this.pieces.keys()) this.scene.removeBody(id);
    this.pieces.clear();
    this.air.clear();
    this.jelly = this.flight_ = this.seen = null;
    this.blade.forget();
  }

  /** On a round orbit from the top of the picture. It turns once in a lap, so that the same end always looks at the hole. */
  private launch(distance: number, mass: number, flavour: string, clockwise: boolean): void {
    this.clear();
    const { pull } = this.hole, shape = wholeJelly(), size = feel.JELLY.size * Math.cbrt(mass), way = clockwise ? -1 : 1, turn = way * Math.sqrt(pull / distance ** 3);
    const start: Launch = ([x, y, z], to, v, at) => {
      to.set([size * x, distance + size * y, size * z], at);
      v.set([-turn * (distance + size * y), turn * size * x, 0], at);
    };
    const state = this.air.add(shape, size, start);
    if (!state) throw new RangeError("there is no room for a jelly");
    const piece = this.show(state, FLAVOURS.find(({ id }) => id === flavour) ?? FLAVOURS[0]!, mass);
    this.jelly = { piece, way, angle: Math.PI / 2, laps: 0, turn: 0, isThrown: false, caught: 0, closing: 0, gap: Infinity };
    this.events.push({ kind: "launched", time: this.time, at: { x: 0, y: distance }, mass });
  }

  private show(state: Flyer, flavour: Flavour, mass: number): Piece {
    const { length } = state.shape.surface.rest, piece: Piece = { state, surface: { position: new Float32Array(length), normal: new Float32Array(length) }, flavour, mass, age: 0, isCaught: false };
    deformSurface(state.shape, state.position, piece.surface);
    this.scene.addBody(state.id, state.shape, piece.surface, { flavour });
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
    const { pieces, air, jelly } = this, steps = Math.max(1, Math.ceil(dt / feel.STEP - 1e-6)), h = dt / steps;
    const { pull, rim, drain } = this.hole;
    for (const { state } of pieces.values()) state.drag = drain;
    // Half of the pull before the first step and half after the last, which keeps the energy of an orbit.
    this.pull(h / 2, pull, rim);
    for (let i = 1; i <= steps; i++) {
      air.step(1, h, feel.SOFT);
      this.pull(i < steps ? h : h / 2, pull, rim);
    }
    this.time += dt;
    if (jelly) jelly.turn += air.turningOf(jelly.piece.state)[2] * dt;
    this.flight_ = this.seen = null;
    for (const piece of [...pieces.values()]) this.follow(piece, dt);
    if (jelly) this.guide(jelly, dt);
  }

  /** Every point of the jelly gets the pull at its own place. What has gone in sinks to the middle and stays there. */
  private pull(dt: number, pull: number, rim: number): void {
    const sink = feel.SINK / rim, own = this.jelly?.piece;
    for (const piece of this.pieces.values()) {
      const slows = piece !== own && piece.isCaught ? Math.min(1, feel.REEL * dt) : 0;
      this.air.push(piece.state, (x, y, z, v, i) => {
        const square = x * x + y * y + z * z;
        if (square < rim * rim) return v.set([-sink * x, -sink * y, -sink * z], i);
        const force = (-pull * dt) / (square * Math.sqrt(square));
        v[i]! += force * x;
        v[i + 1]! += force * y;
        v[i + 2]! += force * z;
        if (slows === 0) return;
        const across = (slows * (x * v[i + 1]! - y * v[i]!)) / (x * x + y * y);
        v[i]! += across * y;
        v[i + 1]! -= across * x;
      });
    }
  }

  /** Finds the surface of a piece again, and lets go of what is lost. */
  private follow(piece: Piece, dt: number): void {
    const { state, surface } = piece, { rim } = this.hole, isOwn = piece === this.jelly?.piece;
    piece.age += dt;
    deformSurface(state.shape, state.position, surface);
    const { near, far } = reachOf(surface.position);
    if (near.far < rim && !piece.isCaught) {
      piece.isCaught = true;
      if (!isOwn) this.events.push({ kind: "fed", time: this.time, at: near.at, mass: piece.mass });
    }
    if (!isOwn && (far.far < rim || farOf({ x: state.middle[0], y: state.middle[1] }) > 2 * Math.hypot(this.half.x, this.half.y))) return this.lose(piece);
    const { after, fades } = feel.STRAY, left = piece.isCaught || isOwn ? 1 : 1 - (piece.age - after) / fades;
    if (left <= 0) return this.lose(piece);
    if (left < 1) shrink(piece, left);
    this.scene.updateBody(state.id);
  }

  /** What the jelly has done in this frame. */
  private guide(jelly: Jelly, dt: number): void {
    const { piece: { state: { middle: [x, y], drift: [vx, vy] }, mass, isCaught } } = jelly, { time, events } = this, at = { x, y }, now = Math.atan2(y, x), whole = Math.floor(jelly.laps);
    const turned = now - jelly.angle;
    jelly.laps += (jelly.way * Math.atan2(Math.sin(turned), Math.cos(turned))) / (2 * Math.PI);
    jelly.angle = now;
    if (Math.floor(jelly.laps) > whole) events.push({ kind: "lap", time, laps: Math.floor(jelly.laps), at });
    const isOut = x * vx + y * vy > 0;
    if (jelly.isThrown && !isOut && jelly.piece.age > 0.25) {
      jelly.isThrown = false;
      events.push({ kind: "top", time, at, high: farOf(at) });
    }
    const { gap } = this.flight!;
    if (jelly.gap < Infinity) jelly.closing += ((jelly.gap - gap) / dt - jelly.closing) * Math.min(1, 12 * dt);
    jelly.gap = gap;
    this.flight_ = null;
    if (!isCaught) return;
    jelly.caught += dt;
    if (jelly.caught <= feel.CAUGHT) return;
    events.push({ kind: "swallowed", time, at, mass });
    this.jelly = this.flight_ = this.seen = null;
    this.blade.forget();
  }

  get flight(): Flight | null {
    const { jelly } = this;
    if (!jelly) return null;
    if (this.flight_) return this.flight_;
    const { piece: { state, surface, mass }, laps, closing } = jelly, [x, y] = state.middle, [vx, vy] = state.drift, { near } = reachOf(surface.position), gap = Math.max(0, near.far - this.hole.rim);
    const left = gap === 0 ? Math.max(0, feel.CAUGHT - jelly.caught) : closing > 0.01 ? gap / closing + feel.CAUGHT : Infinity;
    return (this.flight_ = { at: { x, y }, speed: { x: vx, y: vy }, mass, stretch: stretchOf(state, surface), tip: near.at, gap, laps, left: left < FAR_OFF ? left : Infinity });
  }

  /** The blade has gone through the jelly along this line. */
  private cut({ from, to, speed, stroke }: Line): void {
    const { jelly } = this, flight = this.flight;
    if (!jelly || !flight) return;
    const { piece } = jelly, { state, mass } = piece, result = cutBody(state, planeOf(from, to));
    if (!result || result.pieces.length < 2) return;
    const states = this.air.split(state.id, result);
    if (!states) return;
    const all = result.pieces.reduce((sum, { shape: { volume } }) => sum + volume, 0), at = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 };
    this.scene.removeBody(state.id);
    this.pieces.delete(state.id);
    const parts = states.map((one, i) => {
      const part = this.show(one, piece.flavour, (mass * result.pieces[i]!.shape.volume) / all);
      return Object.assign(part, { isCaught: reachOf(part.surface.position).near.far < this.hole.rim });
    });
    // Crumbs that came off with one side belong to it.
    const heaviest = ([1, -1] as const).map((side) => parts.filter((_, i) => result.pieces[i]!.side === side).reduce((a, b) => (a.mass > b.mass ? a : b)));
    const [inner, outer] = heaviest.sort((a, b) => farOut(a) - farOut(b)) as [Piece, Piece], isWrong = outer.mass < feel.LEAST_KEPT * mass, own = isWrong ? inner : outer;
    const { pull } = this.hole, before = orbitOf(pull, flight.at, flight.speed).high, [x, y] = own.state.middle, [vx, vy] = own.state.drift;
    Object.assign(jelly, { piece: own, angle: Math.atan2(y, x), caught: own.isCaught ? jelly.caught : 0, closing: 0, gap: Infinity, isThrown: !isWrong });
    this.hasCut = true;
    this.flight_ = this.seen = null;
    if (isWrong) return void this.events.push({ kind: "past", time: this.time, stroke, at, outer: true });
    this.events.push({
      kind: "cut", time: this.time, stroke, at, from, to, speed, tail: 1 - own.mass / mass, mass: own.mass, stretch: flight.stretch, gap: flight.gap, left: flight.left,
      high: orbitOf(pull, { x, y }, { x: vx, y: vy }).high, before,
    });
  }

  private tellBlade(real: number): void {
    const { blade } = this;
    this.bladeBeat -= real;
    if (this.bladeBeat > 0 || !blade.down) return;
    this.bladeBeat = BLADE_BEAT;
    this.events.push({ kind: "blade", time: this.time, at: blade.at, speed: blade.speed });
  }
}

/** The shape of a whole jelly. It is made only once, which takes some 20 ms. */
export const wholeJelly = (): BodyShape => createMould(feel.JELLY.mould, feel.JELLY.cell, feel.JELLY.spacing);

/** The plane through the eye and a line of the picture. */
function planeOf(from: Spot, to: Spot): CutPlane {
  const ux = to.x - from.x, uy = to.y - from.y, { EYE } = feel, nx = -uy * EYE, ny = ux * EYE, nz = -(from.x * uy - from.y * ux), long = Math.hypot(nx, ny, nz);
  return { origin: [from.x, from.y, 0], normal: [nx / long, ny / long, nz / long] as Vec3, roughness: 0, seed: 1 };
}

const farOut = ({ state: { middle: [x, y] } }: Piece): number => Math.hypot(x, y);

/** The points of a surface that are nearest to the hole and farthest from it. */
function reachOf(p: Float32Array): { readonly near: { readonly at: Spot; readonly far: number }; readonly far: { readonly at: Spot; readonly far: number } } {
  let least = Infinity, most = -1, a = 0, b = 0;
  for (let i = 0; i < p.length; i += 3) {
    const square = p[i]! * p[i]! + p[i + 1]! * p[i + 1]! + p[i + 2]! * p[i + 2]!;
    if (square < least) (least = square), (a = i);
    if (square > most) (most = square), (b = i);
  }
  return { near: { at: { x: p[a]!, y: p[a + 1]! }, far: Math.sqrt(least) }, far: { at: { x: p[b]!, y: p[b + 1]! }, far: Math.sqrt(most) } };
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

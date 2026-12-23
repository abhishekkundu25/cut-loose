import { middleOf, weigh, type Flyer } from "../arena/flight.ts";
import type { Hole } from "../contract.ts";
import type { Stiffness } from "../physics/material.ts";

/** Lumps along each side, in which all of the mass is. */
const GRID = 4;
/** The longest step. Nothing in it moves fast. */
const STEP = 1 / 120;
/** A slice is so quick to change its thickness that such steps would shake it to pieces. So it is as slow as one whose mass is spread at least so far. */
const THIN = 0.02;

/** A throw that is to reach an edge has got this part of the way there after so many seconds, or never does. */
const OUT = 0.42, SOON_OUT = 2.5;

/** Three by three numbers, row by row. */
export type Matrix = Float64Array;

/**
 * A jelly that is bent nowhere: a middle and one straight map from its shape at rest, and how fast both change. Each of its lumps
 * gets the pull at its own place, as in the real one, so it is drawn out, turns, tumbles and is thrown alike. It costs next to
 * nothing, so it can fly to the top of a throw in the frame of the cut. docs/world.md tells how near it gets.
 */
export class Straight {
  private readonly middle: Float64Array;
  private readonly speed: Float64Array;
  /** The map, with the size in it, and how fast it changes. */
  private map: Matrix;
  private change: Matrix;
  /** How the mass is spread around the middle, the other way round. */
  private readonly spread: Matrix;
  /** x, y, z and mass of each, where they would be at rest if the map told all. */
  private readonly lumps: Float64Array;
  private readonly mass: number;
  /** What it resists with, by its volume and size. */
  private readonly firm: number;
  private readonly thick: number;
  private readonly whole: number;
  private readonly pull = new Float64Array(9);
  private readonly slope = new Float64Array(9);

  /** As the real one is now, or a part of it. */
  constructor(body: Body, private readonly hole: Hole, soft: Stiffness) {
    const { size, position, middle, drift, mass, full } = body, { map, change } = straightOf(body);
    this.middle = Float64Array.from(middle);
    this.speed = Float64Array.from(drift);
    this.mass = mass.reduce((a, b) => a + b, 0);
    this.whole = size ** 3;
    this.firm = (full * soft.shear) / size ** 2;
    this.thick = (full * soft.viscosity) / size ** 4;
    // Where everything is now, taken back through the map. So it begins just as the real one is, however that is bent.
    [this.lumps, this.spread] = lumpsOf(position, mass, middle, turned(map));
    // One that is bent has less volume in its straight map. To make up for that in the first step would be a kick.
    this.map = this.filled(map);
    this.change = change;
  }

  /** How far out its middle gets until it comes nearer again, or until the hole has hold of it. Infinity when it still rises after `most` seconds. */
  highest(most: number): number {
    let top = this.far, isOut = false;
    for (let time = 0; time < most; time += STEP) {
      const near = this.step(STEP), { far } = this, rises = far > top;
      // Right after a cut it can still sink a little before it rises.
      if ((isOut && !rises) || near < this.hole.rim) return top;
      isOut ||= rises;
      top = Math.max(top, far);
    }
    return isOut ? Infinity : top;
  }

  /** Whether it gets out so far. When it is well on its way it flies as a point does, so its orbit tells the rest, and that is quick. */
  reaches(edge: number): boolean {
    let last = this.far;
    for (let time = 0; time < SOON_OUT; time += STEP) {
      const near = this.step(STEP), { far, middle: [x, y], speed: [vx, vy], hole: { pull, rim } } = this;
      if (near < rim) return false;
      if (far > OUT * edge && far > last) {
        const energy = (vx! * vx! + vy! * vy!) / 2 - pull / far, spin = x! * vy! - y! * vx!;
        return energy >= 0 || (-pull / (2 * energy)) * (1 + Math.sqrt(Math.max(0, 1 + (2 * energy * spin * spin) / (pull * pull)))) > edge;
      }
      last = far;
    }
    return false;
  }

  private get far(): number {
    return Math.hypot(this.middle[0]!, this.middle[1]!, this.middle[2]!);
  }

  /** The nearest map with which the jelly has its volume, which it always keeps. */
  private filled(map: Matrix): Matrix {
    const { spread, whole, slope } = this;
    for (let round = 0; round < 3; round++) {
      const volume = slopeOf(map, slope), way = times(slope, spread);
      let steep = 0;
      for (let k = 0; k < 9; k++) steep += slope[k]! * way[k]!;
      for (let k = 0; k < 9; k++) map[k]! -= ((volume - whole) / steep) * way[k]!;
    }
    return map;
  }

  /** Returns how far its nearest lump was from the hole. */
  private step(h: number): number {
    const { middle, speed, map, change, spread, lumps, mass, pull, hole: { pull: strong, drain, thins = 0 } } = this, slow = 1 - (h * drain) / this.far ** thins;
    let fx = 0, fy = 0, fz = 0, square = 0, near = Infinity;
    pull.fill(0);
    for (let i = 0; i < lumps.length; i += 4) {
      const X = lumps[i]!, Y = lumps[i + 1]!, Z = lumps[i + 2]!;
      const x = middle[0]! + map[0]! * X + map[1]! * Y + map[2]! * Z, y = middle[1]! + map[3]! * X + map[4]! * Y + map[5]! * Z, z = middle[2]! + map[6]! * X + map[7]! * Y + map[8]! * Z;
      const far = x * x + y * y + z * z, force = (-strong * lumps[i + 3]!) / (far * Math.sqrt(far)), qx = force * x, qy = force * y, qz = force * z;
      if (far < near) near = far;
      fx += qx, fy += qy, fz += qz;
      pull[0]! += qx * X, pull[1]! += qx * Y, pull[2]! += qx * Z, pull[3]! += qy * X, pull[4]! += qy * Y, pull[5]! += qy * Z, pull[6]! += qz * X, pull[7]! += qz * Y, pull[8]! += qz * Z;
    }
    [fx, fy, fz].forEach((force, k) => {
      speed[k] = slow * speed[k]! + (h * force) / mass;
      middle[k]! += h * speed[k]!;
    });
    // What draws it together again, and what makes it slow to change its form.
    for (let k = 0; k < 9; k++) square += map[k]! ** 2;
    const thick = this.thick / Math.max(1, square / (3 * Math.cbrt(this.whole) ** 2));
    for (let j = 0; j < 3; j++)
      for (let k = 0; k < 3; k++) {
        let grows = 0;
        for (let i = 0; i < 9; i += 3) grows += map[i + j]! * change[i + k]! + change[i + j]! * map[i + k]!;
        for (let i = 0; i < 9; i += 3) pull[i + k]! -= thick * map[i + j]! * grows;
      }
    for (let k = 0; k < 9; k++) pull[k]! -= this.firm * map[k]!;
    const gain = times(pull, spread), next = new Float64Array(9);
    for (let k = 0; k < 9; k++) next[k] = map[k]! + h * (change[k]! + h * gain[k]!);
    this.filled(next);
    for (let k = 0; k < 9; k++) change[k] = (next[k]! - map[k]!) / h;
    this.map = next;
    return Math.sqrt(near);
  }
}

type Place = readonly [number, number, number];

/** What there is to know of a jelly or of a part of it: its nodes, at rest and as they are now, and how much each weighs. */
export interface Body {
  readonly size: number;
  readonly home: ArrayLike<number>;
  readonly position: Float32Array;
  readonly velocity: Float32Array;
  readonly mass: Float64Array;
  /** Jelly in it, for a size of 1. */
  readonly full: number;
  /** The middle of its mass at rest and now, and the speed of that. */
  readonly rest: Place;
  readonly middle: Place;
  readonly drift: Place;
}

export function bodyOf({ shape, size, position, velocity, middle, drift }: Flyer): Body {
  const { mass, volume } = weigh(shape);
  return { size, home: shape.lattice.nodeRest, position, velocity, mass, full: volume.reduce((a, b) => a + b, 0), rest: middleOf(shape), middle, drift };
}

/** The part of a body that a straight cut would keep: `keeps` tells for each node which part of it, since a cut goes through between them. */
export function partOf(body: Body, keeps: (node: number) => number): Body {
  const mass = body.mass.map((m, n) => m * keeps(n)), all = mass.reduce((a, b) => a + b, 0), mean = (list: ArrayLike<number>): Place => {
    const sum: [number, number, number] = [0, 0, 0];
    for (let n = 0; n < mass.length; n++) for (let k = 0; k < 3; k++) sum[k]! += (mass[n]! * list[3 * n + k]!) / all;
    return sum;
  };
  return { ...body, mass, full: (body.full * all) / body.mass.reduce((a, b) => a + b, 0), rest: mean(body.home), middle: mean(body.position), drift: mean(body.velocity) };
}

/** The straight map from the shape of a body at rest, seen from its middle, that fits it best as it is now, and how fast that changes. Its size is in both. */
export function straightOf({ home, mass, rest, position: p, velocity: v, middle, drift }: Body): { readonly map: Matrix; readonly change: Matrix } {
  const at = new Float64Array(9), to = new Float64Array(9), around = new Float64Array(9);
  for (let n = 0; n < mass.length; n++)
    for (let k = 0; k < 3; k++) {
      const m = mass[n]! * (home[3 * n + k]! - rest[k]!);
      for (let i = 0; i < 3; i++) {
        at[3 * i + k]! += m * (p[3 * n + i]! - middle[i]!);
        to[3 * i + k]! += m * (v[3 * n + i]! - drift[i]!);
        around[3 * i + k]! += m * (home[3 * n + i]! - rest[i]!);
      }
    }
  const back = turned(around);
  return { map: times(at, back), change: times(to, back) };
}

/** Puts the mass into a few lumps, and tells how it is spread, for one that is nowhere too thin. */
function lumpsOf(p: Float32Array, mass: Float64Array, middle: readonly number[], back: Matrix): [Float64Array, Matrix] {
  const places = new Float64Array(p.length), low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity], lumps = new Float64Array(4 * GRID ** 3), around = new Float64Array(9);
  let all = 0, spread = 0, held = 0;
  for (let n = 0; n < mass.length; n++) {
    all += mass[n]!;
    for (let k = 0; k < 3; k++) {
      const a = (places[3 * n + k] = back[3 * k]! * (p[3 * n]! - middle[0]!) + back[3 * k + 1]! * (p[3 * n + 1]! - middle[1]!) + back[3 * k + 2]! * (p[3 * n + 2]! - middle[2]!));
      low[k] = Math.min(low[k]!, a);
      high[k] = Math.max(high[k]!, a);
    }
  }
  for (let n = 0; n < mass.length; n++) {
    const m = mass[n]!;
    let at = 0;
    for (let k = 0; k < 3; k++) at = GRID * at + Math.min(GRID - 1, Math.floor((GRID * (places[3 * n + k]! - low[k]!)) / (high[k]! - low[k]!)));
    for (let k = 0; k < 3; k++) {
      lumps[4 * at + k]! += m * places[3 * n + k]!;
      for (let i = 0; i < 3; i++) around[3 * i + k]! += m * places[3 * n + i]! * places[3 * n + k]!;
    }
    lumps[4 * at + 3]! += m;
  }
  const full = Float64Array.from({ length: GRID ** 3 }, (_, i) => i).filter((i) => lumps[4 * i + 3]! > 0);
  const packed = Float64Array.from([...full].flatMap((i) => [0, 1, 2, 3].map((k) => (k < 3 ? lumps[4 * i + k]! / lumps[4 * i + 3]! : lumps[4 * i + 3]!))));
  // The lumps lie a little closer together than what is in them.
  for (let i = 0; i < packed.length; i += 4) held += packed[i + 3]! * (packed[i]! ** 2 + packed[i + 1]! ** 2 + packed[i + 2]! ** 2);
  for (let k = 0; k < 9; k += 4) spread += around[k]!;
  for (let i = 0; i < packed.length; i++) if (i % 4 < 3) packed[i]! *= Math.sqrt(spread / held);
  for (let k = 0; k < 9; k += 4) around[k]! += THIN * all;
  return [packed, turned(around)];
}

function times(a: Matrix, b: Matrix): Matrix {
  const out = new Float64Array(9);
  for (let i = 0; i < 9; i += 3) for (let k = 0; k < 3; k++) out[i + k] = a[i]! * b[k]! + a[i + 1]! * b[3 + k]! + a[i + 2]! * b[6 + k]!;
  return out;
}

/** The volume that a map makes of a cube, and how that changes with each of its numbers. */
export function slopeOf(m: Matrix, out: Matrix): number {
  for (let i = 0; i < 3; i++)
    for (let k = 0; k < 3; k++) {
      const i1 = 3 * ((i + 1) % 3), i2 = 3 * ((i + 2) % 3), k1 = (k + 1) % 3, k2 = (k + 2) % 3;
      out[3 * i + k] = m[i1 + k1]! * m[i2 + k2]! - m[i1 + k2]! * m[i2 + k1]!;
    }
  return m[0]! * out[0]! + m[1]! * out[1]! + m[2]! * out[2]!;
}

/** The other way round. */
function turned(m: Matrix): Matrix {
  const slope = new Float64Array(9), volume = slopeOf(m, slope);
  return Float64Array.from({ length: 9 }, (_, k) => slope[3 * (k % 3) + Math.floor(k / 3)]! / volume);
}

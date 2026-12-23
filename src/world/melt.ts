import type { Flyer } from "../arena/flight.ts";
import type { DeformedSurface } from "../core/types.ts";
import { MELTS } from "./feel.ts";

/** Directions from bottom to top, and around. */
const UP = 48, AROUND = 96;
/** How often neighbours are evened out so that the triangles can follow the edges of a cut, and to find the large form without them. */
const FINE = 2, LARGE = 14;
/** Edges and corners are gone after this part of the time. */
const EDGES = 0.3;

/** A round place that has come to a jelly. */
interface Ball {
  readonly at: { readonly x: number; readonly y: number };
  readonly radius: number;
}

/** The outside of a jelly: its places and its triangles. */
interface Outside {
  readonly position: Float32Array;
  readonly indices: Uint32Array;
}

/**
 * What a jelly that has just eaten looks like. The solver has a new ball at once, but one sees the old jelly and the morsel as they
 * were in the last picture run together into it, like two drops. Each point of the new outside begins where the old one was in
 * the same direction from the middle. Edges melt first, and what is left of the old form swings out.
 */
export class Melt {
  private age = 0;
  /** How much farther out than it belongs each point is at first, as a part of its way from the middle: by the large form, and by the edges on it. */
  private readonly form: Float32Array;
  private readonly edges: Float32Array;

  /** The new jelly with its outside, the outside of the old one, and the morsel. */
  constructor({ shape, middle: [mx, my, mz] }: Flyer, { position: p }: DeformedSurface, before: Outside, { at, radius }: Ball) {
    const far = farOf(before, mx, my, mz), bx = at.x - mx, by = at.y - my, bz = -mz, square = bx * bx + by * by + bz * bz - radius * radius, off = new Float32Array(p.length / 3);
    for (let i = 0; i < p.length; i += 3) {
      const x = p[i]! - mx, y = p[i + 1]! - my, z = p[i + 2]! - mz, r = Math.hypot(x, y, z) || 1;
      let was = smoothly(far, upOf(y, r), aroundOf(x, z));
      // The far side of the morsel, where one looks at it from the middle in this direction.
      const along = (x * bx + y * by + z * bz) / r, inside = along * along - square;
      if (along > 0 && inside > 0) was = Math.max(was, along + Math.sqrt(inside));
      off[i / 3] = was > 0 ? was / r - 1 : 0;
    }
    const { indices } = shape.surface, whole = evened(off, indices, FINE);
    this.form = evened(whole, indices, LARGE);
    this.edges = whole.map((a, v) => a - this.form[v]!);
  }

  /** Bends the outside of the new jelly as it is now. Returns false when nothing is left to do. */
  shape(dt: number, { shape, middle: [mx, my, mz] }: Flyer, { position: p, normal }: DeformedSurface): boolean {
    this.age += dt;
    const t = this.age / MELTS;
    if (t >= 1) return false;
    const swings = (1 - t) ** 2 * Math.cos(1.6 * Math.PI * t), sharp = Math.max(0, 1 - t / EDGES) ** 2, { form, edges } = this;
    for (let i = 0; i < p.length; i += 3) {
      const size = 1 + swings * form[i / 3]! + sharp * edges[i / 3]!;
      (p[i] = mx + size * (p[i]! - mx)), (p[i + 1] = my + size * (p[i + 1]! - my)), (p[i + 2] = mz + size * (p[i + 2]! - mz));
    }
    face(p, shape.surface.indices, normal);
    return true;
  }
}

const upOf = (y: number, r: number): number => ((y / (r || 1) + 1) / 2) * UP, aroundOf = (x: number, z: number): number => ((Math.atan2(z, x) / (2 * Math.PI) + 1) % 1) * AROUND;

/** How far out a jelly reaches in each direction from a place inside of it. */
function farOf({ position: p, indices }: Outside, mx: number, my: number, mz: number): Float32Array {
  const far = new Float32Array(UP * AROUND);
  const put = (x: number, y: number, z: number): void => {
    const r = Math.hypot(x - mx, y - my, z - mz), k = Math.min(UP - 1, Math.floor(upOf(y - my, r))) * AROUND + (Math.floor(aroundOf(x - mx, z - mz)) % AROUND);
    if (r > far[k]!) far[k] = r;
  };
  for (let t = 0; t < indices.length; t += 3) {
    const a = 3 * indices[t]!, b = 3 * indices[t + 1]!, c = 3 * indices[t + 2]!;
    // A corner, the middle of an edge, and that of the triangle.
    put(p[a]!, p[a + 1]!, p[a + 2]!);
    put((p[a]! + p[b]!) / 2, (p[a + 1]! + p[b + 1]!) / 2, (p[a + 2]! + p[b + 2]!) / 2);
    put((p[a]! + p[b]! + p[c]!) / 3, (p[a + 1]! + p[b + 1]! + p[c + 1]!) / 3, (p[a + 2]! + p[b + 2]! + p[c + 2]!) / 3);
  }
  // A direction in which there was no point is as far as those next to it.
  for (let round = 0; round < 6; round++) {
    const now = far.slice();
    for (let k = 0; k < far.length; k++) {
      if (now[k]! > 0) continue;
      const row = Math.floor(k / AROUND) * AROUND, column = k % AROUND;
      let sum = 0, many = 0;
      for (const at of [row + ((column + 1) % AROUND), row + ((column + AROUND - 1) % AROUND), k + AROUND, k - AROUND]) if ((now[at] ?? 0) > 0) (sum += now[at]!), many++;
      if (many > 0) far[k] = sum / many;
    }
  }
  return far;
}

/** Between the directions that are known. */
function smoothly(far: Float32Array, up: number, around: number): number {
  const a = Math.min(UP - 1.001, Math.max(0, up - 0.5)), b = (around - 0.5 + AROUND) % AROUND, i = Math.floor(a), k = Math.floor(b), s = a - i, t = b - k, at = (row: number, column: number) => far[row * AROUND + (column % AROUND)]!;
  return (1 - s) * ((1 - t) * at(i, k) + t * at(i, k + 1)) + s * ((1 - t) * at(i + 1, k) + t * at(i + 1, k + 1));
}

/** Evens a number of each point out with those of its neighbours. */
function evened(list: Float32Array, indices: Uint32Array, rounds: number): Float32Array {
  let now = list;
  for (let round = 0; round < rounds; round++) {
    const sum = new Float32Array(now.length), many = new Float32Array(now.length);
    for (let t = 0; t < indices.length; t += 3) {
      const a = indices[t]!, b = indices[t + 1]!, c = indices[t + 2]!, all = now[a]! + now[b]! + now[c]!;
      for (const v of [a, b, c]) (sum[v]! += all), (many[v]! += 3);
    }
    now = sum.map((a, v) => a / (many[v]! || 1));
  }
  return now;
}

/** Finds the normals again from the triangles. */
function face(p: Float32Array, indices: Uint32Array, normal: Float32Array): void {
  normal.fill(0);
  for (let t = 0; t < indices.length; t += 3) {
    const a = 3 * indices[t]!, b = 3 * indices[t + 1]!, c = 3 * indices[t + 2]!, ux = p[b]! - p[a]!, uy = p[b + 1]! - p[a + 1]!, uz = p[b + 2]! - p[a + 2]!, vx = p[c]! - p[a]!, vy = p[c + 1]! - p[a + 1]!, vz = p[c + 2]! - p[a + 2]!;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (const at of [a, b, c]) (normal[at]! += nx), (normal[at + 1]! += ny), (normal[at + 2]! += nz);
  }
  for (let i = 0; i < normal.length; i += 3) {
    const long = Math.hypot(normal[i]!, normal[i + 1]!, normal[i + 2]!) || 1;
    (normal[i]! /= long), (normal[i + 1]! /= long), (normal[i + 2]! /= long);
  }
}

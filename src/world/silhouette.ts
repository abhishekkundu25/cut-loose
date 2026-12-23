import type { Spot } from "../contract.ts";
import { EYE } from "./feel.ts";

/** So many places along the jelly in which its sides are known. */
const SLICES = 48;
/** So finely a line is looked at to find where it leaves the jelly, in metres. */
const FINE = 0.03;

/** How much larger something looks than it is, for how near to the eye it is. */
export const nearness = (z: number): number => EYE / (EYE - z);

/** What one sees of a jelly: its middle, its long axis, and its two sides along that. So a drawn out one with a bent tail fits as well. */
export class Silhouette {
  private readonly middle: Spot;
  /** The way of the long axis. */
  private readonly axis: Spot;
  private readonly begin: number;
  private readonly wide: number;
  private readonly low = new Float32Array(SLICES).fill(Infinity);
  private readonly high = new Float32Array(SLICES).fill(-Infinity);

  constructor(position: Float32Array) {
    const count = position.length / 3, seen = new Float32Array(2 * count);
    let mx = 0, my = 0, xx = 0, xy = 0, yy = 0;
    for (let i = 0; i < count; i++) {
      const near = nearness(position[3 * i + 2]!);
      mx += seen[2 * i] = position[3 * i]! * near;
      my += seen[2 * i + 1] = position[3 * i + 1]! * near;
    }
    mx /= count, my /= count;
    for (let i = 0; i < seen.length; i += 2) {
      const x = seen[i]! - mx, y = seen[i + 1]! - my;
      xx += x * x, xy += x * y, yy += y * y;
    }
    const angle = 0.5 * Math.atan2(2 * xy, xx - yy), ax = Math.cos(angle), ay = Math.sin(angle);
    let first = Infinity, last = -Infinity;
    for (let i = 0; i < seen.length; i += 2) {
      const x = seen[i]! - mx, y = seen[i + 1]! - my, along = x * ax + y * ay;
      seen[i] = along, seen[i + 1] = y * ax - x * ay;
      if (along < first) first = along;
      if (along > last) last = along;
    }
    this.middle = { x: mx, y: my };
    this.axis = { x: ax, y: ay };
    this.begin = first;
    this.wide = (last - first) / SLICES || 1;
    for (let i = 0; i < seen.length; i += 2) {
      const k = Math.min(SLICES - 1, Math.floor((seen[i]! - first) / this.wide)), side = seen[i + 1]!;
      if (side < this.low[k]!) this.low[k] = side;
      if (side > this.high[k]!) this.high[k] = side;
    }
  }

  /** Whether a place of the picture is on the jelly. */
  has({ x, y }: Spot): boolean {
    const dx = x - this.middle.x, dy = y - this.middle.y, { axis: { x: ax, y: ay }, low, high } = this;
    const at = (dx * ax + dy * ay - this.begin) / this.wide, side = dy * ax - dx * ay;
    if (at < 0 || at > SLICES) return false;
    const k = Math.min(SLICES - 1, Math.floor(at)), next = Math.min(SLICES - 1, Math.max(0, at % 1 < 0.5 ? k - 1 : k + 1)), t = Math.abs((at % 1) - 0.5);
    return side > low[k]! + t * (low[next]! - low[k]!) && side < high[k]! + t * (high[next]! - high[k]!);
  }

  /** The part of a line through two places that is on the jelly, from side to side around the middle of the two. Null when that is beside it. */
  through(a: Spot, b: Spot): { readonly from: Spot; readonly to: Spot } | null {
    const long = Math.hypot(b.x - a.x, b.y - a.y) || 1, ux = (b.x - a.x) / long, uy = (b.y - a.y) / long, at = (t: number): Spot => ({ x: a.x + ux * t, y: a.y + uy * t });
    let start = long / 2;
    // The two can both lie on the edge, with the jelly between them.
    for (let k = 1; !this.has(at(start)) && k < 8; k++) start = (long * k) / 8;
    if (!this.has(at(start))) return null;
    const edge = (way: 1 | -1): number => {
      let far = start;
      while (this.has(at(far + way * FINE))) far += way * FINE;
      return far + (way * FINE) / 2;
    };
    return { from: at(edge(-1)), to: at(edge(1)) };
  }
}

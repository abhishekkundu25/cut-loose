import type { Spot } from "../contract.ts";

/** The way of a point around the hole when nothing but its pull moves it. */
export interface Orbit {
  /** The nearest and the farthest point, which is Infinity when it never comes back. */
  readonly low: number;
  readonly high: number;
  /** Seconds from one of its nearest points to the next. */
  readonly lap: number;
}

export function orbitOf(pull: number, { x, y }: Spot, { x: vx, y: vy }: Spot): Orbit {
  const energy = (vx * vx + vy * vy) / 2 - pull / Math.hypot(x, y), spin = x * vy - y * vx, wide = (spin * spin) / pull;
  const long = Math.sqrt(Math.max(0, 1 + (2 * energy * spin * spin) / (pull * pull)));
  return { low: wide / (1 + long), high: energy < 0 ? wide / Math.max(1e-9, 1 - long) : Infinity, lap: energy < 0 ? 2 * Math.PI * pull * (-2 * energy) ** -1.5 : Infinity };
}

export const farOf = ({ x, y }: Spot): number => Math.hypot(x, y);

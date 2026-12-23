import type { Spot } from "../contract.ts";

/** What the picture shows in one moment of the way from one hole to the next. Places are in the picture, in metres from its middle. */
export interface Moment {
  /** The hole that there is: the old one until it is out of sight, and then the next one. `size` is 1 as usual. */
  readonly hole: { readonly x: number; readonly y: number; readonly size: number };
  /** The next hole while it is far away. `rim` is 0 when it is not there, or has become the hole that there is. */
  readonly far: { readonly x: number; readonly y: number; readonly rim: number };
  /** The jelly: where it is and how large, and from 0 to 1 how far it is there instead of where it flies. */
  readonly jelly: { readonly x: number; readonly y: number; readonly size: number; readonly much: number };
  /** How fast stars go by, 0 to 1. */
  readonly speed: number;
  /** Whether that is the next hole by now, with a sky of its own. */
  readonly isThere: boolean;
}

/** The far hole becomes the hole itself when it reaches so many metres. That is small enough to draw it twice until then. */
const TURNS = 0.16;
/** How large the jelly is in the quiet moment between the two, as if one flew beside it. */
const CLOSE = 2.1;

const part = (t: number, from: number, to: number): number => Math.min(1, Math.max(0, (t - from) / (to - from)));
const smooth = (t: number): number => t * t * (3 - 2 * t);
/** From one number to another in equal parts of itself, as what comes nearer grows. */
const grow = (from: number, to: number, t: number): number => from * (to / from) ** t;

/**
 * The way to the next hole at the part `t` of its time, from 0 to 1: the old hole falls away behind the jelly, stars go by, a
 * breath in which nothing happens, and then the far one comes up and takes it in. `rim` is how far a hole reaches, `far` where
 * the next one is seen before, and `lands` where the jelly comes to it.
 */
export function momentAt(t: number, rim: number, far: Spot & { readonly rim: number }, lands: Spot): Moment {
  const falls = part(t, 0.05, 0.33), comes = smooth(part(t, 0.34, 0.95)), size = grow(far.rim, rim, smooth(part(t, 0.55, 0.97)));
  const place = { x: far.x * (1 - comes), y: far.y * (1 - comes) }, isThere = size >= TURNS;
  // It goes the other way than one flies, and gets small as fast as one leaves.
  const old = { x: -0.45 * far.x * falls ** 2, y: -0.45 * far.y * falls ** 2, size: falls < 1 ? grow(1, 0.012, falls ** 1.4) : 0 };
  // At first it flies as it was thrown, or its way would lead through the hole that it has just left.
  const down = smooth(part(t, 0.64, 1)), beside = { x: 0, y: -0.8 };
  return {
    hole: isThere ? { ...place, size: size / rim } : old,
    far: { ...place, rim: isThere ? 0 : size },
    jelly: { x: beside.x + (lands.x - beside.x) * down, y: beside.y + (lands.y - beside.y) * down, size: 1 + (CLOSE - 1) * smooth(part(t, 0.10, 0.45)) * (1 - down), much: smooth(part(t, 0.15, 0.42)) },
    speed: smooth(part(t, 0.05, 0.20)) * (1 - smooth(part(t, 0.32, 0.45))) + 0.45 * smooth(part(t, 0.62, 0.74)) * (1 - smooth(part(t, 0.80, 0.95))),
    isThere,
  };
}

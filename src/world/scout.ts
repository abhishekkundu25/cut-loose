import { Flight as Air, type Flyer } from "../arena/flight.ts";
import type { Hole } from "../contract.ts";
import type { DeformedSurface } from "../core/types.ts";
import { deformSurface } from "../geometry/index.ts";
import { fly } from "./fly.ts";

/** It goes on in frames as long as those of the real one, so that it gets to the same places. */
const FRAME = 1 / 60;
/** So many of them at most each time besides those that have gone by, which take about a millisecond. After a cut it needs some to get ahead again. */
const FRAMES = 5;

/**
 * The same jelly once more, in the same solver, which flies ahead as if nobody cut any more. A simpler body would be cheaper, but
 * whether a cut one touches the rim or just gets by hangs on how it is bent. docs/world.md has the comparison.
 */
export class Scout {
  private readonly air = new Air();
  private body: Flyer | null = null;
  private surface: DeformedSurface = { position: new Float32Array(0), normal: new Float32Array(0) };
  private time = 0;
  private touches = Infinity;
  /** When it was asked last. */
  private asked = 0;

  /** Begins from where this jelly is now. */
  follow(air: Air, body: Flyer, time: number): void {
    const { length } = body.shape.surface.rest;
    this.air.clear();
    this.body = this.air.copy(air, body);
    this.surface = { position: new Float32Array(length), normal: new Float32Array(length) };
    this.time = this.asked = time;
    this.touches = Infinity;
  }

  /** Seconds from `now` until the tip is at the rim. Infinity when it has not touched it on the way so far, which goes at most `most` seconds ahead. */
  left(now: number, most: number, holeAt: (time: number) => Hole): number {
    const { air, body } = this, frames = FRAMES + Math.ceil((now - this.asked) / FRAME);
    this.asked = now;
    for (let i = 0; body && i < frames && this.touches === Infinity && this.time < now + most; i++) {
      const hole = holeAt(this.time);
      fly(air, hole, FRAME, () => false);
      this.time += FRAME;
      if (this.isIn(body, hole.rim)) this.touches = this.time;
    }
    return Math.max(0, this.touches - now);
  }

  private isIn({ shape, position }: Flyer, rim: number): boolean {
    // The surface is inside of the lattice, so it need not be found before a node is there.
    if (!isWithin(position, rim)) return false;
    deformSurface(shape, position, this.surface);
    return isWithin(this.surface.position, rim);
  }
}

function isWithin(p: Float32Array, rim: number): boolean {
  for (let i = 0; i < p.length; i += 3) if (p[i]! * p[i]! + p[i + 1]! * p[i + 1]! + p[i + 2]! * p[i + 2]! < rim * rim) return true;
  return false;
}

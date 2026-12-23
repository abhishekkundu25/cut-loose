import type { Hole, Spot } from "../contract.ts";
import { DROPS, NUMBERS } from "../render/overlay.ts";

/** So many at most fly at once. The oldest go first. */
export const MOST = DROPS;
/** What it can be: a bead of jelly, or a spark. The same numbers are in drop.vert.glsl. */
export const Drop = { Bead: 0, Spark: 1 } as const;

export interface DropOptions {
  readonly kind: (typeof Drop)[keyof typeof Drop];
  readonly at: Spot;
  readonly speed: Spot;
  /** Metres from its middle to its edge. */
  readonly size: number;
  /** Seconds. */
  readonly life: number;
  /** As the screen shows it. */
  readonly color: readonly [number, number, number];
  /** 0 to 1: how much it belongs to the jelly, for the eye that goes along with that. */
  readonly own?: number;
}

/** The longest step, or a drop next to the rim would jump over it. */
const STEP = 1 / 120;

/**
 * Drops and sparks, each on an orbit of its own: they get the pull and the drain of the hole like all that flies here, and that
 * is all there is to them. So they wind into the hole or trail behind a throw by themselves.
 */
export class Drops {
  /** For each one where it is, how fast, how large, which part of its life is left, what it is, how long that life is, its colour, and how much it belongs to the jelly. */
  readonly data = new Float32Array(NUMBERS * MOST);
  count = 0;

  add({ kind, at, speed, size, life, color, own = 0 }: DropOptions): void {
    // The first one is the oldest, or nearly.
    if (this.count === MOST) this.remove(0);
    this.data.set([at.x, at.y, speed.x, speed.y, size, 1, kind, life, ...color, own], NUMBERS * this.count++);
  }

  /** Goes on by `dt` seconds of the world. Returns how many have gone into the hole. */
  step(dt: number, { rim, pull, drain, thins = 0 }: Hole): number {
    const { data } = this, steps = Math.ceil(dt / STEP - 1e-6), h = dt / Math.max(1, steps);
    let eaten = 0;
    for (let k = this.count - 1; k >= 0; k--) {
      const i = NUMBERS * k;
      data[i + 5]! -= dt / data[i + 7]!;
      let x = data[i]!, y = data[i + 1]!, vx = data[i + 2]!, vy = data[i + 3]!, r = Math.hypot(x, y);
      for (let n = 0; n < steps && r > rim; n++) {
        const falls = (-pull * h) / r ** 3, left = Math.max(0, 1 - (drain * h) / r ** thins);
        vx = (vx + falls * x) * left, vy = (vy + falls * y) * left;
        x += vx * h, y += vy * h;
        r = Math.hypot(x, y);
      }
      data[i] = x, data[i + 1] = y, data[i + 2] = vx, data[i + 3] = vy;
      if (r <= rim) eaten++;
      if (r <= rim || data[i + 5]! <= 0) this.remove(k);
    }
    return eaten;
  }

  clear(): void {
    this.count = 0;
  }

  /** The others keep their order. */
  private remove(k: number): void {
    this.data.copyWithin(NUMBERS * k, NUMBERS * (k + 1), NUMBERS * this.count--);
  }
}

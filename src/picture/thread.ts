import type { Hole, Spot } from "../contract.ts";
import { LINKS } from "../render/overlay.ts";

/** It is drawn just outside of the rim, and goes around it so fast at least, in radians in a second. */
const ON = 1.035, AROUND = 12;
/** The gas takes the speed of something so thin much faster than that of a jelly. And the hole holds its tip, so no part of it begins faster than this part of what would carry it around. */
const THIN = 5, HELD = 0.82;
const STEP = 1 / 120;

/**
 * The last of a jelly: a chain of points that lay along it, each on its own orbit. What is nearer goes around faster, so the
 * hole draws it out into a thread by itself and winds it up. Where a point has come to the rim it goes on around that.
 */
export class Thread {
  /** x, y, half of how wide it is there in metres, and 1 where it lies on the rim or else 0, for each point, the one next to the hole first. */
  readonly points = new Float32Array(4 * LINKS);
  /** Seconds of the world for which it has been there. */
  age = Infinity;
  private readonly speeds = new Float64Array(2 * LINKS);
  private readonly lies = new Uint8Array(LINKS);
  private wide = 0;
  private long = 1;

  /** `tip` is where the hole has hold of the jelly, `at` its middle, and `wide` how thick it is there, from its middle to its edge. */
  begin(tip: Spot, at: Spot, speed: Spot, wide: number, { pull }: Hole): void {
    const turn = (at.x * speed.y - at.y * speed.x) / (at.x * at.x + at.y * at.y);
    this.age = 0;
    this.wide = wide;
    this.long = (2 * Math.hypot(at.x - tip.x, at.y - tip.y)) / (LINKS - 1);
    this.lies.fill(0);
    for (let i = 0; i < LINKS; i++) {
      const t = (2 * i) / (LINKS - 1), x = tip.x + t * (at.x - tip.x), y = tip.y + t * (at.y - tip.y);
      this.points.set([x, y, wide, 0], 4 * i);
      // As a whole it turns around the hole.
      const r = Math.hypot(x, y), around = Math.sign(turn) * Math.min(Math.abs(turn), HELD * Math.sqrt(pull / r ** 3));
      this.speeds.set([-around * y, around * x], 2 * i);
    }
  }

  /** Goes on by `dt` seconds of the world. Returns which part of it is at the rim by now. */
  step(dt: number, { rim, pull, drain, thins = 0 }: Hole): number {
    const { points, speeds, lies } = this, steps = Math.ceil(dt / STEP - 1e-6), h = dt / Math.max(1, steps), on = ON * rim;
    this.age += dt;
    let wound = 0;
    for (let i = 0; i < LINKS; i++) {
      let x = points[4 * i]!, y = points[4 * i + 1]!, vx = speeds[2 * i]!, vy = speeds[2 * i + 1]!;
      for (let n = 0; n < steps; n++) {
        let r = Math.hypot(x, y);
        if (!lies[i] && r > on) {
          const falls = (-pull * h) / r ** 3, left = Math.max(0, 1 - (THIN * drain * h) / r ** thins - 0.6 * h);
          vx = (vx + falls * x) * left, vy = (vy + falls * y) * left;
          x += vx * h, y += vy * h;
          r = Math.hypot(x, y);
          if (r > on) continue;
        }
        const spin = x * vy - y * vx, turn = Math.sign(spin || 1) * Math.max(AROUND, Math.abs(spin) / (r * r)), angle = Math.atan2(y, x) + turn * h;
        lies[i] = 1;
        x = on * Math.cos(angle), y = on * Math.sin(angle);
        vx = -turn * y, vy = turn * x;
      }
      points[4 * i] = x, points[4 * i + 1] = y, speeds[2 * i] = vx, speeds[2 * i + 1] = vy;
      wound += lies[i]! / LINKS;
    }
    // What gets longer gets thinner.
    for (let i = 0; i < LINKS; i++) {
      const a = 4 * Math.max(0, i - 1), b = 4 * Math.min(LINKS - 1, i + 1), long = Math.hypot(points[b]! - points[a]!, points[b + 1]! - points[a + 1]!) / ((b - a) / 4), end = Math.min(1, (LINKS - 1 - i) / 12);
      points[4 * i + 2] = this.wide * Math.min(1, Math.sqrt(this.long / Math.max(long, 1e-4))) * Math.sqrt(end) * Math.exp(-1.2 * this.age);
      points[4 * i + 3] = lies[i]!;
    }
    return wound;
  }
}

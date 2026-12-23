import type { Hole, Spot } from "../contract.ts";

/** Seconds of a step, and so many at most. Nobody waits longer for a throw to turn. */
const STEP = 1 / 60, STEPS = 540;
/** How much slower or faster than the jelly the point may set off, and how often that is halved to find it. */
const SLOWEST = 0.6, FASTEST = 1.1, HALVES = 15;
/** The world says hardly more than how far out the jelly is already when it does not come out of it. */
const RISES = 1.03;

const been = new Float32Array(2 * STEPS);

/**
 * The way of a throw from where the jelly is now to its top, for the eyes: that of a point which is pulled by the hole and
 * loses speed to the gas around it. `high` is how far out the world says that the jelly gets. That is less than for such a
 * point, since the hole pulls harder on a jelly that is drawn out. So the point sets off so much slower that it turns there.
 *
 * Writes x and y of `out.length / 2` places, the first one where the jelly is, with the same time from each to the next. Returns
 * how many they are, none when it does not come out of it, and how many seconds lie between two of them.
 */
export function wayOut(hole: Hole, at: Spot, speed: Spot, high: number, most: number, out: Float32Array): { readonly many: number; readonly each: number } {
  const none = { many: 0, each: 0 };
  if (high < RISES * Math.hypot(at.x, at.y)) return none;
  let slow = SLOWEST, fast = FASTEST;
  for (let i = 0; i < HALVES; i++) {
    const middle = (slow + fast) / 2;
    if (fly(hole, at, speed, middle, high + 1).top < high) slow = middle;
    else fast = middle;
  }
  // The slower one of both, since the faster one could be the first that never turns.
  const { steps, top } = fly(hole, at, speed, high < Infinity ? slow : 1, most), many = Math.min(out.length / 2, steps);
  if (top < hole.rim) return none;
  for (let i = 0; i < many; i++) {
    const k = 2 * Math.round((i * (steps - 1)) / Math.max(1, many - 1));
    out[2 * i] = been[k]!, out[2 * i + 1] = been[k + 1]!;
  }
  return { many, each: (STEP * (steps - 1)) / Math.max(1, many - 1) };
}

/** Lets a point fly until it turns, or gets farther than `most`, and writes down where it was. `top` is 0 when it does not rise soon. */
function fly({ rim, pull, drain, thins = 0 }: Hole, at: Spot, speed: Spot, much: number, most: number): { readonly steps: number; readonly top: number } {
  let { x, y } = at, vx = much * speed.x, vy = much * speed.y, rises = false;
  for (let i = 0; i < STEPS; i++) {
    been[2 * i] = x, been[2 * i + 1] = y;
    const r = Math.hypot(x, y), up = x * vx + y * vy;
    // Right after a cut a jelly can still sink. But one that does so for a quarter of the way around is past its top, and would only rise in the next lap.
    if (r < rim || (!rises && x * at.x + y * at.y < 0)) return { steps: i, top: 0 };
    if ((rises && up <= 0) || r > most) return { steps: i + 1, top: r };
    rises ||= up > 0;
    // Half of the pull before the first step, which makes large steps as good as small ones.
    const dt = i ? STEP : STEP / 2, falls = (-pull * dt) / r ** 3, left = 1 - (drain * dt) / r ** thins;
    vx = (vx + falls * x) * left, vy = (vy + falls * y) * left;
    x += vx * STEP, y += vy * STEP;
  }
  return { steps: STEPS, top: Math.hypot(x, y) };
}

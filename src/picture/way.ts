import type { Spot } from "../contract.ts";

/**
 * The way that something will go from where it is now to the farthest point of its orbit, when nothing but the pull of the hole
 * moves it. Writes x and y of `out.length / 2` places, the first one where it is. Returns how many: fewer when it gets farther
 * than `most` metres from the hole, and none when it falls straight in.
 */
export function wayOut(pull: number, { x, y }: Spot, { x: vx, y: vy }: Spot, most: number, out: Float32Array): number {
  const r = Math.hypot(x, y), spin = x * vy - y * vx, up = x * vx + y * vy, many = out.length / 2, round = Math.sign(spin);
  if (Math.abs(spin) < 1e-6) return 0;
  // Its nearest point lies in the direction of this vector, and that is as long as the orbit is far from round.
  const much = (vx * vx + vy * vy) / pull - 1 / r, ex = much * x - (up / pull) * vx, ey = much * y - (up / pull) * vy, long = Math.hypot(ex, ey), wide = (spin * spin) / pull;
  // How far it has gone around since that point, below 0 while it has yet to get there.
  const now = Math.atan2(y, x), gone = round * Math.atan2(ex * y - ey * x, ex * x + ey * y), left = Math.PI - gone;
  for (let i = 0; i < many; i++) {
    const t = i / (many - 1), far = wide / (1 + long * Math.cos(gone + t * left)), angle = now + round * t * left;
    if (far <= 0 || far > most) return i;
    out[2 * i] = far * Math.cos(angle);
    out[2 * i + 1] = far * Math.sin(angle);
  }
  return many;
}

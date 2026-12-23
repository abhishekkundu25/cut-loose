/** Slices in which the volume of a body is measured. */
const SLICES = 40;

/** How a body is spread along a way through it. A place on that way is `ax * x + ay * y`. */
export interface Spread {
  readonly low: number;
  /** How thick a slice is, and which part of the body is in each. */
  readonly deep: number;
  readonly parts: Float64Array;
}

/** The body is the closed surface as it is drawn, so this is true however it is drawn out, bent or cut. */
export function spreadOf(position: Float32Array, indices: ArrayLike<number>, ax: number, ay: number): Spread {
  let low = Infinity, high = -Infinity;
  for (let i = 0; i < position.length; i += 3) {
    const at = ax * position[i]! + ay * position[i + 1]!;
    if (at < low) low = at;
    if (at > high) high = at;
  }
  const deep = (high - low) / SLICES, parts = new Float64Array(SLICES);
  // Each triangle that the middle of a slice goes through is a piece of its outline, and those tell its area.
  for (let n = 0; n < indices.length; n += 3) {
    const a = 3 * indices[n]!, b = 3 * indices[n + 1]!, c = 3 * indices[n + 2]!;
    const ta = (ax * position[a]! + ay * position[a + 1]! - low) / deep - 0.5, tb = (ax * position[b]! + ay * position[b + 1]! - low) / deep - 0.5, tc = (ax * position[c]! + ay * position[c + 1]! - low) / deep - 0.5;
    for (let k = Math.max(0, Math.ceil(Math.min(ta, tb, tc))), last = Math.min(SLICES - 1, Math.floor(Math.max(ta, tb, tc))); k <= last; k++) {
      let ux = 0, uz = 0, dx = 0, dz = 0;
      const cross = (p: number, q: number, tp: number, tq: number): void => {
        if (tp < k === tq < k) return;
        const f = (k - tp) / (tq - tp), sp = ax * position[p + 1]! - ay * position[p]!, sq = ax * position[q + 1]! - ay * position[q]!, x = sp + f * (sq - sp), z = position[p + 2]! + f * (position[q + 2]! - position[p + 2]!);
        if (tp < k) (ux = x), (uz = z);
        else (dx = x), (dz = z);
      };
      cross(a, b, ta, tb), cross(b, c, tb, tc), cross(c, a, tc, ta);
      parts[k]! += ux * dz - dx * uz;
    }
  }
  const all = parts.reduce((sum, area) => sum + area, 0);
  for (let k = 0; k < SLICES; k++) parts[k]! /= all;
  return { low, deep, parts };
}

/** The part of the body before a place. */
export function shareAt({ low, deep, parts }: Spread, place: number): number {
  const at = (place - low) / deep, whole = Math.floor(at);
  let share = 0;
  for (let k = 0; k < Math.min(SLICES, whole); k++) share += parts[k]!;
  return at < 0 ? 0 : whole < SLICES ? share + (at - whole) * parts[whole]! : 1;
}

/** The place before which there is such a part of the body. */
export function placeOf({ low, deep, parts }: Spread, share: number): number {
  let before = 0;
  for (let k = 0; k < SLICES; k++) {
    if (before + parts[k]! >= share) return low + deep * (k + (share - before) / parts[k]!);
    before += parts[k]!;
  }
  return low + SLICES * deep;
}

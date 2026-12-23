import type { Spot } from "../contract.ts";

/** Metres from the hole up to which all is as large as it is, and metres that are left free at the edge of the picture. dome.glsl has the same. */
export const FLAT = 2.3, SPARE = 0.42;

/**
 * What flies far out flies away from the eye as well: it gets smaller, and never leaves the picture, however high it is thrown.
 * So the view can be close to the hole and stand still, and near the hole, where one cuts, nothing is changed at all.
 *
 * Returns how large something looks at a place of the world, and how far from the middle, as a part of what it would be in the
 * plane of the blade. `half` is half of the picture in metres.
 */
export function domeAt({ x, y }: Spot, half: Spot): number {
  const r = Math.hypot(x, y);
  if (r <= FLAT) return 1;
  // How far it is to the edge in this direction, with round corners.
  const edge = (Math.abs(x / r / (half.x - SPARE)) ** 4 + Math.abs(y / r / (half.y - SPARE)) ** 4) ** -0.25, room = Math.max(0.1, edge - FLAT);
  return (FLAT + room * (1 - Math.exp((FLAT - r) / room))) / r;
}

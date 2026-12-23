import type { Spot } from "../contract.ts";

export interface Mark {
  /** Pixels of the page. */
  readonly x: number;
  readonly y: number;
  /** Which way it points, in radians with the clock, and how large it is: smaller the farther away the jelly is. */
  readonly turn: number;
  readonly size: number;
}

/** Pixels between the mark and the edge. */
const EDGE = 20;

/** Where a mark at the edge of the picture stands for a jelly that has left it. Null while its middle can be seen. `half` is half of the picture in metres. */
export function markOf(at: Spot, half: Spot, width: number, height: number): Mark | null {
  const x = (width * (1 + at.x / half.x)) / 2, y = (height * (1 - at.y / half.y)) / 2;
  if (x >= 0 && x <= width && y >= 0 && y <= height) return null;
  const near = { x: Math.min(width - EDGE, Math.max(EDGE, x)), y: Math.min(height - EDGE, Math.max(EDGE, y)) }, dx = x - near.x, dy = y - near.y;
  return { ...near, turn: Math.atan2(dy, dx), size: 1 / (1 + Math.hypot(dx, dy) / 160) };
}

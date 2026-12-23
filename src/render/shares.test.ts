import { describe, expect, it } from "vitest";
import { placeOf, shareAt, spreadOf } from "./shares.ts";

/** A ball of radius 1 out of triangles, drawn out by `long` along x and moved by `to`. */
function ball(long: number, to: number): { readonly position: Float32Array; readonly indices: number[] } {
  const ROWS = 40, COLUMNS = 60, position: number[] = [], indices: number[] = [];
  for (let i = 0; i <= ROWS; i++)
    for (let k = 0; k < COLUMNS; k++) {
      const a = (Math.PI * i) / ROWS, b = (2 * Math.PI * k) / COLUMNS;
      position.push(to + long * Math.sin(a) * Math.cos(b), Math.sin(a) * Math.sin(b), Math.cos(a));
      const p = i * COLUMNS + k, q = i * COLUMNS + ((k + 1) % COLUMNS);
      if (i < ROWS) indices.push(p, p + COLUMNS, q, q, p + COLUMNS, q + COLUMNS);
    }
  return { position: Float32Array.from(position), indices };
}

describe("how a body is spread", () => {
  it("is that of a ball, however long that is drawn", () => {
    for (const [long, to] of [[1, 0], [2.3, 1.7], [0.6, -4]] as const) {
      const { position, indices } = ball(long, to), spread = spreadOf(position, indices, 1, 0);
      // What a ball has before a part `t` of its width.
      for (const t of [0.2, 0.35, 0.5, 0.8]) expect(shareAt(spread, to + long * (2 * t - 1))).toBeCloseTo(t * t * (3 - 2 * t), 2);
      for (const share of [0.1, 0.4, 0.6]) expect(shareAt(spread, placeOf(spread, share))).toBeCloseTo(share, 6);
    }
  });

  it("holds nothing before the body and all of it behind it, whichever way one looks", () => {
    const { position, indices } = ball(1.5, 2);
    for (const angle of [0, 1, 2.5, 4]) {
      const ax = Math.cos(angle), ay = Math.sin(angle), spread = spreadOf(position, indices, ax, ay);
      expect([shareAt(spread, 2 * ax - 2), shareAt(spread, 2 * ax + 2)]).toEqual([0, 1]);
      expect(shareAt(spread, 2 * ax)).toBeCloseTo(0.5, 2);
    }
  });
});

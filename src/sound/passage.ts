import type { GameEvent } from "../contract";
import { unit, type Output } from "./mix";

// The first holes move down by about two semitones. Even a very long run stays above 30 Hz.
export const ground = (number: number) => 2 ** (-0.64 * (1 - 0.71 ** (number - 1)));

export function leave(out: Output, t: number, e: Extract<GameEvent, { kind: "escaped" }>, record: boolean, seconds?: number) {
  out.quiet(t);
  const key = ground(e.holes);
  const fine = seconds === undefined ? 0 : unit(1 - seconds / 0.3);
  out.play("snap", t, 0.82, 1.18 + 0.28 * fine, 0.5 * Math.tanh(e.at.x / 2), 6, "passage");

  // Hold for the flash. The old hole lets go as the first stars stretch out.
  out.play("sunrise", t + 0.20, 0.88, key, 0, 6, "passage");
  for (const side of [-1, 1]) {
    out.play("rush", t + 0.235 + 0.034 * side, 0.29, 1 + side * 0.07, side, 4, "passage");
    out.play("halo", t + 0.22, 0.26, (side === -1 ? 4 / 3 : 5 / 3) * key, 0.94 * side, 4, "music");
  }
  const notes = [1, 1.5, 2, 2.5, 3, 4];
  notes.forEach((n, i) => {
    const at = t + 0.27 + 0.039 * i + 0.013 * i * i;
    out.play("tine", at, 0.21 - 0.016 * i, key * n, (i % 2 ? 1 : -1) * (0.25 + i * 0.14), 4, "passage");
  });
  if (record) out.play("halo", t + 0.64, 0.16, 2.5 * key, 0.18, 4, "passage");
  // The only thing left is the jelly beside us, then the wind turns towards the new hole.
  out.play("halo", t + 1.55, e.isHome ? 0.049 : 0.027, 4 / 3 * key, -0.32, 3, "passage");
  out.play("rush", t + 2.13, 0.095, 1.11, 0.58, 3, "passage");
  out.play("horn", t + 2.48, 0.14, 1.5 * ground(e.holes + 1), -0.57, 3, "music");
}

export function crossing(out: Output, t: number, elapsed: number, root: number) {
  const arrives = unit((elapsed - 2.15) / 1.2) ** 2;
  out.follow(t, {
    root, call: 0, bass: 0.35 * arrives, throat: 0.15 * arrives,
    pitch: 1, beat: 0, pull: 0, fifth: 0, pan: 0, music: 1,
  });
}

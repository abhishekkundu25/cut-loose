import type { GameEvent, Nearest } from "../contract";
import { type Output, unit } from "./mix";

export type RecordKind = Extract<GameEvent, { kind: "record" | "best" }>["what"];
export const priority: Record<RecordKind, number> = { jelly: 1, throw: 2, late: 3, laps: 4, score: 5, holes: 6 };
const notes = {
  score: [1, 1.5, 2.25, 2], laps: [0.75, 1, 1.5], throw: [1.5, 2.25, 3],
  jelly: [1.5, 1.125, 2], late: [3, 2.25, 4], holes: [1, 2, 2.5, 3],
};

export function celebrate(out: Output, t: number, root: number, what: RecordKind) {
  out.cancel("record", t);
  const start = t + (what === "late" ? 0.29 : 0.086);
  notes[what].forEach((n, i) => out.play("tine", start + i * 0.115, 0.173, n * root, i % 2 ? 0.55 : -0.55, 3, "record"));
}

// Recall the beginning of what the player almost heard. The second note gets closer
// to its destination but stops just short, even when a record was exactly tied.
export function almost(out: Output, t: number, root: number, { what, got, goal }: Nearest) {
  const near = unit(what === "late" ? goal / Math.max(0.001, got) : got / Math.max(0.001, goal));
  const [from, to] = what === "escape" ? [1.5, 2.25] : what === "size" ? [1.5, 0.75] : notes[what];
  out.play("tine", t + 0.69, 0.116, root * from, -0.42, 2, "goal");
  out.play("halo", t + 0.85, 0.066 + near * 0.034, root * to * 2 / 3 * 2 ** ((near - 1.08) / 6), 0.52, 2, "goal");
}

export function daily(out: Output, t: number, day: string, counts: boolean) {
  const scale = [0.75, 1, 1.125, 1.5, 1.75, 2, 2.25, 3];
  const date = Number(day.replaceAll("-", ""));
  const tune = [1, scale[date % 8], scale[Math.floor(date / 8) % 8], 2];
  tune.forEach((n, i) => out.play("tine", t + 0.05 + i * 0.104, counts ? 0.152 : 0.083, n, i < 2 ? -0.52 : 0.52, 3));
}

export function close(out: Output, t: number, root: number, seconds: number, side: number) {
  const fine = unit(1 - seconds / 0.3);
  const gap = 0.105 - fine * 0.064;
  for (const [i, n] of [1, 1.5, 2.25].entries()) {
    out.play("tine", t + 0.044 + i * gap, 0.21 - i * 0.031, root * n * (1 + fine), side * (1 - i), 4, "throw");
  }
}

type Guest = Extract<GameEvent, { kind: "guest" }>;
const steps = [0.75, 1, 1.125, 1.5, 2, 2.25, 3];

export class Sweets {
  private guests = new Map<number, Guest["what"]>();
  private last = -Infinity;
  private step = 0;

  constructor(private readonly out: Output) {}

  clear() {
    this.guests.clear();
    this.last = -Infinity;
  }

  guest(t: number, root: number, e: Guest) {
    this.guests.set(e.id, e.what);
    const level = e.isNew ? 0.135 : 0.07;
    if (e.what === "comet") {
      this.out.play("rush", t, level, 1.64, -0.78, 1);
      this.out.play("miss", t + 0.18, level, 0.91, 0.69, 1);
    } else {
      this.out.play("halo", t, level, 4 / 3 * root, 0.68, 1);
      this.out.play("tine", t + 0.16, level * 0.76, 3 * root, -0.44, 1);
    }
  }

  eat(t: number, root: number, id: number, side: number) {
    const guest = this.guests.get(id);
    this.guests.delete(id);
    // Even a line of sweets met in one frame should sound like separate bites.
    this.step = t - this.last > 0.88 ? 0 : Math.min(steps.length - 1, this.step + 1);
    this.last = Math.max(t, this.last + 0.048);
    const n = root * steps[this.step];
    this.out.play("bead", this.last, 0.31, n, side, 3);
    if (guest === "comet") this.out.play("wing", this.last, 0.16, 1.5 * root, -side, 2);
    else if (guest === "pearl") this.out.play("halo", this.last, 0.15, 2 * root, -side, 2);
    else this.out.play("bead", this.last + 0.055, 0.153, 1.5 * n, side, 2);
  }
}

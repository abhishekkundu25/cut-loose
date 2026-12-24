import type { Spot } from "../contract.ts";
import { BLADE_MEMORY, SLOWEST, SOON, STRAIGHT, WITHIN } from "./feel.ts";
import type { Silhouette } from "./silhouette.ts";

/** The straight cut that a hand has made, from side to side of the jelly as it is drawn now. */
export interface Line {
  readonly from: Spot;
  readonly to: Spot;
  /** Of the blade on its way through, in metres in a real second. */
  readonly speed: number;
  readonly stroke: number;
}

/** The jelly as it was drawn last: its middle and how far it has turned by then. And how it goes on in the frame at hand. */
export interface Seen extends Spot {
  readonly shape: Silhouette;
  readonly angle: number;
  readonly dx: number;
  readonly dy: number;
  readonly turn: number;
}

/** A place of the blade as seen from the jelly, which flies and turns, and when that was in real seconds. */
interface Mark extends Spot {
  readonly time: number;
}

/** So finely the way of the blade is looked at, in metres. */
const FINE = 0.04;
/** What is shorter than this inside of the jelly is no cut. */
const SHORTEST = 0.05;
/** How the way of the blade is looked at ahead, step by step and for how long at most, in real seconds. */
const AHEAD = 1 / 240, LONGEST = 0.15;

/**
 * Finds the cut that a stroke makes: straight from where the blade came into the jelly to where it went out. Both are seen from
 * the jelly at that moment, so one that flies by and turns is cut where the blade has met it, and not where it was before.
 */
export class Blade {
  down = false;
  /** How many strokes there have been. */
  stroke = 0;
  at: Spot = { x: 0, y: 0 };
  /** Metres in a real second, over the last moments. */
  speed = 0;
  /** How far it has gone in this stroke. */
  way = 0;
  /** Where it has been since the last frame. */
  private fresh: Spot[] = [];
  private lifted = false;
  private clock = 0;
  /** Its way since shortly before it came into the jelly, and at which of these places that was. -1 while it is outside. */
  private marks: Mark[] = [];
  private entry = -1;
  /** Whether it came down inside, so that nobody knows where it would have come in. */
  private isWithin = false;
  /** It has made its cut. One swipe makes one, or a finger that only goes round and round would shave off every tail without a look. So the next one has to begin anew: by lifting the finger, or by a rest for whoever leaves it there. */
  private isSpent = false;
  private readonly lately: { readonly time: number; readonly way: number }[] = [];
  private gone = 0;

  start(at: Spot): void {
    this.forget();
    this.down = true;
    this.stroke++;
    this.at = at;
    this.fresh = [at];
    this.way = this.gone = this.speed = 0;
    this.lately.length = 0;
  }

  move(at: Spot): void {
    if (!this.down) return;
    this.fresh.push(at);
    const far = Math.hypot(at.x - this.at.x, at.y - this.at.y);
    this.gone += far;
    this.way += far;
    this.at = at;
  }

  end(): void {
    if (this.down) this.lifted = true;
    this.down = false;
  }

  /** Whether there is something to look at in this frame. */
  get active(): boolean {
    return this.down || this.lifted;
  }

  /** The jelly is another one now, or is gone. The way so far counts for nothing. */
  forget(): void {
    this.marks = [];
    this.entry = -1;
    this.fresh = [];
    this.isSpent = this.lifted = this.isWithin = false;
  }

  /** The straight cut as it would be if the blade and the jelly both went on like this, from one side to the other. `jelly` goes on for a real second here. */
  aim(jelly: Seen): { readonly from: Spot; readonly to: Spot } | null {
    return this.entry < 0 ? null : this.lineIn(jelly, this.ahead(jelly));
  }

  /** Goes along the way since the last frame, which took `dt` of real time. There is at most one cut in a frame, since that makes the jelly another one. */
  sweep(dt: number, jelly: Seen | null, cut: (line: Line) => void): void {
    if (!this.active) return;
    const { fresh } = this, start = this.clock;
    let line: Line | null = null;
    this.clock += dt;
    this.measure(dt);
    this.fresh = [];
    if (this.speed < SLOWEST) this.isSpent = false;
    // A blade that stands still is met by a jelly that flies.
    if (this.down && fresh.length === 0) fresh.push(this.at);
    if (jelly && !this.isSpent) {
      fresh.forEach((spot, i) => (line ??= this.go(spot, (i + 1) / fresh.length, start, dt, jelly)));
      if (!line && this.entry >= 0) line = this.soon(jelly);
    }
    if (line) {
      cut(line);
      this.marks = [];
      this.entry = -1;
      this.isSpent = this.down;
    }
    if (this.lifted) this.forget();
  }

  /** Follows it to its next place, in and out of the jelly. */
  private go(spot: Spot, when: number, start: number, dt: number, jelly: Seen): Line | null {
    const to = seenFrom(jelly, spot, when, start + dt * when), from = this.marks.at(-1);
    if (!from) {
      this.marks = [to];
      if (!hasMark(jelly, to)) return null;
      this.entry = 0;
      this.isWithin = true;
      return null;
    }
    const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / FINE));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps, at: Mark = { x: from.x + t * (to.x - from.x), y: from.y + t * (to.y - from.y), time: from.time + t * (to.time - from.time) }, isIn = hasMark(jelly, at);
      this.marks.push(at);
      if (isIn) {
        if (this.entry < 0) (this.entry = this.marks.length - 1), (this.isWithin = false);
        continue;
      }
      if (this.entry >= 0) {
        const line = this.offer(jelly, this.isWithin ? WITHIN : 0);
        this.entry = -1;
        if (line) return line;
      }
      this.trim();
    }
    return null;
  }

  /** Makes the cut a moment before the blade is out of the jelly. The gap needs as long to open. */
  private soon(jelly: Seen): Line | null {
    if (!this.down) return this.offer(jelly, WITHIN);
    const line = this.lineIn(jelly);
    if (!line) return null;
    const long = Math.hypot(line.to.x - line.from.x, line.to.y - line.from.y), left = Math.hypot(line.to.x - this.at.x, line.to.y - this.at.y);
    return left <= this.speed * SOON ? this.offer(jelly, Math.max(WITHIN, 1 - (this.speed * SOON) / long)) : null;
  }

  /** The cut, if the blade has gone through at least this part of the jelly, and fast enough. */
  private offer(jelly: Seen, part: number): Line | null {
    const { marks, entry } = this, first = marks[entry]!, last = marks.at(-1)!, long = Math.hypot(last.x - first.x, last.y - first.y);
    const speed = long / Math.max(1 / 240, last.time - first.time), line = long < SHORTEST || this.speed < SLOWEST ? null : this.lineIn(jelly);
    if (!line || long < part * Math.hypot(line.to.x - line.from.x, line.to.y - line.from.y)) return null;
    return { ...line, speed, stroke: this.stroke };
  }

  /** Where the blade will be when it makes the cut. It goes straight on, but the jelly turns meanwhile, so seen from there its way is bent. */
  private ahead(jelly: Seen): Spot {
    const { marks } = this, { turn } = jelly, now = marks.at(-1)!;
    let k = marks.length - 1;
    while (k > 0 && now.time - marks[k]!.time < BLADE_MEMORY / 2) k--;
    const time = now.time - marks[k]!.time;
    if (time <= 0) return now;
    // Its way as somebody sees it who moves with the jelly, but does not turn, is straight.
    const before = turned(marks[k]!, turn * time), vx = (now.x - before.x) / time, vy = (now.y - before.y) / time;
    let spot: Spot = now;
    for (let t = AHEAD; t < LONGEST; t += AHEAD) {
      const next = turned({ x: now.x + vx * t, y: now.y + vy * t }, turn * t);
      if (!hasMark(jelly, next)) break;
      spot = next;
    }
    return spot;
  }

  /** The line of its way so far, or up to `last`, from side to side of the jelly as it is drawn now. */
  private lineIn(jelly: Seen, last: Spot = this.marks.at(-1)!): { readonly from: Spot; readonly to: Spot } | null {
    const { marks, entry } = this, first = marks[entry]!;
    // Through the middle of its way in the jelly, in a direction that is known from more of it where the jelly is thin.
    let back = entry;
    while (back > 0 && Math.hypot(last.x - marks[back]!.x, last.y - marks[back]!.y) < STRAIGHT) back--;
    const dx = (last.x - marks[back]!.x) / 2, dy = (last.y - marks[back]!.y) / 2, x = (first.x + last.x) / 2, y = (first.y + last.y) / 2;
    if (Math.hypot(dx, dy) < SHORTEST / 2) return null;
    return jelly.shape.through(drawnAt(jelly, { x: x - dx, y: y - dy }), drawnAt(jelly, { x: x + dx, y: y + dy }));
  }

  /** Only the last part of the way counts for the direction of a cut. */
  private trim(): void {
    const { marks } = this, last = marks.at(-1)!;
    while (marks.length > 2 && Math.hypot(last.x - marks[1]!.x, last.y - marks[1]!.y) > STRAIGHT) marks.shift();
  }

  /** The way of the blade in the last moments by the time it took. A mouse can be silent for a frame. */
  private measure(dt: number): void {
    const { lately } = this;
    lately.push({ time: dt, way: this.gone });
    this.gone = 0;
    let time = 0, sum = 0, i = lately.length;
    while (i > 0 && time < BLADE_MEMORY) (time += lately[--i]!.time), (sum += lately[i]!.way);
    lately.splice(0, i);
    this.speed = time > 0 ? sum / Math.max(time, 1 / 120) : 0;
  }
}

/** A place of the picture as seen from the jelly, when `when` of the frame has gone by. */
function seenFrom({ x, y, angle, dx, dy, turn }: Seen, at: Spot, when: number, time: number): Mark {
  return { ...turned({ x: at.x - x - dx * when, y: at.y - y - dy * when }, angle + turn * when), time };
}

/** The same place for somebody who has turned by this angle. */
function turned({ x, y }: Spot, angle: number): Spot {
  const c = Math.cos(angle), s = Math.sin(angle);
  return { x: x * c + y * s, y: y * c - x * s };
}

/** Where that is in the picture that was drawn last. */
function drawnAt({ x, y, angle }: Seen, mark: Spot): Spot {
  const c = Math.cos(angle), s = Math.sin(angle);
  return { x: x + mark.x * c - mark.y * s, y: y + mark.x * s + mark.y * c };
}

const hasMark = (jelly: Seen, mark: Spot): boolean => jelly.shape.has(drawnAt(jelly, mark));

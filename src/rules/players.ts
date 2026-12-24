/**
 * Players made of code, for tuning. They know only what the contract tells, look at the jelly and decide when to cut and
 * where. What they see is a little wrong, and their hand is off in time and place. These are guesses about people, not
 * measurements.
 */
import type { Flight, GameEvent, Spot, World } from "../contract.ts";
import type { Random } from "./random.ts";

export interface Hand {
  /** Metres that a line is off by where it crosses the jelly. */
  readonly off: number;
  /** Seconds that a swipe comes too early or too late. */
  readonly late: number;
  /** The part by which distances and lengths are misjudged. */
  readonly sees: number;
  /** Seconds from one swipe to the next. */
  readonly rests: number;
}

/** Near the hole a metre has 57 pixels on a phone, and 118 on a computer. A thumb is off by 13, 8 and 5 of them, a mouse by 14, 7 and 4. */
export const HANDS = {
  thumb: {
    beginner: { off: 0.23, late: 0.1, sees: 0.25, rests: 0.8 },
    average: { off: 0.14, late: 0.06, sees: 0.14, rests: 0.55 },
    good: { off: 0.09, late: 0.035, sees: 0.08, rests: 0.4 },
  },
  mouse: {
    beginner: { off: 0.12, late: 0.1, sees: 0.25, rests: 0.8 },
    average: { off: 0.06, late: 0.06, sees: 0.14, rests: 0.55 },
    good: { off: 0.03, late: 0.035, sees: 0.08, rests: 0.4 },
  },
} as const satisfies Record<string, Record<string, Hand>>;
export type Skill = keyof (typeof HANDS)["thumb"];
/** Never wrong. It shows what a way to play is worth by itself. */
export const PERFECT: Hand = { off: 0, late: 0, sees: 0, rests: 0.3 };

/** What tells a player that it is time, and where it cuts. */
export interface Nerve {
  /**
   * `gap`: when the tip is nearer to the rim than `at` metres. `stretch`: when the jelly is `at` times as long as at rest.
   * `top`: as `gap`, and once more at the farthest point, which makes the orbit round. Two do not look at the danger: `clock`
   * cuts `at` seconds after the last cut, and `laps` so many laps after it.
   */
  readonly by: "gap" | "stretch" | "top" | "clock" | "laps";
  readonly at: number;
  /** Where it cuts, from the tip on: 0.5 is through the middle. */
  readonly takes: number;
  /** The same for a jelly that is nearly gone, since a small one is thrown less. In between it takes something in between. */
  readonly small?: number;
  /** Goes for the escape whenever the jelly is large enough: cuts when the tip is so near to the rim, and gives up what the rules say. */
  readonly free?: number;
}

export interface Player {
  /** What the rules tell everybody. */
  hear(events: readonly GameEvent[]): void;
  /** Moves the blade for the next `dt` seconds. */
  play(world: World, dt: number): void;
}

/** Seconds that a swipe takes, and how long it is in metres. */
const SWIPE = 0.13, LONG = 2.6;
/** The far end has to be this much farther from the hole than the tip, in lengths of the jelly, or one sees no tail. */
const POINTS = 0.6;

/** Where along a drawn out ball a cut goes that gives up this part of it, from the tip on. */
export function lengthFor(share: number): number {
  let low = 0, high = 1;
  for (let i = 0; i < 20; i++) {
    const at = (low + high) / 2;
    if (at * at * (3 - 2 * at) < share) low = at;
    else high = at;
  }
  return low;
}

export function createPlayer(hand: Hand, nerve: Nerve, dice: Random): Player {
  let clock = 0, last = 0, lapped = 0, rests = 0, before: Pick<Flight, "at" | "gap" | "laps"> | null = null, closes = 0, seen = Infinity, stroke: { from: Spot; to: Spot; time: number } | null = null;
  /** What a cut has to give up to get away, or 0 while the jelly is too small for that. */
  let needs = 0;
  /** It was thrown, and has not cut at the farthest point yet. */
  let flies = false;
  /** How wrong it is this time. */
  let error = { sees: 1, late: 0 };
  const err = () => (error = { sees: Math.max(0.3, 1 + hand.sees * dice.normal()), late: hand.late * dice.normal() });
  err();

  const lengthOf = ({ at, tip }: Flight) => 2 * Math.hypot(at.x - tip.x, at.y - tip.y);

  /** Whether a swipe that begins now goes through at the right moment. */
  function isTime(flight: Flight): boolean {
    const ahead = SWIPE / 2 + error.late;
    if (nerve.by === "clock") return clock - last + ahead >= nerve.at;
    if (nerve.by === "laps") return flight.laps - lapped >= nerve.at;
    const { at, tip, gap, stretch } = flight, points = (Math.hypot(at.x, at.y) - Math.hypot(tip.x, tip.y)) / (lengthOf(flight) / 2);
    if (points < POINTS) return false;
    if (nerve.by === "top" && flies && gap > 1.2 && closes > -0.8) {
      flies = false;
      return true;
    }
    const wants = nerve.free !== undefined && needs > 0 ? nerve.free : nerve.at;
    if (nerve.by === "stretch" && wants === nerve.at) return stretch * error.sees >= nerve.at;
    const isNear = (gap - closes * ahead) * error.sees <= wants;
    flies ||= isNear;
    return isNear;
  }

  /** Across the jelly where it will be in the middle of the swipe. `speed` is what one sees. */
  function swipe({ at, tip, mass }: Flight, speed: Spot): void {
    const ahead = SWIPE / 2, r2 = at.x ** 2 + at.y ** 2, turn = ((at.x * speed.y - at.y * speed.x) / r2) * ahead, cos = Math.cos(turn), sin = Math.sin(turn), out = 1 + ((at.x * speed.x + at.y * speed.y) / r2) * ahead;
    const spin = ({ x, y }: Spot): Spot => ({ x: out * (x * cos - y * sin), y: out * (x * sin + y * cos) }), middle = spin(at), end = spin(tip);
    const dx = middle.x - end.x, dy = middle.y - end.y, long = Math.hypot(dx, dy) || 1, ax = dx / long, ay = dy / long, side = dice.chance(0.5) ? 1 : -1;
    const takes = nerve.free !== undefined && needs > 0 ? lengthFor(needs) : nerve.takes + ((nerve.small ?? nerve.takes) - nerve.takes) * (1 - mass), far = 2 * long * takes, spot = (t: number): Spot => {
      const place = far + Math.SQRT2 * hand.off * dice.normal();
      return { x: end.x + place * ax - side * t * ay, y: end.y + place * ay + side * t * ax };
    };
    stroke = { from: spot(-LONG / 2), to: spot(LONG / 2), time: 0 };
  }

  return {
    hear(events) {
      // The middle of what does it. Before that is known, a little less than the most.
      for (const event of events) if (event.kind === "escape") needs = event.near === 1 ? (event.least + event.most) / 2 : event.near > 0 ? event.most - 0.01 : 0;
    },
    play(world, dt) {
      const { flight } = world;
      clock += dt;
      rests -= dt;
      if (stroke) {
        if (stroke.time === 0) world.stroke("start", stroke.from);
        stroke.time += dt;
        const { from, to } = stroke, t = Math.min(1, stroke.time / SWIPE), at = { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t };
        world.stroke("move", at);
        if (t < 1) return;
        world.stroke("end", at);
        stroke = null;
        [rests, last, lapped] = [hand.rests, clock, flight?.laps ?? 0];
        err();
        before = null;
        return;
      }
      if (!flight) {
        [before, last, lapped, rests] = [null, clock, 0, 0];
        return;
      }
      const { at, gap, laps } = flight, was = before;
      before = { at, gap, laps };
      if (!was || laps < was.laps) return;
      closes = (was.gap - gap) / dt;
      // Every time it comes near one looks anew.
      if (gap > 1.2 && seen <= 1.2) err();
      seen = gap;
      if (rests <= 0 && isTime(flight)) swipe(flight, { x: (at.x - was.at.x) / dt, y: (at.y - was.at.y) / dt });
    },
  };
}

/** Swipes to and fro over the orbit without a look, as fast as a hand can. The rules must not reward that. */
export function createScribbler(dice: Random): Player {
  const FAST = 19;
  let t = 0, stroke = -1;
  const wide = dice.between(0.8, 2), out = dice.between(1.4, 3), tilt = dice.between(0, 2 * Math.PI);
  const spot = (): Spot => {
    const u = wide * Math.cos(t * FAST), v = out + 0.6 * Math.sin(t * 2.1);
    return { x: u * Math.cos(tilt) - v * Math.sin(tilt), y: u * Math.sin(tilt) + v * Math.cos(tilt) };
  };
  return {
    hear() {},
    play(world, dt) {
      const turn = Math.floor((t * FAST) / Math.PI);
      if (turn > stroke) {
        if (stroke >= 0) world.stroke("end", spot());
        world.stroke("start", spot());
        stroke = turn;
      }
      t += dt;
      world.stroke("move", spot());
    },
  };
}

/** Draws circles around the hole without a look. */
export interface Circles {
  readonly by: "circles";
  /** How far out, in metres, and how often around in a second, against the clock when that is below 0. */
  readonly out: number;
  readonly turns: number;
  /** After so many seconds the finger is lifted for a moment, if ever. */
  readonly lifts?: number;
}

export function createCircler({ out, turns, lifts = Infinity }: Circles, dice: Random): Player {
  /** Seconds since it came down, and how far it is off the circle, which changes slowly as it does with a real hand. */
  let t = dice.between(0, 1 / Math.abs(turns)), held = 0, off = 0, isDown = false;
  return {
    hear() {},
    play(world, dt) {
      t += dt;
      off += (-off * dt) / 0.2 + 0.1 * Math.sqrt((2 * dt) / 0.2) * dice.normal();
      const angle = -2 * Math.PI * turns * t, at = { x: (out + off) * Math.cos(angle), y: (out + off) * Math.sin(angle) };
      if (isDown && (held += dt) > lifts) {
        world.stroke("end", at);
        isDown = false;
      } else if (isDown) world.stroke("move", at);
      else {
        world.stroke("start", at);
        [isDown, held] = [true, 0];
      }
    },
  };
}

/**
 * What the parts of the game know of each other. The rules decide, the world does it with real jelly and tells what
 * happened, and sound, picture and page only listen. Nobody else talks to anybody. Change it only together.
 */

/** Metres of the world: x to the right, y up, seen from the front. The black hole is at 0, and all that flies is in the plane z = 0. */
export interface Spot {
  readonly x: number;
  readonly y: number;
}
export type MorselId = number;

/** How the hole is. A run gets harder by changing it. */
export interface Hole {
  /** What comes nearer than this is gone. */
  readonly rim: number;
  /** Pull at distance r is `pull / r²`. It is the same for everything, and all there is: no push is ever added. */
  readonly pull: number;
  /** The part of its speed along the orbit that a jelly loses in a second. This brings it nearer. */
  readonly drain: number;
  /**
   * The gas around the hole is thicker near it: at distance r a jelly loses `drain / r ** thins`. 0, or left out, when it is the
   * same everywhere. But then a high throw takes long and loses much on the way, and so it earns fewer laps than a low one.
   */
  readonly thins?: number;
  /** Farther out than this another hole pulls stronger, so what gets there is free. Left out when there is no other. */
  readonly edge?: number;
}

/** What the rules tell the world. */
export type Command =
  /** A jelly comes into a round orbit at this distance, in place of what was there. `mass` is 1 for a whole one. */
  | { readonly kind: "launch"; readonly distance: number; readonly mass: number; readonly flavour: string; readonly clockwise: boolean }
  | { readonly kind: "hole"; readonly hole: Hole; readonly over: number }
  /** A small jelly to eat, on an orbit of its own. What touches it melts into the jelly. One that `stays` is not slowed down by the gas, so it circles where it is until somebody eats it. */
  | { readonly kind: "morsel"; readonly id: MorselId; readonly at: Spot; readonly speed: Spot; readonly mass: number; readonly stays?: boolean }
  /** How fast time runs, reached in `over` seconds. */
  | { readonly kind: "time"; readonly pace: number; readonly over: number }
  | { readonly kind: "clear" };

/** How the jelly is right now. Picture, sound and page follow it in every frame. */
export interface Flight {
  readonly at: Spot;
  readonly speed: Spot;
  /** 1 is a whole jelly. */
  readonly mass: number;
  /** Length from the end next to the hole to the far one, over the length at rest. */
  readonly stretch: number;
  /** The end that is nearest to the hole, and how far that is from the rim. */
  readonly tip: Spot;
  readonly gap: number;
  /** Laps so far in this flight, with parts of one. */
  readonly laps: number;
  /** Seconds until nothing can save it any more, if nobody cuts. Infinity while that is far off. */
  readonly left: number;
  /** The part that a cut right now has to give up to throw the rest beyond the edge of the hole. 1 when no cut can do that. Worked out only when somebody asks. */
  readonly free?: number;
}

/** What was nearest when a run ended, so that one wants it again. All numbers are true: `got` is what one had, and `goal` what it takes. */
export interface Nearest {
  /**
   * `laps`: the best run. `jelly`: the best with this jelly. `throw`: the highest throw, in metres. `late`: the latest cut, in
   * real seconds that were left, where less is better. `escape`: a throw that went `got` metres far and would have been free at
   * `goal`. `size`: one that would have been free, with `got` of a whole jelly left where `goal` is enough. Without `gave` there
   * was no such cut, since the jelly was never larger than `got`, one bite short of the `goal` from which on it can get away.
   * Neither is told before the way out was open.
   */
  readonly what: "laps" | "jelly" | "throw" | "late" | "escape" | "size";
  readonly got: number;
  readonly goal: number;
  /** For `escape` and `size`: the part that was given up in that cut, and the part that would have done it at that moment. */
  readonly gave?: number;
  readonly needs?: number;
}

/** What changes from one hole to the next, one thing at a time and for everybody in the same order. */
export type Change = "hungrier" | "around" | "fewer" | "faster";
/** What is different in the run of a day, from its first hole on: a hungrier hole, fewer sweets, faster time, a next hole that is near after half of the laps, or guests that come one after the other. */
export type Twist = "hungrier" | "fewer" | "faster" | "nearer" | "guests";
/**
 * What really ended a run, so that one knows what to do instead. `uncut`: the hole got it, and nobody had swiped when it was in
 * danger. `missed`: a swipe went past it or along it. `late`: a swipe was on its way or went through, but nothing could save it any
 * more. `thin`: the last cut gave up too little to throw it, so the hole had it again at once. `deep`: the last cut left too
 * little, and a smaller one would have done. `tiny`: it had got so small that no cut could throw it and leave enough.
 */
export type Cause = "uncut" | "missed" | "late" | "thin" | "deep" | "tiny";

/** What happens, for everybody. Times are those of the simulation, in seconds. Shares are of the jelly as it was before. */
export type GameEvent =
  /** From the world. */
  | { readonly kind: "launched"; readonly time: number; readonly at: Spot; readonly mass: number }
  | { readonly kind: "stroke"; readonly time: number; readonly stroke: number; readonly phase: "start" | "end"; readonly at: Spot }
  /** Several times in a second while a finger is down. */
  | { readonly kind: "blade"; readonly time: number; readonly at: Spot; readonly speed: number }
  | {
      readonly kind: "cut";
      readonly time: number;
      readonly stroke: number;
      /** The middle of the cut, and its two ends, as one sees them. */
      readonly at: Spot;
      readonly from: Spot;
      readonly to: Spot;
      readonly speed: number;
      /** The part that is given up, and the mass that is left. */
      readonly tail: number;
      readonly mass: number;
      readonly stretch: number;
      readonly gap: number;
      readonly left: number;
      /** How far out the middle of the jelly gets by this, and how far it would have got without. */
      readonly high: number;
      readonly before: number;
    }
  /** The blade went past, or cut off the wrong side: `outer` is true when the far end was cut and the rest falls in sooner. */
  | { readonly kind: "past"; readonly time: number; readonly stroke: number; readonly at: Spot; readonly outer: boolean }
  /** The hole has eaten what was given up. */
  | { readonly kind: "fed"; readonly time: number; readonly at: Spot; readonly mass: number }
  /** The farthest point of a throw. */
  | { readonly kind: "top"; readonly time: number; readonly at: Spot; readonly high: number }
  | { readonly kind: "lap"; readonly time: number; readonly laps: number; readonly at: Spot }
  | { readonly kind: "ate"; readonly time: number; readonly id: MorselId; readonly at: Spot; readonly mass: number }
  | { readonly kind: "swallowed"; readonly time: number; readonly at: Spot; readonly mass: number }
  /** From the rules. */
  | {
      readonly kind: "run";
      readonly phase: "ready" | "start" | "over";
      readonly score: number;
      readonly best: number;
      readonly laps: number;
      /** Why it is over: the cut came too late, the jelly had got too small to be thrown, or it flew away for good with too little left. */
      readonly why?: "late" | "small" | "far";
      /** Holes that it has escaped from in this run. */
      readonly holes?: number;
      /** The jelly of this run, one of those that `launch` knows. */
      readonly flavour?: string;
      /** Only when it is over: what ended it, the part that the last cut gave up and how much that could have been at most, the laps that were missing until the way to the next hole would have been open, 0 when it was, and what was nearest. */
      readonly cause?: Cause;
      readonly gave?: number;
      readonly spare?: number;
      readonly missing?: number;
      readonly nearest?: Nearest | null;
      /** The day whose run this is, as "2026-12-24", and whether this is the go that counts. */
      readonly day?: string;
      readonly counts?: boolean;
      /** What is different on that day. */
      readonly twist?: Twist;
    }
  /** How far the run is, told when it begins and with every lap and hole. `best` and `most` are the most laps and holes of any run, and this one counts already, so they rise with it. */
  | { readonly kind: "tally"; readonly laps: number; readonly holes: number; readonly best: number; readonly most: number }
  | { readonly kind: "score"; readonly score: number; readonly gain: number; readonly at: Spot; readonly word: string | null }
  | { readonly kind: "record"; readonly what: "score" | "laps" | "throw"; readonly value: number; readonly before: number }
  /** More records, also told when they fall: holes in one run, the latest cut, in real seconds that were left, where less is better, and the most laps with this jelly. */
  | { readonly kind: "best"; readonly what: "holes" | "late" | "jelly"; readonly value: number; readonly before: number; readonly flavour: string }
  /**
   * 0 to 1: how near the end is. Music, light and heartbeat follow it. `spare` is the part of the jelly that a cut may give up right
   * now: with more, too little is left, and that is the end. The smaller the jelly, the less it can spare.
   */
  | { readonly kind: "dare"; readonly level: number; readonly spare?: number }
  /** 0 to 1: how hard the game is by now. */
  | { readonly kind: "heat"; readonly level: number }
  /** A cut at the last moment. So many real seconds were left. */
  | { readonly kind: "close"; readonly seconds: number; readonly at: Spot }
  /**
   * In every step of a flight: how near it is to getting away for good. `near` is 1 while a cut can do it, and less before that.
   * Such a cut has to give up at least the part `least` of the jelly and at most `most`, or too little is left. `comes` is how near
   * the next hole has come, from 0 when the jelly begins to circle this one to 1 some laps later. Before that no cut can do it.
   */
  | { readonly kind: "escape"; readonly near: number; readonly least: number; readonly most: number; readonly comes?: number }
  /**
   * It gets away. Told with the cut that does it. From then on nothing can happen to it: it flies out, for a fixed time in which
   * nothing else is commanded, and then comes the next hole. `holes` is how many it has got away from in this run, so also the
   * number of this one. `isHome` when this jelly has never got away before.
   */
  | { readonly kind: "escaped"; readonly at: Spot; readonly mass: number; readonly holes: number; readonly laps: number; readonly flavour: string; readonly isHome: boolean }
  /**
   * It is at the next hole now, told with the commands for that. `number` is 2 for the second one, `change` what is new there, and
   * `hunger` from 0 to 1 how hungry it is. `lap` of the world begins at 1 again, so `laps` are those of the run before that.
   */
  | { readonly kind: "arrived"; readonly number: number; readonly change: Change; readonly hunger: number; readonly laps: number }
  /**
   * This morsel is no plain sweet, told with the command for it. A `comet` is one large sweet that comes in from far out and goes
   * back there. Of the `pearl`s some small ones come close behind each other, and each is told. `isNew` when there has never been
   * one on this device, and only with the first of a string.
   */
  | { readonly kind: "guest"; readonly id: MorselId; readonly what: "comet" | "pearl"; readonly isNew: boolean };

/** What is remembered on this device. */
export interface Memory {
  /** Runs that were played to the end. */
  readonly runs: number;
  readonly laps: number;
  readonly holes: number;
  /** The highest throw in metres, and the least that was left when somebody cut, in real seconds. Null before the first. */
  readonly throw: number;
  readonly late: number | null;
  /** By the name of the jelly: the most laps in a run with it, how many holes it has got away from in all, and how many in its best run. */
  readonly jellies: Readonly<Record<string, { readonly laps: number; readonly holes: number; readonly most?: number }>>;
  /** The guests that have come so far. */
  readonly guests?: readonly ("comet" | "pearl")[];
  /** The last run of a day that counted. */
  readonly day: { readonly day: string; readonly laps: number; readonly holes: number } | null;
}

/** A run that is not just any. */
export interface Wish {
  /** The run of this day, as "2026-12-24". It is the same for everybody, whatever the seed, and only the first go counts. */
  readonly day?: string;
  /** This jelly and no other. */
  readonly flavour?: string;
}

/** The hole, the jelly that flies around it, and the blade. */
export interface World {
  /** Half the width and height of the picture. It changes with the window. */
  readonly half: Spot;
  readonly time: number;
  readonly hole: Hole;
  /** Null while nothing flies. */
  readonly flight: Flight | null;
  /** The straight cut that would be made if the blade went on like this, from side to side of the jelly. Null while there is none. */
  readonly aim?: { readonly from: Spot; readonly to: Spot } | null;
  do(command: Command): void;
  stroke(phase: "start" | "move" | "end", at: Spot): void;
  /** `dt` is real time. Returns what happened. */
  step(dt: number): readonly GameEvent[];
}

/** Pure: no clock, no page, and only random numbers from its own seed. */
export interface Rules {
  start(seed: number, half: Spot, wish?: Wish): void;
  /** What is different in the run of this day, so that one can say it before that begins. */
  twist?(day: string): Twist;
  readonly memory?: Memory;
  /** Gets everything that happened and how the jelly is. Returns what is to be done, and what everybody should know. */
  step(dt: number, events: readonly GameEvent[], flight: Flight | null): { readonly commands: readonly Command[]; readonly events: readonly GameEvent[] };
}

/** Sound, picture effects and text on the screen. */
export interface Listener {
  hear(events: readonly GameEvent[], dt: number): void;
}

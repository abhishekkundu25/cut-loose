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
}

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
      /** Why it is over: the cut came too late, the jelly had got too small to be thrown, or it flew away for good. */
      readonly why?: "late" | "small" | "far";
    }
  | { readonly kind: "score"; readonly score: number; readonly gain: number; readonly at: Spot; readonly word: string | null }
  | { readonly kind: "record"; readonly what: "score" | "laps" | "throw"; readonly value: number; readonly before: number }
  /** 0 to 1: how near the end is. Music, light and heartbeat follow it. */
  | { readonly kind: "dare"; readonly level: number }
  /** 0 to 1: how hard the game is by now. */
  | { readonly kind: "heat"; readonly level: number };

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
  start(seed: number, half: Spot): void;
  /** Gets everything that happened and how the jelly is. Returns what is to be done, and what everybody should know. */
  step(dt: number, events: readonly GameEvent[], flight: Flight | null): { readonly commands: readonly Command[]; readonly events: readonly GameEvent[] };
}

/** Sound, picture effects and text on the screen. */
export interface Listener {
  hear(events: readonly GameEvent[], dt: number): void;
}

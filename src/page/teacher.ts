import type { Flight, GameEvent } from "../contract.ts";
import type { Lesson } from "./words.ts";

/** Seconds for which one lesson is shown, but for the first, which stays until it is done. */
const LASTS = 5;
/** A jelly that is smaller than this should eat. */
const SMALL = 0.62;

/** Teaches one thing after the other, each when it is of use and until it was done once. `known` is what somebody can do already. */
export class Teacher {
  /** What to show right now, if anything. */
  lesson: Lesson | null = null;
  /** How to cut, if that was not done when the run ended. */
  missed: "cut" | "inner" | null = null;
  private left = 0;
  private hasCut = false;
  /** How near the next hole has come, and whether the jelly is large enough to get there. */
  private comes = 0;
  private isLarge = false;
  /** What this run has shown already. */
  private readonly shown = new Set<Lesson>();

  constructor(readonly known: Set<Lesson>) {}

  /** `real` is how many seconds have gone by. */
  hear(events: readonly GameEvent[], flight: Flight | null, real: number): void {
    if ((this.left -= real) <= 0) this.lesson = null;
    for (const event of events) {
      if (event.kind === "run") {
        this.missed = event.phase === "over" && (this.lesson === "cut" || this.lesson === "inner") ? this.lesson : null;
        this.shown.clear();
        this.hasCut = false;
        this.lesson = null;
        if (event.phase !== "over") this.teach("cut", Infinity);
      } else if (event.kind === "cut") {
        this.hasCut = true;
        this.done("cut", "inner");
      } else if (event.kind === "past" && event.outer) this.teach("inner", Infinity);
      else if (event.kind === "ate") this.done("eat");
      else if (event.kind === "escape") [this.comes, this.isLarge] = [event.comes ?? 1, event.near > 0];
      else if (event.kind === "escaped") this.done("hold", "grow", "free");
    }
    if (this.comes >= 1) this.done("hold");
    if (!flight || !this.hasCut || this.lesson) return;
    // First how to live, and then where to go.
    if (flight.mass < SMALL) this.teach("eat", LASTS);
    else if (this.known.has("eat")) this.teach(this.comes < 1 ? "hold" : this.isLarge ? "free" : "grow", LASTS);
  }

  private teach(lesson: Lesson, lasts: number): void {
    // Somebody who cuts on the wrong side has to be told each time.
    if (lesson !== "inner" && (this.known.has(lesson) || this.shown.has(lesson))) return;
    this.shown.add(lesson);
    [this.lesson, this.left] = [lesson, lasts];
  }

  private done(...lessons: readonly Lesson[]): void {
    for (const lesson of lessons) {
      this.known.add(lesson);
      if (this.lesson === lesson) this.lesson = null;
    }
  }
}

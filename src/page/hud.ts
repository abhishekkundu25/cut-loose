import type { GameEvent, Memory, Spot } from "../contract.ts";
import { TUNING } from "../rules/tuning.ts";
import { add } from "./dom.ts";
import { play, spring } from "./motion.ts";
import { toBeat } from "./words.ts";

/** How long a number stands in the hole in place of the laps, in milliseconds. */
const TOLD = 1300;

/** What one sees while a jelly flies: the laps in the hole, the best of them above, the holes left behind, and where a lap begins. It only listens. */
export class Hud {
  private readonly line: HTMLElement;
  private readonly laps: HTMLElement;
  private readonly number: HTMLElement;
  private readonly goal: HTMLElement;
  private readonly told: HTMLElement;
  private readonly best: HTMLElement;
  private readonly holes: HTMLElement;
  /** How many pixels the hole reaches. */
  private wide = 0;
  /** Laps of this run at the holes before. The world counts anew at each. */
  private before = 0;
  /** So many laps it takes to the way out, for whoever has never got there, and 0 for all others. */
  private wanted = 0;
  /** The best run by now, and whether it stands above this one. It does not in the very first, and in the run of a day only once that is better. */
  private record = "";
  private hasBest = false;

  constructor(private readonly root: HTMLElement) {
    this.line = add(root, "line", "i");
    this.laps = add(root, "laps", "output");
    this.number = add(this.laps, "", "span");
    this.goal = add(this.laps, "", "small");
    this.told = add(root, "told");
    const top = add(root, "top");
    this.best = add(top, "best", "p");
    this.holes = add(top, "holes");
  }

  /** How large the hole is in the picture: `half` of that and the rim, in metres. */
  look(half: Spot, rim: number): void {
    const wide = (innerWidth * rim) / (2 * half.x);
    if (wide !== this.wide) this.root.style.setProperty("--rim", `${(this.wide = wide)}px`);
  }

  /** `memory` is what was remembered when the run began. */
  hear(events: readonly GameEvent[], memory: Memory | undefined): void {
    for (const event of events) {
      if (event.kind === "run" && event.phase === "ready") this.begin(event, memory);
      else if (event.kind === "tally") {
        this.record = toBeat(event.best, event.most);
        if (this.hasBest) this.best.innerHTML = this.record;
      } else if (event.kind === "launched") this.line.style.transform = `rotate(${Math.atan2(event.at.x, event.at.y)}rad)`;
      // On its way to the next hole it still goes around the old one, for the world, and nobody counts that.
      else if (event.kind === "lap") this.root.dataset.phase === "flying" && this.count(this.before + event.laps);
      else if (event.kind === "record" && event.what === "laps") {
        this.root.classList.add("record");
        this.hasBest = true;
        this.best.innerHTML = this.record;
      } else if (event.kind === "close") this.tell(event.seconds.toFixed(2), "s to spare", events.some((other) => other.kind === "best" && other.what === "late"));
      else if (event.kind === "escaped") {
        this.wanted = 0;
        add(this.holes, "", "i");
        for (const one of [this.told, this.laps]) for (const moves of one.getAnimations()) moves.cancel();
      } else if (event.kind === "arrived") this.before = event.laps;
    }
  }

  private begin({ best, day, counts, twist }: Extract<GameEvent, { kind: "run" }>, memory: Memory | undefined): void {
    this.before = 0;
    this.wanted = memory?.holes ? 0 : TUNING.escape.laps / (twist === "nearer" ? 2 : 1);
    this.number.textContent = this.goal.textContent = "";
    this.root.classList.remove("record");
    this.holes.replaceChildren();
    this.hasBest = best > 0 && day === undefined;
    this.best.innerHTML = toBeat(best, memory?.holes, day, counts ? null : (memory?.day?.laps ?? null));
  }

  private count(laps: number): void {
    this.number.textContent = String(laps);
    this.goal.textContent = laps < this.wanted ? `of ${this.wanted}` : "";
    play(this.number, spring((p) => ({ transform: `scale(${1.9 - 0.9 * p})` }), 1.3), { duration: 420 });
    this.line.animate({ opacity: [1, 0.3] }, { duration: 700, easing: "ease-out" });
  }

  /** Says a number in the hole for a moment, where one looks and where it hides nothing. */
  private tell(number: string, unit: string, isBest: boolean): void {
    this.told.innerHTML = `<b>${number}</b><span>${unit}</span>`;
    this.told.classList.toggle("gold", isBest);
    play(this.told, [{ opacity: 0, scale: "1.5" }, { opacity: 1, scale: "1", offset: 0.12 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }], { duration: TOLD, easing: "ease-out" });
    play(this.laps, [{ opacity: 0 }, { opacity: 0, offset: 0.8 }, { opacity: 1 }], { duration: TOLD, id: "aside" });
  }
}

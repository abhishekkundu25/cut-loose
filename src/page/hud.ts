import type { GameEvent, Memory, Spot } from "../contract.ts";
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
  private readonly told: HTMLElement;
  private readonly best: HTMLElement;
  private readonly holes: HTMLElement;
  /** How many pixels the hole reaches. */
  private wide = 0;
  /** Laps of this run at the holes before. The world counts anew at each. */
  private before = 0;

  constructor(private readonly root: HTMLElement) {
    this.line = add(root, "line", "i");
    this.laps = add(root, "laps", "output");
    this.number = add(this.laps, "", "span");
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

  hear(events: readonly GameEvent[], memory: Memory | undefined): void {
    for (const event of events) {
      if (event.kind === "run" && event.phase === "ready") this.begin(toBeat(event.best, event.day, event.counts ? null : (memory?.day?.laps ?? null)));
      else if (event.kind === "run" && event.phase === "over") this.best.innerHTML = toBeat(event.best);
      else if (event.kind === "launched") this.line.style.transform = `rotate(${Math.atan2(event.at.x, event.at.y)}rad)`;
      // On its way to the next hole it still goes around the old one, for the world, and nobody counts that.
      else if (event.kind === "lap") this.root.dataset.phase === "flying" && this.count(this.before + event.laps);
      else if (event.kind === "record" && event.what === "laps") {
        this.root.classList.add("record");
        this.best.innerHTML = toBeat(event.value);
      } else if (event.kind === "record" && event.what === "throw") this.tell(event.value.toFixed(1), "m high", true);
      else if (event.kind === "close") this.tell(event.seconds.toFixed(2), "s left", events.some((other) => other.kind === "best" && other.what === "late"));
      else if (event.kind === "escaped") {
        add(this.holes, "", "i");
        for (const one of [this.told, this.laps]) for (const moves of one.getAnimations()) moves.cancel();
      }
      else if (event.kind === "arrived") this.before = event.laps;
    }
  }

  private begin(best: string): void {
    this.before = 0;
    this.number.textContent = "";
    this.root.classList.remove("record");
    this.holes.replaceChildren();
    this.best.innerHTML = best;
  }

  private count(laps: number): void {
    this.number.textContent = String(laps);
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

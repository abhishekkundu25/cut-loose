import type { Memory } from "../contract.ts";
import { FLAVOURS } from "../render/flavours.ts";
import { add, addButton } from "./dom.ts";
import pictures from "./jellies.webp";
import { play, spring } from "./motion.ts";
import { inHoles, inLaps, nameOf } from "./words.ts";

/** So many small holes find room above a jelly. */
const MOST = 5;

/** All jellies side by side. One that was never played is only a shadow, and one that was has the most laps with it. One that has got away wears a golden ring, and a small hole for each that it left behind in its best run. */
export class Shelf {
  private readonly root: HTMLElement;
  private readonly all = new Map<string, { readonly button: HTMLButtonElement; readonly laps: HTMLElement; readonly left: HTMLElement }>();

  constructor(parent: Element, onPick: (flavour: string) => void) {
    this.root = add(parent, "shelf");
    this.root.setAttribute("role", "group");
    this.root.setAttribute("aria-label", "Jellies");
    this.root.hidden = true;
    this.root.style.setProperty("--jellies", `url(${pictures})`);
    FLAVOURS.forEach(({ id }, i) => {
      const button = addButton(this.root, "", '<i></i><b></b><span class="holes"></span>', () => onPick(id));
      button.style.setProperty("--at", `${(100 * i) / (FLAVOURS.length - 1)}%`);
      this.all.set(id, { button, laps: button.querySelector("b")!, left: button.querySelector("span")! });
    });
  }

  /** `now` is the jelly that has just been played. */
  fill({ runs, jellies }: Memory, now: string | null): void {
    // Nobody misses it before there is something to put there.
    this.root.hidden = runs === 0;
    for (const [id, { button, laps, left }] of this.all) {
      // What is older than that only knows how many it left behind in all.
      const { laps: best = 0, holes = 0, most = Math.min(1, holes) } = jellies[id] ?? {}, was = button.dataset.is, is = id in jellies ? (holes > 0 ? "home" : "known") : "new";
      if (now === id && was && (was !== is || Number(laps.textContent) < best)) play(button, spring((p) => ({ transform: `scale(${1.8 - 0.8 * p})` }), 1.6), { duration: 760, delay: 900 });
      button.dataset.is = is;
      button.classList.toggle("now", now === id);
      laps.textContent = best > 0 ? String(best) : "";
      left.innerHTML = "<i></i>".repeat(Math.min(MOST, most));
      button.setAttribute("aria-label", `Play the ${nameOf(id)}${best > 0 ? `, best ${inLaps(best)}` : ""}${most > 0 ? `, ${inHoles(most)} left behind` : ""}`);
    }
  }
}

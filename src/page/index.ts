/** What stands on the page besides the picture: the laps, the best of them, and at most one text. It only listens. */
import type { GameEvent, Spot } from "../contract.ts";
import { after, howTo, type Hand } from "./words.ts";
import "./page.css";

export interface Page {
  hear(events: readonly GameEvent[]): void;
  /** How large the hole is in the picture: `half` of that and the rim, in metres. Call it in every frame. */
  look(half: Spot, rim: number): void;
  /** The colour of the jelly for CSS. */
  paint(color: string): void;
}

/** `hand` tells how somebody cuts here, and `isNew` whether to tell them how. */
export function createPage(root: HTMLElement, hand: () => Hand, isNew: () => boolean): Page {
  const add = (name: string, tag: string): HTMLElement => {
    const element = document.createElement(tag);
    element.className = name;
    root.append(element);
    return element;
  };
  const line = add("line", "i"), laps = add("laps", "output"), number = laps.appendChild(document.createElement("span")), best = add("best", "p"), says = add("says", "p");
  says.setAttribute("role", "status");

  /** Null takes the text away, but leaves it there while it fades. */
  const say = (text: string | null): void => {
    says.classList.toggle("shown", text !== null);
    if (text !== null && says.textContent !== text) says.textContent = text;
  };
  const show = (many: number, isRecord = false): void => {
    best.innerHTML = many > 0 ? `${isRecord ? "New best" : "Best"} <b>${many}</b>` : "";
    best.classList.toggle("gold", isRecord);
  };

  /** Laps of this run at the holes before. The world counts anew at each. */
  let fitted = 0, cuts = 0, before = 0;
  return {
    look(half, rim) {
      const wide = (innerWidth * rim) / (2 * half.x);
      if (wide !== fitted) root.style.setProperty("--rim", `${wide}px`);
      fitted = wide;
    },
    paint: (color) => root.style.setProperty("--jelly", color),
    hear(events) {
      for (const event of events) {
        if (event.kind === "run") {
          if (event.phase === "over") say(after({ cuts, why: event.why ?? "late" }, hand()));
          else if (event.phase === "ready") {
            say(isNew() ? howTo(hand()) : null);
            number.textContent = "";
            show(event.best);
            cuts = before = 0;
          }
        } else if (event.kind === "cut") {
          cuts++;
          say(null);
        } else if (event.kind === "escaped" || event.kind === "arrived") {
          // Nothing stands before the way to the next hole.
          root.classList.toggle("away", event.kind === "escaped");
          before = event.laps;
        } else if (event.kind === "past" && event.outer) say(howTo(hand()));
        else if (event.kind === "record" && event.what === "laps") show(event.value, true);
        else if (event.kind === "launched") line.style.transform = `rotate(${Math.atan2(event.at.x, event.at.y)}rad)`;
        else if (event.kind === "lap") {
          number.textContent = String(before + event.laps);
          number.animate({ transform: ["scale(1.9)", "scale(1)"] }, { duration: 320, easing: "cubic-bezier(0.2, 0.9, 0.3, 1.2)" });
          line.animate({ opacity: [1, 0.3] }, { duration: 700, easing: "ease-out" });
        }
      }
    },
  };
}

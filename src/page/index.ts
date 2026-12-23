/** What stands on the page besides the picture: the laps, the best of them, and at most one text. It only listens. */
import type { GameEvent, Spot } from "../contract.ts";
import { markOf } from "./mark.ts";
import { after, howTo, type Hand } from "./words.ts";
import "./page.css";

export interface Page {
  hear(events: readonly GameEvent[]): void;
  /** What is where in the picture: `half` of it in metres, the rim of the hole, and the jelly if there is one. Call it in every frame. */
  look(half: Spot, rim: number, jelly: Spot | null): void;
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
  const mark = add("mark", "i"), line = add("line", "i"), laps = add("laps", "output"), number = laps.appendChild(document.createElement("span")), best = add("best", "p"), says = add("says", "p");
  says.setAttribute("role", "status");
  mark.innerHTML = '<svg viewBox="0 0 28 28"><path d="M26 14C20 5 7 4 4 14c3 10 16 9 22 0Z"/></svg>';

  /** Null takes the text away, but leaves it there while it fades. */
  const say = (text: string | null): void => {
    says.classList.toggle("shown", text !== null);
    if (text !== null && says.textContent !== text) says.textContent = text;
  };
  const show = (many: number, isRecord = false): void => {
    best.innerHTML = many > 0 ? `${isRecord ? "New best" : "Best"} <b>${many}</b>` : "";
    best.classList.toggle("gold", isRecord);
  };

  let fitted = 0, isAway = false, cuts = 0, mass = 1;
  return {
    look(half, rim, jelly) {
      const wide = (innerWidth * rim) / (2 * half.x), left = jelly && markOf(jelly, half, innerWidth, innerHeight);
      if (wide !== fitted) root.style.setProperty("--rim", `${wide}px`);
      fitted = wide;
      if (left) mark.style.transform = `translate(${left.x}px, ${left.y}px) rotate(${left.turn}rad) scale(${left.size})`;
      if (isAway !== !!left) mark.classList.toggle("shown", (isAway = !!left));
    },
    paint: (color) => root.style.setProperty("--jelly", color),
    hear(events) {
      for (const event of events) {
        if (event.kind === "run") {
          if (event.phase === "over") say(after({ cuts, mass }, hand()));
          else if (event.phase === "ready") {
            say(isNew() ? howTo(hand()) : null);
            number.textContent = "";
            show(event.best);
            cuts = 0;
          }
        } else if (event.kind === "cut") {
          cuts++;
          say(null);
        } else if (event.kind === "swallowed") mass = event.mass;
        else if (event.kind === "past" && event.outer) say(howTo(hand()));
        else if (event.kind === "record" && event.what === "laps") show(event.value, true);
        else if (event.kind === "launched") line.style.transform = `rotate(${Math.atan2(event.at.x, event.at.y)}rad)`;
        else if (event.kind === "lap") {
          number.textContent = String(event.laps);
          number.animate({ transform: ["scale(1.9)", "scale(1)"] }, { duration: 320, easing: "cubic-bezier(0.2, 0.9, 0.3, 1.2)" });
          line.animate({ opacity: [1, 0.3] }, { duration: 700, easing: "ease-out" });
        }
      }
    },
  };
}

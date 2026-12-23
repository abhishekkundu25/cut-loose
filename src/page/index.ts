/** What stands on the page besides the picture. It only listens, and tells what was pressed. */
import type { GameEvent, Memory, Spot, Wish } from "../contract.ts";
import { add, addButton } from "./dom.ts";
import type { Phase } from "./flow.ts";
import { Hud } from "./hud.ts";
import { Shelf } from "./shelf.ts";
import { ARRIVALS, lessonFor, nearTo, toDo, toPlay, type Hand, type Lesson } from "./words.ts";
import "./page.css";

export interface PageHooks {
  /** A run was chosen that is not just any: with one of the jellies, or that of the day. */
  play(wish: Wish): void;
  /** The pause, or the settings. */
  menu(): void;
}

/** Milliseconds for which one reads what a new hole asks for. */
const READS = 3600;
/** Somebody who has not played as often as this has enough to learn without a run of the day. */
const SEASONED = 3;
/** The day by the clock of the player, as "2026-12-24". */
const today = (): string => new Date().toLocaleDateString("sv");

const GEAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="gear" d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle class="gear" cx="15" cy="7" r="2"/><circle class="gear" cx="9" cy="17" r="2"/><path class="bars" d="M9 6v12M15 6v12"/></svg>';
const SUN = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.8"/><path d="M12 3v2.4M12 18.6V21M3 12h2.4M18.6 12H21M5.6 5.6l1.7 1.7M16.7 16.7l1.7 1.7M5.6 18.4l1.7-1.7M16.7 7.3l1.7-1.7"/></svg>';

export class Page {
  private readonly hud: Hud;
  private readonly says: HTMLElement;
  private readonly near: HTMLElement;
  private readonly next: HTMLElement;
  private readonly shelf: Shelf;
  private readonly day: HTMLButtonElement;
  private readonly menu: HTMLButtonElement;
  private cuts = 0;
  /** Until when the text of a new hole stays. */
  private until = 0;
  private text = "";

  constructor(private readonly root: HTMLElement, private readonly hand: () => Hand, hooks: PageHooks) {
    this.hud = new Hud(root);
    this.says = add(root, "says", "p");
    this.says.setAttribute("role", "status");
    this.near = add(this.says, "near", "span");
    this.next = add(this.says, "next", "span");
    this.shelf = new Shelf(root, (flavour) => hooks.play({ flavour }));
    this.day = addButton(root, "day", `${SUN}<span></span>`, () => hooks.play({ day: today() }));
    this.day.hidden = true;
    this.menu = addButton(root, "menu", GEAR, hooks.menu);
  }

  /** Where the game is. The style shows what belongs to that. */
  show(phase: Phase, memory: Memory | undefined, flavour: string | null = null): void {
    this.root.dataset.phase = phase;
    this.menu.setAttribute("aria-label", phase === "flying" || phase === "escaped" ? "Pause" : "Open the settings");
    if (phase === "title") this.say(null, toPlay(this.hand()));
    if (!memory || (phase !== "title" && phase !== "over")) return;
    this.shelf.fill(memory, flavour);
    const { day, runs } = memory, laps = day?.day === today() ? day.laps : null;
    this.day.hidden = runs < SEASONED;
    this.day.classList.toggle("fresh", laps === null);
    this.day.querySelector("span")!.innerHTML = `Play today's run${laps === null ? "" : ` <b>${laps}</b>`}`;
  }

  look(half: Spot, rim: number): void {
    this.hud.look(half, rim);
  }

  /** The colour of the jelly for CSS. */
  paint(color: string): void {
    this.root.style.setProperty("--jelly", color);
  }

  /** `lesson` is what somebody has to learn right now, if anything. */
  hear(events: readonly GameEvent[], lesson: Lesson | null): void {
    this.hud.hear(events);
    const now = performance.now();
    for (const event of events) {
      if (event.kind === "cut") this.cuts++;
      else if (event.kind === "arrived") {
        this.say(null, ARRIVALS[event.change]);
        this.until = now + READS;
      } else if (event.kind === "run") {
        this.until = 0;
        if (event.phase === "ready") this.cuts = 0;
        else if (event.phase === "over") {
          const ended = { cuts: this.cuts, why: event.why ?? "late", isBest: this.root.classList.contains("record"), nearest: event.nearest ?? null, flavour: event.flavour ?? "" };
          this.say(nearTo(ended), toDo(ended, this.hand()));
        }
      }
    }
    if (this.root.dataset.phase === "flying" && now > this.until) this.say(null, lesson && lessonFor(lesson, this.hand()));
  }

  /** At most two short lines. Null takes them away, but leaves them there while they fade. */
  private say(near: string | null, next: string | null): void {
    const text = `${near ?? ""}\n${next ?? ""}`;
    if (text === this.text) return;
    this.text = text;
    this.says.classList.toggle("shown", next !== null);
    if (next === null) return;
    this.near.textContent = near;
    this.next.textContent = next;
  }
}

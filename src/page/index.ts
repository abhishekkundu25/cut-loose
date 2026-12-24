/** What stands on the page besides the picture. It only listens, and tells what was pressed. */
import type { GameEvent, Memory, Spot, Twist, Wish } from "../contract.ts";
import { add, addButton } from "./dom.ts";
import type { Phase } from "./flow.ts";
import { Hud } from "./hud.ts";
import { Shelf } from "./shelf.ts";
import type { Teacher } from "./teacher.ts";
import { lessonFor, nearTo, toBeat, toDo, toPlay, TWISTS, type Hand } from "./words.ts";
import "./page.css";

export interface PageHooks {
  /** A run was chosen that is not just any: with one of the jellies, or that of the day. */
  play(wish: Wish): void;
  /** The pause, or the settings. */
  menu(): void;
  /** What the run of a day has of its own. */
  twist(day: string): Twist | undefined;
}

/** Somebody who has not played as often as this has enough to learn without a run of the day. */
const SEASONED = 3;
/** The day by the clock of the player, as "2026-12-24". */
const today = (): string => new Date().toLocaleDateString("sv");

const GEAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="gear" d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle class="gear" cx="15" cy="7" r="2"/><circle class="gear" cx="9" cy="17" r="2"/><path class="bars" d="M9 6v12M15 6v12"/></svg>';
const SUN = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.8"/><path d="M12 3v2.4M12 18.6V21M3 12h2.4M18.6 12H21M5.6 5.6l1.7 1.7M16.7 16.7l1.7 1.7M5.6 18.4l1.7-1.7M16.7 7.3l1.7-1.7"/></svg>';

export class Page {
  private readonly hud: Hud;
  /** The one text while a jelly flies, and the two lines while none does. */
  private readonly tells: HTMLElement;
  private readonly near: HTMLElement;
  private readonly next: HTMLElement;
  private readonly shelf: Shelf;
  private readonly day: HTMLButtonElement;
  private readonly menu: HTMLButtonElement;
  /** What was remembered when the run began. */
  private before: Memory | undefined;

  constructor(private readonly root: HTMLElement, private readonly hand: () => Hand, private readonly hooks: PageHooks) {
    this.hud = new Hud(root);
    this.tells = add(root, "tells", "p");
    const says = add(root, "says", "p");
    for (const text of [this.tells, says]) text.setAttribute("role", "status");
    this.near = add(says, "near", "span");
    this.next = add(says, "next", "span");
    this.shelf = new Shelf(root, (flavour) => hooks.play({ flavour }));
    this.day = addButton(root, "day", `${SUN}<span></span>`, () => hooks.play({ day: today() }));
    this.day.hidden = true;
    this.menu = addButton(root, "menu", GEAR, hooks.menu);
  }

  /** Where the game is. The style shows what belongs to that. */
  show(phase: Phase, memory: Memory | undefined, flavour: string | null = null): void {
    this.root.dataset.phase = phase;
    if (phase === "flying") this.before = memory;
    this.menu.setAttribute("aria-label", phase === "flying" || phase === "escaped" ? "Pause" : "Open the settings");
    if (phase === "title") this.say(null, toPlay(this.hand()));
    if (!memory || (phase !== "title" && phase !== "over")) return;
    this.shelf.fill(memory, flavour);
    const { day, runs } = memory, now = today(), laps = day?.day === now ? day.laps : null, twist = this.hooks.twist(now);
    this.day.hidden = runs < SEASONED;
    this.day.classList.toggle("fresh", laps === null);
    this.day.querySelector("span")!.innerHTML = `${laps === null ? "Play today's run" : toBeat(0, 0, now, laps)}${twist ? `<small>${TWISTS[twist]}</small>` : ""}`;
  }

  look(half: Spot, rim: number): void {
    this.hud.look(half, rim);
  }

  hear(events: readonly GameEvent[], { says, many, missed, hasEaten, hasLimit }: Pick<Teacher, "says" | "many" | "missed" | "hasEaten" | "hasLimit">): void {
    const { runs = 0, laps: best = 0, holes: most = 0 } = this.before ?? {};
    this.hud.hear(events, this.before);
    for (const event of events) {
      if (event.kind !== "run" || event.phase !== "over") continue;
      const { cause = "late", gave, spare, missing = 0, nearest = null, laps, holes = 0, flavour = "" } = event;
      const ended = { missed, cause, gave, spare, hasEaten, hasLimit, missing, isNew: most + holes === 0, isBest: runs > 0 && laps > best, isMost: holes > most, holes, nearest, flavour };
      this.say(nearTo(ended), toDo(ended, this.hand()), ended.isBest || ended.isMost);
    }
    // It stays there while it fades.
    this.tells.classList.toggle("shown", says !== null);
    const text = says && lessonFor(says, this.hand(), many);
    if (text && text !== this.tells.textContent) this.tells.textContent = text;
  }

  private say(near: string | null, next: string, isPraise = false): void {
    this.near.textContent = near;
    this.near.classList.toggle("praise", isPraise);
    this.next.textContent = next;
  }
}

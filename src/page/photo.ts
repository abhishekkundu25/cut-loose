import type { GameEvent, Spot } from "../contract.ts";
import { add, addButton } from "./dom.ts";
import name from "./name.webp";
import { inLaps } from "./words.ts";

/** Of the picture that is sent, in pixels, and of the small one on its button. */
const CARD = { width: 1080, height: 1350 } as const, SMALL = 160;
const FONT = 'ui-rounded, "SF Pro Rounded", "Avenir Next", system-ui, sans-serif';
/** A moment is the better the higher this is: a throw, a cut at the last moment, and getting away. The picture is taken so many real seconds after it, when there is most to see. */
const MOMENTS = { throw: { rank: 1, after: 0.05 }, close: { rank: 2, after: 0.07 }, escaped: { rank: 3, after: 0.95 } } as const;

/** What a picture tells: a number with its unit, and what that was. */
interface Shot {
  readonly rank: number;
  /** How good it is among those of its kind: more is better. */
  readonly worth: number;
  readonly big: string;
  readonly small: string;
  /** What to do for whoever gets it. */
  readonly beat: string;
}

/** How far down on the card the place of interest is, since words stand below it, and how much of a wide picture's height it shows at most, so that there is something to move. */
const EYE = 0.4, MOST = 0.86;

/** The part of a picture so many pixels wide and high that a card shows around a place, as far as there is something beside it. */
export function cropAt(at: Spot, half: Spot, width: number, height: number): readonly [x: number, y: number, width: number, height: number] {
  const wide = Math.min(width, (MOST * height * CARD.width) / CARD.height), high = (wide * CARD.height) / CARD.width, inside = (from: number, all: number, part: number) => Math.max(0, Math.min(all - part, from));
  return [inside((width * (1 + at.x / half.x) - wide) / 2, width, wide), inside((height * (1 - at.y / half.y)) / 2 - EYE * high, height, high), wide, high];
}

const canvasOf = (width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] => {
  const canvas = Object.assign(document.createElement("canvas"), { width, height });
  return [canvas, canvas.getContext("2d")!];
};

/** Keeps the greatest moment of a run, to be sent to somebody. */
export class Photo {
  private readonly button: HTMLButtonElement;
  private readonly label: HTMLElement;
  private readonly taken = canvasOf(CARD.width, CARD.height);
  private readonly shown = canvasOf(SMALL, SMALL);
  private readonly name = new Image();
  private shot: Shot | null = null;
  private coming: (Shot & { wait: number }) | null = null;
  private tally = { laps: 0, holes: 0, day: undefined as string | undefined };
  private isOver = false;

  /** `game` is what is drawn, and `at` tells which place of it is the most interesting right now, and how large half of it is. */
  constructor(parent: Element, private readonly game: HTMLCanvasElement, private readonly at: () => { readonly at: Spot; readonly half: Spot }) {
    this.button = addButton(parent, "photo", "", () => void this.send());
    this.button.append(this.shown[0]);
    this.label = add(this.button, "", "span", "Send it");
    this.name.src = name;
    this.button.hidden = true;
  }

  hear(events: readonly GameEvent[]): void {
    for (const event of events) {
      if (event.kind === "run" && event.phase === "ready") {
        [this.shot, this.coming, this.tally, this.isOver] = [null, null, { laps: 0, holes: 0, day: event.day }, false];
        this.button.hidden = true;
      } else if (event.kind === "run" && event.phase === "over") {
        [this.tally, this.isOver] = [{ laps: event.laps, holes: event.holes ?? 0, day: event.day }, true];
        this.show();
      } else if (event.kind === "record" && event.what === "throw") this.take("throw", event.value, `${event.value.toFixed(1)} m`, "high", "Throw it higher");
      else if (event.kind === "close") this.take("close", -event.seconds, `${event.seconds.toFixed(2)} s`, "left when I cut", "Cut later than I did");
      else if (event.kind === "escaped") this.take("escaped", event.holes, "", "", "");
    }
  }

  private take(what: keyof typeof MOMENTS, worth: number, big: string, small: string, beat: string): void {
    const { rank, after } = MOMENTS[what], best = this.coming ?? this.shot;
    if (best && (best.rank > rank || (best.rank === rank && best.worth >= worth))) return;
    this.coming = { rank, worth, big, small, beat, wait: after };
  }

  /** Call it right after the game was drawn, since its picture is gone when the frame is over. */
  look(real: number): void {
    if (!this.coming || (this.coming.wait -= real) > 0) return;
    const { at, half } = this.at(), { width, height } = this.game;
    this.taken[1].drawImage(this.game, ...cropAt(at, half, width, height), 0, 0, CARD.width, CARD.height);
    [this.shot, this.coming] = [this.coming, null];
    // It is there from now on, though the style shows it only at the end. What comes out of nothing cannot fade in.
    this.button.hidden = false;
    // The end can come sooner than the picture.
    if (this.isOver) this.show();
  }

  /** A run without a moment has no picture. */
  private show(): void {
    if (!this.shot) return;
    const [, c] = this.shown;
    c.imageSmoothingQuality = "high";
    c.drawImage(this.taken[0], 0, EYE * CARD.height - CARD.width / 2, CARD.width, CARD.width, 0, 0, SMALL, SMALL);
    this.label.textContent = "Send it";
    this.button.setAttribute("aria-label", `Send this picture: ${this.words.slice(0, 2).join(" ")}`);
  }

  /** What stands on it. Whoever got away has more to tell than a single moment. */
  private get words(): readonly [big: string, small: string, beat: string] {
    const { laps, holes, day } = this.tally, { big, small, beat } = this.shot!, on = day ? `, on the run of ${day}` : "";
    return holes > 0 ? [inLaps(laps), `and away from ${holes === 1 ? "a black hole" : `${holes} black holes`}${on}`, "Get farther than I did"] : [big, small + on, beat];
  }

  private draw(): HTMLCanvasElement {
    const [canvas, c] = canvasOf(CARD.width, CARD.height), { width, height } = CARD, [big, small] = this.words;
    c.drawImage(this.taken[0], 0, 0);
    const night = c.createLinearGradient(0, 0.56 * height, 0, height);
    night.addColorStop(0, "rgb(3 4 10 / 0)");
    night.addColorStop(0.55, "rgb(3 4 10 / 0.82)");
    night.addColorStop(1, "rgb(3 4 10 / 0.96)");
    c.fillStyle = night;
    c.fillRect(0, 0, width, height);
    const write = (text: string, y: number, size: number, colour: string) => {
      c.textAlign = "center";
      c.fillStyle = colour;
      c.font = `700 ${size}px ${FONT}`;
      c.fillText(text, width / 2, y);
    };
    write(big, 1022, 150, "#ffcf78");
    write(small, 1104, small.length > 40 ? 38 : 46, "#eef3ff");
    const wide = 560, high = (wide * this.name.naturalHeight) / Math.max(1, this.name.naturalWidth);
    if (high > 0) c.drawImage(this.name, (width - wide) / 2, 1168, wide, high);
    write(location.host + location.pathname.replace(/\/$/, ""), 1306, 28, "rgb(196 210 240 / 0.7)");
    return canvas;
  }

  private async send(): Promise<void> {
    const [big, small, beat] = this.words, text = `${big} ${small}. ${beat}: ${location.origin}${location.pathname}`, blob = await new Promise<Blob | null>((done) => this.draw().toBlob(done, "image/jpeg", 0.9));
    if (!blob) return;
    const file = new File([blob], "cut-loose.jpg", { type: "image/jpeg" });
    try {
      if (navigator.canShare?.({ files: [file] })) return await navigator.share({ files: [file], text });
    } catch (error) {
      // Somebody has thought better of it. Anything else is a browser that cannot do what it says.
      if ((error as Error).name === "AbortError") return;
    }
    const link = Object.assign(document.createElement("a"), { href: URL.createObjectURL(file), download: file.name });
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
    const isCopied = await navigator.clipboard?.writeText(text).then(() => true, () => false);
    this.label.textContent = isCopied ? "Saved, paste the link" : "Saved, send the file";
  }
}

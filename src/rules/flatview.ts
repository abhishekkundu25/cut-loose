/** Draws the flat world on a canvas, simple and quick, to try the rules by hand. */
import type { GameEvent, MorselId, Spot } from "../contract.ts";
import type { FlatWorld, Lump } from "./flat.ts";
import { lengthFor } from "./players.ts";

export interface FlatPicture {
  /** `events` are those of the world and of the rules. */
  draw(events: readonly GameEvent[], dt: number): void;
}

const TAU = 2 * Math.PI;

export function createFlatPicture(canvas: HTMLCanvasElement, world: FlatWorld): FlatPicture {
  const pen = canvas.getContext("2d", { alpha: false })!, stars = Array.from({ length: 160 }, (_, i) => ({ x: (i * 0.618034) % 1, y: (i * 0.754878) % 1, bright: 0.15 + 0.5 * ((i * 0.569) % 1) }));
  /** Where the middle of the jelly was, the flash of the last cut, and how much the hole still glows from what it ate. */
  let wake: Spot[] = [], flash: { from: Spot; to: Spot; age: number } | null = null, glow = 0, blade: Spot[] = [];
  /** How near the next hole has come, and what a cut has to give up to get there, while one can. The guests in the sky. */
  let comes = 0, way: { readonly least: number; readonly most: number } | null = null;
  const guests = new Map<MorselId, string>();

  const scale = () => canvas.width / (2 * world.half.x), px = ({ x, y }: Spot): [number, number] => [canvas.width / 2 + x * scale(), canvas.height / 2 - y * scale()];

  /** All that holds together, as thick round lines, which gives its true outline. */
  function lump({ x, links, skin }: Lump, colour: string): void {
    pen.beginPath();
    for (let k = 0; k < links.length; k += 2) {
      const a = links[k]!, b = links[k + 1]!;
      pen.moveTo(...px({ x: x[a]!, y: x[a + 1]! }));
      pen.lineTo(...px({ x: x[b]!, y: x[b + 1]! }));
    }
    pen.strokeStyle = colour;
    pen.lineWidth = 2 * skin * scale();
    pen.stroke();
  }
  function dot(at: Spot, size: number, colour: string): void {
    pen.beginPath();
    pen.arc(...px(at), size * scale(), 0, TAU);
    pen.fillStyle = colour;
    pen.fill();
  }
  function line(from: Spot, to: Spot, wide: number, colour: string): void {
    pen.beginPath();
    pen.moveTo(...px(from));
    pen.lineTo(...px(to));
    pen.strokeStyle = colour;
    pen.lineWidth = wide * scale();
    pen.stroke();
  }

  function hear(events: readonly GameEvent[]): void {
    for (const event of events) {
      if (event.kind === "launched") wake = [];
      else if (event.kind === "cut") flash = { from: event.from, to: event.to, age: 0 };
      else if (event.kind === "fed" || event.kind === "swallowed") glow = 1;
      else if (event.kind === "escape") [comes, way] = [event.comes ?? 0, event.near === 1 ? event : null];
      else if (event.kind === "guest") guests.set(event.id, event.what === "comet" ? "#8fd3ff" : "#fff");
      else if (event.kind === "blade") blade.push(event.at);
      else if (event.kind === "stroke") blade = event.phase === "start" ? [event.at] : [];
    }
  }

  return {
    draw(events, dt) {
      const { width, height } = canvas, { flight, hole: { rim }, jelly, tails, morsels, aim, half } = world;
      hear(events);
      pen.lineCap = pen.lineJoin = "round";
      pen.fillStyle = "#05060c";
      pen.fillRect(0, 0, width, height);
      for (const { x, y, bright } of stars) {
        pen.fillStyle = `rgb(200 215 255 / ${bright})`;
        pen.fillRect(x * width, y * height, 0.03 * scale(), 0.03 * scale());
      }
      for (const { id, at, size } of morsels) dot(at, size, guests.get(id) ?? "#ffc45c");
      // The next one, which gets larger as it comes nearer.
      const next = { x: 0.82 * half.x, y: -0.82 * half.y }, large = 0.08 + 0.3 * comes;
      dot(next, 1.25 * large, way ? "#ffd76a" : "#6f8cff");
      dot(next, large, "#000");
      if (flight) wake = [...wake, flight.at].slice(-70);
      wake.slice(1).forEach((spot, i) => line(wake[i]!, spot, 0.05, `rgb(150 255 190 / ${(0.35 * i) / wake.length})`));
      for (const tail of tails) lump(tail, "#ff9a5c");
      if (jelly) lump(jelly, "#8dffb4");
      if (flight && way) {
        // A cut in the gold gets away.
        const { at, tip } = flight, x = at.x - tip.x, y = at.y - tip.y, long = Math.hypot(x, y), [near, far] = [lengthFor(way.least), lengthFor(way.most)], side = 0.45 / long, middle = { x: tip.x + (near + far) * x, y: tip.y + (near + far) * y };
        pen.lineCap = "butt";
        line({ x: middle.x - side * y, y: middle.y + side * x }, { x: middle.x + side * y, y: middle.y - side * x }, Math.max(0.04, 2 * (far - near) * long), "rgb(255 205 80 / 0.85)");
        pen.lineCap = "round";
      }
      // The hole hides what has gone in. Its ring gets hot as the tip comes near.
      const near = flight ? Math.max(0, 1 - flight.gap / 0.8) : 0;
      dot({ x: 0, y: 0 }, rim, "#000");
      pen.beginPath();
      pen.arc(...px({ x: 0, y: 0 }), rim * scale(), 0, TAU);
      pen.strokeStyle = `rgb(255 ${Math.round(220 - 130 * near)} ${Math.round(150 - 90 * near)})`;
      pen.lineWidth = (0.03 + 0.05 * near + 0.12 * glow) * scale();
      pen.stroke();
      glow = Math.max(0, glow - 3 * dt);
      blade.slice(1).forEach((spot, i) => line(blade[i]!, spot, 0.03, "rgb(255 255 255 / 0.5)"));
      if (aim) line(aim.from, aim.to, 0.04, "#fff");
      if (flash) {
        line(flash.from, flash.to, 0.1 * (1 - flash.age / 0.2), "#fff");
        if ((flash.age += dt) > 0.2) flash = null;
      }
      // One that is out of the picture shows at the edge where it is.
      if (flight && (Math.abs(flight.at.x) > half.x || Math.abs(flight.at.y) > half.y)) {
        const back = Math.min((half.x - 0.2) / Math.abs(flight.at.x), (half.y - 0.2) / Math.abs(flight.at.y));
        dot({ x: flight.at.x * back, y: flight.at.y * back }, 0.12, "#8dffb4");
      }
    },
  };
}

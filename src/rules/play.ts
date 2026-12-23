/**
 * The rules without jelly, to be tried by hand. A swipe across the jelly cuts, and a touch, a click or the space bar begins
 * anew. `?phone` makes the picture narrow, `?seed=7` chooses a run, `?day` is the run of today, and `?bot=good` lets a player made
 * of code play, with `&gap=0.1` for how much it dares.
 */
import type { GameEvent, Spot } from "../contract.ts";
import { createFlatWorld } from "./flat.ts";
import { createFlatPicture } from "./flatview.ts";
import { createPlayer, HANDS, type Player, type Skill } from "./players.ts";
import { random } from "./random.ts";
import { createRules } from "./rules.ts";

const STORE = "cut-loose-flat", asked = new URLSearchParams(location.search), isPhone = asked.has("phone"), skill = asked.get("bot") as Skill | null;
/** The nearest edge of the picture is so many metres away from the hole, as in the real world. */
const NEAREST = 4.5;
/** What to do next, by what has ended the run. */
const NEXT = { late: "Cut before the tip touches the ring", small: "Eat before you cut again: wait longer, and it flies higher", far: "Cut off less when it is that low" } as const;
/** What the next hole asks for. */
const HERE = { hungrier: "Cut sooner here", around: "Follow it the other way", fewer: "Eat everything", faster: "Be quicker here" } as const;

const canvas = document.querySelector<HTMLCanvasElement>("#picture")!, pen = canvas.getContext("2d")!;
const world = createFlatWorld({ x: 1, y: 1 }), picture = createFlatPicture(canvas, world);
const rules = createRules({ read: () => localStorage.getItem(STORE), write: (text) => localStorage.setItem(STORE, text) });

let wide = 0, high = 0, dense = 1, scale = 1;
function fit(): void {
  [dense, high] = [Math.min(2, devicePixelRatio), innerHeight];
  wide = isPhone ? Math.min(innerWidth, 0.462 * high) : innerWidth;
  scale = Math.min(wide, high) / (2 * NEAREST);
  Object.assign(canvas.style, { width: `${wide}px`, height: `${high}px` });
  [canvas.width, canvas.height] = [wide * dense, high * dense];
  world.half = { x: wide / (2 * scale), y: high / (2 * scale) };
}
addEventListener("resize", fit);
fit();

let heard: readonly GameEvent[] = [], bot: Player | null = null, laps = 0, said = "", over = -1;
/** Laps around the holes before this one, and how many those are. */
let base = 0, holes = 0;
function begin(): void {
  const seed = Number(asked.get("seed") ?? Math.floor(Math.random() * 1e9));
  rules.start(seed, world.half, asked.has("day") ? { day: new Date().toISOString().slice(0, 10) } : {});
  [laps, base, holes, said, over, heard] = [0, 0, 0, "", -1, []];
  if (skill) bot = createPlayer(HANDS[isPhone ? "thumb" : "mouse"][skill], { by: "gap", at: Number(asked.get("gap") ?? 0.3), takes: 0.3, small: 0.4, free: 0.1 }, random(seed, 7));
}

const spotOf = ({ clientX, clientY }: PointerEvent): Spot => {
  const { left, top } = canvas.getBoundingClientRect();
  return { x: (clientX - left - wide / 2) / scale, y: (high / 2 - clientY + top) / scale };
};
let isDown = false;
canvas.addEventListener("pointerdown", (event) => {
  // The hand that has just cut may still be moving.
  if (over >= 0) return void (over > 0.25 && begin());
  canvas.setPointerCapture(event.pointerId);
  isDown = true;
  world.stroke("start", spotOf(event));
});
canvas.addEventListener("pointermove", (event) => {
  if (isDown) for (const step of event.getCoalescedEvents?.() ?? [event]) world.stroke("move", spotOf(step));
});
for (const kind of ["pointerup", "pointercancel"] as const) {
  canvas.addEventListener(kind, (event) => {
    if (isDown) world.stroke("end", spotOf(event));
    isDown = false;
  });
}
addEventListener("keydown", ({ key }) => {
  if (key === " " && over > 0.25) begin();
});

function write(text: string, y: number, size: number, colour: string, weight = 500): void {
  pen.font = `${weight} ${size * dense}px ui-rounded, system-ui`;
  pen.fillStyle = colour;
  pen.fillText(text, (wide / 2) * dense, y * dense, 0.94 * wide * dense);
}

function show(events: readonly GameEvent[]): void {
  for (const event of events) {
    if (event.kind === "lap") laps = base + event.laps;
    else if (event.kind === "escaped") [holes, said] = [event.holes, "Away"];
    else if (event.kind === "arrived") [base, said] = [event.laps, HERE[event.change]];
    else if (event.kind === "past" && event.outer) said = "Cut on the side of the hole";
    else if (event.kind === "cut") said = "";
    else if (event.kind === "run" && event.phase === "over") [over, said] = [0, NEXT[event.why ?? "late"]];
  }
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  write(String(laps), high / 2, 0.7 * scale, "#fff", 600);
  write(holes > 0 ? `hole ${holes + 1}` : `best ${rules.memory.laps}`, high / 2 + 0.45 * scale, 0.22 * scale, "#9aa5c4");
  // Below all that flies, if there is room.
  const foot = Math.min(high - 58, high / 2 + 1.12 * NEAREST * scale);
  if (said) write(said, foot, 19, "#ffe2b0");
  if (over >= 0) write("Tap to go again", foot + 28, 15, "#9aa5c4");
}

let last = performance.now();
function frame(now: number): void {
  // A tab that was away goes on where it was.
  const dt = Math.min(1 / 30, Math.max(0, (now - last) / 1000));
  last = now;
  bot?.play(world, dt);
  heard = world.step(dt);
  const { commands, events } = rules.step(dt, heard, world.flight);
  bot?.hear(events);
  const all = [...heard, ...events];
  for (const command of commands) world.do(command);
  if (over >= 0) over += dt;
  if (bot && over > 2) begin();
  picture.draw(all, dt);
  show(all);
  requestAnimationFrame(frame);
}
begin();
requestAnimationFrame(frame);

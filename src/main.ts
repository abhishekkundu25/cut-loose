/** Joins world, rules, picture, page and sound. */
import type { GameEvent, Spot } from "./contract.ts";
import { dealer } from "./page/dealer.ts";
import { Fingers } from "./page/fingers.ts";
import { createPage } from "./page/index.ts";
import { addMute } from "./page/mute.ts";
import { keepStill } from "./page/phone.ts";
import type { Hand } from "./page/words.ts";
import { createPicture } from "./picture/index.ts";
import { FLAVOURS } from "./render/index.ts";
import { createRules } from "./rules/rules.ts";
import { createSound } from "./sound/index.ts";
import { openWorld } from "./world/index.ts";

const RECORDS = "cut-loose.records";
/** Remembers that somebody has made a good cut here, and need not be told how. */
const KNOWS = "cut-loose.knows";
/** Remembers that somebody wants it quiet. */
const MUTED = "cut-loose.muted";
/** A frame that took longer than this makes the game slower. */
const LONGEST = 1 / 30;
/** Seconds after the end of a run in which a touch does nothing, because the hand that has just cut may still be moving. */
const DEAF = 0.25;
/** What flies far out flies into the depth and stays in the picture, so one sees well so many times as far as that is wide. */
const SIGHT = 2;

const canvas = document.querySelector<HTMLCanvasElement>("#scene")!, ui = document.querySelector<HTMLElement>("#ui")!, asked = new URLSearchParams(location.search);
// Before the world, since its instruments take a while, and opening a device during the first swipe would hold that up.
const sound = createSound(), wasMuted = stored(() => localStorage.getItem(MUTED)) === "yes";
sound.setMuted(wasMuted);
addMute(ui, wasMuted, (isMuted) => {
  sound.setMuted(isMuted);
  stored(() => localStorage.setItem(MUTED, isMuted ? "yes" : "no"));
  // One hears at once that it is on again.
  if (!isMuted) sound.button();
});
// With ?flat it is the world without jelly, which is quick and always the same.
const { world, stage, started } = asked.has("flat") ? (await import("./picture/flat.ts")).openFlat(canvas) : openWorld(canvas);
const picture = createPicture(stage, world), rules = createRules({ read: () => stored(() => localStorage.getItem(RECORDS)), write: (text) => stored(() => localStorage.setItem(RECORDS, text)) });
let hand: Hand = matchMedia("(pointer: coarse)").matches ? "finger" : "mouse";
const page = createPage(ui, () => hand, () => picture.shows);
picture.shows = !stored(() => localStorage.getItem(KNOWS));
picture.still = matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Storage can be missing, full or forbidden. Then the best is only known until the page is closed. */
function stored<T>(use: () => T): T | null {
  try {
    return use();
  } catch {
    return null;
  }
}

/** Another jelly for each run, unless the rules name one. */
const nextFlavour = dealer(FLAVOURS);

/** Seconds since the run at hand has ended. Below 0 while there is one. */
let over = -1;
function begin(): void {
  over = -1;
  rules.start(Math.floor(Math.random() * 1e9), { x: SIGHT * world.half.x, y: SIGHT * world.half.y });
}

/** Lets everything go on by so many seconds. The last picture was `gap` seconds ago, which can be longer. */
function advance(real: number, gap = real): void {
  const happened = world.step(real * picture.pace), { commands, events: told } = rules.step(real, happened, world.flight), events: readonly GameEvent[] = [...happened, ...told];
  for (const command of commands) {
    if (command.kind !== "launch") {
      world.do(command);
      continue;
    }
    const flavour = FLAVOURS.find(({ id }) => id === command.flavour) ?? nextFlavour();
    world.do({ ...command, flavour: flavour.id });
    picture.flavour = flavour;
    page.paint(flavour.swatch);
  }
  if (over >= 0) over += real;
  for (const event of events) {
    if (event.kind === "run" && event.phase === "over") over = 0;
    else if (event.kind === "cut" && picture.shows) stored(() => localStorage.setItem(KNOWS, "yes"));
  }
  sound.follow(world.flight, real);
  sound.hear(events, real);
  picture.hear(events, real);
  page.hear(events);
  page.look(world.half, world.hole.rim);
  stage.render(real, gap);
}

const spotOf = ({ x, y }: Spot): Spot => ({ x: ((2 * x) / innerWidth - 1) * world.half.x, y: (1 - (2 * y) / innerHeight) * world.half.y });
const fingers = new Fingers((phase, at) => {
  // The finger goes over the picture, and the blade through the jelly, which can be farther away than that.
  const spot = spotOf(at), scale = world.flight ? stage.scaleAt(world.flight.at) : 1;
  world.stroke(phase, { x: spot.x / scale, y: spot.y / scale });
  picture.stroke(phase, spot);
});
canvas.addEventListener("pointerdown", (event) => {
  hand = event.pointerType === "mouse" ? "mouse" : "finger";
  // One touch anywhere, and the next run begins. It does not cut yet.
  if (over >= 0) return void (over > DEAF && begin());
  fingers.down(event);
  try {
    canvas.setPointerCapture(event.pointerId);
  } catch {
    // It is up again already.
  }
});
canvas.addEventListener("pointermove", (event) => {
  // A mouse whose button went up where nobody could see it.
  if (event.pointerType === "mouse" && event.buttons === 0) return fingers.forget(event.pointerId);
  // Safari has them only since 2024, and no browser has them on a page without https.
  const steps = event.getCoalescedEvents?.() ?? [];
  fingers.move(event, steps.length ? steps : [event]);
});
canvas.addEventListener("pointerup", (event) => fingers.up(event));
// Some browsers say that it was at 0, 0 then.
canvas.addEventListener("pointercancel", ({ pointerId }) => fingers.forget(pointerId));
// Whatever is lifted while the page is away is never told.
for (const type of ["blur", "pagehide"]) addEventListener(type, () => fingers.forgetAll());
addEventListener("keydown", ({ key, repeat, target }) => {
  // A button that has the focus is pressed by itself.
  if (!repeat && (key === " " || key === "Enter") && over > DEAF && !(target instanceof HTMLButtonElement)) begin();
});
// No browser plays anything before the first of these, and some stop again.
for (const type of ["pointerdown", "keydown"]) addEventListener(type, () => sound.unlock(), { capture: true });
document.addEventListener("visibilitychange", () => (document.hidden ? sound.pause() : sound.resume()));
keepStill(canvas);

let last = 0;
function frame(now: number): void {
  requestAnimationFrame(frame);
  const gap = last ? (now - last) / 1000 : 1 / 60;
  last = now;
  // Without a GPU nobody sees anything, so nothing goes on.
  if (stage.isAlive) advance(Math.min(LONGEST, gap), gap);
}

/** The first cuts take many times as long as any other, so some are made before anybody looks. */
function rehearse(): void {
  const y = 0.6 * Math.min(world.half.x, world.half.y);
  for (let round = 0; round < 3; round++) {
    world.do({ kind: "launch", distance: y, mass: 1, flavour: "", clockwise: true });
    (["start", "move", "end"] as const).forEach((phase, i) => {
      world.stroke(phase, { x: 1.5 * (i - 1), y: y - 0.1 });
      world.step(1 / 60);
      stage.render(0);
    });
  }
  world.do({ kind: "clear" });
  world.step(0);
}

await started;
rehearse();
begin();
advance(0);
// A script that plays by itself has the clock.
if (asked.has("driven")) Object.assign(window, { world, stage, rules, picture, advance });
else requestAnimationFrame(frame);
const loading = document.querySelector<HTMLElement>("#loading")!;
loading.style.opacity = "0";
setTimeout(() => loading.remove(), 300);

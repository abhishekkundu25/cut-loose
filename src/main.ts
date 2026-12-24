/** Joins world, rules, picture, page and sound. */
import { keepFresh } from "./app/version.ts";
import type { GameEvent, Rules, Spot, Wish } from "./contract.ts";
import { createDemo } from "./page/demo.ts";
import { Fingers } from "./page/fingers.ts";
import { Flow } from "./page/flow.ts";
import { Page } from "./page/index.ts";
import { setCalm } from "./page/motion.ts";
import { Panel } from "./page/panel.ts";
import { keepStill } from "./page/phone.ts";
import { Photo } from "./page/photo.ts";
import { Pulse } from "./page/pulse.ts";
import { readSettings, safely, writeSettings, type Settings } from "./page/settings.ts";
import { Teacher } from "./page/teacher.ts";
import type { Hand, Lesson } from "./page/words.ts";
import { createPicture } from "./picture/index.ts";
import { FLAVOURS } from "./render/index.ts";
import { createRules } from "./rules/rules.ts";
import { TUNING } from "./rules/tuning.ts";
import { createSound } from "./sound/index.ts";
import { openWorld } from "./world/index.ts";

/** Where the browser keeps the records, and what somebody has learned here. */
const RECORDS = "cut-loose.records", KNOWS = "cut-loose.knows";
/** A frame that took longer than this makes the game slower. */
const LONGEST = 1 / 30;
/** What flies far out flies into the depth and stays in the picture, so one sees well so many times as far as that is wide. */
const SIGHT = 2;
/** After a pause the world gets to its speed in so many seconds, so that one can find the jelly first. */
const EASES = 1.1;
/** Milliseconds that a sound device has to wake up. */
const PATIENT = 1000;
/** Seconds until the hand on the title begins again after its end, and how far out its jelly comes in. */
const AGAIN = 2.2, SHOW = { first: 2.2, from: 2.2, to: 2.35 };

const canvas = document.querySelector<HTMLCanvasElement>("#scene")!, ui = document.querySelector<HTMLElement>("#ui")!, asked = new URLSearchParams(location.search);
const keep = safely(() => localStorage), settings = readSettings(keep, matchMedia("(prefers-reduced-motion: reduce)").matches);
// Before the world, since its instruments take a while, and opening a device during the first swipe would hold that up.
const sound = createSound();
// With ?flat it is the world without jelly, which is quick and always the same.
const { world, stage, started } = asked.has("flat") ? (await import("./picture/flat.ts")).openFlat(canvas) : openWorld(canvas);
const picture = createPicture(stage, world), pulse = new Pulse();
const game: Rules = createRules({ read: () => keep.read(RECORDS), write: (text) => keep.write(RECORDS, text) });
/**
 * What plays behind the title has rules of its own, or it would leave records. Its jelly comes in near the hole, so that one sees
 * a cut at once. That also makes the browser compile what a cut needs before somebody waits for it.
 */
const show: Rules = createRules(undefined, { ...TUNING, distance: SHOW }), demo = createDemo(world, stroke);
const teacher = new Teacher(new Set((keep.read(KNOWS) ?? "").split(",").filter(Boolean) as Lesson[]));
let hand: Hand = matchMedia("(pointer: coarse)").matches ? "finger" : "mouse", flavour: string | null = null;

const page = new Page(ui, () => hand, { play: begin, menu: halt, twist: (day) => game.twist?.(day) });
const panel = new Panel(document.body, settings, { onChange: apply, onPress: () => sound.button(), onClose: goOn });
const flow = new Flow((phase) => page.show(phase, game.memory, flavour));
/** It shows the jelly and the hole that it has to do with, but on the way to the next one above all the jelly. */
const photo = new Photo(ui, canvas, () => {
  const { mood, half } = stage, isAway = flow.phase === "escaped", hole = isAway ? mood.far.at : mood.hole.at, jelly = world.flight ? stage.jellyAt(world.flight.at) : hole, much = isAway ? 0.2 : 0.5;
  return { at: { x: jelly.x + much * (hole.x - jelly.x), y: jelly.y + much * (hole.y - jelly.y) }, half };
});

function apply({ music, effects, muted, calm }: Settings): void {
  sound.setMusic(music);
  sound.setEffects(effects);
  sound.setMuted(muted);
  setCalm(calm);
  picture.still = calm;
  writeSettings(keep, settings);
}
apply(settings);

const sight = (): Spot => ({ x: SIGHT * world.half.x, y: SIGHT * world.half.y }), seed = (): number => Math.floor(Math.random() * 1e9);
function begin(wish: Wish = {}): void {
  picture.sweepName();
  game.start(seed(), sight(), wish);
  flow.begin();
}

/** Real seconds since the hand on the title has failed, and how far the world is back to its speed after a pause, 0 to 1. */
let failed = 0, eased = 1;

/** Lets everything go on by so many seconds. The last picture was `gap` seconds ago, which can be longer. */
function advance(real: number, gap = real): void {
  const isTitle = flow.phase === "title", rules = isTitle ? show : game;
  if (isTitle) {
    demo.play(real);
    if (failed > 0 && (failed += real) > AGAIN) (failed = 0), show.start(seed(), sight());
  }
  eased = Math.min(1, eased + real / EASES);
  const happened = world.step(real * picture.pace * eased), { commands, events: told } = rules.step(real, happened, world.flight), events: readonly GameEvent[] = [...happened, ...told];
  for (const command of commands) {
    world.do(command);
    if (command.kind !== "launch") continue;
    flavour = command.flavour;
    picture.flavour = FLAVOURS.find(({ id }) => id === flavour) ?? FLAVOURS[0]!;
  }
  if (isTitle) failed ||= events.some((event) => event.kind === "run" && event.phase === "over") ? real : 0;
  else {
    const knew = teacher.known.size;
    teacher.hear(events, world.flight, real, (id) => stage.sweets.get(-1 - id)?.at ?? null);
    if (teacher.known.size > knew) keep.write(KNOWS, [...teacher.known].join());
    ({ shows: picture.shows, slows: picture.slows } = teacher);
    flow.hear(events, real);
    // It has left the finger behind.
    if (flow.phase !== "flying") fingers.forgetAll();
    page.hear(events, teacher);
    photo.hear(events);
    sound.follow(world.flight, real);
    sound.hear(events, real);
    const buzz = settings.buzz ? pulse.hear(events, real) : null;
    if (buzz) navigator.vibrate?.(buzz);
  }
  picture.hear(events, real);
  page.look(world.half, world.hole.rim);
  stage.render(real, gap);
  photo.look(real);
}

const spotOf = ({ x, y }: Spot): Spot => ({ x: ((2 * x) / innerWidth - 1) * world.half.x, y: (1 - (2 * y) / innerHeight) * world.half.y });
/** The finger goes over the picture, and the blade through the jelly, which can be farther away than that. */
function stroke(phase: "start" | "move" | "end", at: Spot): void {
  const scale = world.flight ? stage.scaleAt(world.flight.at) : 1;
  world.stroke(phase, at);
  picture.stroke(phase, { x: scale * at.x, y: scale * at.y });
}
const fingers = new Fingers((phase, at) => {
  const spot = spotOf(at), scale = world.flight ? stage.scaleAt(world.flight.at) : 1;
  stroke(phase, { x: spot.x / scale, y: spot.y / scale });
});
canvas.addEventListener("pointerdown", (event) => {
  hand = event.pointerType === "mouse" ? "mouse" : "finger";
  // One touch anywhere, and the next run begins. It does not cut yet.
  if (flow.touch === "begin") return begin();
  if (flow.touch === null) return;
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
  // A button that has the focus is pressed by itself, and so is the panel.
  if (repeat || panel.isOpen || target instanceof HTMLButtonElement) return;
  if ((key === " " || key === "Enter") && flow.touch === "begin") begin();
  else if (key === "Escape" || key === "p") halt();
});
// No browser plays anything before the first of these, and some stop again. The sound takes a device that is still silent at the
// next press for a broken one and opens another. But Safari needs a third of a second, and then both of them would run.
let unlocked = -Infinity;
for (const type of ["pointerdown", "keydown"]) {
  addEventListener(type, ({ timeStamp }) => {
    if (timeStamp - unlocked < PATIENT) return;
    unlocked = timeStamp;
    sound.unlock();
  }, { capture: true });
}
/** The settings, and in a run the pause. While they are open nothing goes on, and nothing is heard but what somebody sets there. */
function halt(): void {
  sound.pause();
  panel.open(flow.phase === "flying" || flow.phase === "escaped" ? "Go on" : "Done");
}
// Whoever leaves in the middle of a run comes back to a pause.
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) return panel.isOpen ? undefined : sound.resume();
  if (flow.phase === "flying" || flow.phase === "escaped") halt();
  else sound.pause();
});
function goOn(): void {
  sound.resume();
  eased = 0;
}
keepStill(canvas);

let last = 0;
function frame(now: number): void {
  requestAnimationFrame(frame);
  const gap = last ? (now - last) / 1000 : 1 / 60;
  last = now;
  // Without a GPU nobody sees anything, so nothing goes on.
  if (stage.isAlive && !panel.isOpen) advance(Math.min(LONGEST, gap), gap);
}

await started;
show.start(seed(), sight());
page.show("title", game.memory);
picture.showName();
advance(0);
// A script that plays by itself has the clock.
if (asked.has("driven")) Object.assign(window, { world, stage, rules: game, picture, advance, begin, flow, photo });
else requestAnimationFrame(frame);
const loading = document.querySelector<HTMLElement>("#loading")!;
loading.style.opacity = "0";
setTimeout(() => loading.remove(), 300);
if (import.meta.env.PROD) void keepFresh("./sw.js", () => flow.phase === "flying" || flow.phase === "escaped").catch(() => {});

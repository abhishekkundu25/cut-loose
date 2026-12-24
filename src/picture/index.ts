import * as THREE from "three";
import type { Flight, GameEvent, Listener, Spot, World } from "../contract.ts";
import { FLAVOURS, Light, type Flavour, type Stage } from "../render/index.ts";
import { PAST, STEPS } from "../render/overlay.ts";
import { farFrom, PLACES } from "../render/places.ts";
import { placeOf, shareAt } from "../render/shares.ts";
import { TINTS } from "../render/stage.ts";
import { Drop, Drops } from "./drops.ts";
import * as feel from "./feel.ts";
import { TUNING } from "../rules/tuning.ts";
import { momentAt } from "./passage.ts";
import { Trail } from "./trail.ts";
import { wayOut } from "./way.ts";

type Of<K extends GameEvent["kind"]> = Extract<GameEvent, { kind: K }>;
type Rgb = readonly [number, number, number];

const PALE: Rgb = [1, 0.92, 0.74], GOLD: Rgb = [1, 0.8, 0.42], ICE: Rgb = [0.55, 0.86, 1], WHITE: Rgb = [1, 0.94, 0.98];
/** The light of the blade, to be added up. */
const BLADE = new THREE.Color().setRGB(...PALE, THREE.SRGBColorSpace);
/** How near something gets in `dt` seconds to where it wants to be. */
const nearer = (rate: number, dt: number): number => 1 - Math.exp(-rate * dt);
const part = (x: number, from: number, to: number): number => Math.min(1, Math.max(0, (x - from) / (to - from)));
const smooth = (t: number): number => t * t * (3 - 2 * t);
/** Between -1 and 1. */
const any = (): number => 2 * Math.random() - 1;

/** What the picture needs of the stage and of the world. */
type Canvas = Pick<Stage, "mood" | "overlay" | "half" | "sweets" | "scaleAt" | "jellyAt" | "spread" | "wound" | "bite" | "hide" | "welcome">;
type Sight = Pick<World, "flight" | "hole" | "aim" | "time">;

export interface Picture extends Listener {
  /** Nothing drifts or shakes by itself, for those whom that makes sick. */
  still: boolean;
  /** Whether a line on the jelly shows somebody new where to cut, and whether the world goes slowly, so that there is time for it. */
  shows: boolean;
  slows: boolean;
  /** What the jelly is made of. Its drops and its wake have that colour. */
  flavour: Flavour;
  /** How fast the world may go right now: 1 but for somebody new, when a cut is made, at the last moment, and at the top of a great throw. */
  readonly pace: number;
  /** The name of the game comes, letter by letter, and stands around the hole. */
  showName(): void;
  /** The hole takes the name in, if it is there. */
  sweepName(): void;
  /** The way of the finger in the plane of the picture, at once. Call it before the picture is drawn, and it is in that picture. */
  readonly stroke: (phase: "start" | "move" | "end", at: Spot) => void;
}

/** Turns what happens into light. It only listens. */
export function createPicture(stage: Canvas, world: Sight): Picture {
  return new Show(stage, world);
}

class Show implements Picture {
  still = false;
  shows = false;
  slows = false;
  flavour: Flavour = FLAVOURS[0]!;
  private readonly trail = new Trail();
  private readonly drops = new Drops();
  /** Where the finger came down, for a world that does not know what it is going to cut. */
  private began: Spot = { x: 0, y: 0 };
  /** 0 to 1: how far the world has slowed down for somebody new. */
  private slow = 0;
  /** Real seconds since the last cut, and for how long the world stood still for it. */
  private since = Infinity;
  private held = 0;
  /** Whether it goes up after a cut, how far the world says that it gets, and how great that is, 0 to 1. */
  private isThrown = false;
  private high = 0;
  private great = 0;
  /** 0 to 1: how bright the light around the jelly still is for the top of a great throw. */
  private breath = 0;
  /** 0 to 1: how near the end is, as all of the picture shows it by now. */
  private danger = 0;
  private dare = 0;
  private flare = 0;
  private gulp = 0;
  /** Real seconds since the hole has got the jelly. */
  private lost = Infinity;
  /** Real seconds until what is left of the jelly bursts, since it is too little. */
  private bursts = Infinity;
  /** Real seconds since the jelly has got away, where the next hole was then and how large, and from 1 to 0 how far it is still where that has carried it. */
  private away = Infinity;
  private from = { x: 0, y: 0, rim: 0 };
  private lands = 0;
  /** Whether the name of the game is there, still or on its way into the hole. */
  private name: "none" | "there" | "torn" = "none";
  /** How near it is to getting away, and which part of it a cut has to give up at least and at most for that. */
  private exit: Pick<Of<"escape">, "near" | "least" | "most"> = { near: 0, least: 0, most: 0 };
  /** The part that a cut may give up right now. With more, too little is left. */
  private spare = 1;
  /** 0 to 1: the line of the finger has just turned gold. */
  private snaps = 0;
  /** How near the next hole has come, 0 to 1. Only at 1 can the jelly get there. */
  private comes = 0;
  /** Seconds of the world in a real one. */
  private rate = 1;
  /** Places that one has got to by laps, and by holes. */
  private laps = 0;
  private holes = 0;
  /** Whether there have never been as many laps. */
  private isBest = false;
  /** Whether there is no jelly to be seen any more, and whether the light has gone out for that. */
  private isGone = false;
  private isOver = false;
  /** The jelly as it flew in the last frame, which the world does not know any more when it has cut or lost it. */
  private flown: Flight | null = null;
  /** The time of the world in the last frame. */
  private time = 0;
  /** Parts of drops that are yet to fall. */
  private drips = 0;
  private trails = 0;
  private glow = 0;
  private readonly way = new Float32Array(2 * STEPS);
  private readonly band = new Float32Array(3 * STEPS);
  /** Where each thing to eat was in the last frame, and how fast. */
  private sweets = new Map<number, { readonly x: number; readonly y: number; readonly vx: number; readonly vy: number }>();
  /** What is no plain pearl, and parts of drops that are yet to fall from a comet. */
  private readonly guests = new Map<number, Of<"guest">["what"]>();
  private tails = 0;
  /** The middle of the jelly jumps when it is cut or eats. So far behind that its wake still begins. */
  private lags: Spot = { x: 0, y: 0 };
  /** Where the jelly has been in the picture and how large, the newest first, and how long ago. */
  private readonly been: { x: number; y: number; size: number; age: number }[] = [];
  private readonly wake = new Float32Array(4 * PAST);

  constructor(private readonly stage: Canvas, private readonly world: Sight) {
    stage.mood.far.laps = TUNING.escape.laps;
  }

  /** What the picture has seen the end of does not fly any more, whatever the world says. */
  private get flight(): Flight | null {
    return this.isGone ? null : this.world.flight;
  }

  get pace(): number {
    const { pace, back } = feel.HOLD, cut = pace + (1 - pace) * smooth(part(this.since, this.held, this.held + back)), { flight } = this;
    const ends = flight ? 1 - (1 - feel.DANGER.pace) * smooth(1 - part(flight.left, 0, feel.DANGER.slows)) : 1;
    const breath = flight && this.isThrown ? 1 - (1 - feel.BREATH.pace) * this.great * smooth(part(Math.hypot(flight.at.x, flight.at.y) / this.high, feel.BREATH.from, 1)) : 1;
    return (1 - (1 - feel.SLOWLY.pace) * this.slow) * cut * ends * breath;
  }

  readonly stroke = (phase: "start" | "move" | "end", at: Spot): void => {
    if (phase === "start") {
      this.began = at;
      return this.trail.start(at);
    }
    this.trail.move(at);
    if (phase === "end") this.trail.end();
  };

  showName(): void {
    this.name = "there";
  }

  sweepName(): void {
    if (this.name !== "there") return;
    this.name = "torn";
    // The jelly that was thrown is gone with it.
    this.isThrown = false;
    const { mood: { title: { letters }, meals } } = this.stage;
    // It wears the colours of the letters for a while.
    meals.forEach((meal, i) => {
      const { glow } = FLAVOURS[letters[i % letters.length]!]!;
      [meal.from, meal.age, meal.much] = [1.26 * i, -feel.NAME.reaches - 0.07 * i, 0.5];
      meal.color.setRGB(...glow, THREE.SRGBColorSpace);
    });
  }

  hear(events: readonly GameEvent[], dt: number): void {
    this.stage.overlay.time += dt;
    for (const event of events) this.tell(event);
    // The world begins its time anew sometimes, and never leaps ahead.
    const { time } = this.world, gone = Math.min(0.1, Math.max(0, time - this.time));
    this.time = time;
    const { flown, flight } = this;
    if (flown && flight && events.some(({ kind }) => kind === "cut" || kind === "ate")) this.lags = { x: this.lags.x + flown.at.x + gone * flown.speed.x - flight.at.x, y: this.lags.y + flown.at.y + gone * flown.speed.y - flight.at.y };
    this.go(dt, gone);
    this.flown = this.flight;
  }

  private tell(event: GameEvent): void {
    const { mood } = this.stage;
    if (this.isGone && event.kind !== "launched" && event.kind !== "fed") return;
    switch (event.kind) {
      case "launched":
        this.isThrown = false;
        this.been.length = 0;
        this.drops.clear();
        this.lost = this.bursts = this.since = Infinity;
        this.breath = this.stage.overlay.way = this.comes = 0;
        this.isGone = this.isOver = false;
        mood.torn = 0;
        this.guests.clear();
        mood.lap.x = Math.atan2(event.at.y, event.at.x);
        // But for the letters, which it is just eating.
        if (this.name === "none") for (const meal of mood.meals) meal.age = Infinity;
        // It has been carried here, or it is a new one.
        if (this.away < Infinity) [this.away, this.lands] = [Infinity, 1];
        else {
          this.stage.welcome();
          [this.laps, this.holes, this.lands, this.isBest] = [0, 0, 0, false];
          this.travel();
        }
        return;
      case "cut":
        return this.snap(event);
      case "fed":
        return this.eat(event.at, event.mass);
      case "ate":
        return this.taste(event);
      case "guest": {
        this.guests.set(event.id, event.what);
        const sweet = this.stage.sweets.get(-1 - event.id);
        if (sweet) sweet.what = event.what === "comet" ? 1 : 2;
        return;
      }
      case "top":
        this.isThrown = false;
        this.breath = this.great;
        return;
      case "lap":
        // On its way to the next hole it still goes around the old one, for the world.
        if (this.away < Infinity) return;
        this.flare = Math.max(this.flare, feel.FLARE.lap);
        this.shake({ x: 0, y: 0 }, feel.WAVE.lap);
        mood.lap.w = Math.max(mood.lap.w, feel.LAP.full);
        this.laps++;
        this.travel();
        // The next hole answers, since that has brought it nearer.
        if (this.comes < 1) mood.far.calls = Math.max(mood.far.calls, feel.FAR.lap);
        return;
      case "record":
        this.isBest ||= event.what === "laps";
        return this.crown();
      case "best":
        return this.crown();
      case "escape":
        this.exit = event;
        return this.hail(event.comes ?? 1);
      case "escaped":
        return this.leave(event);
      case "swallowed":
        return this.lose(event);
      case "run":
        // There is a mark around the next hole for each lap that it takes.
        if (event.phase === "ready") mood.far.laps = TUNING.escape.laps / (event.twist === "nearer" ? 2 : 1);
        if (event.phase !== "over") return;
        // The next run begins where they all do.
        mood.next = 0;
        if (this.lost < Infinity) return;
        if (event.why === "far") return this.twinkle();
        this.bursts = feel.END.bursts;
        return;
      case "dare":
        this.dare = event.level;
        this.spare = event.spare ?? 1;
        return;
    }
  }

  /** Where a place of the world is in the picture. */
  private seen(at: Spot): Spot {
    const scale = this.stage.scaleAt(at);
    return { x: scale * at.x, y: scale * at.y };
  }

  /** The colour of a light that comes from the jelly, as the screen shows it. */
  private get color(): Rgb {
    return this.flavour.glow;
  }

  /** The same to be added up. A pale colour is much brighter than a red one, and would burn out where that glows. */
  private get light(): THREE.Color {
    const light = new THREE.Color().setRGB(...this.color, THREE.SRGBColorSpace), { r, g, b } = light;
    return light.multiplyScalar(Math.min(1, 0.36 / (0.21 * r + 0.72 * g + 0.07 * b)));
  }

  /** The colour of one of its drops. */
  private get juice(): Rgb {
    const { juice } = this.flavour;
    return juice[Math.floor(Math.random() * juice.length)]!;
  }

  private snap({ at, from, to, tail, mass, stretch, gap, left, speed, high }: Of<"cut">): void {
    const { overlay, mood } = this.stage, dx = to.x - from.x, dy = to.y - from.y, close = 1 - part(left, 0.05, feel.CLOSE);
    this.since = 0;
    this.held = feel.HOLD.lasts + (feel.HOLD.close - feel.HOLD.lasts) * close;
    this.high = high;
    this.great = smooth(part(high, feel.GREAT.from, feel.GREAT.to));
    // What is too little bursts, and no light may promise a throw of that.
    this.isThrown = mass >= feel.LEAVES.mass;
    this.stage.wound(from, to, feel.BACK.least + (feel.BACK.most - feel.BACK.least) * part(stretch, 1, 2.2), this.light);
    this.shake(at, (feel.WAVE.least + (feel.WAVE.most - feel.WAVE.least) * Math.min(1, 2 * tail)) * (1 + close));
    mood.stretch = Math.max(this.great, 0.6 * close);
    overlay.add({ kind: Light.Flash, x: from.x - 0.22 * dx, y: from.y - 0.22 * dy, dx: 1.44 * dx, dy: 1.44 * dy, size: 0.09 + 0.09 * close, life: 0.17 + 0.1 * close, color: PALE });
    overlay.add({ kind: Light.Glow, ...at, size: 0.9 + 0.9 * close, life: 0.2 + 0.15 * close, color: this.color, power: 0.4 + 0.4 * close });
    this.lampAt(1, at, this.light, 0.7 + 0.8 * close);
    // When the hole has hold of the tail already, there is no event for that.
    if (gap === 0) this.eat({ x: (at.x * this.world.hole.rim) / Math.hypot(at.x, at.y), y: (at.y * this.world.hole.rim) / Math.hypot(at.x, at.y) }, (mass * tail) / (1 - tail));
    this.bleed(from, to, tail * (1 + 0.6 * close), speed);
  }

  /**
   * What comes out of a wound flies on as fast as the jelly was there. Beads part from it to both sides, and sparks fly off where
   * the blade comes out, the way that it goes.
   */
  private bleed(from: Spot, to: Spot, much: number, speed: number): void {
    const { flown, drops } = this, { beads, more, sparks, parts } = feel.WOUND;
    if (!flown) return;
    const dx = to.x - from.x, dy = to.y - from.y, way = Math.atan2(dy, dx), ahead = Math.min(10, Math.max(4, speed)), many = Math.round(beads + more * much);
    const add = (kind: (typeof Drop)[keyof typeof Drop], t: number, angle: number, fast: number, size: number, life: number, color: Rgb): void => {
      const at = { x: from.x + t * dx, y: from.y + t * dy }, v = this.carry(flown, at.x, at.y);
      drops.add({ kind, at, speed: { x: v.x + fast * Math.cos(angle), y: v.y + fast * Math.sin(angle) }, size, life, color, own: 1 });
    };
    for (let i = 0; i < many; i++) add(Drop.Bead, Math.random(), way + (i % 2 ? 1 : -1) * (Math.PI / 2 - 0.9 * Math.random()), parts * Math.random() ** 1.3, 0.009 + 0.042 * Math.random() ** 3, 1.8 + 3.4 * Math.random(), this.juice);
    for (let i = 0; i < sparks * (1 + 2 * much); i++) add(Drop.Spark, 1 - 0.7 * Math.random() ** 2, way + 0.9 * any(), ahead * (0.2 + 0.45 * Math.random()), 0.008 + 0.008 * Math.random(), 0.3 + 0.8 * Math.random(), i % 2 ? PALE : this.juice);
  }

  /** How fast the jelly is at one of its places, since it turns around the hole as a whole. */
  private carry({ at, speed }: Flight, x: number, y: number): Spot {
    const r = at.x * at.x + at.y * at.y, turn = (at.x * speed.y - at.y * speed.x) / r, out = (at.x * speed.x + at.y * speed.y) / r;
    return { x: out * x - turn * y, y: out * y + turn * x };
  }

  /** The hole gets something. It winds that up, and wears the colour of it for a while. */
  private feed(at: Spot, much: number): void {
    const { meals } = this.stage.mood, oldest = meals.reduce((a, b) => (b.age > a.age ? b : a));
    [oldest.from, oldest.age, oldest.much] = [Math.atan2(at.y, at.x), 0, much];
    // One of its own colours each time. A dark one would only look like a gap.
    const bright = this.flavour.juice.filter((color) => Math.max(...color) > 0.5);
    oldest.color.setRGB(...bright[Math.floor(Math.random() * bright.length)]!, THREE.SRGBColorSpace);
  }

  /** The hole has eaten a part of the jelly. It shines, space shakes, and something splashes up that falls back in on its way around. */
  private eat(at: Spot, mass: number): void {
    const { drops, world: { hole: { pull } }, stage: { mood: { way } } } = this, r = Math.hypot(at.x, at.y) || 1, fast = Math.sqrt(pull / r) * way;
    this.feed(at, Math.min(1, 1.5 * Math.sqrt(mass)));
    this.flare = Math.max(this.flare, feel.FLARE.fed * Math.sqrt(mass));
    this.gulp = Math.max(this.gulp, feel.GULP.fed);
    this.shake({ x: 0, y: 0 }, feel.WAVE.fed * Math.sqrt(mass));
    for (let i = 0; i < 10 + 34 * mass; i++) {
      const up = 1 + 2.6 * Math.random(), on = fast * (0.55 + 0.6 * Math.random()), x = at.x / r, y = at.y / r;
      drops.add({ kind: i % 3 ? Drop.Spark : Drop.Bead, at: { x: 1.03 * at.x, y: 1.03 * at.y }, speed: { x: up * x - on * y, y: up * y + on * x }, size: 0.010 + 0.016 * Math.random(), life: 0.5 + 0.8 * Math.random(), color: i % 2 ? this.juice : GOLD });
    }
  }

  /** The jelly has eaten something. That bursts into light, which runs into the jelly. */
  private taste({ at, id }: Of<"ate">): void {
    const guest = this.guests.get(id), color = guest === "comet" ? ICE : guest ? WHITE : GOLD;
    this.guests.delete(id);
    const { flown, drops, stage: { overlay } } = this, { bulges, drops: many } = feel.BITE;
    if (!flown) return;
    const v = this.carry(flown, at.x, at.y), inward = Math.atan2(flown.at.y - at.y, flown.at.x - at.x), seen = this.seen(at);
    this.stage.bite(at, bulges, new THREE.Color().setRGB(...color, THREE.SRGBColorSpace));
    overlay.add({ kind: Light.Glow, ...seen, size: guest ? 1.1 : 0.55, life: guest ? 0.3 : 0.15, color, power: 1 });
    for (let i = 0; i < (guest ? 2 * many : many); i++) {
      // Most of it goes into the jelly, and the rest flies off.
      const isIn = i % 4 > 0, angle = isIn ? inward + 0.8 * any() : 6.283 * Math.random(), fast = isIn ? 2.5 + 3 * Math.random() : 0.8 + 2 * Math.random();
      drops.add({ kind: Drop.Spark, at: { x: at.x + 0.12 * any(), y: at.y + 0.12 * any() }, speed: { x: v.x + fast * Math.cos(angle), y: v.y + fast * Math.sin(angle) }, size: 0.010 + 0.010 * Math.random(), life: isIn ? 0.16 + 0.12 * Math.random() : 0.3 + 0.4 * Math.random(), color: i % 3 ? color : PALE, own: 1 });
    }
  }

  /** The hole has the jelly. It draws it out into a thread, winds that up, and then comes the flash. */
  private lose({ at }: Of<"swallowed">): void {
    this.isThrown = false;
    this.lost = 0;
    this.gulp = feel.GULP.end;
    this.feed(this.flown?.tip ?? at, 1);
  }

  private end(dt: number): void {
    const { stage: { mood }, flight } = this, { grips, winds } = feel.END;
    this.bursts -= dt;
    if (this.bursts <= 0 && flight && !this.isGone) return this.burst(flight);
    this.lost += dt;
    if (this.lost === Infinity) return;
    mood.torn = Math.min(1, this.lost / grips);
    if (this.isOver) return;
    this.flare = Math.max(this.flare, 1.4 * part(this.lost, 0, winds));
    if (this.lost < winds) return;
    this.isOver = true;
    mood.flash = 1;
    this.flare = feel.FLARE.end;
    this.shake({ x: 0, y: 0 }, feel.WAVE.fed);
    this.spray(90, (i) => (i % 3 ? this.juice : PALE));
  }

  /** The rim throws something out all around, which goes around once more and falls back. */
  private spray(many: number, colorOf: (i: number) => Rgb): void {
    const { hole } = this.world, fast = Math.sqrt(hole.pull / hole.rim) * this.stage.mood.way;
    for (let i = 0; i < many; i++) {
      const angle = 6.283 * Math.random(), x = Math.cos(angle), y = Math.sin(angle), on = fast * (0.8 + 0.45 * Math.random()), out = 1.5 + 4.5 * Math.random();
      this.drops.add({ kind: i % 4 ? Drop.Spark : Drop.Bead, at: { x: 1.05 * hole.rim * x, y: 1.05 * hole.rim * y }, speed: { x: out * x - on * y, y: out * y + on * x }, size: 0.010 + 0.022 * Math.random() ** 2, life: 0.7 + 1.6 * Math.random(), color: colorOf(i) });
    }
  }

  /** It has never been as good. The hole wears a crown for that. */
  private crown(): void {
    const { lap } = this.stage.mood;
    if (lap.w >= feel.LAP.best) return;
    lap.w = feel.LAP.best;
    this.flare = Math.max(this.flare, feel.FLARE.best);
    this.shake({ x: 0, y: 0 }, feel.WAVE.best);
    this.spray(70, (i) => (i % 3 ? GOLD : PALE));
  }

  /** So little cannot hold together. It bursts, and its drops go where they have to. What was cut off does the same, or it would look as if the jelly still flew. */
  private burst(flight: Flight): void {
    const { at } = flight, size = this.wide;
    this.shake(at, feel.WAVE.most);
    for (const from of [at, ...this.vanish()]) {
      for (let i = 0; i < 110; i++) {
        const angle = 6.283 * Math.random(), far = Math.sqrt(Math.random()), x = Math.cos(angle), y = Math.sin(angle), place = { x: from.x + size * far * x, y: from.y + size * far * y }, v = this.carry(flight, place.x, place.y), fast = 0.4 + 2.8 * far * Math.random();
        this.drops.add({ kind: i % 3 ? Drop.Bead : Drop.Spark, at: place, speed: { x: v.x + fast * x, y: v.y + fast * y }, size: 0.012 + 0.05 * Math.random() ** 2.5, life: 1.2 + 2.6 * Math.random(), color: i % 9 ? this.juice : PALE, own: 1 });
      }
      this.stage.overlay.add({ kind: Light.Glow, ...this.seen(from), size: 1.3, life: 0.3, color: this.color, power: 0.9 });
    }
  }

  /** It is so far away that one last light is all that one sees of it. */
  private twinkle(): void {
    const { flight } = this, { overlay } = this.stage;
    if (!flight) return;
    const at = this.seen(flight.at);
    for (const [dx, dy] of [[1, 0], [0, 1]] as const) overlay.add({ kind: Light.Flash, x: at.x - 0.45 * dx, y: at.y - 0.45 * dy, dx: 0.9 * dx, dy: 0.9 * dy, size: 0.05, life: 0.55, color: this.color });
    overlay.add({ kind: Light.Glow, ...at, size: 0.7, life: 0.6, color: this.color, power: 0.8 });
    this.vanish();
  }

  /** Returns where what was cut off has been. */
  private vanish(): readonly Spot[] {
    this.isGone = this.isOver = true;
    this.isThrown = false;
    return this.stage.hide();
  }

  /** The next hole comes nearer. When it is near enough, all of space feels it. */
  private hail(comes: number): void {
    const { overlay, mood: { far } } = this.stage, isNews = this.comes < 1 && comes >= 1 && this.flight !== null;
    this.comes = comes;
    if (!isNews) return;
    far.hails = far.calls = 1;
    overlay.add({ kind: Light.Glow, x: far.at.x, y: far.at.y, size: 1.9, life: 0.8, color: GOLD, power: 0.8 });
    this.shake(far.at, feel.WAVE.best);
  }

  /** Every few laps one gets to another place, and with each hole. It spreads out from there. */
  private travel(): void {
    const { mood } = this.stage, place = (Math.floor(this.laps / feel.TRAVELS) + this.holes) % PLACES;
    if (place !== mood.place && this.laps > 0) this.shake({ x: 0, y: 0 }, feel.WAVE.fed);
    mood.place = place;
    mood.next = (place + 1) % PLACES;
  }

  /** It gets away, and nothing can hold it any more. */
  private leave({ at, holes }: Of<"escaped">): void {
    const { stage: { mood: { far } }, flown, drops } = this;
    this.away = 0;
    this.from = { x: far.at.x, y: far.at.y, rim: far.rim };
    this.holes = holes;
    this.held = feel.HOLD.free;
    this.isThrown = false;
    this.shake(at, feel.WAVE.free);
    if (!flown) return;
    for (let i = 0; i < feel.PASSAGE.sparks; i++) {
      const angle = 6.283 * Math.random(), x = Math.cos(angle), y = Math.sin(angle), v = this.carry(flown, at.x, at.y), fast = 1 + 6 * Math.random();
      drops.add({ kind: Drop.Spark, at: { x: at.x + 0.2 * x, y: at.y + 0.2 * y }, speed: { x: v.x + fast * x, y: v.y + fast * y }, size: 0.010 + 0.012 * Math.random(), life: 0.4 + 0.9 * Math.random(), color: i % 3 ? GOLD : this.juice, own: 1 });
    }
  }

  /** Where the hole, the next one and the jelly are: at rest, or on the way from one hole to the other. */
  private pass(dt: number): void {
    const { stage: { mood, overlay, half, scaleAt }, holes } = this, comes = Math.max(0, this.comes), { hole, far, carried } = mood, { lasts, settles, y } = feel.PASSAGE;
    if (this.away === Infinity) {
      hole.at.set(0, 0);
      [hole.size, hole.tint, far.tint, overlay.rush.w] = [1, holes % TINTS, (holes + 1) % TINTS, 0];
      this.lands = Math.max(0, this.lands - dt / settles);
      carried.much = smooth(this.lands);
      // It stands far out at first, and comes with each lap.
      const { least, most, out, near, follows } = feel.FAR, wanted = farFrom(half), at = out + (near - out) * comes, soon = far.rim === 0 ? 1 : nearer(follows, dt);
      far.at.set(far.at.x + soon * (at * wanted.x - far.at.x), far.at.y + soon * (at * wanted.y - far.at.y));
      far.rim += (least + (most - least) * comes ** 1.4 - far.rim) * nearer(follows, dt);
      far.comes = comes;
      return;
    }
    this.away += dt;
    const lands = { x: 0, y }, now = momentAt(Math.min(1, this.away / lasts), mood.rim, this.from, lands), wasThere = far.rim === 0;
    hole.at.set(now.hole.x, now.hole.y);
    hole.size = now.hole.size;
    far.at.set(now.far.x, now.far.y);
    far.rim = now.far.rim;
    carried.at.set(now.jelly.x, now.jelly.y);
    carried.size = now.jelly.size * (1 + (scaleAt(lands) - 1) * now.jelly.much);
    carried.much = now.jelly.much;
    overlay.rush.set(now.far.x, now.far.y, overlay.rush.z + feel.PASSAGE.rushes * now.speed * dt, this.still ? 0 : now.speed);
    if (!now.isThere) return;
    hole.tint = far.tint;
    if (!wasThere) this.travel();
  }

  /**
   * The way out shows itself when it is there: the next hole calls, and a gate stands where a cut sets the jelly free. A small
   * jelly has a red line in the same way, beyond which a cut leaves too little. The two never meet, since only a large one gets away.
   */
  private call(dt: number): void {
    const { stage: { mood, overlay, scaleAt, spread }, flight, spare, exit: { near, least, most } } = this, { ahead, beyond, from } = feel.GATE, isHere = flight !== null && this.away === Infinity && this.comes >= 1, isOpen = isHere && near >= 1, isSoon = isHere && near > from, { far } = mood;
    // Somebody new has a line to follow, and must not see two.
    const isSmall = flight !== null && !isSoon && !this.shows && this.away === Infinity && spare < feel.SPARE.from && flight.left < feel.SPARE.soon;
    const calls = this.away < Infinity ? 1 - part(this.away, 0.2, 1.2) : isOpen ? 1 : isHere ? feel.FAR.hints * (0.4 + 0.6 * near) : 0;
    far.calls += (calls - far.calls) * nearer(calls > far.calls ? 14 : 5, dt);
    far.hails *= 1 - nearer(feel.FAR.hails, dt);
    // It is gone as soon as it does not hold any more. Only when somebody has gone through it, one sees it for a moment longer.
    overlay.frees += ((isOpen ? 1 : 0) - overlay.frees) * (flight ? nearer(isOpen ? 22 : this.away < Infinity ? 12 : 50, dt) : 1);
    overlay.waits += ((isSoon && !isOpen ? smooth(part(near, from, 0.7)) : 0) - overlay.waits) * nearer(12, dt);
    overlay.limits += ((isSmall ? 1 : 0) - overlay.limits) * nearer(isSmall ? 14 : 30, dt);
    if (!isSoon && !isSmall) return;
    const { at, tip } = flight, long = Math.hypot(at.x - tip.x, at.y - tip.y) || 1, ax = (at.x - tip.x) / long, ay = (at.y - tip.y) / long, along = spread(ax, ay);
    if (!along) return;
    // It opens at its outer end, so until then that is all there is to see of it: a line, but one that knows which way it lies.
    const outer = placeOf(along, isSmall ? spare : most), inner = isOpen ? placeOf(along, least) : outer - 1e-3, start = ax * tip.x + ay * tip.y, scale = scaleAt(at);
    const [a, b] = [inner, outer].map((place) => this.later(flight, { x: tip.x + (place - start) * ax, y: tip.y + (place - start) * ay }, ahead * this.rate)) as [Spot, Spot], long2 = Math.hypot(b.x, b.y) || 1;
    // Its line lies ahead, but it also reaches beyond the jelly where that is still.
    const tx = -b.y / long2, ty = b.x / long2, goes = (b.x - at.x) * tx + (b.y - at.y) * ty, back = -goes / 2;
    overlay.zone.set(scale * (a.x + back * tx), scale * (a.y + back * ty), scale * (b.x + back * tx), scale * (b.y + back * ty));
    overlay.zoneWide = scale * (this.wide + (isSmall ? feel.SPARE.beyond : beyond) + Math.abs(goes) / 2);
    // Against the jelly, which then flies into the blade. The other way a slow finger comes too late.
    overlay.zoneWay = mood.way;
  }

  /** Where one of the places of the jelly will be after some time of the world. It goes around the hole as a whole, and nearer or farther. */
  private later({ at, speed }: Flight, { x, y }: Spot, time: number): Spot {
    const square = at.x * at.x + at.y * at.y, turn = ((at.x * speed.y - at.y * speed.x) / square) * time, out = 1 + ((at.x * speed.x + at.y * speed.y) / square) * time, c = out * Math.cos(turn), s = out * Math.sin(turn);
    return { x: c * x - s * y, y: s * x + c * y };
  }

  /** A wave goes through space and moves the stars by so many metres, unless there still is a stronger one. */
  private shake({ x, y }: Spot, much: number): void {
    const { wave } = this.stage.mood;
    if (much > wave.w) wave.set(x, y, 0, much);
  }

  /** Lets one of the small lights shine that jelly catches. */
  private lampAt(which: number, { x, y }: Spot, color: THREE.Color, power: number): void {
    const lamp = this.stage.mood.glows[which]!;
    lamp.at.set(x, y, 0.7);
    lamp.color.copy(color).multiplyScalar(power);
  }

  /** `dt` is real time, and `gone` that of the world. */
  private go(dt: number, gone: number): void {
    const { stage: { mood, overlay }, trail, world, still, drops, flight } = this, { hole } = world;
    if (dt > 0) this.rate = gone / dt;
    this.since += dt;
    this.slow = Math.min(1, Math.max(0, this.slow + (this.slows ? dt : -dt) / feel.SLOWLY.over));
    mood.clock += dt;
    if (!still) mood.drift.set(feel.DRIFT.far * Math.sin((6.283 * mood.clock) / feel.DRIFT.x), feel.DRIFT.far * Math.sin((6.283 * mood.clock) / feel.DRIFT.y));
    if (flight) mood.way = flight.at.x * flight.speed.y > flight.at.y * flight.speed.x ? 1 : -1;
    // Another jelly can go the other way round, and the disc swings over to that.
    mood.turn += (mood.way - mood.turn) * nearer(feel.LEAN.swings, dt);
    mood.lean.set(feel.LEAN.back, -feel.LEAN.line * mood.turn);
    for (const meal of mood.meals) meal.age += gone;

    this.spell(dt);
    this.pass(dt);
    this.call(dt);
    this.round(dt);
    this.shine(dt);
    this.threaten(dt);
    this.aim(dt);
    this.course(dt, gone);
    this.follow(dt);
    this.smoke(gone);
    this.shed(gone);
    this.end(dt);
    this.flare += feel.FLARE.drop * drops.step(gone, hole);
    if (dt > 0) overlay.streak = (gone / dt) * (1 + 1.6 * mood.stretch);
    if (flight) overlay.flies.copy(flight.speed);
    overlay.setDrops(drops.data, drops.count);
    overlay.setTrail(trail.points, trail.update(dt));
    if (trail.down && trail.tip) this.lampAt(0, trail.tip, BLADE, 0.22);
    else mood.glows[0]!.color.setRGB(0, 0, 0);
    mood.glows[1]!.color.multiplyScalar(1 - nearer(6, dt));
    mood.flash *= 1 - nearer(feel.END.flash, dt);
    mood.stretch *= 1 - nearer(feel.STRETCH, dt);
    mood.wave.z += feel.WAVE.speed * dt;
    mood.wave.w = still ? 0 : mood.wave.w * (1 - nearer(feel.WAVE.over, dt));

    this.flare = Math.min(this.flare * (1 - nearer(feel.FLARE.fades, dt)), feel.FLARE.end);
    this.gulp *= 1 - nearer(feel.GULP.fades, dt);
    this.stakes += (this.dare - this.stakes) * nearer(feel.DARE.follows, dt);
    mood.rim = hole.rim;
    const beat = Math.max(0, Math.sin(6.283 * feel.DARE.beats * mood.clock)) ** 3;
    mood.flare = 1 + feel.DARE.flare * this.stakes * (1 - this.danger) + 0.7 * this.danger * beat + this.flare;
    mood.bend = still ? 1 : 1 + this.gulp;
    const dark = this.isOver ? feel.GLOOM.deep : 0;
    mood.gloom += (dark - mood.gloom) * nearer(dark > mood.gloom ? feel.GLOOM.falls : feel.GLOOM.comes, dt);
  }

  /** The name of the game around the hole. */
  private spell(dt: number): void {
    const { title } = this.stage.mood, { reaches, gone } = feel.NAME;
    if (this.name === "none") return;
    title.since += dt;
    if (this.name === "there") return;
    const was = title.torn;
    title.torn += dt;
    if (was < reaches && title.torn >= reaches) {
      this.flare = Math.max(this.flare, feel.FLARE.best);
      this.gulp = feel.GULP.end;
      this.shake({ x: 0, y: 0 }, feel.WAVE.fed);
      this.spray(60, (i) => FLAVOURS[title.letters[i % title.letters.length]!]!.glow);
    }
    if (title.torn > gone) [this.name, title.since, title.torn] = ["none", 0, 0];
  }

  /** The ring in the hole that shows how much of a lap is done. It is golden when there have never been as many. */
  private round(dt: number): void {
    const { flight, stage: { mood: { lap, lapColor } } } = this, isThere = flight !== null && this.away === Infinity && this.lost === Infinity && this.name !== "there";
    lap.z += ((isThere ? feel.LAP.light : 0) - lap.z) * nearer(isThere ? 4 : 12, dt);
    lap.w *= 1 - nearer(feel.LAP.fades, dt);
    if (isThere) lap.y = 6.283 * (flight.laps % 1);
    lapColor.setRGB(...(this.isBest || lap.w > feel.LAP.full ? GOLD : this.color));
  }

  /** The light around the jelly. */
  private shine(dt: number): void {
    const { flight, stage: { mood: { aura, auraColor }, jellyAt } } = this, { beyond, whole, small, top, fades } = feel.AURA;
    this.breath *= 1 - nearer(fades, dt);
    const much = !flight || this.lost < Infinity ? 0 : small + (whole - small) * Math.sqrt(flight.mass) + top * this.breath;
    aura.w += (much - aura.w) * nearer(much > aura.w ? 6 : 14, dt);
    if (!flight) return;
    const { at, tip } = flight, { x, y, size } = jellyAt(at);
    aura.set(x, y, size * (Math.hypot(at.x - tip.x, at.y - tip.y) + beyond * (1 + this.breath)), aura.w);
    auraColor.setRGB(...this.color, THREE.SRGBColorSpace);
  }

  /** The danger, as the disc shows it by now. */
  private stakes = 0;

  /** All closes in when there is less than a second left: colour, light, and the jelly shivers. */
  private threaten(dt: number): void {
    const { flight, stage: { mood } } = this, { from, comes, goes } = feel.DANGER, near = flight ? smooth(1 - part(flight.left, 0.05, from)) : 0;
    this.danger += (near - this.danger) * nearer(near > this.danger ? comes : goes, dt);
    // The name of the game keeps its colours.
    mood.danger = this.danger * (this.name === "there" ? feel.NAME.danger : 1);
    mood.shiver = this.still ? 0 : feel.SHIVER * this.danger ** 2;
    mood.tense += ((flight ? part(flight.stretch, feel.TENSE.from, feel.TENSE.to) : 0) - mood.tense) * nearer(8, dt);
  }

  /** The straight line that is about to be cut, or that somebody should cut who does not know how. */
  private aim(dt: number): void {
    const { stage: { overlay, mood }, trail: { tip, down }, world, began, flight } = this, scale = flight ? this.stage.scaleAt(flight.at) : 1;
    const placeOf = ({ x, y }: Spot): Spot => ({ x: x / scale, y: y / scale });
    const aim = down && tip ? (world.aim === undefined ? { from: placeOf(began), to: placeOf(tip) } : world.aim) : null, shown = !aim && this.shows && flight ? this.model(flight) : null, line = aim ?? shown;
    if (line) {
      const { from, to } = line, dx = scale * (to.x - from.x), dy = scale * (to.y - from.y), { every, takes } = feel.SHOWN;
      overlay.aim.set(scale * from.x, scale * from.y, scale * to.x, scale * to.y);
      const gives = aim && flight ? this.givenUp(flight, aim) : null, { near, least, most } = this.exit;
      const isGolden = gives !== null && near >= 1 && gives >= least && gives <= most;
      if (isGolden && overlay.golden === 0) this.snaps = 1;
      overlay.golden = isGolden ? 1 + this.snaps : 0;
      overlay.warns = gives !== null && !isGolden && (1 - gives < feel.LEAVES.part || (1 - gives) * flight!.mass < feel.LEAVES.mass) ? 1 : 0;
      overlay.reached = aim && tip ? Math.min(1, Math.max(0, ((tip.x - scale * from.x) * dx + (tip.y - scale * from.y) * dy) / Math.max(dx * dx + dy * dy, 1e-6))) : Math.min(1, (mood.clock % every) / takes);
    }
    this.snaps *= 1 - nearer(feel.AIM.snaps, dt);
    overlay.aimed += ((line ? 1 : 0) - overlay.aimed) * nearer(line ? feel.AIM.comes : feel.AIM.goes, dt);
  }

  /** A cut that is good to begin with, straight across the jelly. */
  private model({ at, tip }: Flight): { readonly from: Spot; readonly to: Spot } {
    const { gives, spares, long: half } = feel.SHOWN, long = Math.hypot(at.x - tip.x, at.y - tip.y) || 1, ax = (at.x - tip.x) / long, ay = (at.y - tip.y) / long, along = this.stage.spread(ax, ay);
    const deep = along ? placeOf(along, Math.min(gives, spares * this.spare)) - (ax * tip.x + ay * tip.y) : 0.8 * long, x = tip.x + deep * ax, y = tip.y + deep * ay;
    return { from: { x: x - half * ay, y: y + half * ax }, to: { x: x + half * ay, y: y - half * ax } };
  }

  /** The part of the jelly that a cut along this line would give up, or null when that goes along the jelly and not across it. */
  private givenUp({ at, tip }: Flight, { from, to }: { readonly from: Spot; readonly to: Spot }): number | null {
    const ax = at.x - tip.x, ay = at.y - tip.y, long = Math.hypot(to.x - from.x, to.y - from.y) || 1, side = ax * (from.y - to.y) + ay * (to.x - from.x) > 0 ? 1 : -1, nx = (side * (from.y - to.y)) / long, ny = (side * (to.x - from.x)) / long;
    if (nx * ax + ny * ay < 0.2 * Math.hypot(ax, ay)) return null;
    const along = this.stage.spread(nx, ny);
    return along && shareAt(along, nx * from.x + ny * from.y);
  }

  /** The light that the jelly leaves behind, stronger the greater the throw. */
  private follow(dt: number): void {
    const { stage: { overlay }, flight, been, wake, great, flavour: { juice } } = this, { wide, throws, circles, great: most } = feel.WAKE, lasts = feel.WAKE.lasts * (1 + great);
    const { far: { at: ahead } } = this.stage.mood, wind = this.away < Infinity ? feel.PASSAGE.wind * overlay.rush.w * dt : 0;
    for (const one of been) {
      one.age += dt;
      // On its way to the next hole it streams away from there.
      const dx = one.x - ahead.x, dy = one.y - ahead.y, far = Math.hypot(dx, dy) || 1;
      (one.x += (wind * dx) / far), (one.y += (wind * dy) / far);
    }
    const settles = 1 - nearer(9, dt);
    this.lags = { x: settles * this.lags.x, y: settles * this.lags.y };
    // As many places in a second on every screen. The first one goes along with the jelly.
    const now = flight && { ...this.stage.jellyAt({ x: flight.at.x + this.lags.x, y: flight.at.y + this.lags.y }), age: 0 };
    if (now && been.length > 1 && been[1]!.age < lasts / PAST) been[0] = now;
    else if (now) been.unshift(now);
    while (been.length > PAST || (been.length > 0 && been.at(-1)!.age > lasts)) been.pop();
    been.forEach(({ x, y, size, age }, i) => {
      // A young one ends as softly as one that has its full length.
      const old = Math.max(age / lasts, i / Math.max(1, been.length - 1));
      wake.set([x, y, size * wide * Math.cbrt(flight?.mass ?? 1) * (1 - 0.6 * old), old], 4 * i);
    });
    const much = this.away < Infinity ? most * overlay.rush.w : this.isThrown ? throws + (most - throws) * great : flight ? circles : 0;
    this.glow += (much - this.glow) * nearer(6, dt);
    overlay.wake.forEach((color, i) => color.setRGB(...juice[Math.round((i / 2) * (juice.length - 1))]!));
    overlay.glow = this.glow;
    overlay.setWake(wake, been.length);
  }

  /** The tail of a comet. It leaves that behind, and the light of the hole blows it outwards. */
  private smoke(gone: number): void {
    this.tails += gone * feel.TAIL;
    const many = Math.floor(this.tails);
    this.tails -= many;
    for (const [id, what] of this.guests) {
      const comet = what === "comet" && this.sweets.get(-1 - id);
      if (!comet) continue;
      const { x, y, vx, vy } = comet, r = Math.hypot(x, y) || 1;
      for (let i = 0; i < many; i++) {
        const slow = 0.35 + 0.35 * Math.random(), out = 0.5 + 0.8 * Math.random();
        this.drops.add({ kind: Drop.Spark, at: { x: x + 0.05 * any(), y: y + 0.05 * any() }, speed: { x: slow * vx + (out * x) / r, y: slow * vy + (out * y) / r }, size: 0.007 + 0.012 * Math.random() ** 2, life: 0.4 + 0.9 * Math.random(), color: ICE });
      }
    }
  }

  /** Drops that come off by themselves: from the tip when the hole is near to it, and behind a throw. */
  private shed(gone: number): void {
    const { drops, flight, great } = this;
    if (!flight) return void (this.drips = this.trails = 0);
    const { at, speed, tip } = flight, fast = Math.hypot(speed.x, speed.y) || 1, wide = 0.9 * this.wide;
    this.drips += gone * feel.DRIPS * this.danger ** 2;
    for (; this.drips > 1; this.drips--) {
      const v = this.carry(flight, tip.x, tip.y);
      drops.add({ kind: Drop.Bead, at: { x: tip.x + 0.05 * any(), y: tip.y + 0.05 * any() }, speed: { x: 0.92 * v.x + 0.4 * any(), y: 0.92 * v.y + 0.4 * any() }, size: 0.010 + 0.02 * Math.random() ** 2, life: 1.5, color: this.juice });
    }
    this.trails += this.isThrown ? gone * (feel.TRAILS.small + (feel.TRAILS.great - feel.TRAILS.small) * great) : 0;
    for (; this.trails > 1; this.trails--) {
      const aside = wide * any(), slow = 0.80 + 0.16 * Math.random(), isSpark = Math.random() < 0.6;
      drops.add({
        kind: isSpark ? Drop.Spark : Drop.Bead, at: { x: at.x - (1.1 * wide * speed.x + aside * speed.y) / fast, y: at.y - (1.1 * wide * speed.y - aside * speed.x) / fast },
        speed: { x: slow * speed.x + 0.25 * any(), y: slow * speed.y + 0.25 * any() }, size: isSpark ? 0.011 : 0.008 + 0.02 * Math.random() ** 2, life: 0.7 + 1.3 * Math.random(), color: isSpark && great > 0.5 ? PALE : this.juice,
      });
    }
  }

  /** Where the throw goes, from the jelly to its top, as wide as the jelly. */
  private course(dt: number, gone: number): void {
    const { stage, flight, world: { hole }, way, band } = this, { overlay } = stage, { shoots, goes } = feel.WAY;
    let many = 0, each = 0;
    if (this.isThrown && flight) {
      const { at, speed } = flight, sinks = (feel.SINKS.speed * Math.exp(-this.since / feel.SINKS.over)) / Math.hypot(at.x, at.y);
      ({ many, each } = wayOut(hole, at, { x: speed.x - sinks * at.x, y: speed.y - sinks * at.y }, this.high, 30, way));
    }
    this.promise(many, each, dt, gone);
    if (many > 1) {
      for (let i = 0; i < many; i++) {
        const x = way[2 * i]!, y = way[2 * i + 1]!, scale = stage.scaleAt({ x, y });
        band.set([scale * x, scale * y, scale * this.wide], 3 * i);
      }
      const t = Math.min(1, this.since / shoots);
      overlay.way = 1;
      overlay.drawn = 1 - (1 - t) ** 3;
      overlay.wayColor.setRGB(...this.color);
      overlay.setWay(band, many);
    } else if ((overlay.way *= 1 - nearer(goes, dt)) < 0.02) overlay.setWay(null);
  }

  /** How far the jelly reaches from its middle once it is round again. */
  private get wide(): number {
    return feel.ROUND * Math.cbrt(this.flight?.mass ?? 1);
  }

  /** What lies on that way shines, since the jelly will eat it, and what is too far out is dimmer. */
  private promise(many: number, each: number, dt: number, gone: number): void {
    const { stage: { sweets }, flight, world: { hole: { pull } }, way, wide, isThrown, high } = this, far = flight ? Math.max(Math.hypot(flight.at.x, flight.at.y), isThrown ? high : 0) : 0, last = this.sweets;
    this.sweets = new Map();
    for (const [id, sweet] of sweets) {
      const { at: { x: ax, y: ay }, reach } = sweet, before = last.get(id);
      let x = ax, y = ay, vx = before?.vx ?? 0, vy = before?.vy ?? 0, isHit = false;
      if (before && gone > 1e-4) (vx = (x - before.x) / gone), (vy = (y - before.y) / gone);
      this.sweets.set(id, { x, y, vx, vy });
      // It flies on as well while the jelly comes.
      for (let i = 0; i < many && !isHit; i++) {
        isHit = Math.hypot(x - way[2 * i]!, y - way[2 * i + 1]!) < reach + feel.PROMISE.sure * wide;
        for (let k = 0; k < 3; k++) {
          const falls = (-pull * each) / 3 / Math.hypot(x, y) ** 3;
          (vx += falls * x), (vy += falls * y), (x += (each / 3) * vx), (y += (each / 3) * vy);
        }
      }
      const wanted = isHit ? feel.PROMISE.light : sweet.what || Math.hypot(ax, ay) - reach - wide < far ? 1 : feel.PROMISE.dim;
      sweet.light += (wanted - sweet.light) * nearer(9, dt);
    }
  }
}

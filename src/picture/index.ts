import * as THREE from "three";
import type { Flight, GameEvent, Listener, Spot, World } from "../contract.ts";
import { FLAVOURS, Light, type Flavour, type Stage } from "../render/index.ts";
import { PAST, STEPS } from "../render/overlay.ts";
import * as feel from "./feel.ts";
import { Trail } from "./trail.ts";
import { wayOut } from "./way.ts";

type Of<K extends GameEvent["kind"]> = Extract<GameEvent, { kind: K }>;
type Rgb = readonly [number, number, number];

const PALE: Rgb = [1, 0.92, 0.74], EMBER: Rgb = [1, 0.5, 0.16], COOL: Rgb = [0.62, 0.84, 1];
/** How near something gets in `dt` seconds to where it wants to be. */
const nearer = (rate: number, dt: number): number => 1 - Math.exp(-rate * dt);

export interface Picture extends Listener {
  /** Nothing drifts or shakes by itself, for those whom that makes sick. */
  still: boolean;
  /**
   * Whether a line on the jelly shows where to cut, and the world goes slowly so that there is time for it. That ends by itself
   * with a good cut, and begins again after one on the wrong side.
   */
  shows: boolean;
  /** What the jelly is made of, by which its wake is coloured. */
  flavour: Flavour;
  /** How fast the world may go right now: 1 but for somebody new, and for a moment when a cut is made. */
  readonly pace: number;
  /** The way of the finger, at once. Call it before the picture is drawn, and it is in that picture. */
  readonly stroke: (phase: "start" | "move" | "end", at: Spot) => void;
}

/** Turns what happens into light. It only listens. */
export function createPicture(stage: Pick<Stage, "mood" | "overlay" | "half">, world: Pick<World, "flight" | "hole" | "aim">): Picture {
  return new Show(stage, world);
}

class Show implements Picture {
  still = false;
  shows = false;
  flavour: Flavour = FLAVOURS[0]!;
  private readonly trail = new Trail();
  /** Where the finger came down, for a world that does not know what it is going to cut. */
  private began: Spot = { x: 0, y: 0 };
  /** Real seconds since the last cut. */
  private since = Infinity;
  /** Whether it goes up after a cut, and how far the world says that it gets. */
  private isThrown = false;
  private high = 0;
  private isOver = false;
  private dare = 0;
  private flare = 0;
  private gulp = 0;
  private readonly way = new Float32Array(2 * STEPS);
  /** Where the jelly has been, the newest first, and how long ago. */
  private readonly been: { at: Spot; age: number }[] = [];
  private readonly wake = new Float32Array(4 * PAST);

  constructor(private readonly stage: Pick<Stage, "mood" | "overlay" | "half">, private readonly world: Pick<World, "flight" | "hole" | "aim">) {}

  get pace(): number {
    const { pace, lasts, back } = feel.HOLD, t = Math.min(1, Math.max(0, (this.since - lasts) / back));
    return (this.shows ? feel.SLOWLY : 1) * (pace + (1 - pace) * t * t * (3 - 2 * t));
  }

  readonly stroke = (phase: "start" | "move" | "end", at: Spot): void => {
    if (phase === "start") {
      this.began = at;
      return this.trail.start(at);
    }
    this.trail.move(at);
    if (phase === "end") this.trail.end();
  };

  hear(events: readonly GameEvent[], dt: number): void {
    this.stage.overlay.time += dt;
    for (const event of events) this.tell(event);
    this.go(dt);
  }

  private tell(event: GameEvent): void {
    const { overlay } = this.stage;
    switch (event.kind) {
      case "launched":
        this.isThrown = this.isOver = false;
        this.been.length = 0;
        return;
      case "cut":
        return this.snap(event);
      case "fed":
        this.eat(event.mass);
        return;
      case "top":
        this.isThrown = false;
        overlay.add({ kind: Light.Ring, ...event.at, size: 0.75, life: 0.45, color: COOL, power: 0.45 });
        return;
      case "lap":
        this.flare = Math.max(this.flare, feel.FLARE.lap);
        this.ringOut(2, PALE, 0.35);
        return;
      case "swallowed":
        this.isThrown = false;
        this.isOver = true;
        this.flare = feel.FLARE.end;
        this.gulp = feel.GULP.end;
        this.ringOut(10, EMBER, 0.35);
        return;
      case "past":
        if (event.outer) this.shows = true;
        return;
      case "run":
        if (event.phase !== "over") this.isOver = false;
        return;
      case "dare":
        this.dare = event.level;
        return;
    }
  }

  private snap({ at, from, to, tail, mass, gap, speed, high }: Of<"cut">): void {
    const { overlay, mood } = this.stage, dx = to.x - from.x, dy = to.y - from.y;
    this.since = 0;
    this.high = high;
    this.isThrown = true;
    this.shows = false;
    // The middle of what is left is somewhere else, so its wake begins there.
    this.been.length = 0;
    mood.fresh = 1;
    mood.wave.set(at.x, at.y, 0, feel.WAVE.least + (feel.WAVE.most - feel.WAVE.least) * Math.min(1, 2 * tail));
    overlay.add({ kind: Light.Flash, x: from.x - 0.22 * dx, y: from.y - 0.22 * dy, dx: 1.44 * dx, dy: 1.44 * dy, size: 0.09, life: 0.17, color: PALE });
    overlay.add({ kind: Light.Glow, ...at, size: 0.9, life: 0.2, color: PALE, power: 0.35 });
    this.lampAt(1, at, PALE, 0.9);
    // When the hole has hold of the tail already, there is no event for that.
    if (gap === 0) this.eat((mass * tail) / (1 - tail));
    // The blade takes sparks along where it comes out, and not over the jelly.
    for (let i = 0; i < 16; i++) {
      const angle = Math.atan2(dy, dx) + 1.1 * (Math.random() - 0.5), fast = (0.25 + 0.55 * Math.random()) * Math.min(12, speed);
      overlay.add({ kind: Light.Glint, ...to, dx: fast * Math.cos(angle), dy: fast * Math.sin(angle), size: 0.008 + 0.012 * Math.random(), life: 0.2 + 0.35 * Math.random(), color: PALE, power: 0.8, fall: 5 });
    }
  }

  /** The hole has eaten something, and shines the more of it. */
  private eat(mass: number): void {
    this.flare = Math.max(this.flare, feel.FLARE.fed * Math.sqrt(mass));
    this.gulp = Math.max(this.gulp, feel.GULP.fed);
    this.ringOut(2.2 + 2 * mass, EMBER, 0.45);
  }

  /** A ring leaves the rim and gets so many times as large. */
  private ringOut(size: number, color: Rgb, power: number): void {
    const { rim } = this.world.hole;
    this.stage.overlay.add({ kind: Light.Ring, x: 0, y: 0, dx: rim, size: size * rim, life: 0.35 + 0.05 * size, color, power });
  }

  /** Lets one of the small lights shine that jelly catches. */
  private lampAt(which: number, { x, y }: Spot, color: Rgb, power: number): void {
    const { at, color: light } = this.stage.mood.glows[which]!;
    at.set(x, y, 0.7);
    light.setRGB(...color, THREE.SRGBColorSpace).multiplyScalar(power);
  }

  private go(dt: number): void {
    const { stage: { mood, overlay }, trail, world, still } = this;
    this.since += dt;
    mood.clock += dt;
    if (!still) (mood.drift.x += feel.DRIFT.x * dt), (mood.drift.y += feel.DRIFT.y * dt);

    this.aim(dt);
    this.course(dt);
    this.follow(dt);
    overlay.setTrail(trail.points, trail.update(dt));
    if (trail.down && trail.tip) this.lampAt(0, trail.tip, PALE, 0.22);
    else mood.glows[0]!.color.setRGB(0, 0, 0);
    mood.glows[1]!.color.multiplyScalar(1 - nearer(6, dt));
    mood.fresh *= 1 - nearer(feel.FRESH, dt);
    mood.wave.z += feel.WAVE.speed * dt;
    mood.wave.w = still ? 0 : mood.wave.w * (1 - nearer(feel.WAVE.over, dt));

    this.flare *= 1 - nearer(feel.FLARE.fades, dt);
    this.gulp *= 1 - nearer(feel.GULP.fades, dt);
    this.stakes += (this.dare - this.stakes) * nearer(feel.DARE.follows, dt);
    mood.rim = world.hole.rim;
    const { flight } = world;
    if (flight) mood.turn = flight.at.x * flight.speed.y > flight.at.y * flight.speed.x ? 1 : -1;
    mood.flare = 1 + feel.DARE.flare * this.stakes + this.flare;
    mood.bend = still ? 1 : 1 + this.gulp;
    const dark = this.isOver ? feel.GLOOM.deep : 0;
    mood.gloom += (dark - mood.gloom) * nearer(dark > mood.gloom ? feel.GLOOM.falls : feel.GLOOM.comes, dt);
  }

  /** The danger, as the rim shows it by now. */
  private stakes = 0;

  /** The straight line that is about to be cut, or that somebody should cut who does not know how. */
  private aim(dt: number): void {
    const { stage: { overlay, mood }, trail: { tip, down }, world, began } = this, { flight } = world;
    const aim = down && tip ? (world.aim === undefined ? { from: began, to: tip } : world.aim) : null, shown = !aim && this.shows && flight ? across(flight) : null, line = aim ?? shown;
    if (line) {
      const { from, to } = line, dx = to.x - from.x, dy = to.y - from.y, { every, takes } = feel.SHOWN;
      overlay.aim.set(from.x, from.y, to.x, to.y);
      overlay.reached = aim && tip ? Math.min(1, Math.max(0, ((tip.x - from.x) * dx + (tip.y - from.y) * dy) / Math.max(dx * dx + dy * dy, 1e-6))) : Math.min(1, (mood.clock % every) / takes);
    }
    overlay.aimed += ((line ? 1 : 0) - overlay.aimed) * nearer(line ? feel.AIM.comes : feel.AIM.goes, dt);
  }

  /** The light that the jelly leaves behind, stronger while it is thrown. */
  private follow(dt: number): void {
    const { stage: { overlay }, world: { flight }, been, wake } = this, { lasts, wide, throws, circles } = feel.WAKE;
    for (const one of been) one.age += dt;
    // As many places in a second on every screen. The first one goes along with the jelly.
    if (flight && been.length > 1 && been[1]!.age < lasts / PAST) been[0] = { at: flight.at, age: 0 };
    else if (flight) been.unshift({ at: flight.at, age: 0 });
    while (been.length > PAST || (been.length > 0 && been.at(-1)!.age > lasts)) been.pop();
    been.forEach(({ at, age }, i) => {
      // A young one ends as softly as one that has its full length.
      const old = Math.max(age / lasts, i / Math.max(1, been.length - 1));
      wake.set([at.x, at.y, wide * Math.cbrt(flight?.mass ?? 1) * (1 - 0.6 * old), old], 4 * i);
    });
    const much = this.isThrown ? throws : flight ? circles : 0;
    this.glow += (much - this.glow) * nearer(6, dt);
    // As the screen shows it, like all that is drawn over the picture.
    overlay.wake.set(this.flavour.swatch).convertLinearToSRGB().multiplyScalar(this.glow);
    overlay.setWake(wake, been.length);
  }
  private glow = 0;

  /** Where the throw goes, from the jelly to its top. */
  private course(dt: number): void {
    const { stage: { overlay, half }, world: { flight, hole }, way } = this, { shoots, goes } = feel.WAY;
    let many = 0;
    if (this.isThrown && flight) {
      const { at, speed } = flight, sinks = (feel.SINKS.speed * Math.exp(-this.since / feel.SINKS.over)) / Math.hypot(at.x, at.y);
      many = wayOut(hole, at, { x: speed.x - sinks * at.x, y: speed.y - sinks * at.y }, this.high, 1.1 * Math.hypot(half.x, half.y), way);
    }
    if (many > 1) {
      const t = Math.min(1, this.since / shoots);
      overlay.way = 1;
      overlay.drawn = 1 - (1 - t) ** 3;
      overlay.setWay(way, many);
    } else if ((overlay.way *= 1 - nearer(goes, dt)) < 0.02) overlay.setWay(null);
  }
}

/** A cut that is good to begin with: straight through between the end next to the hole and the middle. */
function across({ at, tip }: Pick<Flight, "at" | "tip">): { readonly from: Spot; readonly to: Spot } {
  const { from: near, long } = feel.SHOWN, dx = at.x - tip.x, dy = at.y - tip.y, far = Math.hypot(dx, dy) || 1, x = tip.x + near * dx, y = tip.y + near * dy, nx = (-dy / far) * long, ny = (dx / far) * long;
  return { from: { x: x + nx, y: y + ny }, to: { x: x - nx, y: y - ny } };
}

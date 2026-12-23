import * as THREE from "three";
import type { GameEvent, Listener, Spot, World } from "../contract.ts";
import { Light, type Stage } from "../render";
import { STEPS } from "../render/overlay.ts";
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
  /** How fast the world may go right now: less than 1 for a moment when a cut is made. */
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
  private readonly trail = new Trail();
  /** Where the finger came down, for a world that does not know what it is going to cut. */
  private began: Spot = { x: 0, y: 0 };
  /** Real seconds since the last cut. */
  private since = Infinity;
  private isThrown = false;
  private isOver = false;
  private dare = 0;
  private flare = 0;
  private gulp = 0;
  private readonly way = new Float32Array(2 * STEPS);

  constructor(private readonly stage: Pick<Stage, "mood" | "overlay" | "half">, private readonly world: Pick<World, "flight" | "hole" | "aim">) {}

  get pace(): number {
    const { pace, lasts, back } = feel.HOLD, t = Math.min(1, Math.max(0, (this.since - lasts) / back));
    return pace + (1 - pace) * t * t * (3 - 2 * t);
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
        overlay.add({ kind: Light.Ring, ...event.at, size: 1.1, life: 0.5, color: COOL, power: 0.5 });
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
        this.ringOut(2.4, PALE, 0.5);
        return;
      case "swallowed":
        this.isThrown = false;
        this.isOver = true;
        this.flare = feel.FLARE.end;
        this.gulp = feel.GULP.end;
        this.ringOut(14, EMBER, 0.6);
        return;
      case "run":
        if (event.phase !== "over") this.isOver = false;
        return;
      case "dare":
        this.dare = event.level;
        return;
    }
  }

  private snap({ at, from, to, tail, speed }: Of<"cut">): void {
    const { overlay, mood } = this.stage, dx = to.x - from.x, dy = to.y - from.y, long = Math.hypot(dx, dy) || 1;
    this.since = 0;
    this.isThrown = true;
    mood.fresh = 1;
    mood.wave.set(at.x, at.y, 0, feel.WAVE.least + (feel.WAVE.most - feel.WAVE.least) * Math.min(1, 2 * tail));
    overlay.add({ kind: Light.Flash, x: from.x - 0.22 * dx, y: from.y - 0.22 * dy, dx: 1.44 * dx, dy: 1.44 * dy, size: 0.09, life: 0.17, color: PALE });
    overlay.add({ kind: Light.Glow, ...at, size: 0.9, life: 0.2, color: PALE, power: 0.35 });
    this.lampAt(1, at, PALE, 0.9);
    // To both sides of the blade, and a little on with it.
    for (let i = 0; i < 14; i++) {
      const t = i / 13, side = i % 2 ? 1 : -1, out = 2 + 6 * Math.random() ** 2, drawn = 0.12 * speed * Math.random();
      overlay.add({ kind: Light.Glint, x: from.x + t * dx, y: from.y + t * dy, dx: (-dy * side * out + dx * drawn) / long, dy: (dx * side * out + dy * drawn) / long, size: 0.010 + 0.010 * Math.random(), life: 0.16 + 0.22 * Math.random(), color: PALE, power: 0.55, fall: 6 });
    }
  }

  /** The hole has eaten something, and shines the more of it. */
  private eat(mass: number): void {
    this.flare = Math.max(this.flare, feel.FLARE.fed * Math.sqrt(mass));
    this.gulp = Math.max(this.gulp, feel.GULP.fed);
    this.ringOut(3 + 3 * mass, EMBER, 0.7);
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
    mood.flare = 1 + feel.DARE.flare * this.stakes + this.flare;
    mood.bend = still ? 1 : 1 + this.gulp;
    const dark = this.isOver ? feel.GLOOM.deep : 0;
    mood.gloom += (dark - mood.gloom) * nearer(dark > mood.gloom ? feel.GLOOM.falls : feel.GLOOM.comes, dt);
  }

  /** The danger, as the rim shows it by now. */
  private stakes = 0;

  /** The straight line that is about to be cut. */
  private aim(dt: number): void {
    const { stage: { overlay }, trail: { tip, down }, world, began } = this, aim = down && tip ? (world.aim === undefined ? { from: began, to: tip } : world.aim) : null;
    if (aim && tip) {
      const { from, to } = aim, dx = to.x - from.x, dy = to.y - from.y;
      overlay.aim.set(from.x, from.y, to.x, to.y);
      overlay.reached = Math.min(1, Math.max(0, ((tip.x - from.x) * dx + (tip.y - from.y) * dy) / Math.max(dx * dx + dy * dy, 1e-6)));
    }
    overlay.aimed += ((aim ? 1 : 0) - overlay.aimed) * nearer(aim ? feel.AIM.comes : feel.AIM.goes, dt);
  }

  /** Where the throw goes, from the jelly to its top. */
  private course(dt: number): void {
    const { stage: { overlay, half }, world: { flight, hole }, way } = this, { shoots, goes } = feel.WAY;
    const many = this.isThrown && flight ? wayOut(hole.pull, flight.at, flight.speed, 1.5 * Math.hypot(half.x, half.y), way) : 0;
    if (many > 1) {
      const t = Math.min(1, this.since / shoots);
      overlay.way = 1;
      overlay.drawn = 1 - (1 - t) ** 3;
      overlay.setWay(way, many);
    } else if ((overlay.way *= 1 - nearer(goes, dt)) < 0.02) overlay.setWay(null);
  }
}

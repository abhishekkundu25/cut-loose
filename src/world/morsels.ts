import type { Hole, MorselId, Spot } from "../contract.ts";
import type { BodyShape, DeformedSurface } from "../core/types.ts";
import { createShape } from "../geometry/index.ts";
import type { Stage } from "../render/stage.ts";
import type { Flavour } from "../render/flavours.ts";
import { JELLY } from "./feel.ts";

/** Something to eat. */
export interface Morsel {
  readonly id: MorselId;
  readonly at: { x: number; y: number };
  readonly speed: { x: number; y: number };
  readonly mass: number;
  readonly radius: number;
  /** The gas does not slow it down. */
  readonly stays: boolean;
}

interface Shown extends Morsel {
  readonly surface: DeformedSurface;
}

let ball: BodyShape | undefined;
/** One that is so small on the screen needs only a few hundred triangles. */
const smallBall = (): BodyShape => (ball ??= createShape(BALL, 0.5, 0.18));
/** A ball of radius 1 that stands on the floor. */
export const BALL = { field: (x: number, y: number, z: number) => Math.hypot(x, y - 1, z) - 1, low: [-1.1, -0.1, -1.1], high: [1.1, 2.1, 1.1] } as const;

/** Small jellies that float around the hole until somebody eats them. The tide hardly draws out what is so small, so each flies as a point and stays round. */
export class Morsels {
  private readonly all = new Map<MorselId, Shown>();

  constructor(private readonly scene: Pick<Stage, "addBody" | "updateBody" | "removeBody">) {}

  add(id: MorselId, at: Spot, speed: Spot, mass: number, stays: boolean, flavour: Flavour): void {
    this.remove(id);
    const shape = smallBall(), { rest, restNormal } = shape.surface, one: Shown = { id, at: { ...at }, speed: { ...speed }, mass, radius: JELLY.radius * Math.cbrt(mass), stays, surface: { position: new Float32Array(rest.length), normal: restNormal.slice() } };
    this.all.set(id, one);
    this.place(one);
    this.scene.addBody(numberOf(id), shape, one.surface, { flavour });
  }

  remove(id: MorselId): void {
    if (this.all.delete(id)) this.scene.removeBody(numberOf(id));
  }

  clear(): void {
    for (const id of [...this.all.keys()]) this.remove(id);
  }

  /** They fly on, by the same pull as everything, and through the same gas unless they stay. What the hole gets is gone. */
  step(dt: number, { pull, rim, drain, thins = 0 }: Hole): void {
    for (const one of [...this.all.values()]) {
      const { at, speed, stays } = one, x = at.x + (dt / 2) * speed.x, y = at.y + (dt / 2) * speed.y, far = Math.hypot(x, y), keeps = stays ? 1 : 1 - (dt * drain) / far ** thins, force = (dt * pull) / far ** 3;
      speed.x = keeps * (speed.x - force * x);
      speed.y = keeps * (speed.y - force * y);
      at.x = x + (dt / 2) * speed.x;
      at.y = y + (dt / 2) * speed.y;
      if (Math.hypot(at.x, at.y) < rim) {
        this.remove(one.id);
        continue;
      }
      this.place(one);
      this.scene.updateBody(numberOf(one.id));
    }
  }

  /** Those that something touches: no part of it is farther than `reach` from its middle, and these are places of its outside. */
  touching([mx, my]: readonly [number, number, number], reach: number, p: Float32Array): Morsel[] {
    return [...this.all.values()].filter(({ at: { x, y }, radius }) => {
      if (Math.hypot(x - mx, y - my) > reach + radius) return false;
      for (let i = 0; i < p.length; i += 3) if ((p[i]! - x) ** 2 + (p[i + 1]! - y) ** 2 + p[i + 2]! ** 2 < radius * radius) return true;
      return false;
    });
  }

  private place({ at: { x, y }, radius, surface: { position } }: Shown): void {
    const { rest } = smallBall().surface;
    for (let i = 0; i < rest.length; i += 3) (position[i] = x + radius * rest[i]!), (position[i + 1] = y + radius * (rest[i + 1]! - 1)), (position[i + 2] = radius * rest[i + 2]!);
  }
}

/** The jellies of the solver have numbers from 1 on. */
const numberOf = (id: MorselId): number => -1 - id;

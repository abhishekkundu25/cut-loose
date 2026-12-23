import type { Look, Stage } from "../render/index.ts";
import type { MorselId } from "../contract.ts";
import type { FlatWorld, Lump } from "../rules/flat.ts";

/** Vertices around a lump, and rings from its front to its back. */
const AROUND = 44, RINGS = 14;
/** Radians over which its outline is smoothed, since the points of a lump at rest lie in a hexagon. */
const SMOOTH = 0.42;

interface Shown {
  readonly id: number;
  readonly position: Float32Array;
  readonly normal: Float32Array;
}

/**
 * Gives the flat world the jelly of the stage. Its lumps are points in a plane, so each is shown as a smooth pebble around its
 * points that gets thinner the more it is drawn out.
 */
export class Lumps {
  private readonly shown = new Map<Lump, Shown>();
  /** What there is to eat: two points as far apart as it is wide, since the stage only shows a light for it. */
  private readonly sweets = new Map<MorselId, Float32Array>();
  private next = 1;

  constructor(private readonly stage: Pick<Stage, "addBody" | "updateBody" | "removeBody">, private readonly world: Pick<FlatWorld, "jelly" | "tails" | "morsels">, public look: Look) {}

  /** Call it before the picture is drawn. */
  show(): void {
    const { jelly, tails } = this.world, all = jelly ? [jelly, ...tails] : tails;
    for (const [lump, { id }] of this.shown) if (!all.includes(lump)) (this.stage.removeBody(id), this.shown.delete(lump));
    for (const lump of all) {
      const known = this.shown.get(lump) ?? this.add(lump, lump !== jelly);
      if (lump.x.length === 0) continue;
      pebble(lump, known);
      this.stage.updateBody(known.id);
    }
    this.serve();
  }

  private serve(): void {
    const { stage, sweets, look, world: { morsels } } = this;
    for (const id of sweets.keys()) if (!morsels.some((one) => one.id === id)) (stage.removeBody(-1 - id), sweets.delete(id));
    for (const { id, at: { x, y }, size } of morsels) {
      const known = sweets.get(id), position = known ?? new Float32Array(6);
      position.set([x - size, y, 0, x + size, y, 0]);
      if (!known) (sweets.set(id, position), stage.addBody(-1 - id, { surface: BALL }, { position, normal: position }, look));
    }
  }

  private add(lump: Lump, isLost: boolean): Shown {
    const one = { id: this.next++, position: new Float32Array(BALL.rest.length), normal: new Float32Array(BALL.rest.length) };
    this.shown.set(lump, one);
    pebble(lump, one);
    this.stage.addBody(one.id, { surface: BALL }, one, { ...this.look, isLost });
    return one;
  }
}

/** The surface of a ball that stands on the floor, as that of the real world does: rings of `AROUND` vertices from the front to the back. */
const BALL = (() => {
  const rest: number[] = [], normals: number[] = [], indices: number[] = [];
  for (let ring = 0; ring <= RINGS; ring++) {
    const up = Math.cos((Math.PI * ring) / RINGS), wide = Math.sin((Math.PI * ring) / RINGS);
    for (let k = 0; k < AROUND; k++) {
      const turn = (2 * Math.PI * k) / AROUND, a = ring * AROUND + k, b = ring * AROUND + ((k + 1) % AROUND);
      rest.push(wide * Math.cos(turn), 1 + wide * Math.sin(turn), up);
      normals.push(wide * Math.cos(turn), wide * Math.sin(turn), up);
      if (ring < RINGS) indices.push(a, a + AROUND, b, b, a + AROUND, b + AROUND);
    }
  }
  return { rest: Float32Array.from(rest), restNormal: Float32Array.from(normals), kind: new Uint8Array(rest.length / 3), indices: Uint32Array.from(indices) };
})();

const reach = new Float64Array(AROUND), smooth = new Float64Array(AROUND), outline = new Float64Array(2 * AROUND);
const WEIGHTS = Array.from({ length: AROUND }, (_, k) => Math.exp(-(((2 * Math.PI * Math.min(k, AROUND - k)) / AROUND / SMOOTH) ** 2)));

function pebble({ x, home, skin }: Lump, { position, normal }: Shown): void {
  const count = x.length / 2;
  let cx = 0, cy = 0, hx = 0, hy = 0;
  for (let i = 0; i < x.length; i += 2) (cx += x[i]! / count), (cy += x[i + 1]! / count), (hx += home[i]! / count), (hy += home[i + 1]! / count);
  // How it is turned, so that what is in it turns with it.
  let along = 0, across = 0;
  for (let i = 0; i < x.length; i += 2) {
    const a = home[i]! - hx, b = home[i + 1]! - hy, u = x[i]! - cx, v = x[i + 1]! - cy;
    along += a * u + b * v, across += a * v - b * u;
  }
  const turned = Math.atan2(across, along), step = (2 * Math.PI) / AROUND, all = WEIGHTS.reduce((sum, w) => sum + w, 0);
  // How far it reaches in each direction, and then the curve that all lines at that distance touch.
  for (let k = 0; k < AROUND; k++) {
    const c = Math.cos(turned + k * step), s = Math.sin(turned + k * step);
    reach[k] = -Infinity;
    for (let i = 0; i < x.length; i += 2) reach[k] = Math.max(reach[k]!, c * (x[i]! - cx) + s * (x[i + 1]! - cy));
  }
  for (let k = 0; k < AROUND; k++) smooth[k] = skin + WEIGHTS.reduce((sum, w, n) => sum + w * reach[(k + n) % AROUND]!, 0) / all;
  let area = 0;
  for (let k = 0; k < AROUND; k++) {
    const c = Math.cos(turned + k * step), s = Math.sin(turned + k * step), far = smooth[k]!, slope = (smooth[(k + 1) % AROUND]! - smooth[(k + AROUND - 1) % AROUND]!) / (2 * step);
    outline[2 * k] = far * c - slope * s;
    outline[2 * k + 1] = far * s + slope * c;
  }
  for (let k = 0; k < AROUND; k++) {
    const n = (k + 1) % AROUND;
    area += (outline[2 * k]! * outline[2 * n + 1]! - outline[2 * n]! * outline[2 * k + 1]!) / 2;
  }
  // Each of its points stands for as much of the plane at rest.
  const atRest = count * 2 * Math.sqrt(3) * skin * skin, deep = Math.sqrt(atRest / Math.PI) * (atRest / area);
  for (let ring = 0; ring <= RINGS; ring++) {
    const up = Math.cos((Math.PI * ring) / RINGS), wide = Math.sin((Math.PI * ring) / RINGS);
    for (let k = 0; k < AROUND; k++) {
      const i = 3 * (ring * AROUND + k), n = (k + 1) % AROUND, b = (k + AROUND - 1) % AROUND, ox = outline[2 * k]!, oy = outline[2 * k + 1]!, dx = (outline[2 * n]! - outline[2 * b]!) / (2 * step), dy = (outline[2 * n + 1]! - outline[2 * b + 1]!) / (2 * step);
      position[i] = cx + wide * ox, position[i + 1] = cy + wide * oy, position[i + 2] = deep * up;
      const a = deep * wide * dy, c = -deep * wide * dx, z = up * (ox * dy - oy * dx), long = Math.hypot(a, c, z) || 1;
      normal[i] = a / long, normal[i + 1] = c / long, normal[i + 2] = z / long;
    }
  }
}

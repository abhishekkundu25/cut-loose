import * as THREE from "three";
import { shader } from "./passes";
import domeChunk from "./shaders/dome.glsl?raw";
import sweetVertex from "./shaders/sweet.vert.glsl?raw";
import sweetFragment from "./shaders/sweet.frag.glsl?raw";
import dropVertex from "./shaders/drop.vert.glsl?raw";
import dropFragment from "./shaders/drop.frag.glsl?raw";
import rushVertex from "./shaders/rush.vert.glsl?raw";
import rushFragment from "./shaders/rush.frag.glsl?raw";
import zoneVertex from "./shaders/zone.vert.glsl?raw";
import zoneFragment from "./shaders/zone.frag.glsl?raw";
import trailVertex from "./shaders/trail.vert.glsl?raw";
import trailFragment from "./shaders/trail.frag.glsl?raw";
import wayVertex from "./shaders/way.vert.glsl?raw";
import wayFragment from "./shaders/way.frag.glsl?raw";
import wakeVertex from "./shaders/wake.vert.glsl?raw";
import wakeFragment from "./shaders/wake.frag.glsl?raw";
import bladeVertex from "./shaders/blade.vert.glsl?raw";
import bladeFragment from "./shaders/blade.frag.glsl?raw";
import sparkVertex from "./shaders/spark.vert.glsl?raw";
import sparkFragment from "./shaders/spark.frag.glsl?raw";

type Rgb = readonly [number, number, number];

/** What a light can be. The same numbers are in spark.vert.glsl. */
export const Light = {
  /** A line, from `x`, `y` on along `dx`, `dy`, that closes to its middle. */
  Flash: 0,
  /** Soft light all around, as wide as `size`. */
  Glow: 1,
} as const;

export interface LightOptions {
  readonly kind: (typeof Light)[keyof typeof Light];
  readonly x: number;
  readonly y: number;
  /** For a line where it ends, seen from its start. */
  readonly dx?: number;
  readonly dy?: number;
  readonly size: number;
  /** Seconds. */
  readonly life: number;
  /** As the screen shows it, from 0 to 1, and how strong. */
  readonly color: Rgb;
  readonly power?: number;
  /** Seconds from now. */
  readonly wait?: number;
}

const MOST = 60, FLOATS = 12;
/** Points along the way of the finger, along that which a throw will go, and along that which the jelly has come. */
export const SAMPLES = 24, STEPS = 96, PAST = 40;
/** So many drops at most, and numbers of each: see picture/drops.ts. */
export const DROPS = 480, NUMBERS = 12;
/** So many things to eat at most are shown at once, and numbers of each. */
export const SWEETS = 64, SWEET = 6;
/** So many stars rush by at once. */
const RUSH = 190;

/**
 * Everything that is only light or line, over the finished picture and always at the full size of the screen: the blade, where
 * it is going to cut, the way of a throw, the wake of the jelly, drops, flashes and rings. Flashes and rings know all of their life
 * at birth, so they cost the page nothing.
 */
export class Overlay {
  readonly scene = new THREE.Scene();
  /** Seconds. */
  time = 0;
  /** The straight cut that is about to be made: from where to where, how much of it the finger has made, and how strongly it shows. */
  readonly aim = new THREE.Vector4();
  reached = 0;
  aimed = 0;
  /** 0 to 1: that cut would be the end, so it is shown in red, or it would set the jelly free, so it is golden, and up to 2 at first. */
  warns = 0;
  golden = 0;
  /**
   * Where a cut sets the jelly free: the middle of that band on the side of the hole and on the other one, how far it reaches to
   * each side, and from 0 to 1 how strongly it shows. Before that it is only a pale line there, as strong as `waits`. One begins
   * at its end that lies against the clock when `zoneWay` is 1, and at the other one when that is -1.
   */
  readonly zone = new THREE.Vector4();
  zoneWide = 0;
  zoneWay = 1;
  frees = 0;
  waits = 0;
  /** 0 to 1: a red line stands there instead, beyond which a cut leaves too little of the jelly. */
  limits = 0;
  /** Where the hole is in the picture, and how large compared to usual. */
  readonly hole = new THREE.Vector3(0, 0, 1);
  /** Stars that rush by: where they come from, how far one has come, and how fast that goes, 0 to 1. */
  readonly rush = new THREE.Vector4(0, 0, 0, 0);
  /** How strongly the way of the throw shows, and which part of it is drawn, 0 to 1. */
  way = 0;
  drawn = 0;
  readonly wayColor = new THREE.Color();
  /** The colours of the wake, and how strong it is. */
  readonly wake = [new THREE.Color(0), new THREE.Color(0), new THREE.Color(0)] as const;
  glow = 0;
  /** How far drops are drawn out along their way: 1 when time goes as usual, and less while it hardly goes on. */
  streak = 1;
  /** How fast the jelly is. Drops that belong to it are drawn out along their way from there. */
  readonly flies = new THREE.Vector2();
  private readonly trail: THREE.Mesh;
  private readonly blade: THREE.Mesh;
  private readonly band: THREE.Mesh;
  private readonly course: THREE.Mesh;
  private readonly past: THREE.Mesh;
  private readonly drops: THREE.Mesh;
  private readonly stars: THREE.Mesh;
  private readonly sweets: THREE.Mesh;
  private readonly sparks: THREE.Mesh;
  private readonly trailBand = band(SAMPLES);
  private readonly wayBand = band(STEPS);
  private readonly wakeBand = band(PAST);
  private readonly dropData = new THREE.InstancedInterleavedBuffer(new Float32Array(DROPS * NUMBERS), NUMBERS).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedInterleavedBuffer;
  private readonly sweetData = new THREE.InstancedInterleavedBuffer(new Float32Array(SWEET * SWEETS), SWEET).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedInterleavedBuffer;
  private readonly data = new THREE.InstancedInterleavedBuffer(new Float32Array(MOST * FLOATS), FLOATS).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedInterleavedBuffer;
  private readonly uniforms;
  private long = 0;
  private next = 0;
  /** When the last of the sparks is gone. */
  private until = 0;

  /** `point` is how many metres a pixel of the page is wide, `rim` how far the hole reaches, and `picture` what is already drawn, whose alpha tells the jelly from the rest, on so many pixels of the `screen`. */
  constructor(half: THREE.IUniform<THREE.Vector2>, private readonly point: THREE.IUniform<number>, rim: THREE.IUniform<number>, picture: THREE.IUniform<THREE.Texture | null> = { value: null }, screen: THREE.IUniform<THREE.Vector2> = { value: new THREE.Vector2(1, 1) }) {
    this.uniforms = { uPicture: picture, uScreen: screen, uHole: { value: this.hole }, uRush: { value: this.rush }, uHalf: half, uPoint: point, uRim: rim, uTime: { value: 0 }, uAim: { value: this.aim }, uReached: { value: 0 }, uAimed: { value: 0 }, uWarns: { value: 0 }, uGolden: { value: 0 }, uZone: { value: this.zone }, uZoneWide: { value: 0 }, uZoneWay: { value: 1 }, uFrees: { value: 0 }, uWaits: { value: 0 }, uLimits: { value: 0 }, uWay: { value: 0 }, uWayLong: { value: new THREE.Vector2() }, uWayColor: { value: this.wayColor }, uWake: { value: this.wake }, uGlow: { value: 0 }, uStreak: { value: 0 }, uFlies: { value: this.flies } };
    const over = { uniforms: this.uniforms, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, depthTest: false, depthWrite: false, side: THREE.DoubleSide } as const;
    this.trail = new THREE.Mesh(this.trailBand.geometry, shader({ vertex: trailVertex, fragment: trailFragment, ...over }));
    this.course = new THREE.Mesh(this.wayBand.geometry, shader({ vertex: wayVertex, fragment: wayFragment, ...over }));
    this.past = new THREE.Mesh(this.wakeBand.geometry, shader({ vertex: wakeVertex, fragment: wakeFragment, ...over }));

    const square = new THREE.BufferGeometry();
    square.setDrawRange(0, 6);
    square.setIndex([0, 1, 2, 2, 1, 3]);
    this.blade = new THREE.Mesh(square, shader({ vertex: bladeVertex, fragment: bladeFragment, ...over }));
    this.band = new THREE.Mesh(square, shader({ vertex: zoneVertex, fragment: zoneFragment, ...over }));

    const squares = new THREE.InstancedBufferGeometry();
    squares.setIndex([0, 1, 2, 2, 1, 3]);
    (this.data.array as Float32Array).fill(-1e3);
    squares.setAttribute("aWay", new THREE.InterleavedBufferAttribute(this.data, 4, 0));
    squares.setAttribute("aTime", new THREE.InterleavedBufferAttribute(this.data, 4, 4));
    squares.setAttribute("aColor", new THREE.InterleavedBufferAttribute(this.data, 4, 8));
    squares.instanceCount = MOST;
    this.sparks = new THREE.Mesh(squares, shader({ vertex: sparkVertex, fragment: sparkFragment, ...over }));

    const beads = new THREE.InstancedBufferGeometry();
    beads.setIndex([0, 1, 2, 2, 1, 3]);
    beads.setAttribute("aWay", new THREE.InterleavedBufferAttribute(this.dropData, 4, 0));
    beads.setAttribute("aKind", new THREE.InterleavedBufferAttribute(this.dropData, 4, 4));
    beads.setAttribute("aColor", new THREE.InterleavedBufferAttribute(this.dropData, 4, 8));
    this.drops = new THREE.Mesh(beads, shader({ vertex: dropVertex.replace("out vec2 vAt;", `${domeChunk}\nout vec2 vAt;`), fragment: dropFragment, ...over }));

    const lights = new THREE.InstancedBufferGeometry();
    lights.setIndex([0, 1, 2, 2, 1, 3]);
    lights.setAttribute("aSweet", new THREE.InterleavedBufferAttribute(this.sweetData, 4, 0));
    lights.setAttribute("aKind", new THREE.InterleavedBufferAttribute(this.sweetData, 2, 4));
    this.sweets = new THREE.Mesh(lights, shader({ vertex: sweetVertex, fragment: sweetFragment, ...over }));

    const lanes = new THREE.InstancedBufferGeometry(), all = new Float32Array(3 * RUSH);
    // Evenly to all sides, and yet nobody sees an order in it.
    for (let i = 0; i < RUSH; i++) all.set([(i * 2.39996) % 6.28319, 0.25 + 2.2 * ((i * 0.75488) % 1), (i * 0.56984) % 1], 3 * i);
    lanes.setIndex([0, 1, 2, 2, 1, 3]);
    lanes.setAttribute("aLane", new THREE.InstancedBufferAttribute(all, 3));
    lanes.instanceCount = RUSH;
    this.stars = new THREE.Mesh(lanes, shader({ vertex: rushVertex, fragment: rushFragment, ...over }));

    [this.stars, this.past, this.sweets, this.course, this.drops, this.sparks, this.band, this.trail, this.blade].forEach((mesh, order) => {
      mesh.frustumCulled = false;
      mesh.renderOrder = order;
      this.scene.add(mesh);
    });
    this.stars.visible = this.band.visible = this.trail.visible = this.course.visible = this.past.visible = this.sweets.visible = this.drops.visible = this.blade.visible = false;
  }

  /** `points` has x, y, how wide and how old for each, the newest first, `count` how many there are. */
  setTrail(points: Float32Array, count: number): void {
    this.trail.visible = count > 1;
    if (count < 2) return;
    lay(points, 4, count, this.trailBand.buffer, (i, side) => [side * points[4 * i + 2]!, points[4 * i + 3]!]);
  }

  /** `points` has x, y, how many metres wide and how old for each, 0 to 1, the newest first. */
  setWake(points: Float32Array, count: number): void {
    this.past.visible = count > 1 && this.glow > 0.01;
    if (!this.past.visible) return;
    lay(points, 4, count, this.wakeBand.buffer, (i, side) => [side * points[4 * i + 2]!, points[4 * i + 3]!]);
    this.past.geometry.setDrawRange(0, 6 * (count - 1));
  }

  /** x, y and how many metres to each side the jelly is wide, for the places through which it will go, from where it is on, or null for none. */
  setWay(points: Float32Array | null, count = 0): void {
    this.course.visible = points !== null && count > 1;
    if (!points || count < 2) return;
    let long = 0, last = 0;
    lay(points, 3, count, this.wayBand.buffer, (i, side) => {
      if (i > last) (long += Math.hypot(points[3 * i]! - points[3 * i - 3]!, points[3 * i + 1]! - points[3 * i - 2]!)), (last = i);
      return [side * points[3 * i + 2]!, long];
    });
    this.long = long;
    this.course.geometry.setDrawRange(0, 6 * (count - 1));
  }

  /** `data` has for each its place in the picture, from how far a jelly touches it there, a number of its own from 0 to 1, how bright it is, 1 as usual and more when the jelly is on its way to it, and what it is, see `Sweet`. */
  setSweets(data: Float32Array, count: number): void {
    this.sweets.visible = count > 0;
    (this.sweets.geometry as THREE.InstancedBufferGeometry).instanceCount = count;
    if (count === 0) return;
    (this.sweetData.array as Float32Array).set(data.subarray(0, SWEET * count));
    this.sweetData.clearUpdateRanges();
    this.sweetData.addUpdateRange(0, SWEET * count);
    this.sweetData.needsUpdate = true;
  }

  /** `data` has `NUMBERS` for each drop, see picture/drops.ts. */
  setDrops(data: Float32Array, count: number): void {
    this.drops.visible = count > 0;
    (this.drops.geometry as THREE.InstancedBufferGeometry).instanceCount = count;
    if (count === 0) return;
    (this.dropData.array as Float32Array).set(data.subarray(0, NUMBERS * count));
    this.dropData.clearUpdateRanges();
    this.dropData.addUpdateRange(0, NUMBERS * count);
    this.dropData.needsUpdate = true;
  }

  add({ kind, x, y, dx = 0, dy = 0, size, life, color, power = 1, wait = 0 }: LightOptions): void {
    const born = this.time + wait, at = FLOATS * this.next;
    (this.data.array as Float32Array).set([x, y, dx, dy, born, life, size, kind, color[0] * power, color[1] * power, color[2] * power, 0], at);
    this.data.addUpdateRange(at, FLOATS);
    this.data.needsUpdate = true;
    this.next = (this.next + 1) % MOST;
    this.until = Math.max(this.until, born + life);
  }

  /** Whether there is anything to draw. */
  prepare(): boolean {
    const { uTime, uReached, uAimed, uWarns, uGolden, uZoneWide, uZoneWay, uFrees, uWaits, uLimits, uWay, uWayLong, uStreak, uGlow } = this.uniforms, pixels = this.long / this.point.value;
    uTime.value = this.time;
    uReached.value = this.reached;
    uAimed.value = this.aimed;
    uWarns.value = this.warns;
    uGolden.value = this.golden;
    uZoneWide.value = this.zoneWide;
    uZoneWay.value = this.zoneWay;
    uFrees.value = this.frees;
    uWaits.value = this.waits;
    uLimits.value = this.limits;
    uWay.value = this.way;
    uStreak.value = this.streak;
    uGlow.value = this.glow;
    uWayLong.value.set(pixels, pixels * this.drawn);
    this.blade.visible = this.aimed > 0.005;
    this.stars.visible = this.rush.w > 0.005;
    this.band.visible = this.frees > 0.005 || this.waits > 0.005 || this.limits > 0.005;
    this.sparks.visible = this.time < this.until;
    return this.scene.children.some(({ visible }) => visible);
  }

  dispose(): void {
    for (const { geometry, material } of this.scene.children as THREE.Mesh[]) {
      geometry.dispose();
      (material as THREE.Material).dispose();
    }
  }
}

/** A band for so many points: two vertices for each, with the place, the direction across, and two numbers of its own. */
function band(samples: number): { readonly geometry: THREE.BufferGeometry; readonly buffer: THREE.InterleavedBuffer } {
  const geometry = new THREE.BufferGeometry(), index: number[] = [], buffer = new THREE.InterleavedBuffer(new Float32Array(12 * samples), 6).setUsage(THREE.DynamicDrawUsage) as THREE.InterleavedBuffer;
  geometry.setAttribute("aPlace", new THREE.InterleavedBufferAttribute(buffer, 4, 0));
  geometry.setAttribute("aAcross", new THREE.InterleavedBufferAttribute(buffer, 2, 4));
  for (let i = 0; i < samples - 1; i++) index.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 2, 2 * i + 1, 2 * i + 3);
  geometry.setIndex(index);
  return { geometry, buffer };
}

function lay(points: Float32Array, stride: number, count: number, buffer: THREE.InterleavedBuffer, own: (i: number, side: 1 | -1) => readonly [number, number]): void {
  const to = buffer.array as Float32Array;
  let nx = 0, ny = 1;
  for (let i = 0; i < count; i++) {
    const at = stride * i, before = stride * Math.max(0, i - 1), after = stride * Math.min(count - 1, i + 1), dx = points[after]! - points[before]!, dy = points[after + 1]! - points[before + 1]!, long = Math.hypot(dx, dy);
    if (long > 1e-5) (nx = -dy / long), (ny = dx / long);
    for (const side of [-1, 1] as const) {
      const [a, b] = own(i, side);
      to.set([points[at]!, points[at + 1]!, nx, ny, a, b], 6 * (2 * i + (side > 0 ? 1 : 0)));
    }
  }
  buffer.needsUpdate = true;
}

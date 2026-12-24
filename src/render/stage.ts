import * as THREE from "three";
import type { BodyShape, DeformedSurface } from "../core/types";
import type { Spot } from "../contract";
import { Governor } from "../app/governor";
import { BakedCube } from "./cube";
import { domeAt } from "./dome";
import { FLAVOURS, flavourIndex } from "./flavours";
import { Herd } from "./herd";
import type { Look } from "./look";
import { Overlay, SWEET, SWEETS } from "./overlay";
import { drawsFloats, floatTarget, ScreenPass, shader, type Uniforms } from "./passes";
import { paths } from "./paths";
import { PAINTING, Places } from "./places";
import { spreadOf, type Spread } from "./shares";
import toneChunk from "./shaders/tone.glsl?raw";
import faceChunk from "./shaders/face.glsl?raw";
import discChunk from "./shaders/disc.glsl?raw";
import skyChunk from "./shaders/sky.glsl?raw";
import lightChunk from "./shaders/light.glsl?raw";
import fleshChunk from "./shaders/flesh.glsl?raw";
import facesVertex from "./shaders/faces.vert.glsl?raw";
import facesFragment from "./shaders/faces.frag.glsl?raw";
import jellyFragment from "./shaders/jelly.frag.glsl?raw";
import skyFragment from "./shaders/sky.frag.glsl?raw";
import titleFragment from "./shaders/title.frag.glsl?raw";
import roomFragment from "./shaders/room.frag.glsl?raw";
import mistFragment from "./shaders/mist.frag.glsl?raw";
import slicesFragment from "./shaders/slices.frag.glsl?raw";
import bloomFragment from "./shaders/bloom.frag.glsl?raw";
import bloomUpFragment from "./shaders/bloomup.frag.glsl?raw";
import developFragment from "./shaders/develop.frag.glsl?raw";

/** How space feels. Whoever turns what happens into light sets it, and the picture follows. */
export interface Mood {
  /** Seconds, for all that moves by itself. */
  clock: number;
  /** Which of the far skies one sees, from 0 to PLACES - 1, and which one comes after that, so that it can be painted in good time. */
  place: number;
  next: number;
  /** How far the sky has gone by, in metres. What flies stays where it is, or nobody could aim. */
  readonly drift: THREE.Vector2;
  /** How far the hole reaches, in metres. What comes nearer is not seen any more. */
  rim: number;
  /** Where the hole is in the picture, how large compared to usual, and which of the TINTS it has. All that is around it goes with it. */
  readonly hole: { readonly at: THREE.Vector2; size: number; tint: number };
  /**
   * The next hole, small and far away: where it is in the picture, how far it reaches there, its colour, and from 0 to 1 how
   * strongly it calls because one can get there now. Around it stands one mark for each of so many `laps` until it is near enough,
   * of which the part `comes` is done, and `hails` is the light of the moment in which it is there.
   */
  readonly far: { readonly at: THREE.Vector2; rim: number; tint: number; calls: number; comes: number; hails: number; laps: number };
  /** How far around the jelly is, as a ring in the hole: at which angle a lap begins, how many radians it has come since, how bright that is, and the light of a full one, all from 0 on. */
  readonly lap: THREE.Vector4;
  readonly lapColor: THREE.Color;
  /** The name of the game around the hole: seconds since it has come, or 0 while it is not there, seconds since the hole takes it in, and which of the FLAVOURS each of its seven letters is. */
  readonly title: { since: number; torn: number; readonly letters: number[] };
  /** The jelly on its way from one to the other: where it is in the picture and how large, and from 0 to 1 how far it is there already instead of where it flies. */
  readonly carried: { readonly at: THREE.Vector2; size: number; much: number };
  /** How bright the rim shines, and how far the hole bends the light: 1 as usual. */
  flare: number;
  bend: number;
  /** Which way all goes around the hole: 1 against the clock, -1 with it. */
  way: 1 | -1;
  /** How fast the gas does that, -1 to 1. It takes a moment to follow. */
  turn: number;
  /** How far the disc leans back from the picture, and by how much the line around which it does is turned, in radians. */
  readonly lean: THREE.Vector2;
  /** What the hole has eaten, which the disc wears for a while: from which side it came, how many seconds ago, how much of a whole jelly, and its colour. */
  readonly meals: { from: number; age: number; much: number; readonly color: THREE.Color }[];
  /** Space that shakes: from where, how far that has got, and how many metres it moves what lies behind there. */
  readonly wave: THREE.Vector4;
  /** How many metres the skin of the jelly shivers. */
  shiver: number;
  /** 0 to 1: how the hole tears at the jelly itself. At all else that comes near it always does. */
  torn: number;
  /** 0 to 1: how much light is in the jelly because it is drawn out. */
  tense: number;
  /** The light around the jelly that is played: its place in the picture, how far that reaches, how strong it is, and its colour. */
  readonly aura: THREE.Vector4;
  readonly auraColor: THREE.Color;
  /** 0 to 1: how near the end is. All loses its colour and gets dark from the edges, but for the jelly. */
  danger: number;
  /** 0 to 1: how far the stars are drawn out, away from the hole. */
  stretch: number;
  /** 0 to 1: light that fills all of the picture but the hole. */
  flash: number;
  /** 0 to 1: how dark it is at the end of a run. */
  gloom: number;
  /** Small lights that jelly catches: the tip of the blade, and the last cut. */
  readonly glows: readonly { readonly at: THREE.Vector3; readonly color: THREE.Color }[];
}

export interface Stage {
  readonly mood: Mood;
  /** What is drawn over the picture: the blade, the way of a throw, and all that sparks. */
  readonly overlay: Overlay;
  /** Half of the picture in the plane of the blade, in metres. */
  readonly half: THREE.Vector2;
  /** What there is to eat, by its number. Whoever knows how far the jelly gets may set how bright each is. */
  readonly sweets: ReadonlyMap<number, Sweet>;
  /** How large something looks at a place of the world, and how far from the middle, since what flies far out flies into the depth: see dome.ts. */
  scaleAt(at: Spot): number;
  /** Where the jelly is in the picture when it is at that place of the world, and how large. */
  jellyAt(at: Spot): { readonly x: number; readonly y: number; readonly size: number };
  /** How the jelly that is played is spread along a way through it, as it is drawn right now, or null when there is none. */
  spread(ax: number, ay: number): Spread | null;
  /** A cut has just been made along this line. Its two parts spring back from it, by so many metres, and shine from there in this colour. */
  wound(from: Spot, to: Spot, back: number, color: THREE.Color): void;
  /** The jelly has just eaten something at this place. It bulges there by so many metres, and the light runs from there. */
  bite(at: Spot, much: number, color: THREE.Color): void;
  /** The jelly that has just come was not there before, and grows to its size. */
  welcome(): void;
  /** Takes the jelly out of the picture, whatever the world does with it from now on, and all that was cut off and has not got to the hole. Tells where that was. */
  hide(): readonly Spot[];
  /** Waits until the browser has compiled everything, without holding up the page, and draws it once. Before that `render` does nothing. */
  start(): Promise<void>;
  /** Whether there is a GPU. A phone takes it away from a page in the background. It comes back by itself, with everything in its place. */
  readonly isAlive: boolean;
  resize(width: number, height: number, pixelRatio: number): void;
  /** Jelly has numbers from 1 on. What has one below 0 is something to eat, and is shown as a light, whatever it looks like. */
  addBody(id: number, shape: Pick<BodyShape, "surface">, surface: DeformedSurface, look: Look): void;
  /** Its surface has changed. */
  updateBody(id: number): void;
  removeBody(id: number): void;
  /** One of the DETAILS, or null to let the frame rate choose. Takes effect at once. */
  setQuality(quality: number | null): void;
  /** `dt` is real time. The picture gets simpler when `gap`, the seconds since the last one, is too long too often. */
  render(dt: number, gap?: number): void;
  dispose(): void;
}

/** Something to eat, as it is shown. */
export interface Sweet {
  /** Where it is in the world, and from how far a jelly touches it. */
  readonly at: Spot;
  readonly reach: number;
  /** 1 as usual, less when the jelly does not get there, and more when it is on its way to it. */
  light: number;
  /** 0 is a pearl of sugar, 1 a comet, 2 a white pearl. */
  what: 0 | 1 | 2;
}
interface Shown extends Sweet {
  readonly at: { x: number; y: number };
  readonly position: Float32Array;
  age: number;
}

/** The size of the picture in which jelly and sky are drawn, relative to the screen, from best looking to fastest. Rim and blade always have all of it. */
const DETAILS = [1, 0.8, 0.66, 0.52, 0.42] as const;
/** Seconds of late frames until the picture gets simpler. Nobody may play a jerky game for longer. */
const PATIENCE = 0.6;
/** More pixels than this for each one of the page cannot be seen. */
const MOST_RATIO = 2, MOST_PIXELS = 4.2e6;
const LAMPS = 2;
/** So many meals at most show in the disc at once. */
const MEALS = 5;
/** What is seen from the hole to the nearest edge of the picture, for each metre between the eye and the plane of the blade. */
const REACH = 0.19;
/** The radius in metres of a jelly for which the flavours are made. */
const SIZE = 0.5;
/** The ring in which one sees what is right behind the hole, in rims. */
const BEND = 2.25;
/** For all jelly at once, so that no buffer has to grow while somebody plays. */
const ROOM = { vertices: 60_000, indices: 360_000 };
/** What was given up loses its light in so many seconds, and in so many the hole gets hold of it. What is new has its size after so many. */
const LOSES = 0.6, GRIPS = 0.1, COMES = 0.32;
/** What there is to eat has its true distance from the jelly when that is less than so many metres, and begins to have it at the other number. */
const NEAR = { from: 1.7, to: 1.0 } as const;
/** One that has eaten swells by so much of its size at most, and is as large as it is again after some three times so many seconds. */
const SWELLS = { by: 0.16, over: 0.13 } as const;
/**
 * A wound: its two sides are as far back as they get after so many seconds, and are where they belong about so many seconds later,
 * which are real ones, so that one sees it while the world stands still. It shines for so long, and its light runs so fast through
 * the jelly, in radii in a second.
 */
const WOUND = { opens: 0.022, back: 0.27, shines: 0.17, runs: 5.5 } as const;
/** The name of the game: how many metres a letter is wide, and how high its first word stands, in a wide picture and in a tall one. */
const TITLE = { wide: { size: 1.13, high: 2.3 }, tall: { size: 1.08, high: 2.7 } } as const;
/** So many bodies at most are there at once: a jelly, and what it has lost. */
const BODIES = 24;
/** The slices of all flavours lie in so many columns and rows, each with so many pixels, and with some room around a jelly, whose radius is 1. */
const COLUMNS = 4, SLICE = 256, WIDE = 2.4;
/** Every so many vertices tell where in the picture there is jelly. */
const SKIPS = 8;
const NOTHING_IN_FRONT = 100;
/** The large light stands behind and above. */
const TO_KEY = new THREE.Vector3(-0.42, 0.72, -0.55).normalize();
/** The light of the rim in each of the colours that a hole can have. disc.glsl has as many. */
const FIRE = [[1.0, 0.50, 0.16], [0.24, 0.58, 1.0], [0.62, 0.30, 1.0], [1.0, 0.24, 0.22], [0.20, 0.95, 0.50]].map(([r, g, b]) => new THREE.Color(r, g, b));
export const TINTS = FIRE.length;

/** Half of how wide something is. */
function reachOf(position: Float32Array): number {
  let left = Infinity, right = -Infinity;
  for (let i = 0; i < position.length; i += 3) (left = Math.min(left, position[i]!)), (right = Math.max(right, position[i]!));
  return (right - left) / 2;
}

/** Jelly before deep space with a black hole in the middle, seen from `eye` metres before the plane in which the blade moves. The nearest edge of the picture is `REACH` of that away from the hole, on a phone as on a computer. */
export function createStage(canvas: HTMLCanvasElement, eye: number): Stage {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, powerPreference: "high-performance" });
  if (!drawsFloats(renderer)) throw new Error("This GPU cannot draw the jelly");
  renderer.autoClear = false;
  const camera = new THREE.PerspectiveCamera(30, 1, eye / 4, eye * 8);
  camera.position.set(0, 0, eye);

  const room = new BakedCube(256, roomFragment), clouds = new ScreenPass(mistFragment, {});
  const mist = new THREE.WebGLRenderTarget(512, 512, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });
  const slices = new THREE.WebGLRenderTarget(COLUMNS * SLICE, COLUMNS * SLICE, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
  const mood: Mood = {
    clock: 0, place: 0, next: 1, drift: new THREE.Vector2(), rim: 1, hole: { at: new THREE.Vector2(), size: 1, tint: 0 }, far: { at: new THREE.Vector2(), rim: 0, tint: 1, calls: 0, comes: 0, hails: 0, laps: 10 }, lap: new THREE.Vector4(0, 0, 0, 0), lapColor: new THREE.Color(), title: { since: 0, torn: 0, letters: ["melon", "orange", "kiwi", "soda", "lollipop", "marble", "galaxy"].map((id) => FLAVOURS.findIndex((one) => one.id === id)) }, carried: { at: new THREE.Vector2(), size: 1, much: 0 }, flare: 1, bend: 1, way: -1, turn: -1, lean: new THREE.Vector2(0.55, -0.35), wave: new THREE.Vector4(0, 0, 0, 0), shiver: 0, torn: 0, tense: 0, aura: new THREE.Vector4(0, 0, 0, 0), auraColor: new THREE.Color(0), danger: 0, stretch: 0, flash: 0, gloom: 0,
    glows: Array.from({ length: LAMPS }, () => ({ at: new THREE.Vector3(0, 0, 1), color: new THREE.Color(0) })),
    meals: Array.from({ length: MEALS }, () => ({ from: 0, age: Infinity, much: 0, color: new THREE.Color(0) })),
  };
  const light = paths(), herd = new Herd(ROOM), bodies = new Map<number, { readonly slot: number; readonly position: Float32Array; readonly isLost: boolean; readonly surface: Pick<BodyShape, "surface">["surface"]; readonly normal: Float32Array; age: number; isNew: boolean }>(), jelly = new THREE.Scene(), sweets = new Map<number, Shown>();
  jelly.matrixWorldAutoUpdate = false;
  jelly.add(herd.mesh);

  const half = new THREE.Vector2(1, 1);
  let moved = true, isOther = false, detail: number = DETAILS[0], screen: Parameters<Stage["resize"]> = [1, 1, 1];
  const governor = new Governor<number>(DETAILS, PATIENCE);
  let isFree = true;
  const faces = () => floatTarget({ depthBuffer: true, count: 2, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const front = faces(), back = faces(), picture = floatTarget({ type: THREE.UnsignedByteType });
  /** From a quarter of the size on. */
  const bloom = Array.from({ length: 4 }, () => floatTarget());

  const places = new Places({ value: half }, { value: mist.texture });
  const shared = {
    ...places.uniforms,
    uHalf: { value: half }, uPoint: { value: 0.01 }, uDot: { value: 0.01 }, uClock: { value: 0 }, uDrift: { value: mood.drift }, uWave: { value: mood.wave },
    uRim: { value: 1 }, uBend: { value: BEND }, uTurn: { value: 1 }, uWay: { value: 1 }, uFlare: { value: 1 }, uGloom: { value: 0 }, uDanger: { value: 0 }, uStretch: { value: 0 }, uFlash: { value: 0 }, uFire: { value: new THREE.Color() },
    uAt: { value: mood.hole.at }, uTint: { value: 0 }, uFar: { value: new THREE.Vector3() }, uFarTint: { value: 1 }, uCalls: { value: 0 }, uComes: { value: new THREE.Vector3() }, uLap: { value: mood.lap }, uLapColor: { value: mood.lapColor },
    uPaths: { value: light }, uLean: { value: new THREE.Vector4() }, uMeals: { value: mood.meals.map(() => new THREE.Vector4()) }, uMealColor: { value: mood.meals.map(({ color }) => color) },
    uMist: { value: mist.texture }, uRoom: { value: room.target.texture }, uToKey: { value: TO_KEY }, uSize: { value: SIZE },
    uGlowAt: { value: mood.glows.map(({ at }) => at) }, uGlow: { value: mood.glows.map(({ color }) => color) },
    uSlices: { value: slices.texture }, uAbsorb: { value: FLAVOURS.flatMap(({ dyes }) => dyes.map(({ absorb }) => new THREE.Vector3(...absorb))) }, uScatter: { value: FLAVOURS.flatMap(({ dyes }) => dyes.map(({ scatter }) => new THREE.Vector3(...scatter))) },
    uGrain: { value: FLAVOURS.map(({ haze, anisotropy, bubbles, flakes }) => new THREE.Vector4(haze, anisotropy, bubbles, flakes)) },
    uViewProjection: { value: new THREE.Matrix4() }, uEye: { value: camera.position }, uRayX: { value: new THREE.Vector3() }, uRayY: { value: new THREE.Vector3() }, uFocusZ: { value: eye },
    uBodies: { value: Array.from({ length: BODIES }, () => new THREE.Vector4()) }, uMiddles: { value: Array.from({ length: BODIES }, () => new THREE.Vector3()) }, uMoves: { value: Array.from({ length: BODIES }, () => new THREE.Vector2()) },
    uParts: { value: new THREE.Vector2(-1, -1) }, uWounds: { value: [new THREE.Vector4(), new THREE.Vector4()] }, uBacks: { value: [new THREE.Vector4(), new THREE.Vector4()] }, uSnap: { value: new THREE.Vector4() }, uAura: { value: mood.aura }, uAuraColor: { value: mood.auraColor },
    uFirst: { value: front.textures[0]! }, uFront: { value: front.textures[0]! }, uFrontRest: { value: front.textures[1]! }, uBack: { value: back.textures[0]! }, uBackRest: { value: back.textures[1]! },
  } satisfies Uniforms;

  const face = (side: THREE.Side, defines: Record<string, number> = {}) => shader({ vertex: facesVertex, fragment: `${faceChunk}\n${facesFragment}`, uniforms: shared, defines: { BODIES, ...defines }, side });
  const nearSide = face(THREE.FrontSide), farSide = face(THREE.BackSide, { BACK: 1 });
  const add = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor } as const;
  const defines = { LAMPS, MEALS, MEDIA: FLAVOURS.length, COLUMNS, WIDE, ...PAINTING };
  const inside = new ScreenPass(slicesFragment, { uSlices: { value: FLAVOURS.map(({ slice }) => slice) } }, { defines });
  const sky = new ScreenPass([toneChunk, discChunk, skyChunk, skyFragment].join("\n"), shared, { defines });
  const body = new ScreenPass(["uniform float uSize; // metres", toneChunk, faceChunk, discChunk, skyChunk, lightChunk, fleshChunk, jellyFragment].join("\n"), shared, { defines });
  // It says nothing of itself in the alpha, or it would count as the jelly that is played.
  const title = new ScreenPass(["uniform float uSize; // metres", toneChunk, discChunk, skyChunk, lightChunk, fleshChunk, titleFragment].join("\n"), { ...shared, uTitle: { value: new THREE.Vector4() }, uLetters: { value: mood.title.letters } }, { defines, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
  const bloomDown = new ScreenPass(bloomFragment, { uSource: { value: null }, uFirst: { value: false } });
  const bloomUp = new ScreenPass(bloomUpFragment, { uSource: { value: null }, uGain: { value: 0.8 } }, add);
  const develop = new ScreenPass([toneChunk, discChunk, developFragment].join("\n"), { ...shared, uSource: { value: picture.texture }, uBloom: { value: bloom[0]!.texture } }, { defines });
  const screenPixels = { value: new THREE.Vector2(1, 1) }, overlay = new Overlay(shared.uHalf, shared.uPoint, shared.uRim, { value: picture.texture }, screenPixels);

  function resize(width: number, height: number, wantedRatio: number): void {
    screen = [width, height, wantedRatio];
    const ratio = Math.min(Math.max(wantedRatio, 1), MOST_RATIO, Math.sqrt(MOST_PIXELS / (width * height)));
    const wide = Math.max(1, Math.round(width * ratio)), high = Math.max(1, Math.round(height * ratio)), least = Math.min(width, height);
    if (canvas.width !== wide || canvas.height !== high) renderer.setSize(wide, high, false);
    screenPixels.value.set(wide, high);
    Object.assign(canvas.style, { width: `${width}px`, height: `${height}px` });
    const before = half.x / half.y;
    half.set((eye * REACH * width) / least, (eye * REACH * height) / least);
    isOther ||= Math.abs(half.x / half.y / before - 1) > 0.02;
    camera.aspect = width / height;
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(half.y / eye));
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    shared.uPoint.value = (2 * half.x) / width;
    shared.uRayX.value.set(half.x / eye, 0, 0);
    shared.uRayY.value.set(0, half.y / eye, 0);
    shared.uViewProjection.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);

    const w = Math.max(2, Math.round(wide * detail)), h = Math.max(2, Math.round(high * detail));
    shared.uDot.value = (2 * half.x) / w;
    for (const target of [front, back, picture]) target.setSize(w, h);
    bloom.forEach((target, i) => target.setSize(Math.max(1, w >> (i + 2)), Math.max(1, h >> (i + 2))));
  }

  function peel(target: THREE.WebGLRenderTarget, material: THREE.Material, empty: number): void {
    renderer.setRenderTarget(target);
    renderer.setClearColor(0x000000, empty);
    renderer.clear(true, true, false);
    herd.mesh.material = material;
    renderer.render(jelly, camera);
  }

  const area = new THREE.Vector4(), middle = new THREE.Vector2();
  /** Seconds since the jelly has eaten something. */
  let ate = Infinity;
  /**
   * Finds how far behind the plane of the blade each body flies, and how much light is left in it. Returns the part of the picture
   * in which there is jelly, in its pixels, or null when there is none.
   */
  function place(dt: number): THREE.Vector4 | null {
    let left = Infinity, low = Infinity, right = -Infinity, high = -Infinity;
    ate = Math.min(ate + dt, 9);
    for (const one of bodies.values()) {
      const { position, slot, isLost } = one, many = Math.ceil(position.length / (3 * SKIPS));
      one.age += dt;
      middle.set(0, 0);
      for (let i = 0; i < position.length; i += 3 * SKIPS) (middle.x += position[i]! / many), (middle.y += position[i + 1]! / many);
      const own = !isLost, seen = isLost ? around(middle) : jellyAt(middle), deep = eye * (1 / seen.size - 1), aside = seen.x / seen.size - middle.x, up = seen.y / seen.size - middle.y, torn = isLost ? Math.min(1, one.age / GRIPS) : mood.torn, grown = one.isNew ? Math.min(1, one.age / COMES) : 1;
      shared.uBodies.value[slot]!.set(deep, isLost ? Math.max(0, 1 - one.age / LOSES) : own ? 1 + mood.tense : 1, own ? mood.shiver : 0, torn);
      // A little too large for a moment, and then as it is.
      shared.uMiddles.value[slot]!.set(middle.x, middle.y, (grown < 1 ? 1 - (1 - grown) ** 3 * Math.cos(4.2 * grown) : 1) * (isLost ? 1 : 1 + SWELLS.by * (ate / SWELLS.over) * Math.exp(1 - ate / SWELLS.over)));
      shared.uMoves.value[slot]!.set(aside, up);
      // Its nearest end can already be at the rim.
      if (torn > 0 && Math.hypot(middle.x, middle.y) < 2 * mood.rim) (left = Math.min(left, -mood.rim)), (right = Math.max(right, mood.rim)), (low = Math.min(low, -mood.rim)), (high = Math.max(high, mood.rim));
      for (let i = 0; i < position.length; i += 3 * SKIPS) {
        const near = eye / (eye - position[i + 2]! + deep), x = (position[i]! + aside) * near, y = (position[i + 1]! + up) * near;
        if (x < left) left = x;
        if (x > right) right = x;
        if (y < low) low = y;
        if (y > high) high = y;
      }
    }
    const spare = 0.5 * SIZE, { width, height } = picture, at = (a: number, reach: number, size: number): number => Math.round((0.5 + 0.5 * Math.min(1, Math.max(-1, a / reach))) * size);
    const x = at(left - spare, half.x, width), y = at(low - spare, half.y, height), w = at(right + spare, half.x, width) - x, h = at(high + spare, half.y, height) - y;
    return w > 0 && h > 0 ? area.set(x, y, w, h) : null;
  }

  /** Where something around the hole is in the picture, and how large. */
  function around(at: Spot): { readonly x: number; readonly y: number; readonly size: number } {
    const { at: hole, size: large } = mood.hole, size = large * domeAt(at, half);
    return { x: hole.x + size * at.x, y: hole.y + size * at.y, size };
  }

  /** The jelly does not fall back with a hole that it leaves behind. It flies on from where that was. */
  function jellyAt(at: Spot): { readonly x: number; readonly y: number; readonly size: number } {
    const { at: there, size, much } = mood.carried, here = domeAt(at, half), mix = THREE.MathUtils.lerp;
    return { x: mix(here * at.x, there.x, much), y: mix(here * at.y, there.y, much), size: mix(here, size, much) };
  }

  /** The last wound: which bodies have it, by which of their vertices, for how long, and how far it springs back at most. */
  let parts: Part[] = [], since = Infinity, springs = 0;
  const shines = new THREE.Color();

  function wound(from: Spot, to: Spot, much: number, color: THREE.Color): void {
    const dx = to.x - from.x, dy = to.y - from.y, long = Math.hypot(dx, dy) || 1, found: Part[] = [];
    for (const [id, { age, position, surface: { kind } }] of bodies) {
      if (age > 0) continue;
      const face: number[] = [];
      for (let v = 0; v < kind.length; v++) if (kind[v] === 1 && Math.abs((position[3 * v]! - from.x) * dy - (position[3 * v + 1]! - from.y) * dx) < 0.03 * long) face.push(v);
      if (face.length > 2) found.push({ id, face });
    }
    open(found.sort((a, b) => b.face.length - a.face.length).slice(0, 2), much, color);
  }

  function bite(at: Spot, much: number, color: THREE.Color): void {
    ate = 0;
    for (const [id, one] of bodies) {
      if (one.isLost) continue;
      const { position } = one;
      let nearest = 0, least = Infinity;
      for (let i = 0; i < position.length; i += 3) {
        const far = (position[i]! - at.x) ** 2 + (position[i + 1]! - at.y) ** 2 + position[i + 2]! ** 2;
        if (far < least) (least = far), (nearest = i / 3);
      }
      return open([{ id, face: [nearest] }], -much, color);
    }
  }

  function open(wounds: Part[], much: number, color: THREE.Color): void {
    parts = wounds;
    [since, springs] = [0, much];
    shines.copy(color);
    shared.uParts.value.set(-1, -1);
    parts.forEach(({ id, face }, i) => {
      const { slot, surface: { rest, restNormal } } = bodies.get(id)!, at = [0, 0, 0], out = [0, 0, 0];
      for (const v of face) for (let k = 0; k < 3; k++) (at[k]! += rest[3 * v + k]! / face.length), (out[k]! += restNormal[3 * v + k]!);
      const size = Math.hypot(...out) || 1, [a, b, c] = out.map((n) => -n / size) as [number, number, number];
      shared.uParts.value.setComponent(i, slot);
      shared.uWounds.value[i]!.set(a, b, c, -(a * at[0]! + b * at[1]! + c * at[2]!));
    });
  }

  /** Goes on with the last wound. */
  function heal(dt: number): void {
    since += dt;
    const { opens, back: closes, shines: glows, runs } = WOUND, much = springs * (1 - Math.exp(-since / opens)) * Math.exp(-((since / closes) ** 2)), light = 0.06 + Math.exp(-since / glows);
    if (since > 4 * closes) return void shared.uParts.value.set(-1, -1);
    shared.uSnap.value.set(shines.r * light, shines.g * light, shines.b * light, runs * since);
    parts.forEach(({ id, face }, i) => {
      const one = bodies.get(id);
      if (!one) return;
      let x = 0, y = 0;
      for (const v of face) (x -= one.normal[3 * v]!), (y -= one.normal[3 * v + 1]!);
      const size = Math.hypot(x, y) || 1;
      shared.uBacks.value[i]!.set(x / size, y / size, 0, much);
    });
  }

  const eaten = new Float32Array(SWEET * SWEETS), mine = new THREE.Vector3();
  /** Shows what there is to eat, each where the middle of its surface is. */
  function serve(dt: number): void {
    let count = 0;
    for (const { isLost, slot } of bodies.values()) if (!isLost) mine.copy(shared.uMiddles.value[slot]!);
    const { at: hole, size: large } = mood.hole, mineScale = domeAt(mine, half);
    for (const [id, one] of sweets) {
      if (count === SWEETS) break;
      one.age += dt;
      const { position, at, light, what } = one, many = position.length / 3;
      (at.x = 0), (at.y = 0);
      for (let i = 0; i < position.length; i += 3) (at.x += position[i]! / many), (at.y += position[i + 1]! / many);
      // Far out the picture is drawn together, and there one could seem to touch what is still far away. So next to the jelly each has its true distance from that.
      const own = domeAt(at, half), dx = at.x - mine.x, dy = at.y - mine.y, near = bodies.size ? THREE.MathUtils.smoothstep(NEAR.from - Math.hypot(dx, dy), 0, NEAR.from - NEAR.to) : 0, mix = (a: number, b: number) => a + near * (b - a);
      eaten.set([hole.x + large * mix(own * at.x, mineScale * (mine.x + dx)), hole.y + large * mix(own * at.y, mineScale * (mine.y + dy)), large * mix(own, mineScale) * one.reach * Math.min(1, one.age / COMES), (id * -0.618034) % 1, light, what], SWEET * count++);
    }
    overlay.setSweets(eaten, count);
  }

  function apply(step: number): void {
    detail = step;
    resize(...screen);
  }

  function render(dt: number, gap = dt): void {
    if (!isAlive) return;
    if (isFree && governor.watch(gap)) apply(governor.quality);
    const where = place(dt);
    if (moved) herd.update();
    moved = false;
    const { clock, flare, bend, way, turn, lean, meals, danger, stretch, flash, gloom, hole, far } = mood, rim = Math.max(mood.rim * hole.size, 1e-3);
    shared.uClock.value = clock;
    shared.uRim.value = rim;
    shared.uBend.value = BEND * rim * bend;
    shared.uTurn.value = turn;
    shared.uWay.value = way;
    shared.uTint.value = hole.tint;
    shared.uFar.value.set(far.at.x, far.at.y, far.rim);
    shared.uFarTint.value = far.tint;
    shared.uCalls.value = far.calls;
    shared.uComes.value.set(far.comes, far.hails, far.laps);
    overlay.hole.set(hole.at.x, hole.at.y, hole.size);
    shared.uLean.value.set(Math.sin(lean.x), Math.cos(lean.x), Math.cos(lean.y), Math.sin(lean.y));
    meals.forEach(({ from, age, much }, i) => shared.uMeals.value[i]!.set(discTurn(from, lean), age, much, from));
    shared.uFlare.value = flare;
    shared.uFire.value.copy(FIRE[hole.tint]!).multiplyScalar(flare);
    heal(dt);
    serve(dt);
    shared.uDanger.value = danger;
    shared.uStretch.value = stretch;
    shared.uFlash.value = flash;
    shared.uGloom.value = gloom;
    // Another form of the picture, for which it is painted otherwise.
    if (isOther) places.open(renderer, mood.place, BEND * mood.rim);
    else places.go(renderer, dt, mood.place, mood.next);
    isOther = false;
    peel(front, nearSide, NOTHING_IN_FRONT);
    peel(back, farSide, -NOTHING_IN_FRONT);
    sky.draw(renderer, picture);
    const { since: comes, torn } = mood.title;
    if (comes > 0) {
      const { size, high } = half.y > half.x ? TITLE.tall : TITLE.wide;
      (title.uniforms.uTitle!.value as THREE.Vector4).set(comes, torn, size, high);
      title.draw(renderer, picture);
    }
    if (where) body.draw(renderer, picture, where);
    let from = picture;
    for (const target of bloom) {
      bloomDown.uniforms.uSource!.value = from.texture;
      bloomDown.uniforms.uFirst!.value = from === picture;
      bloomDown.draw(renderer, target);
      from = target;
    }
    for (let i = bloom.length - 1; i > 0; i--) {
      bloomUp.uniforms.uSource!.value = bloom[i]!.texture;
      bloomUp.draw(renderer, bloom[i - 1]!);
    }
    develop.draw(renderer, null);
    if (overlay.prepare()) renderer.render(overlay.scene, camera);
  }

  let isAlive = false;
  async function start(): Promise<void> {
    const wait: Promise<unknown>[] = [];
    for (const material of [nearSide, farSide]) {
      herd.mesh.material = material;
      wait.push(renderer.compileAsync(jelly, camera));
    }
    for (const { scene } of [room.pass, clouds, inside, places.pass, sky, title, body, bloomDown, bloomUp, develop, overlay]) wait.push(renderer.compileAsync(scene, camera));
    await Promise.all(wait);
    if (renderer.getContext().isContextLost()) return;
    room.draw(renderer);
    clouds.draw(renderer, mist);
    inside.draw(renderer, slices);
    places.open(renderer, mood.place, BEND * mood.rim);
    isAlive = true;
  }
  const lose = () => void (isAlive = false), restore = () => void start();
  canvas.addEventListener("webglcontextlost", lose);
  canvas.addEventListener("webglcontextrestored", restore);

  function removeBody(id: number): void {
    if (sweets.delete(id) || !bodies.delete(id)) return;
    herd.remove(id);
    moved = true;
  }

  /** Whether the jelly has been taken out of the picture, and what puts the one that came after that into it. */
  let isHidden = false, late: (() => void) | null = null;

  apply(governor.quality);
  return {
    mood, overlay, half, sweets, start, resize, removeBody, render, wound, bite,
    welcome() {
      isHidden = false;
      late?.();
      late = null;
      for (const one of bodies.values()) if (!one.isLost) one.isNew = true;
    },
    hide() {
      const were: Spot[] = [];
      isHidden = true;
      for (const [id, { isLost, slot }] of bodies) {
        const { x, y } = shared.uMiddles.value[slot]!;
        if (isLost && Math.hypot(x, y) < 1.6 * mood.rim) continue;
        if (isLost) were.push({ x, y });
        removeBody(id);
      }
      return were;
    },
    scaleAt: (at) => domeAt(at, half), jellyAt,
    spread(ax, ay) {
      for (const { isLost, position, surface } of bodies.values()) if (!isLost) return spreadOf(position, surface.indices, ax, ay);
      return null;
    },
    get isAlive() {
      return isAlive;
    },
    addBody(id, { surface }, { position, normal }, { flavour, isLost = false }) {
      removeBody(id);
      if (id < 0) return void sweets.set(id, { position, reach: reachOf(position), age: 0, at: { x: position[0]!, y: position[1]! }, light: 1, what: 0 });
      const add = (): void => {
        const taken = new Set([...bodies.values()].map(({ slot }) => slot));
        let slot = 0;
        while (taken.has(slot)) slot++;
        if (slot === BODIES) return;
        // A vertex knows its body, what that is made of, and the kind of its surface.
        const { kind, rest, indices } = surface, base = 64 * slot + 4 * flavourIndex(flavour);
        herd.add(id, { position, normal, rest, code: Float32Array.from(kind, (k) => base + k), indices });
        bodies.set(id, { slot, position, normal, surface, isLost, age: 0, isNew: false });
        moved = true;
      };
      // For the world a jelly that has burst goes on and gets a new body when it eats. The next one is told apart by its welcome.
      if (isHidden && !isLost) late = add;
      else add();
    },
    updateBody(id) {
      if (!bodies.has(id)) return;
      herd.move(id);
      moved = true;
    },
    setQuality(quality) {
      isFree = quality === null;
      apply(quality === null ? governor.quality : DETAILS[quality]!);
    },
    dispose() {
      lose();
      canvas.removeEventListener("webglcontextlost", lose);
      canvas.removeEventListener("webglcontextrestored", restore);
      for (const one of [herd, overlay, nearSide, farSide, room, clouds, inside, places, sky, title, body, bloomDown, bloomUp, develop, mist, slices, light, front, back, picture, ...bloom, renderer]) one.dispose();
    },
  };
}

/** A body with a wound, and the vertices of its face. */
interface Part {
  readonly id: number;
  readonly face: readonly number[];
}

/** The angle around the disc at which something comes that one sees come from such a side of the picture. */
function discTurn(from: number, { x: lean, y: line }: THREE.Vector2): number {
  return Math.atan2(Math.sin(from - line) / Math.cos(lean), Math.cos(from - line));
}

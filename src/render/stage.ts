import * as THREE from "three";
import type { BodyShape, DeformedSurface } from "../core/types";
import { Governor } from "../app/governor";
import { BakedCube } from "./cube";
import { FLAVOURS, flavourIndex } from "./flavours";
import { Herd } from "./herd";
import type { Look } from "./look";
import { Overlay } from "./overlay";
import { drawsFloats, floatTarget, ScreenPass, shader, type Uniforms } from "./passes";
import toneChunk from "./shaders/tone.glsl?raw";
import faceChunk from "./shaders/face.glsl?raw";
import skyChunk from "./shaders/sky.glsl?raw";
import lightChunk from "./shaders/light.glsl?raw";
import facesVertex from "./shaders/faces.vert.glsl?raw";
import facesFragment from "./shaders/faces.frag.glsl?raw";
import jellyFragment from "./shaders/jelly.frag.glsl?raw";
import skyFragment from "./shaders/sky.frag.glsl?raw";
import roomFragment from "./shaders/room.frag.glsl?raw";
import mistFragment from "./shaders/mist.frag.glsl?raw";
import bloomFragment from "./shaders/bloom.frag.glsl?raw";
import bloomUpFragment from "./shaders/bloomup.frag.glsl?raw";
import developFragment from "./shaders/develop.frag.glsl?raw";

/** How space feels. Whoever turns what happens into light sets it, and the picture follows. */
export interface Mood {
  /** Seconds, for all that moves by itself. */
  clock: number;
  /** How far the sky has gone by, in metres. What flies stays where it is, or nobody could aim. */
  readonly drift: THREE.Vector2;
  /** How far the hole reaches, in metres. What comes nearer is not seen any more. */
  rim: number;
  /** How bright the rim shines, and how far the hole bends the light: 1 as usual. */
  flare: number;
  bend: number;
  /** Which way all goes around the hole: 1 against the clock, -1 with it. */
  turn: number;
  /** Space that shakes: from where, how far that has got, and how many metres it moves what lies behind there. */
  readonly wave: THREE.Vector4;
  /** 0 to 1: how much light is still in the faces of the last cut. */
  fresh: number;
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
  /** Waits until the browser has compiled everything, without holding up the page, and draws it once. Before that `render` does nothing. */
  start(): Promise<void>;
  /** Whether there is a GPU. A phone takes it away from a page in the background. It comes back by itself, with everything in its place. */
  readonly isAlive: boolean;
  resize(width: number, height: number, pixelRatio: number): void;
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

/** The size of the picture in which jelly and sky are drawn, relative to the screen, from best looking to fastest. Rim and blade always have all of it. */
const DETAILS = [1, 0.8, 0.66, 0.52, 0.42] as const;
/** Seconds of late frames until the picture gets simpler. Nobody may play a jerky game for longer. */
const PATIENCE = 0.6;
/** More pixels than this for each one of the page cannot be seen. */
const MOST_RATIO = 2, MOST_PIXELS = 4.2e6;
const LAMPS = 2;
/** What is seen from the hole to the nearest edge of the picture, for each metre between the eye and the plane of the blade. */
const REACH = 0.25;
/** The radius in metres of a jelly for which the flavours are made. */
const SIZE = 0.5;
/** The ring in which one sees what is right behind the hole, in rims. */
const BEND = 2.25;
/** For all jelly at once, so that no buffer has to grow while somebody plays. */
const ROOM = { vertices: 60_000, indices: 360_000 };
/** What was given up loses its light in so many seconds and steps, since each step has to be sent. */
const LOSES = { over: 0.45, steps: 8 } as const;
/** Every so many vertices tell where in the picture there is jelly. */
const SKIPS = 8;
const NOTHING_IN_FRONT = 100;
/** The large light stands behind and above. */
const TO_KEY = new THREE.Vector3(-0.42, 0.72, -0.55).normalize();
/** The light of the rim. */
const FIRE = new THREE.Color(1.0, 0.50, 0.16);

/** Jelly before deep space with a black hole in the middle, seen from `eye` metres before the plane in which the blade moves. The nearest edge of the picture is `REACH` of that away from the hole, on a phone as on a computer. */
export function createStage(canvas: HTMLCanvasElement, eye: number): Stage {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, powerPreference: "high-performance" });
  if (!drawsFloats(renderer)) throw new Error("This GPU cannot draw the jelly");
  renderer.autoClear = false;
  const camera = new THREE.PerspectiveCamera(30, 1, eye / 2, eye * 1.5);
  camera.position.set(0, 0, eye);

  const room = new BakedCube(256, roomFragment), clouds = new ScreenPass(mistFragment, {});
  const mist = new THREE.WebGLRenderTarget(512, 512, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });
  const mood: Mood = {
    clock: 0, drift: new THREE.Vector2(), rim: 1, flare: 1, bend: 1, turn: -1, wave: new THREE.Vector4(0, 0, 0, 0), fresh: 0, gloom: 0,
    glows: Array.from({ length: LAMPS }, () => ({ at: new THREE.Vector3(0, 0, 1), color: new THREE.Color(0) })),
  };
  const herd = new Herd(ROOM), bodies = new Map<number, { readonly position: Float32Array; readonly life: Float32Array; age: number }>(), jelly = new THREE.Scene();
  jelly.matrixWorldAutoUpdate = false;
  jelly.add(herd.mesh);

  const half = new THREE.Vector2(1, 1);
  let moved = true, detail: number = DETAILS[0], screen: Parameters<Stage["resize"]> = [1, 1, 1];
  const governor = new Governor<number>(DETAILS, PATIENCE);
  let isFree = true;
  const faces = () => floatTarget({ depthBuffer: true, count: 2, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const front = faces(), back = faces(), picture = floatTarget({ type: THREE.UnsignedByteType });
  /** From a quarter of the size on. */
  const bloom = Array.from({ length: 4 }, () => floatTarget());

  const shared = {
    uHalf: { value: half }, uPoint: { value: 0.01 }, uDot: { value: 0.01 }, uClock: { value: 0 }, uDrift: { value: mood.drift }, uWave: { value: mood.wave },
    uRim: { value: 1 }, uBend: { value: BEND }, uTurn: { value: 1 }, uFlare: { value: 1 }, uGloom: { value: 0 }, uFresh: { value: 0 }, uFire: { value: FIRE.clone() },
    uMist: { value: mist.texture }, uRoom: { value: room.target.texture }, uToKey: { value: TO_KEY }, uSize: { value: SIZE },
    uGlowAt: { value: mood.glows.map(({ at }) => at) }, uGlow: { value: mood.glows.map(({ color }) => color) },
    uAbsorb: { value: FLAVOURS.map(({ absorb }) => new THREE.Vector3(...absorb)) }, uScatter: { value: FLAVOURS.map(({ scatter }) => new THREE.Vector3(...scatter)) },
    uGrain: { value: FLAVOURS.map(({ haze, anisotropy }) => new THREE.Vector2(haze, anisotropy)) },
    uViewProjection: { value: new THREE.Matrix4() }, uEye: { value: camera.position }, uRayX: { value: new THREE.Vector3() }, uRayY: { value: new THREE.Vector3() }, uFocusZ: { value: eye },
    uFirst: { value: front.textures[0]! }, uFront: { value: front.textures[0]! }, uFrontRest: { value: front.textures[1]! }, uBack: { value: back.textures[0]! }, uBackRest: { value: back.textures[1]! },
  } satisfies Uniforms;

  const face = (side: THREE.Side, defines: Record<string, number> = {}) => shader({ vertex: facesVertex, fragment: `${faceChunk}\n${facesFragment}`, uniforms: shared, defines, side });
  const nearSide = face(THREE.FrontSide), farSide = face(THREE.BackSide, { BACK: 1 });
  const add = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor } as const;
  const sky = new ScreenPass([toneChunk, skyChunk, skyFragment].join("\n"), shared);
  const body = new ScreenPass(["uniform float uSize; // metres", toneChunk, faceChunk, skyChunk, lightChunk, jellyFragment].join("\n"), shared, { defines: { LAMPS, MEDIA: FLAVOURS.length } });
  const bloomDown = new ScreenPass(bloomFragment, { uSource: { value: null }, uFirst: { value: false } });
  const bloomUp = new ScreenPass(bloomUpFragment, { uSource: { value: null }, uGain: { value: 0.8 } }, add);
  const develop = new ScreenPass(developFragment, { ...shared, uSource: { value: picture.texture }, uBloom: { value: bloom[0]!.texture } });
  const overlay = new Overlay(shared.uHalf, shared.uPoint, shared.uRim);

  function resize(width: number, height: number, wantedRatio: number): void {
    screen = [width, height, wantedRatio];
    const ratio = Math.min(Math.max(wantedRatio, 1), MOST_RATIO, Math.sqrt(MOST_PIXELS / (width * height)));
    const wide = Math.max(1, Math.round(width * ratio)), high = Math.max(1, Math.round(height * ratio)), least = Math.min(width, height);
    if (canvas.width !== wide || canvas.height !== high) renderer.setSize(wide, high, false);
    Object.assign(canvas.style, { width: `${width}px`, height: `${height}px` });
    half.set((eye * REACH * width) / least, (eye * REACH * height) / least);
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

  const area = new THREE.Vector4();
  /** The part of the picture in which there is jelly, in its pixels, or null when there is none. */
  function areaOfJelly(): THREE.Vector4 | null {
    let left = Infinity, low = Infinity, right = -Infinity, high = -Infinity;
    for (const { position } of bodies.values()) for (let i = 0; i < position.length; i += 3 * SKIPS) {
      const near = eye / (eye - position[i + 2]!), x = position[i]! * near, y = position[i + 1]! * near;
      if (x < left) left = x;
      if (x > right) right = x;
      if (y < low) low = y;
      if (y > high) high = y;
    }
    const spare = 0.5 * SIZE, { width, height } = picture, at = (a: number, reach: number, size: number): number => Math.round((0.5 + 0.5 * Math.min(1, Math.max(-1, a / reach))) * size);
    const x = at(left - spare, half.x, width), y = at(low - spare, half.y, height), w = at(right + spare, half.x, width) - x, h = at(high + spare, half.y, height) - y;
    return w > 0 && h > 0 ? area.set(x, y, w, h) : null;
  }

  /** Lets the light go out of what was given up. */
  function fade(dt: number): void {
    for (const [id, one] of bodies) {
      if (one.age === Infinity) continue;
      one.age += dt;
      const now = Math.ceil(LOSES.steps * Math.max(0, 1 - one.age / LOSES.over)) / LOSES.steps;
      if (now === one.life[0]) continue;
      one.life.fill(now);
      herd.changeLife(id);
      moved = true;
      if (now === 0) one.age = Infinity;
    }
  }

  function apply(step: number): void {
    detail = step;
    resize(...screen);
  }

  function render(dt: number, gap = dt): void {
    if (!isAlive) return;
    if (isFree && governor.watch(gap)) apply(governor.quality);
    fade(dt);
    if (moved) herd.update();
    moved = false;
    const { clock, rim, flare, bend, turn, fresh, gloom } = mood;
    shared.uClock.value = clock;
    shared.uRim.value = rim;
    shared.uBend.value = BEND * rim * bend;
    shared.uTurn.value = turn;
    shared.uFlare.value = flare;
    shared.uFire.value.copy(FIRE).multiplyScalar(flare);
    shared.uFresh.value = fresh;
    shared.uGloom.value = gloom;
    peel(front, nearSide, NOTHING_IN_FRONT);
    peel(back, farSide, -NOTHING_IN_FRONT);
    sky.draw(renderer, picture);
    const where = areaOfJelly();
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
    for (const { scene } of [room.pass, clouds, sky, body, bloomDown, bloomUp, develop, overlay]) wait.push(renderer.compileAsync(scene, camera));
    await Promise.all(wait);
    if (renderer.getContext().isContextLost()) return;
    room.draw(renderer);
    clouds.draw(renderer, mist);
    isAlive = true;
  }
  const lose = () => void (isAlive = false), restore = () => void start();
  canvas.addEventListener("webglcontextlost", lose);
  canvas.addEventListener("webglcontextrestored", restore);

  function removeBody(id: number): void {
    if (!bodies.delete(id)) return;
    herd.remove(id);
    moved = true;
  }

  apply(governor.quality);
  return {
    mood, overlay, half, start, resize, removeBody, render,
    get isAlive() {
      return isAlive;
    },
    addBody(id, { surface: { kind, rest, indices } }, { position, normal }, { flavour, isLost }) {
      removeBody(id);
      const base = 4 * flavourIndex(flavour), life = new Float32Array(kind.length).fill(1);
      herd.add(id, { position, normal, rest, code: Float32Array.from(kind, (k) => base + k), life, indices });
      bodies.set(id, { position, life, age: isLost ? 0 : Infinity });
      moved = true;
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
      for (const one of [herd, overlay, nearSide, farSide, room, clouds, sky, body, bloomDown, bloomUp, develop, mist, front, back, picture, ...bloom, renderer]) one.dispose();
    },
  };
}

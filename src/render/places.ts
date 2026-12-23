import * as THREE from "three";
import type { Spot } from "../contract";
import { ScreenPass, type Uniforms } from "./passes";
import placesFragment from "./shaders/places.frag.glsl?raw";

/** So many far skies there are. places.frag.glsl paints as many. */
export const PLACES = 7;
/** Where the next hole is seen from each place, in halves of a wide picture and of a tall one: where the painting leaves room, and nothing flies. */
const FAR: readonly (readonly [Spot, Spot])[] = [
  [{ x: 0.80, y: -0.64 }, { x: 0.58, y: -0.57 }], [{ x: 0.80, y: -0.62 }, { x: 0.58, y: -0.57 }], [{ x: -0.80, y: -0.64 }, { x: 0.58, y: -0.57 }], [{ x: 0.80, y: -0.64 }, { x: 0.58, y: -0.57 }],
  [{ x: -0.80, y: 0.62 }, { x: 0.58, y: -0.57 }], [{ x: -0.80, y: -0.62 }, { x: 0.58, y: -0.57 }], [{ x: 0.74, y: 0.60 }, { x: -0.56, y: 0.60 }],
];
/** Where the next hole is in the picture, `half` of which is so large, when one is at a place. */
export function farFrom(place: number, half: Spot): Spot {
  const { x, y } = FAR[place]![half.x > half.y ? 0 : 1];
  return { x: x * half.x, y: y * half.y };
}
/** Metres from the hole to the side of a painting, and pixels along each side of it. sky.glsl has to know both. */
export const PAINTING = { REACHES: "9.0", PIXELS: "1536.0" } as const;
/** It is painted in so many strips, one in each frame, so that nobody feels it. Somebody who waits for it gets more of them at once. */
const STRIPS = 24, HURRIED = 3;
/** Metres in a second by which a new sky spreads out from the hole. */
const SPREADS = 7.5;

/** The far sky: the one that is seen, and behind it the next one, which is painted long before anybody gets there. */
export class Places {
  readonly uniforms: { readonly uSky: THREE.IUniform<THREE.Texture>; readonly uNext: THREE.IUniform<THREE.Texture>; readonly uSpread: THREE.IUniform<number> };
  readonly pass: ScreenPass;
  private readonly targets: [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget];
  /** Which place each of the two paintings shows, and how many strips of the second one are done. */
  private here = -1;
  private there = -1;
  private done = 0;

  constructor(private readonly half: THREE.IUniform<THREE.Vector2>, mist: THREE.IUniform<THREE.Texture>) {
    const size = Number(PAINTING.PIXELS);
    const target = () => new THREE.WebGLRenderTarget(size, size, { depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.MirroredRepeatWrapping, wrapT: THREE.MirroredRepeatWrapping });
    this.targets = [target(), target()];
    this.uniforms = { uSky: { value: this.targets[0].texture }, uNext: { value: this.targets[1].texture }, uSpread: { value: 0 } };
    this.pass = new ScreenPass(placesFragment, { uHalf: half, uMist: mist, uBend: { value: 1.8 }, uPlace: { value: 0 } } satisfies Uniforms, { defines: PAINTING });
  }

  /** Paints a place at once, for the beginning and when the window has another form. `bend` is the radius of the ring in which one sees what is right behind the hole. */
  open(renderer: THREE.WebGLRenderer, place: number, bend: number): void {
    this.pass.uniforms.uBend!.value = bend;
    [this.here, this.there, this.uniforms.uSpread.value] = [place, -1, 0];
    this.paint(renderer, this.targets[0], place, 0, STRIPS);
  }

  /** Goes on by `dt` seconds. `place` is where one is, and `next` where one gets after that. Call it before each picture. */
  go(renderer: THREE.WebGLRenderer, dt: number, place: number, next: number): void {
    const { uniforms: { uSpread, uSky, uNext }, targets, half: { value: { x, y } } } = this;
    if (uSpread.value > 0) {
      uSpread.value += SPREADS * dt;
      if (uSpread.value < 1.2 * Math.hypot(x, y)) return;
      targets.reverse();
      [this.here, this.there, uSpread.value, uSky.value, uNext.value] = [this.there, -1, 0, targets[0].texture, targets[1].texture];
    }
    const isWanted = place !== this.here, wanted = isWanted ? place : next;
    if (this.there !== wanted) [this.there, this.done] = [wanted, 0];
    if (this.done < STRIPS) {
      const many = Math.min(isWanted ? HURRIED : 1, STRIPS - this.done);
      this.paint(renderer, targets[1], wanted, this.done, many);
      this.done += many;
    } else if (isWanted) uSpread.value = 0.01;
  }

  dispose(): void {
    this.pass.dispose();
    for (const target of this.targets) target.dispose();
  }

  private paint(renderer: THREE.WebGLRenderer, target: THREE.WebGLRenderTarget, place: number, from: number, many: number): void {
    const size = target.width, high = size / STRIPS;
    this.pass.uniforms.uPlace!.value = place;
    // Smaller copies of it are only made of the whole one.
    target.texture.generateMipmaps = from + many === STRIPS;
    this.pass.draw(renderer, target, new THREE.Vector4(0, from * high, size, many * high));
  }
}

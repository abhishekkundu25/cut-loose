import * as THREE from "three";
import common from "./shaders/common.glsl?raw";
import fullscreenVertex from "./shaders/fullscreen.vert.glsl?raw";

export type Uniforms = Record<string, THREE.IUniform>;

interface ShaderOptions extends Omit<THREE.ShaderMaterialParameters, "vertexShader" | "fragmentShader" | "uniforms"> {
  vertex: string;
  fragment: string;
  uniforms: Uniforms;
}

export function shader({ vertex, fragment, ...rest }: ShaderOptions): THREE.RawShaderMaterial {
  return new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vertex, fragmentShader: `${common}\n${fragment}`, blending: THREE.NoBlending, ...rest });
}

const screenCamera = new THREE.Camera();

/** Draws a triangle that covers the screen. */
export class ScreenPass {
  readonly material: THREE.RawShaderMaterial;
  readonly scene = new THREE.Scene();
  private readonly mesh: THREE.Mesh;

  constructor(fragment: string, readonly uniforms: Uniforms, options: Omit<ShaderOptions, "vertex" | "fragment" | "uniforms"> = {}) {
    this.material = shader({ vertex: fullscreenVertex, fragment, uniforms, depthTest: false, depthWrite: false, ...options });
    const geometry = new THREE.BufferGeometry();
    geometry.setDrawRange(0, 3);
    this.mesh = new THREE.Mesh(geometry, this.material);
    this.mesh.frustumCulled = false;
    this.scene.add(this.mesh);
  }

  /** With an area, given in pixels from the lower left, the rest of the target stays as it is. */
  draw(renderer: THREE.WebGLRenderer, target: THREE.WebGLRenderTarget | null, area: THREE.Vector4 | null = null, face = 0): void {
    if (target) {
      target.scissorTest = area !== null;
      if (area) target.scissor.copy(area);
    }
    renderer.setRenderTarget(target, face);
    renderer.render(this.scene, screenCamera);
    if (target) target.scissorTest = false;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}

/** Whether anything can be drawn with more than 8 bits, or all would be black. A few old phones have WebGL 2 without that. */
export function drawsFloats(renderer: THREE.WebGLRenderer): boolean {
  const context = renderer.getContext();
  return ["EXT_color_buffer_float", "EXT_color_buffer_half_float"].some((name) => context.getExtension(name));
}

export function floatTarget(options: THREE.RenderTargetOptions = {}): THREE.WebGLRenderTarget {
  return new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: false,
    generateMipmaps: false,
    ...options,
  });
}

import * as THREE from "three";

/** `code` is 4 times the number of the flavour and the kind of the surface, and `life` how much light is left in it, 0 to 1. */
export function jellyGeometry(
  position: Float32Array, normal: Float32Array, rest: Float32Array, code: Float32Array, life: Float32Array, indices: Uint32Array,
): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(position, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute("normal", new THREE.BufferAttribute(normal, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute("life", new THREE.BufferAttribute(life, 1).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute("rest", new THREE.BufferAttribute(rest, 3));
  geometry.setAttribute("code", new THREE.BufferAttribute(code, 1));
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));
  return geometry;
}

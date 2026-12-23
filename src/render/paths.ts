import * as THREE from "three";

/**
 * How light goes around a black hole. Lengths are in units of half of its true radius, in which it looks `SHADOW` large: nothing
 * comes back that aims nearer to its middle than that.
 */
export const SHADOW = 3 * Math.sqrt(3);
/** Distances from the middle at which light aims, up to `WIDEST`, and angles around the hole, up to a whole turn. */
const AIMS = 256, TURNS = 256, WIDEST = 40;
/** Steps between two of these angles. */
const FINE = 4;

/** Where the light aims in each column. It is close together near the edge of the shadow, where all depends on a hair. hole.glsl has the same the other way round. */
const aimOf = (column: number): number => {
  const s = (2 * column) / (AIMS - 1) - 1;
  return s < 0 ? SHADOW * (1 - s * s) : SHADOW + (WIDEST - SHADOW) * s * s;
};

/**
 * One over the distance from the hole, for light that comes from the eye and aims past the middle at `aim`, at each angle around
 * the hole, seen from there: 0 where it is not back from infinity or gone there again, and 1 where it has fallen in.
 */
export function pathOf(aim: number, count: number, turn: number): Float32Array {
  const out = new Float32Array(count), h = turn / (count - 1) / FINE;
  let u = 0, v = 1 / Math.max(aim, 1e-3), state: "flies" | "in" | "out" = "flies";
  for (let i = 0; i < count; i++) {
    out[i] = state === "in" ? 1 : state === "out" ? 0 : u;
    for (let k = 0; k < FINE && state === "flies"; k++) {
      // Einstein: u'' = 3u² - u. Runge and Kutta: four looks for each step.
      const a = 3 * u * u - u, u2 = u + (h / 2) * v, v2 = v + (h / 2) * a, b = 3 * u2 * u2 - u2, u3 = u + (h / 2) * v2, v3 = v + (h / 2) * b, c = 3 * u3 * u3 - u3, u4 = u + h * v3, v4 = v + h * c, d = 3 * u4 * u4 - u4;
      u += (h / 6) * (v + 2 * v2 + 2 * v3 + v4), v += (h / 6) * (a + 2 * b + 2 * c + d);
      if (u > 0.5) state = "in";
      else if (u < 0) state = "out";
    }
  }
  return out;
}

/** All of them in one picture: across is where the light aims, and up is the angle. */
export function paths(): THREE.DataTexture {
  const data = new Uint16Array(AIMS * TURNS);
  for (let column = 0; column < AIMS; column++) pathOf(aimOf(column), TURNS, 2 * Math.PI).forEach((u, row) => (data[row * AIMS + column] = THREE.DataUtils.toHalfFloat(u)));
  const texture = new THREE.DataTexture(data, AIMS, TURNS, THREE.RedFormat, THREE.HalfFloatType);
  Object.assign(texture, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, needsUpdate: true });
  return texture;
}

// Deep space, with a black hole in the middle of the picture. All of it lies far behind the hole, which bends the light on its
// way: at each place one sees what lies nearer to the hole or on its other side, and what is right behind it is a ring.
uniform sampler2D uMist;
uniform vec2 uHalf; // of the picture, in metres
uniform float uPoint; // metres in a pixel of the page
uniform float uDot; // and in one of the picture that is drawn, which can be larger on a slow machine
uniform float uRim; // how far the hole reaches, in metres
uniform float uBend; // the radius of that ring
uniform vec2 uDrift; // how far the sky has gone by, in metres
uniform vec4 uWave; // space that shakes: where from, how far that has got, and how many metres it moves what one sees
uniform vec3 uFire; // the light of the rim
uniform float uClock;
uniform float uTurn; // 1 when all goes around the hole against the clock, -1 the other way

vec2 hash22(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.xx + q.yz) * q.zy);
}

// Stars on a grid, one in each cell and never near its border, so that one look is enough. `from` is the place in the sky, `out2`
// the way from the hole, and `flat2` how many times smaller the hole shows the sky here on that way and across it.
vec3 starsAt(vec2 from, vec2 out2, vec2 flat2, float cell, float share, float most, float river) {
  vec2 q = from / cell, id = floor(q), h = hash22(id + 17.0), g = hash22(id + 71.0);
  if (h.x > share * (0.35 + 1.3 * river)) return vec3(0.0);
  vec2 d = (q - id - 0.5 - 0.56 * (g - 0.5)) * cell;
  float bright = h.y * h.y * h.y * h.y, wanted = uPoint * mix(0.62, most, bright), size = max(wanted, 0.8 * uDot);
  // A star is a point. But one that the hole draws out is a bow, so it has some width across the way from the hole.
  vec2 off = vec2(dot(d, out2) / (size * flat2.x), dot(d, vec2(-out2.y, out2.x)) / max(size * flat2.y, 1.1 * size));
  // Bows are fainter than points, or one would take them for something that counts.
  float light = exp(-1.6 * dot(off, off)) * mix(0.10, 1.9, bright) * mix(0.16, 1.0, smoothstep(0.0, 0.7, flat2.y)) * wanted / size;
  return light * mix(vec3(0.55, 0.74, 1.0), vec3(1.0, 0.78, 0.58), g.x * g.x);
}

// The thin gas that takes the speed of whatever flies through it, thicker near the hole. It lies in the light of the rim and
// winds inwards.
vec3 gasAt(vec2 p) {
  float r = max(length(p), uRim), high = log2(r / uRim), turn = atan(p.y, p.x) / 6.2831853;
  // Around the hole a whole number of times, so that there is no seam.
  vec2 at = vec2(2.0 * turn - uTurn * (0.055 * uClock - 0.42 * high), 0.42 * high + 0.045 * uClock);
  vec4 cloud = textureLod(uMist, at, 1.0), fine = textureLod(uMist, vec2(2.0, 1.7) * at + 0.4, 1.0);
  float thread = smoothstep(0.25, 0.95, 0.65 * cloud.g + 0.55 * fine.g), over = r / uRim - 1.0;
  return uFire * (0.17 * exp(-9.0 * over) + exp(-1.75 * over) * (0.018 + 0.16 * thread));
}

// What one sees at a place in metres from the hole. `stars` is how strongly the stars show.
vec3 skyAt(vec2 p, float stars) {
  vec2 off = p - uWave.xy;
  float far = length(off), front = (far - uWave.z) / 0.8;
  p -= off / max(far, 1e-3) * uWave.w * exp(-front * front);
  float r = max(length(p), 0.5 * uRim), bent = uBend * uBend / (r * r);
  vec2 out2 = p / r, from = p * (1.0 - bent), at = from + uDrift, flat2 = vec2(1.0 + bent, abs(1.0 - bent));

  // A river of stars and dust from side to side, by which one sees how the light is bent.
  vec2 m = at / 21.0;
  vec4 wide = texture(uMist, m * 0.55 + vec2(0.13, 0.31)), near = texture(uMist, m * 1.25 + 0.12 * (wide.rb - 0.5));
  float band = dot(m, vec2(-0.42, 0.91)) * 1.9 + 0.55 * (wide.r - 0.5) - 0.07, river = exp(-7.0 * band * band);
  float veil = smoothstep(0.30, 0.82, near.r), threads = smoothstep(0.22, 0.85, near.g);
  vec3 color = vec3(0.0022, 0.0030, 0.0085) + vec3(0.0016, 0.0022, 0.0060) * wide.b;
  color += river * (0.22 + 0.78 * veil) * mix(vec3(0.010, 0.022, 0.066), vec3(0.052, 0.018, 0.060), smoothstep(0.34, 0.68, wide.b)) * 0.85;
  color += river * threads * vec3(0.018, 0.030, 0.070) * 0.55;

  vec3 lights = starsAt(at, out2, flat2, 118.0 * uPoint, 0.62, 1.75, 0.5) + starsAt(at + 31.0, out2, flat2, 47.0 * uPoint, 0.40, 1.15, river) + 0.55 * starsAt(at + 77.0, out2, flat2, 19.0 * uPoint, 0.42, 0.80, river);
  color += stars * lights;

  return color + gasAt(p);
}

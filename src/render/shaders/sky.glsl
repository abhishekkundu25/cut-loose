// Deep space, with a black hole in the middle of the picture. All of it lies far behind the hole, which bends the light on its
// way: at each place one sees what lies nearer to the hole or on its other side, and what is right behind it is a ring.
uniform vec2 uHalf; // of the picture, in metres
uniform vec2 uAt; // where the hole is in it
uniform int uTint; // which colour it has
uniform float uPoint; // metres in a pixel of the page
uniform float uDot; // and in one of the picture that is drawn, which can be larger on a slow machine
uniform float uBend; // the radius of that ring
uniform vec2 uDrift; // how far the sky has gone by, in metres
uniform vec4 uWave; // space that shakes: where from, how far that has got, and how many metres it moves what one sees
uniform float uFlare; // how much brighter than usual all shines that is next to the hole
uniform float uStretch; // 0 to 1: how far the stars are drawn out, away from the hole
uniform sampler2D uSky; // the place where one is, see places.ts
uniform sampler2D uNext; // the next one
uniform float uSpread; // how far from the hole that is seen already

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
  vec2 off = vec2(dot(d, out2) / (size * flat2.x + 0.13 * cell * uStretch), dot(d, vec2(-out2.y, out2.x)) / max(size * flat2.y, 1.1 * size));
  // Bows are fainter than points, or one would take them for something that counts.
  float light = exp(-1.6 * dot(off, off)) * mix(0.10, 1.9, bright) * smoothstep(0.03, 0.6, flat2.y) * wanted / size;
  return light * mix(vec3(0.55, 0.74, 1.0), vec3(1.0, 0.78, 0.58), g.x * g.x);
}

// A painted sky, at a place of it in metres, and how much one sees of the stars there.
vec4 farAt(sampler2D sky, vec2 at, float fine) {
  vec4 root = textureLod(sky, at / (2.0 * REACHES) + 0.5, fine);
  return vec4(root.rgb * root.rgb, root.a);
}

// What one sees at a place of the picture in metres. `stars` is how strongly the stars show.
vec3 skyAt(vec2 p, float stars) {
  p -= uAt;
  vec2 off = p - uWave.xy;
  float far = length(off), front = (far - uWave.z) / 0.8;
  p -= off / max(far, 1e-3) * uWave.w * exp(-front * front);
  float r = max(length(p), 0.5 * uRim), bent = uBend * uBend / (r * r);
  vec2 out2 = p / r, from = p * (1.0 - bent), at = from + uAt + uDrift, flat2 = vec2(1.0 + bent, abs(1.0 - bent));

  // The place where one is, and the next one where that has spread to already.
  // Near the ring a painted star would be a long thin bow, which looks like a scratch. So there one sees a softer copy.
  float fine = max(0.0, log2(uDot * (1.0 + bent) * PIXELS / (2.0 * REACHES))) + 4.0 * smoothstep(0.55, 0.0, flat2.y), spread = uSpread > 0.0 ? smoothstep(uSpread + 0.16, uSpread - 0.16, r) : 0.0;
  vec4 place = mix(spread < 1.0 ? farAt(uSky, at, fine) : vec4(0.0), spread > 0.0 ? farAt(uNext, at, fine) : vec4(0.0), spread);
  vec3 color = place.rgb + 4.0 * spread * (1.0 - spread) * vec3(0.045, 0.060, 0.085);

  vec3 lights = starsAt(at, out2, flat2, 118.0 * uPoint, 0.62, 1.75, 0.5) + starsAt(at + 31.0, out2, flat2, 47.0 * uPoint, 0.40, 1.15, 0.45) + 0.55 * starsAt(at + 77.0, out2, flat2, 19.0 * uPoint, 0.42, 0.80, 0.45);
  color += stars * place.a * lights;

  // The disc hides what is behind it, and shines the brighter the more the hole has to eat.
  vec4 disc = discAt(p, uTint, true);
  return color * (1.0 - disc.a) + disc.rgb * uFlare;
}

// The places that one gets to: far skies, each painted once and then only looked at, see places.ts. What is worth seeing lies
// where nothing flies: in a corner of a wide picture, above or below in a tall one. It is painted for behind the hole, so it is
// seen bent. Lengths are metres of the world, and the square root of the light is written, since most of it is dark. The alpha tells
// where one can see the stars.
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uMist;
uniform vec2 uHalf;
uniform float uBend;
uniform int uPlace;

const float TURN = 6.2831853;
// How much one sees of the stars, which are drawn over the painting.
float clear = 1.0;

vec4 mist(vec2 p, float size) { return texture(uMist, p / size); }
vec2 turned(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x + s * p.y, c * p.y - s * p.x); }
// Where something has to be painted that is to be seen there, given in halves of the picture.
vec2 seenAt(vec2 wide, vec2 tall) {
  vec2 p = (uHalf.x > uHalf.y ? wide : tall) * uHalf;
  return p * (1.0 - uBend * uBend / dot(p, p));
}

// So many small lights in cells of a grid, each a point, and the rarer the brighter.
vec3 swarm(vec2 p, float cell, float share, vec3 cool, vec3 warm) {
  vec2 q = p / cell, id = floor(q), at = vec2(hash12(id + 3.1), hash12(id + 57.7));
  if (hash12(id + 23.0) > share) return vec3(0.0);
  float d = length((q - id - 0.2 - 0.6 * at) * cell), bright = pow(hash12(id + 91.0), 5.0);
  return mix(cool, warm, hash12(id + 7.0)) * (0.18 + 1.6 * bright) * exp(-pow(d / (0.010 + 0.012 * bright), 2.0));
}

// The river of stars in which every run begins: our own galaxy from inside, with its dust before it and its middle on one side.
vec3 river(vec2 p) {
  vec4 wide = mist(p, 19.0), near = mist(p + 1.3 * (wide.rb - 0.5), 8.5), fine = mist(p + 0.5 * (near.rb - 0.5), 3.4);
  vec3 color = vec3(0.0026, 0.0036, 0.0100) + vec3(0.0035, 0.0040, 0.0120) * wide.b + near.r * wide.r * vec3(0.006, 0.004, 0.016);
  vec2 q = turned(p, uHalf.x > uHalf.y ? 0.50 : 0.92) - vec2(0.0, uHalf.x > uHalf.y ? 1.75 : 2.9);
  float off = q.y + 1.1 * (wide.r - 0.5) + 0.5 * (near.b - 0.5), bulge = exp(-0.16 * (q.x - 3.4) * (q.x - 3.4));
  float body = exp(-pow(off / (0.95 + 0.75 * bulge), 2.0)), halo = exp(-pow(off / 2.6, 2.0)), clots = smoothstep(0.28, 0.75, near.r) * (0.55 + 0.75 * fine.b);
  // Dust lies in the middle of it, in threads along the river.
  float rift = smoothstep(0.38, 0.72, 0.62 * mist(vec2(q.x, 2.1 * off), 7.0).g + 0.55 * fine.g) * exp(-pow((off - 0.12) / (0.50 + 0.25 * bulge), 2.0));
  color += halo * vec3(0.010, 0.013, 0.036) * (0.5 + near.r);
  color += body * (0.30 + 1.0 * clots) * mix(vec3(0.046, 0.058, 0.120), vec3(0.200, 0.135, 0.092), bulge * smoothstep(1.5, 0.1, abs(off))) * 0.95;
  color += body * smoothstep(0.66, 0.92, fine.g) * smoothstep(0.55, 0.75, near.b) * vec3(0.20, 0.035, 0.075);
  color *= 1.0 - 0.86 * rift;
  clear = 1.0 - rift;
  return color + (1.0 - 0.8 * rift) * (0.36 * swarm(p, 0.060, 0.02 + 0.55 * body, vec3(0.42, 0.52, 0.85), vec3(0.85, 0.62, 0.42)) + 0.42 * swarm(p + 3.0, 0.13, 0.02 + 0.22 * body, vec3(0.55, 0.70, 1.0), vec3(1.0, 0.75, 0.50)));
}

// Curtains of green light, with a bright hem below and rays that go up and fade into violet.
vec3 aurora(vec2 p) {
  vec3 color = vec3(0.0010, 0.0050, 0.0075) + vec3(0.001, 0.010, 0.011) * mist(p, 15.0).r * mist(p, 9.0).b;
  float tall = uHalf.y / 3.4;
  for (int i = 0; i < 3; i++) {
    float k = float(i), side = k == 1.0 ? -1.0 : 1.0;
    vec2 q = turned(p, 0.22 * side - 0.10 * k) + vec2(3.7 * k, 0.0);
    float waves = 0.55 * sin(0.62 * q.x + 1.7 * k) + 0.30 * sin(1.45 * q.x + 0.6 + 2.3 * k) + 0.7 * (mist(vec2(q.x, 3.0 * k), 11.0).r - 0.5);
    float hem = (k == 2.0 ? -0.82 : 0.44 + 0.30 * k) * 3.4 * tall + waves, up = q.y - hem;
    // A fold is brighter where one looks along it.
    float fold = 0.45 + 0.55 * smoothstep(-0.6, 0.9, sin(1.45 * q.x + 2.1 + 2.3 * k) + 0.5 * sin(3.1 * q.x + k)), rays = mix(0.45, 1.25, texture(uMist, vec2(q.x / 2.6 + 0.05 * up, 0.02 * up + 0.31 * k)).r) * mix(0.7, 1.2, texture(uMist, vec2(q.x / 0.9, 0.17 * k)).b);
    float much = smoothstep(-0.10, 0.10, up) * exp(-max(up, 0.0) / (0.95 * (0.7 + 0.5 * fold))) * fold * rays * (k == 2.0 ? 0.35 : k == 1.0 ? 0.6 : 1.0);
    vec3 light = mix(vec3(0.05, 0.62, 0.30), mix(vec3(0.02, 0.32, 0.42), vec3(0.22, 0.07, 0.44), smoothstep(0.9, 2.4, up)), smoothstep(0.05, 1.0, up));
    color += 0.40 * much * light + 0.10 * exp(-pow(up / 0.10, 2.0)) * fold * rays * vec3(0.45, 1.0, 0.62) * (k == 0.0 ? 1.0 : 0.4);
  }
  return color;
}

// How strongly two stars that go around each other hold something, in units of their distance. The small one has 0.32 of the mass.
float holdAt(vec2 q) { return -0.68 / length(q + vec2(0.32, 0.0)) - 0.32 / length(q - vec2(0.68, 0.0)) - 0.5 * dot(q, q); }

// A red giant that its small companion draws out, as the hole does with the jelly. It fills all the room in which it can hold its
// gas, so that has a point, and from there it runs over into the disc around the other one.
vec3 twins(vec2 p) {
  const float SADDLE = -1.96803;
  bool isWide = uHalf.x > uHalf.y;
  vec4 wide = mist(p, 16.0), near = mist(p + 0.8 * (wide.rb - 0.5), 7.0);
  vec3 color = vec3(0.0046, 0.0022, 0.0060) + near.r * wide.b * vec3(0.022, 0.006, 0.012);
  vec2 big = seenAt(vec2(0.74, -0.62), vec2(-0.40, 0.66)), way = isWide ? normalize(vec2(-0.16, 1.0)) : normalize(vec2(1.0, -0.10));
  float apart = 2.35 * min(uHalf.x, uHalf.y) / 3.4;
  vec2 off = p - big, q = vec2(dot(off, way), dot(off, vec2(-way.y, way.x))) / apart - vec2(0.32, 0.0);
  float hold = holdAt(q), depth = SADDLE - hold, r = length(q + vec2(0.32, 0.0)) / 0.446;
  // Far out the same number comes back, where nothing is held any more.
  bool isGiant = q.x < 0.2568 && depth > 0.0 && r < 1.4;
  // The glow around it.
  color += vec3(0.165, 0.036, 0.010) * exp(-max(-depth, 0.0) / 0.10) * smoothstep(0.30, 0.10, q.x) * smoothstep(1.7, 1.25, r) + vec3(0.12, 0.024, 0.009) * exp(-max(r - 0.95, 0.0) / 0.40);
  // What runs over goes ahead of the line between them, since both turn, and gets hotter on its way.
  const vec2 A = vec2(0.225, 0.0), B = vec2(0.43, 0.004), C = vec2(0.60, -0.088);
  float least = 9.0, along = 0.0;
  vec2 before = A;
  for (int i = 1; i <= 8; i++) {
    float t = float(i) / 8.0;
    vec2 next = mix(mix(A, B, t), mix(B, C, t), t), way2 = next - before;
    float part = clamp(dot(q - before, way2) / dot(way2, way2), 0.0, 1.0), d = length(q - before - part * way2);
    if (d < least) (least = d), (along = t + (part - 1.0) / 8.0);
    before = next;
  }
  float ragged = 0.45 + 1.1 * mist(vec2(5.0 * along, 26.0 * least), 3.0).g, thick = mix(0.040, 0.017, along);
  color += (exp(-pow(least / thick, 2.0)) * ragged + 0.22 * exp(-least / 0.05)) * smoothstep(1.0, 0.93, along) * mix(vec3(0.62, 0.15, 0.03), vec3(0.90, 0.58, 0.32), along) * 0.8;
  // The disc of the small one, seen from aside.
  vec2 e = q - vec2(0.68, 0.0);
  e = turned(e, -0.5) / vec2(1.0, 0.42);
  float far = length(e), around = atan(e.y, e.x), arms = 0.6 + 0.4 * sin(2.0 * around - 26.0 * far + 1.0), grain2 = 0.55 + 0.9 * mist(turned(e, 5.0 * far) * 9.0, 5.0).g;
  float disc = smoothstep(0.225, 0.15, far) * smoothstep(0.012, 0.05, far);
  color += disc * arms * grain2 * mix(vec3(0.72, 0.84, 1.0), vec3(0.85, 0.42, 0.20), smoothstep(0.05, 0.19, far)) * 0.62;
  float white = length(q - vec2(0.68, 0.0));
  color += vec3(0.80, 0.90, 1.0) * (1.0 * exp(-pow(white / 0.014, 2.0)) + 0.16 * exp(-white / 0.07));
  clear = 1.0 - 0.8 * disc;
  if (isGiant) {
    // Its skin boils in large cells, darker to its edge, and hotter where it is drawn out.
    float up = sqrt(clamp(depth / 1.3, 0.0, 1.0)), bulge = 1.0 / (0.55 + 0.45 * up);
    vec2 skin = (q + vec2(0.32, 0.0)) * bulge;
    vec4 cells = mist(skin * 6.5 + 0.5 * (mist(skin * 4.0, 5.0).rb - 0.5), 3.4), small = mist(skin * 13.0 + 3.0, 3.0);
    float boil = 0.62 * cells.r + 0.38 * small.b - 0.42 * cells.g * cells.g, heat = 0.12 + 0.62 * up + 1.5 * (boil - 0.40) + 0.40 * smoothstep(0.05, 0.25, q.x);
    vec3 body = mix(vec3(0.20, 0.018, 0.006), vec3(0.72, 0.145, 0.026), smoothstep(0.10, 0.62, heat));
    body = mix(body, vec3(1.0, 0.50, 0.16), smoothstep(0.60, 1.20, heat));
    color = mix(color, 0.62 * body, smoothstep(0.0, 0.02, depth));
    clear = 0.0;
  }
  return color;
}

// A galaxy that one sees from above and aside, and far behind it so many others.
vec3 spiral(vec2 p) {
  vec3 color = vec3(0.0022, 0.0024, 0.0060) + vec3(0.0030, 0.0022, 0.0060) * mist(p, 14.0).r;
  // Others, each a small smear.
  for (int i = 0; i < 2; i++) {
    float cell = i == 0 ? 0.55 : 1.2;
    vec2 q = p / cell + 9.0 * float(i), id = floor(q);
    float any = hash12(id + 41.0);
    if (any < 0.42) {
      vec2 d = (q - id - 0.3 - 0.4 * vec2(hash12(id + 5.0), hash12(id + 15.0))) * cell;
      d = turned(d, TURN * hash12(id + 25.0));
      d.y /= 0.25 + 0.7 * hash12(id + 35.0);
      float size = cell * (0.030 + 0.05 * hash12(id + 45.0));
      color += mix(vec3(0.05, 0.07, 0.13), vec3(0.13, 0.07, 0.04), hash12(id + 55.0)) * exp(-length(d) / size) * (0.5 + any * 2.0);
    }
  }
  vec2 middle = seenAt(vec2(-0.60, 0.56), vec2(0.10, 0.62)), q = turned(p - middle, 0.42);
  float large = min(uHalf.x, uHalf.y) / 3.4;
  q /= large;
  q.y /= 0.52;
  float r = length(q), a = atan(q.y, q.x), wind = 2.6 * log(max(r, 0.05));
  vec4 cloud = mist(turned(q, -1.1 * wind / 2.6) * 0.9, 4.2), fine = mist(q, 1.7);
  float arm = cos(2.0 * (a - wind) + 1.3 * (cloud.r - 0.5)), arms = pow(0.5 + 0.5 * arm, 2.2), lane = pow(0.5 + 0.5 * cos(2.0 * (a - wind) - 1.05 + 1.6 * (cloud.b - 0.5)), 6.0);
  float disc = exp(-r / 0.72) * smoothstep(2.9, 1.6, r), knots = smoothstep(0.62, 0.90, cloud.g) * arms;
  vec3 stars = mix(vec3(0.60, 0.40, 0.24), vec3(0.20, 0.32, 0.66), smoothstep(0.15, 0.85, r));
  color += disc * stars * (0.20 + 1.35 * arms * (0.6 + 0.8 * cloud.b)) * (1.0 - 0.72 * lane * smoothstep(0.12, 0.4, r));
  color += exp(-r / 1.0) * smoothstep(2.6, 1.2, r) * knots * (vec3(0.55, 0.12, 0.24) * smoothstep(0.55, 0.8, fine.r) + vec3(0.14, 0.22, 0.46) * fine.b);
  color += vec3(0.95, 0.70, 0.42) * (0.75 * exp(-r * r / 0.020) + 0.36 * exp(-r / 0.17));
  clear = smoothstep(0.1, 0.9, r);
  return color + disc * 0.75 * swarm(p, 0.055, 0.35 * arms, vec3(0.55, 0.70, 1.0), vec3(1.0, 0.80, 0.70));
}

// What is left of a star that has burst: a shell of threads, blue inside and red at its edge, and the small hot heart of it.
vec3 shell(vec2 p) {
  vec4 wide = mist(p, 16.0);
  vec3 color = vec3(0.0030, 0.0022, 0.0065) + vec3(0.010, 0.0035, 0.010) * wide.r * wide.b;
  vec2 middle = seenAt(vec2(0.58, 0.50), vec2(-0.06, 0.62)), q = p - middle;
  float large = min(uHalf.x, uHalf.y) / 3.4, r = length(q) / large, a = atan(q.y, q.x);
  // The threads run around it and outwards, and are torn.
  vec4 torn = mist(p + 0.5 * (wide.rb - 0.5), 4.4), fine = mist(q * 1.0 + 0.35 * (torn.rb - 0.5), 2.2);
  float edge = 1.62 + 0.42 * (torn.r - 0.5) + 0.10 * sin(5.0 * a + 1.0) + 0.06 * sin(11.0 * a), in2 = r / edge;
  float ring = exp(-pow((in2 - 0.93) / 0.10, 2.0)), hollow = smoothstep(1.02, 0.55, in2), threads = pow(clamp(1.35 * fine.g, 0.0, 1.0), 2.4), more = pow(clamp(1.3 * mist(q + 3.0, 3.3).g, 0.0, 1.0), 3.0);
  color += ring * (0.14 + 1.15 * threads) * vec3(0.32, 0.066, 0.038);
  color += smoothstep(1.0, 0.9, in2) * smoothstep(0.55, 0.92, in2) * threads * vec3(0.22, 0.155, 0.06);
  color += hollow * (0.10 + 1.1 * more) * vec3(0.022, 0.14, 0.20) + hollow * exp(-2.6 * in2) * vec3(0.03, 0.08, 0.15);
  float d = length(q);
  return color + vec3(0.80, 0.93, 1.0) * (0.8 * exp(-pow(d / 0.030, 2.0)) + 0.10 * exp(-d / 0.16));
}

// A giant with rings, lit from the side, and two of its moons.
vec3 giant(vec2 p) {
  vec4 wide = mist(p, 18.0), near = mist(p, 7.5);
  vec3 color = vec3(0.0030, 0.0036, 0.0080) + smoothstep(0.35, 0.85, 0.6 * wide.r + 0.4 * near.b) * vec3(0.012, 0.020, 0.036) * (0.5 + near.g);
  bool isWide = uHalf.x > uHalf.y;
  vec2 middle = isWide ? vec2(0.72, 0.66) * uHalf : vec2(0.30, 0.62) * uHalf;
  middle *= 1.0 - uBend * uBend / dot(middle, middle);
  const vec3 SUN = vec3(-0.72, 0.28, 0.63);
  float size = 1.05 * min(uHalf.x, uHalf.y) / 3.4, lean = 0.30, flat2 = 0.27;
  vec2 q = turned(p - middle, lean) / size;
  float r = length(q), onRing = length(vec2(q.x, q.y / flat2));
  // Rings, with gaps, and the shadow of the giant on them.
  float grooves = 0.55 + 0.45 * textureLod(uMist, vec2(onRing * 0.62, 0.21), 0.0).a + 0.25 * sin(60.0 * onRing) * sin(23.0 * onRing);
  float ring = smoothstep(1.30, 1.36, onRing) * smoothstep(2.28, 2.20, onRing) * (1.0 - 0.88 * smoothstep(0.035, 0.015, abs(onRing - 1.93))) * mix(0.45, 1.0, smoothstep(1.35, 1.62, onRing)) * grooves;
  vec2 light = normalize(turned(SUN.xy, lean));
  float behind = dot(q, -light), aside = abs(dot(q, vec2(-light.y, light.x))), shaded = smoothstep(0.0, 0.15, behind) * smoothstep(1.02, 0.96, aside);
  vec3 rings = ring * mix(vec3(0.19, 0.155, 0.115), vec3(0.150, 0.170, 0.205), smoothstep(1.4, 2.2, onRing)) * (1.0 - 0.92 * shaded);
  // Its air shines a little beyond its edge.
  color += vec3(0.05, 0.10, 0.18) * exp(-max(r - 1.0, 0.0) / 0.045) * smoothstep(-0.5, 0.8, dot(q / max(r, 1e-3), light));
  vec3 ringed = color * (1.0 - 0.8 * ring) + rings;
  if (r < 1.0) {
    vec3 n = vec3(q, sqrt(1.0 - r * r));
    float day = dot(n, normalize(vec3(turned(SUN.xy, lean), SUN.z))), up = n.y * cos(0.5) - n.z * sin(0.5) * 0.55;
    float storm = 0.10 * (textureLod(uMist, vec2(0.35 * atan(n.x, n.z) + 0.2, 0.55 * up), 0.0).r - 0.5), bands = textureLod(uMist, vec2(0.37 + 0.03 * n.x, 0.62 * (up + storm)), 0.0).r, fine = textureLod(uMist, vec2(0.11 + 0.10 * n.x, 2.3 * (up + storm)), 0.0).b;
    vec3 body = mix(vec3(0.42, 0.24, 0.13), vec3(0.62, 0.52, 0.38), smoothstep(0.30, 0.72, bands)) * (0.75 + 0.5 * fine);
    body = mix(body, vec3(0.20, 0.32, 0.40), smoothstep(0.55, 1.0, abs(up)) * 0.8);
    // The rings throw a shadow on it.
    float under = smoothstep(0.03, 0.0, abs(q.y - 0.10 - 0.16 * sqrt(max(1.0 - q.x * q.x, 0.0))) - 0.045);
    vec3 globe = body * (0.56 * smoothstep(-0.12, 0.75, day) * (1.0 - 0.55 * under) + 0.006) + vec3(0.10, 0.20, 0.36) * pow(1.0 - n.z, 3.0) * smoothstep(-0.3, 0.6, day);
    float edge = smoothstep(1.0, 0.97, r);
    clear = 0.0;
    // Only the near half of the rings is before it.
    color = q.y < 0.0 ? mix(color, globe, edge) * (1.0 - 0.85 * ring) + rings : mix(ringed, globe, edge);
  } else {
    color = ringed;
    clear = 1.0 - 0.9 * ring;
  }
  for (int i = 0; i < 2; i++) {
    vec2 at = (p - middle - (i == 0 ? vec2(-1.95, -0.62) : vec2(0.35, -1.55)) * size) / (i == 0 ? 0.085 : 0.055);
    float d = length(at);
    if (d < 1.2) color = mix(color, vec3(0.42, 0.40, 0.38) * smoothstep(-0.1, 0.8, dot(vec3(at, sqrt(max(1.0 - d * d, 0.0))), SUN)) + 0.003, smoothstep(1.1, 0.9, d));
  }
  return color;
}

// A swarm of a hundred thousand old stars, so close together that they are one light in the middle.
vec3 city(vec2 p) {
  vec3 color = vec3(0.0045, 0.0028, 0.0050) + vec3(0.0060, 0.0030, 0.0035) * mist(p, 15.0).r;
  vec2 middle = seenAt(vec2(-0.58, -0.52), vec2(0.05, -0.62)), q = p - middle;
  float r = length(q) / (min(uHalf.x, uHalf.y) / 3.4), dense = 1.0 / (1.0 + pow(r / 0.42, 2.4));
  const vec3 OLD = vec3(1.0, 0.62, 0.34), PALE = vec3(1.0, 0.90, 0.74), HOT = vec3(0.62, 0.78, 1.0);
  color += vec3(0.80, 0.50, 0.28) * (0.34 * dense * dense + 0.045 * dense);
  color += 1.1 * swarm(p, 0.045, 0.80 * dense, PALE, OLD) + 1.3 * swarm(p + 4.0, 0.075, 0.85 * dense, HOT, OLD) + 1.8 * swarm(p + 9.0, 0.16, 0.75 * pow(dense, 0.6), PALE, OLD);
  // A smaller one far behind it.
  float far = length(p - middle - (uHalf.x > uHalf.y ? vec2(2.3, 0.55) : vec2(-1.5, 2.1)));
  return color + vec3(0.50, 0.36, 0.26) * 0.16 * exp(-far / 0.10);
}

void main() {
  vec2 p = (vUv * 2.0 - 1.0) * REACHES;
  vec3 color = uPlace == 0 ? river(p) : uPlace == 1 ? aurora(p) : uPlace == 2 ? giant(p) : uPlace == 3 ? spiral(p) : uPlace == 4 ? twins(p) : uPlace == 5 ? shell(p) : city(p);
  outColor = vec4(sqrt(clamp(color, 0.0, 1.0)) + 2.0 * grain(gl_FragCoord.xy), clear);
}

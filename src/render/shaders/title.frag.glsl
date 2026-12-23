// The name of the game, in letters that are jelly as well, each another one. It stands around the hole, which is the second O
// of it. With the first touch the hole takes it in.
in vec2 vUv;
out vec4 outColor;
uniform vec3 uFire; // the light of the disc
uniform float uWay; // which way all goes around the hole: 1 against the clock, -1 with it
uniform vec4 uTitle; // seconds since it has come, and since the hole takes it, how many metres a letter is wide, and how high the first word stands
uniform int uLetters[7]; // which jelly each of them is

// Half of how thick a stroke is, in letters.
const float THICK = 0.185, TAU = 6.2831853;

// How far a place is from a line, and how far along that is.
vec2 line(vec2 p, vec2 a, vec2 b, float before) {
  vec2 way = b - a;
  float far = length(way), at = clamp(dot(p - a, way) / far, 0.0, far);
  return vec2(distance(p, a + way / far * at), before + at);
}
// The same for a bow that goes against the clock.
vec2 bow(vec2 p, vec2 middle, float r, float from, float sweep, float before) {
  vec2 q = p - middle;
  float at = atan(q.y, q.x) - from;
  at -= TAU * floor(at / TAU);
  if (at > sweep) at = at - sweep < TAU - at ? sweep : 0.0;
  return vec2(distance(q, r * vec2(cos(from + at), sin(from + at))), before + at * r);
}
vec2 nearest(vec2 a, vec2 b) { return a.x < b.x ? a : b; }

// C, U, T, L, O, S and E, as the lines in the middle of their strokes, between -0.33 and 0.33 to the side and -0.53 and 0.53 up.
vec2 letterAt(int which, vec2 p) {
  if (which == 0) return nearest(bow(p, vec2(0.0, 0.20), 0.33, 0.45, PI - 0.45, 0.0), nearest(line(p, vec2(-0.33, 0.20), vec2(-0.33, -0.20), 0.89), bow(p, vec2(0.0, -0.20), 0.33, PI, PI - 0.45, 1.29)));
  if (which == 1) return nearest(line(p, vec2(-0.33, 0.53), vec2(-0.33, -0.20), 0.0), nearest(bow(p, vec2(0.0, -0.20), 0.33, PI, PI, 0.73), line(p, vec2(0.33, -0.20), vec2(0.33, 0.53), 1.77)));
  if (which == 2) return nearest(line(p, vec2(-0.35, 0.53), vec2(0.35, 0.53), 0.0), line(p, vec2(0.0, 0.53), vec2(0.0, -0.53), 0.35));
  if (which == 3) return nearest(line(p, vec2(-0.26, 0.53), vec2(-0.26, -0.53), 0.0), line(p, vec2(-0.26, -0.53), vec2(0.31, -0.53), 1.06));
  if (which == 4) return nearest(nearest(bow(p, vec2(0.0, 0.20), 0.33, 0.0, PI, 0.0), line(p, vec2(-0.33, 0.20), vec2(-0.33, -0.20), 1.04)), nearest(bow(p, vec2(0.0, -0.20), 0.33, PI, PI, 1.44), line(p, vec2(0.33, -0.20), vec2(0.33, 0.20), 2.47)));
  if (which == 5) return nearest(nearest(line(p, vec2(0.27, 0.53), vec2(-0.045, 0.53), 0.0), bow(p, vec2(-0.045, 0.265), 0.265, 0.5 * PI, PI, 0.32)), nearest(line(p, vec2(-0.045, 0.0), vec2(0.045, 0.0), 1.15), nearest(bow(p, vec2(0.045, -0.265), 0.265, -0.5 * PI, PI, 1.24), line(p, vec2(0.045, -0.53), vec2(-0.29, -0.53), 2.07))));
  return nearest(line(p, vec2(-0.26, 0.53), vec2(-0.26, -0.53), 0.0), nearest(line(p, vec2(-0.26, 0.53), vec2(0.30, 0.53), 0.0), nearest(line(p, vec2(-0.26, 0.0), vec2(0.23, 0.0), 0.53), line(p, vec2(-0.26, -0.53), vec2(0.30, -0.53), 1.06))));
}

void main() {
  vec2 p = (vUv * 2.0 - 1.0) * uHalf - uAt;
  // What the hole takes goes around it and is drawn out. So this is where that was before.
  float r = max(length(p), 0.2 * uRim), was = pow(pow(r, 1.5) + 16.0 * uTitle.y * uTitle.y, 0.6666667), turn = -1.3 * uWay * log(was / r);
  p = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * p * was / r;

  float size = uTitle.z, step2 = 1.07 * size, first = uRim + 0.68 * size;
  bool isUpper = p.y > 0.5 * uTitle.w;
  int which;
  vec2 middle;
  if (isUpper) {
    float place = clamp(floor(p.x / step2 + 0.5), -1.0, 1.0);
    which = int(place) + 1;
    middle = vec2(place * step2, uTitle.w);
  } else {
    float place = abs(p.x) > first + 0.5 * step2 ? 1.0 : 0.0;
    which = p.x < 0.0 ? 4 - int(place) : 5 + int(place);
    middle = vec2(sign(p.x) * (first + place * step2), 0.0);
  }
  // They come one after the other, straight, and then never hang quite still.
  float age = uTitle.x - 0.07 * float(which), grown = age > 0.0 ? 1.0 - exp(-6.5 * age) * cos(11.0 * age) : 0.0;
  if (grown <= 0.02) discard;
  float loose = smoothstep(1.2, 4.0, age), sway = 0.045 * loose * sin(0.9 * uClock + 2.4 * float(which));
  vec2 q = (p - middle) / (size * grown);
  q = mat2(cos(sway), sin(sway), -sin(sway), cos(sway)) * q + vec2(0.0, 0.022 * loose * sin(1.3 * uClock + 1.9 * float(which)));

  vec2 found = letterAt(which, q);
  float pixel = uDot / (size * grown) * was / r, soft = 0.75 * pixel, cover = smoothstep(THICK + soft, THICK - soft, found.x), shade = 0.55 * smoothstep(THICK + 0.10, THICK, found.x);
  if (shade <= 0.0) discard;
  const vec2 E = vec2(0.012, 0.0);
  vec2 out2 = vec2(letterAt(which, q + E.xy).x - letterAt(which, q - E.xy).x, letterAt(which, q + E.yx).x - letterAt(which, q - E.yx).x);
  out2 /= max(length(out2), 1e-3);
  // Round at its edges and flatter in its middle, so that one sees well what is inside.
  float t = min(found.x / THICK, 1.0), steep = 0.96 * pow(t, 1.45);
  vec3 normal = normalize(vec3(out2 * steep, sqrt(max(1.0 - steep * steep, 0.003)))), view = vec3(0.0, 0.0, -1.0);

  int medium = uLetters[which];
  // A stroke is a jelly that was drawn out: its middle is the middle of a slice, and its edge the rind.
  float side = dot(out2, vec2(0.6, 0.8)) < 0.0 ? PI : 0.0, angle = found.y / (0.62 * THICK) + side, len = 0.95 * sqrt(max(1.0 - t * t, 0.0)) + 0.05;
  vec3 rest = vec3(0.97 * t * vec2(cos(angle), sin(angle)) + vec2(0.0, 1.0), 0.0);
  Dye dye = dyeAt(medium, rest, clamp(log2(pixel / THICK * float(textureSize(uSlices, 0).x) / (float(COLUMNS) * WIDE)), 0.0, 4.0)), dyes[3] = Dye[3](dye, dye, dye);
  vec2 at = p + uAt;
  float away = length(p), near = uRim / max(away, uRim), turned = 0.5 + 0.5 * dot(normal, vec3(-p, 0.0) / max(away, 1e-3));
  vec3 fire = uFire * (2.6 * near * near * turned * turned + 0.35 * near * turned), inward = refract(view, normal, 1.0 / IOR);
  vec3 body = scattered(vec3(at, 0.0), inward, normal, len, dyes, uGrain[medium].y, fire);
  vec3 through = exp(-(dye.absorb + 0.6 * dye.scatter) * (len + 0.45 * (1.0 - exp(-22.0 * len))));
  // It bends what is behind it, the glowing gas above all.
  vec3 light = min(skyAt((vUv * 2.0 - 1.0) * uHalf + 0.55 * size * THICK * steep * out2, 0.5) + 0.5 * mirrored(inward, 2.0), vec3(2.2)) * through + body;
  float shine = fresnel(max(normal.z, 0.05), IOR);
  light = light * (1.0 - shine) + min(mirrored(reflect(view, normal), 0.8), vec3(16.0)) * max(shine, 0.05) + 0.7 * pow(1.0 - normal.z, 3.0) * vec3(1.0, 0.97, 0.92);
  // Close to the hole all gets hot.
  light += uFire * pow(near, 4.5) * 0.5 * turned * turned;
  outColor = vec4(developed(max(light, 0.0)).rgb * cover, max(cover, shade));
}

// What is inside of the jellies: a picture of a slice of each, side by side, painted once. The eye always looks along the axis
// of a jelly, so its slice is what one sees in it. It is drawn out, bent and cut with the jelly, and where somebody has cut
// there is no rind. The four numbers of a place are how much there is of each of the four dyes, see flavours.ts.
in vec2 vUv;
out vec4 outColor;
uniform int uSlices[MEDIA]; // which of the slices below each jelly has
const float SOFT = 0.011, TURN = 6.2831853;

// 0 below a border and 1 beyond it.
float past(float x, float border) { return smoothstep(border - SOFT, border + SOFT, x); }
// Lays another dye over what is there.
void lay(inout vec4 dyes, int which, float cover) {
  dyes *= 1.0 - cover;
  dyes[which] += cover;
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), f.x), mix(hash12(i + vec2(0.0, 1.0)), hash12(i + 1.0), f.x), f.y);
}
float clouds(vec2 p) { return 0.55 * noise(p) + 0.30 * noise(2.1 * p + 7.0) + 0.15 * noise(4.3 * p + 3.0); }

// A ring of so many seeds, like drops that point to the middle. No two lie quite the same.
float seeds(vec2 p, float many, float at, vec2 size, float turned) {
  float r = length(p), place = fract(atan(p.y, p.x) / TURN + turned) * many, which = floor(place);
  vec2 any = vec2(hash12(vec2(which, many)), hash12(vec2(which + 31.0, many))) - 0.5;
  float angle = (place - which - 0.5 + 0.3 * any.x) / many * TURN;
  vec2 q = vec2(r * cos(angle) - at * (1.0 + 0.12 * any.y), r * sin(angle)) / size;
  q.y /= 0.70 + 0.35 * clamp(q.x, -1.0, 1.0);
  return 1.0 - smoothstep(1.0 - SOFT / size.y, 1.0 + SOFT / size.y, length(q));
}

// Specks that lie about, at most one in each cell of a grid.
float specks(vec2 p, float cell, float share, float size, float much) {
  vec2 q = p / cell, id = floor(q), any = vec2(hash12(id + 5.0), hash12(id + 47.0));
  if (hash12(id + 91.0) > share) return 0.0;
  vec2 d = q - id - 0.5 - 0.5 * (any - 0.5);
  float a = TURN * any.x;
  d = vec2(cos(a) * d.x + sin(a) * d.y, cos(a) * d.y - sin(a) * d.x) * vec2(1.0, 1.0 + much * any.y);
  return 1.0 - smoothstep(size - SOFT / cell, size + SOFT / cell, length(d));
}

vec4 sliceAt(int which, vec2 p) {
  float r = length(p), angle = atan(p.y, p.x);
  vec4 dyes = vec4(1.0, 0.0, 0.0, 0.0);
  if (which == 0) { // strawberry: a pale heart with rays, and gold seeds under a dark skin
    float ray = 0.5 + 0.5 * cos(angle * 14.0);
    lay(dyes, 1, 0.85 * smoothstep(0.52, 0.10, r * (1.0 - 0.16 * ray)));
    lay(dyes, 1, 0.42 * ray * ray * smoothstep(0.80, 0.55, r) * smoothstep(0.30, 0.45, r));
    lay(dyes, 2, past(r, 0.82));
    lay(dyes, 3, max(seeds(p, 13.0, 0.88, vec2(0.062, 0.036), 0.0), seeds(p, 9.0, 0.66, vec2(0.055, 0.032), 0.05)));
  } else if (which == 1) { // melon
    lay(dyes, 1, smoothstep(0.66, 0.80, r));
    lay(dyes, 2, smoothstep(0.80, 0.86, r));
    float stripe = smoothstep(-0.15, 0.25, cos(angle * 15.0 + 1.3 * sin(angle * 5.0)));
    lay(dyes, 3, 0.16 * stripe * past(r, 0.88));
    lay(dyes, 3, max(seeds(p, 9.0, 0.53, vec2(0.092, 0.052), 0.0), seeds(p, 5.0, 0.27, vec2(0.080, 0.046), 0.07)));
  } else if (which == 2) { // kiwi
    float ray = 0.5 + 0.5 * cos(angle * 26.0 + 1.2 * sin(angle * 7.0));
    lay(dyes, 1, 0.55 * ray * smoothstep(0.80, 0.45, r));
    lay(dyes, 1, smoothstep(0.30, 0.20, r * (1.0 + 0.10 * cos(angle * 5.0))));
    lay(dyes, 3, max(seeds(p, 17.0, 0.43, vec2(0.060, 0.030), 0.0), seeds(p, 19.0, 0.57, vec2(0.052, 0.027), 0.02)));
    lay(dyes, 2, past(r, 0.90));
  } else if (which == 3) { // orange: segments in white skins
    float many = 9.0, part = (fract(angle / TURN * many) - 0.5) / many * TURN, skin = min(abs(r * sin(0.5 / many * TURN - abs(part))), 1.0);
    lay(dyes, 3, 0.75 * smoothstep(0.35, 0.75, noise(vec2(angle * 9.0, r * 5.0) + 3.0)));
    lay(dyes, 1, 1.0 - past(skin, 0.026));
    lay(dyes, 1, 1.0 - past(r, 0.13));
    lay(dyes, 1, past(r, 0.79));
    lay(dyes, 2, past(r, 0.87));
  } else if (which == 4) { // dragon fruit
    lay(dyes, 3, specks(p, 0.155, 0.80, 0.17, 0.8));
    lay(dyes, 1, smoothstep(0.62, 0.80, r));
    lay(dyes, 2, past(r, 0.80));
  } else if (which == 5) { // rainbow: the farther out the redder, so one sees how much is gone
    vec4 colors[7] = vec4[7](vec4(1, 0, 0, 0), vec4(0.45, 0.55, 0, 0), vec4(0, 1, 0, 0), vec4(0, 0.50, 0.50, 0), vec4(0, 0, 1, 0), vec4(0, 0, 0.45, 0.55), vec4(0, 0, 0, 1));
    dyes = colors[int(clamp((1.0 - p.y) * 3.5, 0.0, 6.0))];
  } else if (which == 6) { // berries and cream
    vec2 q = p * 1.7 + vec2(0.9 * sin(2.1 * p.y + 0.6), 0.8 * sin(2.6 * p.x + 1.9));
    float wave = sin(2.4 * q.x + 3.1 * q.y + 2.2 * clouds(1.6 * q));
    lay(dyes, 2, smoothstep(-0.20, 0.25, wave));
    lay(dyes, 1, smoothstep(0.18, 0.42, wave));
  } else if (which == 7) { // a galaxy: a pale heart and two arms, and stars
    float arm = 0.5 + 0.5 * cos(2.0 * angle - 6.5 * r + 2.0 * clouds(3.0 * p));
    lay(dyes, 1, 0.95 * smoothstep(0.25, 0.80, arm) * smoothstep(1.05, 0.45, r));
    lay(dyes, 2, 0.8 * smoothstep(0.70, 1.0, arm) * smoothstep(0.95, 0.30, r));
    lay(dyes, 3, smoothstep(0.36, 0.06, r));
    lay(dyes, 3, 0.45 * smoothstep(0.80, 1.0, arm) * smoothstep(0.62, 0.20, r));
  } else if (which == 8) { // mint with chocolate
    lay(dyes, 1, 0.35 * smoothstep(0.45, 0.75, clouds(3.0 * p)));
    lay(dyes, 2, max(specks(p + 0.11, 0.34, 0.80, 0.27, 1.3), specks(p * 1.0 + 0.4, 0.19, 0.30, 0.22, 1.0)));
  } else if (which == 9) { // a lollipop: three colours that wind to the middle
    float at = fract(angle / TURN * 2.0 - 1.55 * r) * 4.0, wide = max(0.05, SOFT * 4.0 / max(r, 0.08));
    float pink = smoothstep(0.0, wide, at) * (1.0 - smoothstep(1.35, 1.35 + wide, at)), sky = smoothstep(2.0, 2.0 + wide, at) * (1.0 - smoothstep(3.35, 3.35 + wide, at));
    dyes = vec4(pink, 1.0 - pink - sky, sky, 0.0);
  } else if (which == 10) { // egg
    float yolk = length(p - vec2(0.03, 0.02)) * (1.0 + 0.03 * cos(angle * 3.0));
    lay(dyes, 2, smoothstep(0.58, 0.50, yolk));
    lay(dyes, 1, 1.0 - past(yolk, 0.50));
  } else if (which == 11) { // soda: paler where more bubbles have gathered
    lay(dyes, 1, 0.75 * smoothstep(-0.5, 0.9, p.y + 0.3 * clouds(3.0 * p)));
  } else { // two in one, with a seam of cream
    float side = p.x - 0.42 * sin(2.6 * p.y);
    lay(dyes, 1, past(side, 0.0));
    lay(dyes, 2, 1.0 - past(abs(side), 0.040));
  }
  return dyes;
}

void main() {
  vec2 grid = vUv * float(COLUMNS), p = (fract(grid) - 0.5) * WIDE;
  int which = int(grid.x) + COLUMNS * int(grid.y);
  outColor = which < MEDIA ? sliceAt(uSlices[which], p) : vec4(1.0, 0.0, 0.0, 0.0);
}

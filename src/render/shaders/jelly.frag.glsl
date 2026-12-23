// Shades the jelly over the sky. A ray goes in through the front face, is bent, finds the back face in a few steps and goes
// out into the sky and the lights around. Lengths in it are counted in `uSize`, so that a jelly looks the same however many
// metres wide it is.
in vec2 vUv;
out vec4 outColor;
uniform vec3 uFire; // the light of the disc

uniform sampler2D uFront;
uniform sampler2D uFrontRest;
uniform sampler2D uBack;
uniform sampler2D uBackRest;
uniform mat4 uViewProjection;
uniform vec3 uEye;
uniform vec3 uRayX;
uniform vec3 uRayY;
uniform float uFocusZ;
uniform vec4 uWounds[2]; // the last cut in the two parts that it has made: at rest, how far a place is from it
uniform vec2 uParts; // which bodies they are
uniform vec4 uSnap; // the light in the wound, which has the colour of the jelly, and how far it has run from there
uniform sampler2D uSlices; // what is inside of each jelly, see slices.frag.glsl
uniform vec3 uAbsorb[4 * MEDIA]; // what each of the four dyes of a jelly takes from light, and what it throws back
uniform vec3 uScatter[4 * MEDIA];
uniform vec4 uGrain[MEDIA]; // how blurred one sees through it, how much of the light goes on ahead, and the parts of the cells with a bubble and with a flake of gold

const float IOR = 1.36, STRENGTH = 1.5, NOTHING = 50.0;
// How large the cells are that hold a bubble or a flake. They turn and stretch with the jelly.
const float CELL = 0.36;

struct Dye {
  vec3 absorb;
  vec3 scatter;
};

// What light meets at a place of a jelly at rest. `fine` is which mip level has pixels as large as those of the picture.
Dye dyeAt(int medium, vec3 rest, float fine) {
  vec2 at = clamp(rest.xy - vec2(0.0, 1.0), -0.47 * WIDE, 0.47 * WIDE) / WIDE + 0.5 + vec2(medium % COLUMNS, medium / COLUMNS);
  vec4 much = textureLod(uSlices, at / float(COLUMNS), fine);
  int i = 4 * medium;
  return Dye(
    STRENGTH * (much.x * uAbsorb[i] + much.y * uAbsorb[i + 1] + much.z * uAbsorb[i + 2] + much.w * uAbsorb[i + 3]),
    much.x * uScatter[i] + much.y * uScatter[i + 1] + much.z * uScatter[i + 2] + much.w * uScatter[i + 3]);
}

float fresnel(float cosI, float eta) {
  float g = eta * eta - 1.0 + cosI * cosI;
  if (g <= 0.0) return 1.0;
  g = sqrt(g);
  float a = (g - cosI) / (g + cosI), b = (cosI * (g + cosI) - 1.0) / (cosI * (g - cosI) + 1.0);
  return 0.5 * a * a * (1.0 + b * b);
}

vec2 project(vec3 p) {
  vec4 clip = uViewProjection * vec4(p, 1.0);
  return clip.xy / clip.w;
}

struct Hit {
  vec3 point;
  vec3 normal;
  vec3 rest;
  float way;
};

// Goes along a ray to the back face by comparing depths where it seems to end, which then says better where that is.
Hit traceInside(vec3 origin, vec3 dir, float straight, float reach) {
  vec4 a = uViewProjection * vec4(origin, 1.0), b = uViewProjection * vec4(dir, 0.0);
  float low = 0.0, high = reach, t = min(straight, reach);
  vec3 normal = dir;
  vec2 uv = vec2(0.0);
  for (int i = 0; i < 5; i++) {
    vec4 at = a + b * t;
    uv = at.xy / at.w * 0.5 + 0.5;
    vec4 found = textureLod(uBack, uv, 0.0);
    if (found.w < -NOTHING) {
      high = t;
      t = 0.5 * (low + high);
      continue;
    }
    normal = unpacked(found.xy);
    float gap = found.w + uFocusZ - at.w;
    if (abs(gap) < 0.002) break;
    if (gap > 0.0) low = t; else high = t;
    float next = t + gap / max(b.w, 0.3);
    t = next > low && next < high ? next : 0.5 * (low + high);
  }
  if (dot(normal, dir) < 0.02) normal = normalize(normal + (0.02 - dot(normal, dir)) * dir);
  return Hit(origin + dir * t, normal, textureLod(uBackRest, uv, 0.0).xyz, max(t, 1e-3));
}

float phaseHg(float c, float g) {
  float d = 1.0 + g * g - 2.0 * g * c;
  return (1.0 - g * g) / (4.0 * PI * d * sqrt(d));
}

// The light that comes back out of the jelly along a ray: from the large light behind it, from the sky, from the small lights,
// and from the rim of the hole, which shines on the side that is turned to it.
// `dyes` is what it goes through in each of three steps, which end at `ENDS`.
const float ENDS[3] = float[3](0.188, 0.526, 1.0);
vec3 scattered(vec3 point, vec3 dir, vec3 normal, float len, Dye dyes[3], float ahead, vec3 fire) {
  float facing = dot(normal, uToKey), milk = smoothstep(1.0, 4.5, max(dyes[0].scatter.r, max(dyes[0].scatter.g, dyes[0].scatter.b)));
  float key = mix(phaseHg(dot(dir, uToKey), ahead), 1.0 / (4.0 * PI), 0.35) * mix(0.16, 1.0, smoothstep(-0.9, 0.8, facing)) * (1.0 + 0.5 * milk);
  float deep = min(len, 1.3) * mix(0.95, 0.12, smoothstep(-0.8, 0.75, facing));
  vec3 sky = mix(vec3(0.060, 0.040, 0.15), vec3(0.17, 0.21, 0.33), smoothstep(-0.9, 0.8, normal.y));
  // Milk is only as white as its shade is not grey. So that is rose, and milk catches more light than it lets in.
  sky = mix(sky, mix(vec3(0.62, 0.38, 0.44), vec3(0.98, 0.93, 0.88), smoothstep(-0.8, 0.6, normal.y)), milk) + fire + glowsAt(point + 0.4 * len * uSize * dir);
  vec3 sum = vec3(0.0), gone = vec3(0.0);
  float before = 0.0;
  for (int i = 0; i < 3; i++) {
    float next = len * ENDS[i], t = 0.5 * (before + next);
    vec3 total = dyes[i].absorb + dyes[i].scatter, softened = dyes[i].absorb + 0.16 * dyes[i].scatter;
    vec3 light = KEY * key * exp(-softened * deep * (1.0 - 0.65 * t / len)) + sky * exp(-softened * min(t, len - t));
    sum += dyes[i].scatter * light * exp(-gone - total * (t - before)) * (next - before);
    gone += total * (next - before);
    before = next;
  }
  const vec3 MILK = vec3(0.95, 0.90, 0.86);
  return mix(sum, MILK * (1.0 - exp(-sum / MILK)), milk);
}

// The first bubble or flake on a line between two places at rest: how bright it is, how much it covers, how far along, and whether it is a flake.
vec4 bubbleOn(vec3 from, vec3 to, float pixel, vec2 parts) {
  vec3 a = from / CELL, d = to / CELL - a;
  float len = length(d);
  if (len < 1e-3 || parts.x + parts.y <= 0.0) return vec4(0.0);
  d /= len;
  vec3 cell = floor(a), stepDir = sign(d), inv = 1.0 / max(abs(d), 1e-4), side = (stepDir * (cell - a) + stepDir * 0.5 + 0.5) * inv;
  for (int i = 0; i < 12; i++) {
    float any = hash13(cell * 1.7 + 11.0);
    if (any > 1.0 - parts.y) {
      // A flat piece that lies somehow, and flashes when it is turned the right way.
      vec3 h = hash33(cell + 71.0), middle = cell + 0.25 + 0.5 * hash33(cell + 13.0), way = normalize(h - 0.5);
      float along = dot(middle - a, way) / (abs(dot(d, way)) < 0.12 ? 0.12 : dot(d, way)), size = mix(0.05, 0.13, h.y);
      float r = length(a + d * along - middle) / size, soft = clamp(pixel / (CELL * size), 0.05, 1.0);
      if (along > 0.0 && along < len && r < 1.0 + soft) {
        float turn = sin(6.2831853 * h.z + (1.0 + 1.6 * h.x) * uClock + 5.0 * dot(from, way));
        return vec4(0.75 + 6.0 * pow(max(turn, 0.0), 12.0), 1.0 - smoothstep(1.0 - soft, 1.0 + soft, r), along / len, 1.0);
      }
    } else if (any < parts.x) {
      vec3 h = hash33(cell + 71.0), middle = cell + 0.2 + 0.6 * hash33(cell + 13.0);
      float size = mix(0.06, 0.19, h.x * h.x), along = dot(middle - a, d);
      vec3 closest = a + d * along - middle;
      float r = length(closest) / size, soft = clamp(pixel / (CELL * size), 0.05, 1.0);
      if (along > size && along < len - size && r < 1.0 + soft) {
        float rim = smoothstep(0.45, 0.95, r), low = smoothstep(0.35, 0.95, -normalize(closest / size - d * sqrt(max(1.0 - r * r, 0.0))).y);
        return vec4(0.10 + 0.45 * rim + 1.6 * low * rim, (1.0 - smoothstep(1.0 - soft, 1.0 + soft, r)) * mix(0.25, 0.85, rim), along / len, 0.0);
      }
    }
    vec3 mask = step(side.xyz, min(side.yzx, side.zxy));
    if (dot(mask, side) > len) break;
    side += mask * inv;
    cell += mask * stepDir;
  }
  return vec4(0.0);
}

// What is seen through the jelly: the sky there, and the lights around.
vec3 behindIt(vec3 at, vec3 dir, float blur) { return skyAt(project(at + dir * 0.8 * uSize) * uHalf, 0.5) + mirrored(dir, blur * 1.4 + 1.0); }

void main() {
  ivec2 texel = ivec2(gl_FragCoord.xy);
  vec4 front = texelFetch(uFront, texel, 0);
  if (front.w > NOTHING) discard;
  vec3 normal = unpacked(front.xy);
  // How much the surface turns from here to the next pixels.
  float turn = 0.0;
  for (int i = 0; i < 4; i++) {
    vec4 next = texelFetch(uFront, texel + ivec2(i == 0 ? 1 : i == 1 ? -1 : 0, i == 2 ? 1 : i == 3 ? -1 : 0), 0);
    if (next.w < NOTHING) turn = max(turn, 2.0 * distance(unpacked(next.xy), normal));
  }
  vec4 rest = texelFetch(uFrontRest, texel, 0);
  int code = int(rest.w + 0.5), kind = code & 3, medium = (code >> 2) & 15;
  vec3 ray = vec3(0.0, 0.0, -1.0) + uRayX * (vUv.x * 2.0 - 1.0) + uRayY * (vUv.y * 2.0 - 1.0);
  float stretch = length(ray), eyeDistance = stretch * (front.w + uFocusZ), straight = max(texelFetch(uBack, texel, 0).w - front.w, 0.0) * stretch;
  vec3 view = ray / stretch, point = uEye + view * eyeDistance;
  if (dot(normal, view) > -0.06) normal = normalize(normal - (dot(normal, view) + 0.06) * view);

  // At its edge a pixel sees many directions at once, and only some of them mirror all light. Or the edge would be a hair that flickers.
  float shine = fresnel(max(-dot(normal, view), 0.4 * turn), IOR);
  vec3 reflection = min(mirrored(reflect(view, normal), max(kind == 1 ? 0.0 : 0.6, log2(max(turn, 1e-5) * 420.0))), vec3(16.0));
  // A flat face would show the window as a white sheet, so there it only adds a sheen.
  if (kind == 1) reflection *= min(1.0, 0.16 / (shine * luminance(reflection) + 1e-3));

  vec3 inward = refract(view, normal, 1.0 / IOR);
  Hit hit = traceInside(point, inward, straight, min(straight * 1.8 + 0.5 * uSize, 3.6 * uSize));
  float len = hit.way / uSize, pixel = 2.0 * length(uRayY) * eyeDistance / float(textureSize(uFront, 0).y) * distance(rest.xyz, hit.rest) / hit.way;
  float fine = clamp(log2(pixel * float(textureSize(uSlices, 0).x) / (float(COLUMNS) * WIDE)) - 0.3, 0.0, 4.0);
  Dye dyes[3];
  vec3 absorb = vec3(0.0), scatter = vec3(0.0);
  for (int i = 0; i < 3; i++) {
    float before = i == 0 ? 0.0 : ENDS[i - 1];
    dyes[i] = dyeAt(medium, mix(rest.xyz, hit.rest, 0.5 * (before + ENDS[i])), fine);
    absorb += (ENDS[i] - before) * dyes[i].absorb;
    scatter += (ENDS[i] - before) * dyes[i].scatter;
  }
  // The rim of the hole is a lamp as well, and the nearer one is the more it fills the jelly.
  vec2 off = point.xy - uAt;
  float away = length(off);
  vec3 toHole = vec3(-off, 0.0) / max(away, 1e-3);
  float near = uRim / max(away, uRim), turned = 0.5 + 0.5 * dot(normal, toHole);
  vec3 fire = uFire * (2.6 * near * near * turned * turned + 0.35 * near * turned);
  vec3 body = scattered(point, inward, normal, len, dyes, uGrain[medium].y, fire);
  // Thin jelly still reads as coloured, so the first bit of the way counts for more.
  vec3 through = exp(-(absorb + 0.6 * scatter) * (len + 0.45 * (1.0 - exp(-22.0 * len))));

  float blur = uGrain[medium].x * (0.6 + 1.6 * len), inner = fresnel(max(dot(inward, hit.normal), 0.0), 1.0 / IOR);
  vec3 beyond = vec3(0.0);
  if (inner < 0.995) beyond = (1.0 - inner) * min(behindIt(hit.point, refract(inward, -hit.normal, IOR), blur), vec3(2.2));
  // The light that is mirrored on the far side has gone about as far again before it leaves.
  if (inner > 0.02) beyond += inner * (min(mirrored(reflect(inward, hit.normal), blur + 1.5), vec3(3.0)) * exp(-(absorb + 0.6 * scatter) * 0.7 * len) + 0.7 * body);
  vec3 light = beyond * through + body;

  vec4 bubble = bubbleOn(rest.xyz, hit.rest, pixel, uGrain[medium].zw);
  if (bubble.w > 0.5) light = mix(light, bubble.x * vec3(1.0, 0.72, 0.30) * exp(-0.2 * absorb * bubble.z * len), bubble.y);
  else light = mix(light, bubble.x * (0.35 + 1.2 * exp(-absorb)) * exp(-0.8 * absorb * bubble.z * len) + 0.5 * light, bubble.y);

  light = light * (1.0 - shine) + reflection * shine;
  // The one that is played has a bright rim, and nothing else that flies here.
  light += 1.15 * pow(1.0 - max(-dot(normal, view), 0.0), 3.0) * step(1.0, front.z) * vec3(1.0, 0.97, 0.92);
  // What was given up has no light of its own any more, only that of the rim.
  light = mix(luminance(light) * vec3(0.42, 0.25, 0.21) + 0.16 * fire, light, min(front.z, 1.0));
  // And one that is drawn out glows, in its middle more than at its edge.
  light *= 1.0 + 0.4 * max(front.z - 1.0, 0.0) * (1.0 - shine);
  // The last cut shines out of the wound, and a wave of its light runs through the jelly.
  for (int i = 0; i < 2; i++) {
    if (code >> 6 != int(uParts[i])) continue;
    float deep = max(dot(uWounds[i], vec4(rest.xyz, 1.0)), 0.0), wave = (deep - uSnap.w) / 0.16;
    light += uSnap.rgb * (0.9 * exp(-6.0 * deep) + 0.35 * exp(-2.0 * deep) + 0.7 * exp(-wave * wave)) + 0.9 * dot(uSnap.rgb, uSnap.rgb) * exp(-24.0 * deep);
  }
  // Close to the hole it gets red and hot, so that one sees by its tip how near the end is.
  float cool = smoothstep(0.0, 1.0, away / uRim - 1.0), hot = pow(near, 4.5);
  light = light * mix(vec3(1.0, 0.34, 0.10), vec3(1.0), cool) + uFire * hot * (0.15 + 1.7 * turned * turned) * min(front.z, 1.0);
  outColor = developed(max(light, 0.0));
  // Its outline is to be smoothed, and not every bubble in it.
  outColor.a = 0.6 + 0.15 * outColor.a;
}
